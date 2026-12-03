//! administrador pela tarefa agendada `Central-Admin`.
//!
//! - `is_admin` -> esta Central roda elevada?
//! - `admin_disponivel` -> a tarefa `Central-Admin` existe?
//! - `preparar_admin` -> pede UAC **uma vez**: `Central.exe --preparar-admin` elevado cria a tarefa
//!   (roda `Central.exe --tarefa-admin` com privilegio maximo). Devolve `true` se ficou pronta.
//! - `escanear_admin {ids}` / `limpar_admin {ids}` -> grava `Admin\pedido.txt`, dispara a tarefa e espera
//!   `Admin\resposta.json` (a tarefa grava `resposta.tmp` e renomeia, para nunca ler pela metade).
//! - `relaunch_admin` -> reabre a Central elevada.
//!
//! Os modos `--preparar-admin` e `--tarefa-admin` rodam no `main`, ANTES do Tauri (sem janela nem instancia unica).

use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::{Duration, Instant};

use crate::processos::SEM_JANELA;

pub const TAREFA: &str = "Central-Admin";

pub fn is_admin() -> bool {
    use windows::Win32::Foundation::{CloseHandle, HANDLE};
    use windows::Win32::Security::{GetTokenInformation, TokenElevation, TOKEN_ELEVATION, TOKEN_QUERY};
    use windows::Win32::System::Threading::{GetCurrentProcess, OpenProcessToken};
    unsafe {
        let mut token = HANDLE::default();
        if OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &mut token).is_err() {
            return false;
        }
        let mut el = TOKEN_ELEVATION::default();
        let mut tam = 0u32;
        let ok = GetTokenInformation(token, TokenElevation, Some(&mut el as *mut _ as *mut core::ffi::c_void), std::mem::size_of::<TOKEN_ELEVATION>() as u32, &mut tam).is_ok();
        let _ = CloseHandle(token);
        ok && el.TokenIsElevated != 0
    }
}

/// Pasta de troca com a tarefa: `%APPDATA%\app.central.hub\Admin` (ou `CENTRAL_DATA_DIR\Admin`).
pub fn pasta_troca() -> PathBuf {
    let base = std::env::var_os("CENTRAL_DATA_DIR")
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from(std::env::var_os("APPDATA").unwrap_or_default()).join("app.central.hub"));
    base.join("Admin")
}

pub fn admin_disponivel() -> bool {
    Command::new("schtasks").args(["/Query", "/TN", TAREFA]).creation_flags(SEM_JANELA).output().map(|o| o.status.success()).unwrap_or(false)
}

/// Pede UAC e espera o `--preparar-admin` elevado terminar. 99 = recusado.
pub fn preparar_admin() -> Result<bool, String> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let ps = "try { $p = Start-Process -FilePath $env:CENTRAL_EXE -ArgumentList '--preparar-admin' -Verb RunAs -Wait -PassThru -WindowStyle Hidden; exit $p.ExitCode } catch { exit 99 }";
    let st = Command::new("powershell")
        .args(["-NoProfile", "-Command", ps])
        .env("CENTRAL_EXE", &exe)
        .creation_flags(SEM_JANELA)
        .status()
        .map_err(|e| e.to_string())?;
    match st.code() {
        Some(0) => Ok(admin_disponivel()),
        Some(99) => Err("Permissão de administrador não concedida.".into()),
        _ => Err("Não consegui criar a tarefa de administrador.".into()),
    }
}

/// Modo `--preparar-admin` (ja elevado): cria a tarefa que roda `--tarefa-admin` com privilegio maximo.
pub fn criar_tarefa() -> i32 {
    let Ok(exe) = std::env::current_exe() else { return 1 };
    let tr = format!("\"{}\" --tarefa-admin", exe.display());
    let ok = Command::new("schtasks")
        .args(["/Create", "/F", "/TN", TAREFA, "/TR", &tr, "/SC", "ONCE", "/ST", "00:00", "/RL", "HIGHEST"])
        .creation_flags(SEM_JANELA)
        .status()
        .map(|s| s.success())
        .unwrap_or(false);
    if ok {
        0
    } else {
        1
    }
}

/// Texto do pedido: `escanear id1,id2` ou `limpar id1,id2`.
pub fn montar_pedido(op: &str, ids: &[String]) -> Result<String, String> {
    if op != "escanear" && op != "limpar" {
        return Err("Pedido inválido.".into());
    }
    for id in ids {
        crate::cleaner::achar(id)?; // so ids do catalogo chegam na tarefa elevada
    }
    Ok(format!("{op} {}", ids.join(",")))
}

/// Modo `--tarefa-admin` (elevado): executa o pedido e grava a resposta.
pub fn executar_tarefa() -> i32 {
    let pasta = pasta_troca();
    let Ok(pedido) = std::fs::read_to_string(pasta.join("pedido.txt")) else { return 1 };
    let _ = std::fs::remove_file(pasta.join("pedido.txt"));
    let mut partes = pedido.trim().splitn(2, ' ');
    let (op, ids) = (partes.next().unwrap_or(""), partes.next().unwrap_or(""));
    let resp: Vec<serde_json::Value> = ids
        .split(',')
        .filter(|s| !s.is_empty())
        .map(|id| {
            let r = match op {
                "escanear" => crate::cleaner::escanear(id).and_then(|v| serde_json::to_value(v).map_err(|e| e.to_string())),
                "limpar" => crate::cleaner::limpar(id).and_then(|v| serde_json::to_value(v).map_err(|e| e.to_string())),
                _ => Err("Pedido inválido.".into()),
            };
            r.unwrap_or_else(|e| serde_json::json!({ "id": id, "erro": e }))
        })
        .collect();
    let tmp = pasta.join("resposta.tmp");
    if std::fs::write(&tmp, serde_json::to_string(&resp).unwrap_or_default()).is_err() {
        return 1;
    }
    if std::fs::rename(&tmp, pasta.join("resposta.json")).is_err() {
        return 1;
    }
    0
}

/// Lado da Central: manda o pedido, dispara a tarefa e espera a resposta.
pub fn pedir(op: &str, ids: &[String], espera: Duration) -> Result<serde_json::Value, String> {
    if ids.is_empty() {
        return Ok(serde_json::json!([]));
    }
    if !admin_disponivel() {
        return Err("A permissão de administrador não foi preparada nesta instalação.".into());
    }
    let texto = montar_pedido(op, ids)?;
    let pasta = pasta_troca();
    std::fs::create_dir_all(&pasta).map_err(|e| e.to_string())?;
    let resp = pasta.join("resposta.json");
    let _ = std::fs::remove_file(&resp);
    std::fs::write(pasta.join("pedido.txt"), texto).map_err(|e| e.to_string())?;
    let ok = Command::new("schtasks").args(["/Run", "/TN", TAREFA]).creation_flags(SEM_JANELA).status().map(|s| s.success()).unwrap_or(false);
    if !ok {
        return Err("Não consegui iniciar a tarefa com permissão de administrador.".into());
    }
    esperar_resposta(&resp, espera)
}

pub fn esperar_resposta(resp: &Path, espera: Duration) -> Result<serde_json::Value, String> {
    let fim = Instant::now() + espera;
    while Instant::now() < fim {
        if let Ok(t) = std::fs::read_to_string(resp) {
            let _ = std::fs::remove_file(resp);
            return serde_json::from_str(&t).map_err(|e| e.to_string());
        }
        std::thread::sleep(Duration::from_millis(250));
    }
    Err("A tarefa com administrador demorou demais.".into())
}

/// Reabre a Central elevada.
pub fn relaunch_admin() -> Result<(), String> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let ps = format!("Start-Process -FilePath '{}' -Verb RunAs -ErrorAction Stop", exe.display().to_string().replace('\'', "''"));
    let ok = Command::new("powershell").args(["-NoProfile", "-Command", &ps]).creation_flags(SEM_JANELA).status().map(|s| s.success()).unwrap_or(false);
    if ok {
        Ok(())
    } else {
        Err("A elevação foi cancelada.".into())
    }
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn pedido_so_com_ids_do_catalogo() {
        assert_eq!(montar_pedido("limpar", &["wu".into(), "temp_win".into()]).unwrap(), "limpar wu,temp_win");
        assert!(montar_pedido("limpar", &["wu;del".into()]).is_err());
        assert!(montar_pedido("formatar", &["wu".into()]).is_err());
    }

    #[test]
    fn espera_resposta_e_desiste_no_prazo() {
        let p = std::env::temp_dir().join(format!("central-teste-admin-{}.json", std::process::id()));
        let _ = std::fs::remove_file(&p);
        assert_eq!(esperar_resposta(&p, Duration::from_millis(300)).unwrap_err(), "A tarefa com administrador demorou demais.");
        std::fs::write(&p, "[{\"id\":\"wu\",\"size\":1}]").unwrap();
        let v = esperar_resposta(&p, Duration::from_secs(1)).unwrap();
        assert_eq!(v[0]["id"], "wu");
        assert!(!p.exists(), "resposta lida e apagada");
    }

    #[test]
    fn is_admin_responde() {
        let _ = is_admin(); // so garante que a chamada ao Windows funciona
    }
}
