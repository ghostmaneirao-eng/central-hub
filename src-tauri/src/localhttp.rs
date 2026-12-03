//! ponte local.
//!
//! - comando `local_http {port, method, path, body}` -> `{status, body}` (body em texto; a interface faz o
//!   `JSON.parse`). Os paineis do AeWhisper (porta 5000) e do Discord Faixas OBS (47835) usam isto em vez de
//!   `fetch`, porque a CSP da janela so libera `ipc:`. So vai para 127.0.0.1, porta >= 1024.
//!   Manda `X-AEW-Client: central` (o servidor do AeWhisper recusa POST/DELETE sem esse cabecalho).
//! - comando `bridge_call {dir, args}` -> roda `python -Xutf8 central_bridge.py <args>` e devolve a saida (texto);
//!   a interface pega a ultima linha que comeca com `{`.

use serde::Serialize;
use std::io::{Read, Write};
use std::net::{SocketAddr, TcpStream};
use std::time::Duration;

#[derive(Serialize, Debug, PartialEq)]
pub struct Resposta {
    pub status: u16,
    pub body: String,
}

const METODOS: &[&str] = &["GET", "POST", "PUT", "DELETE", "PATCH"];

/// Caminho de URL local: comeca com `/`, so caracteres seguros (o original recusava com "Endereço inválido").
pub fn validar_caminho(path: &str) -> Result<(), String> {
    let ok = path.starts_with('/')
        && path.len() < 2048
        && path.chars().all(|c| c.is_ascii_alphanumeric() || "-._~:/?#=&%+,".contains(c));
    if ok {
        Ok(())
    } else {
        Err("Endereço inválido".into())
    }
}

fn decodificar_chunked(mut corpo: &[u8]) -> Vec<u8> {
    let mut out = Vec::new();
    while let Some(fim) = corpo.windows(2).position(|w| w == b"\r\n") {
        let tam = usize::from_str_radix(String::from_utf8_lossy(&corpo[..fim]).split(';').next().unwrap_or("").trim(), 16).unwrap_or(0);
        corpo = &corpo[fim + 2..];
        if tam == 0 || corpo.len() < tam {
            break;
        }
        out.extend_from_slice(&corpo[..tam]);
        corpo = corpo.get(tam + 2..).unwrap_or(&[]);
    }
    out
}

/// Separa status e corpo de uma resposta HTTP/1.x completa.
pub fn ler_resposta(bruto: &[u8]) -> Result<Resposta, String> {
    let fim_cab = bruto.windows(4).position(|w| w == b"\r\n\r\n").ok_or("Resposta HTTP incompleta.")?;
    let cab = String::from_utf8_lossy(&bruto[..fim_cab]);
    let status = cab.split_whitespace().nth(1).and_then(|s| s.parse::<u16>().ok()).ok_or("Resposta HTTP inválida.")?;
    let corpo = &bruto[fim_cab + 4..];
    let chunked = cab.lines().any(|l| {
        let l = l.to_ascii_lowercase();
        l.starts_with("transfer-encoding:") && l.contains("chunked")
    });
    let corpo = if chunked { decodificar_chunked(corpo) } else { corpo.to_vec() };
    Ok(Resposta { status, body: String::from_utf8_lossy(&corpo).into_owned() })
}

pub fn requisitar(porta: u16, metodo: &str, path: &str, body: Option<&str>) -> Result<Resposta, String> {
    let metodo = metodo.to_ascii_uppercase();
    if !METODOS.contains(&metodo.as_str()) {
        return Err("método não permitido".into());
    }
    if porta < 1024 {
        return Err("Endereço inválido".into());
    }
    validar_caminho(path)?;
    let end = SocketAddr::from(([127, 0, 0, 1], porta));
    let mut s = TcpStream::connect_timeout(&end, Duration::from_secs(2)).map_err(|_| format!("Nada respondendo na porta {porta}."))?;
    let _ = s.set_read_timeout(Some(Duration::from_secs(120)));
    let _ = s.set_write_timeout(Some(Duration::from_secs(10)));
    let corpo = body.unwrap_or("");
    let mut pedido = format!(
        "{metodo} {path} HTTP/1.1\r\nHost: 127.0.0.1:{porta}\r\nX-AEW-Client: central\r\nAccept: application/json\r\nConnection: close\r\nContent-Length: {}\r\n",
        corpo.len()
    );
    if body.is_some() {
        pedido.push_str("Content-Type: application/json; charset=utf-8\r\n");
    }
    pedido.push_str("\r\n");
    pedido.push_str(corpo); // cabecalho e corpo numa escrita so
    s.write_all(pedido.as_bytes()).map_err(|e| e.to_string())?;
    let mut bruto = Vec::new();
    s.read_to_end(&mut bruto).map_err(|e| format!("A resposta não chegou: {e}"))?;
    ler_resposta(&bruto)
}

#[tauri::command]
pub async fn local_http(port: u16, method: String, path: String, body: Option<String>) -> Result<Resposta, String> {
    tauri::async_runtime::spawn_blocking(move || requisitar(port, &method, &path, body.as_deref())).await.map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn bridge_call(dir: String, args: Vec<String>) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        use std::os::windows::process::CommandExt;
        let dir = std::path::PathBuf::from(dir);
        let (py, a) = crate::processos::partes_ponte(&dir, &args)?;
        let out = std::process::Command::new(py)
            .args(a)
            .current_dir(&dir)
            .env("PYTHONIOENCODING", "utf-8")
            .creation_flags(crate::processos::SEM_JANELA)
            .output()
            .map_err(|e| format!("Não consegui rodar a ponte: {e}"))?;
        Ok(String::from_utf8_lossy(&out.stdout).into_owned())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod testes {
    use super::*;
    use std::net::TcpListener;

    #[test]
    fn caminho_seguro() {
        assert!(validar_caminho("/jobs/abc123").is_ok());
        assert!(validar_caminho("/api/som/onda?id=x1&n=2").is_ok());
        assert!(validar_caminho("jobs").is_err());
        assert!(validar_caminho("/a b").is_err());
        assert!(validar_caminho("/x\r\nHost: mal").is_err());
    }

    #[test]
    fn le_resposta_normal_e_chunked() {
        let r = ler_resposta(b"HTTP/1.1 200 OK\r\nContent-Length: 2\r\n\r\n{}").unwrap();
        assert_eq!(r, Resposta { status: 200, body: "{}".into() });
        let r = ler_resposta(b"HTTP/1.1 404 Not Found\r\nTransfer-Encoding: chunked\r\n\r\n4\r\n{\"a\"\r\n3\r\n:1}\r\n0\r\n\r\n").unwrap();
        assert_eq!(r.status, 404);
        assert_eq!(r.body, "{\"a\":1}");
    }

    #[test]
    fn recusa_metodo_e_porta_baixa() {
        assert_eq!(requisitar(5000, "TRACE", "/", None).unwrap_err(), "método não permitido");
        assert!(requisitar(80, "GET", "/", None).is_err());
    }

    #[test]
    fn conversa_com_servidor_local_e_manda_cabecalho() {
        let l = TcpListener::bind("127.0.0.1:0").unwrap();
        let porta = l.local_addr().unwrap().port();
        let t = std::thread::spawn(move || {
            let (mut c, _) = l.accept().unwrap();
            // le ate ter o cabecalho inteiro e o corpo (Content-Length), sem depender de uma leitura so
            let mut bruto = Vec::new();
            let mut buf = [0u8; 1024];
            loop {
                let n = c.read(&mut buf).unwrap();
                bruto.extend_from_slice(&buf[..n]);
                let txt = String::from_utf8_lossy(&bruto).to_string();
                if let Some(fim) = txt.find("\r\n\r\n") {
                    let tam: usize = txt.lines().find_map(|l| l.strip_prefix("Content-Length: ")).and_then(|v| v.trim().parse().ok()).unwrap_or(0);
                    if bruto.len() >= fim + 4 + tam || n == 0 {
                        break;
                    }
                }
                if n == 0 {
                    break;
                }
            }
            let pedido = String::from_utf8_lossy(&bruto).to_string();
            c.write_all(b"HTTP/1.1 201 Created\r\nContent-Length: 11\r\n\r\n{\"ok\":true}").unwrap();
            pedido
        });
        let r = requisitar(porta, "post", "/learn", Some("{\"x\":1}")).unwrap();
        let pedido = t.join().unwrap();
        assert_eq!(r.status, 201);
        assert_eq!(r.body, "{\"ok\":true}");
        assert!(pedido.starts_with("POST /learn HTTP/1.1"));
        assert!(pedido.contains("X-AEW-Client: central"));
        assert!(pedido.ends_with("{\"x\":1}"));
    }
}
