//! motor (`engine_run`).
//!
//! `engine_run {args}` -> `{code, out, resultado}`: roda o motor PowerShell
//! `powershell -NoProfile -ExecutionPolicy Bypass -File <raiz>\Engine\central.ps1 <args>` e le a ultima linha
//! `RESULTADO:{json}` (o motor sempre termina assim). So os subcomandos que a Central usa sao aceitos
//!.
//! O motor vem **embutido** no `.exe` (ADR-005): se `Engine\central.ps1` faltar ou for de outra versao, e regravado.

use serde::Serialize;
use serde_json::Value;
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::Command;

/// O motor embutido.
pub const MOTOR: &[u8] = include_bytes!("../motor/central.ps1");

const PERMITIDOS: &[&str] = &["doctor", "lint", "pack", "install", "list", "desinstalar-app", "loja", "loja-instalar"];

#[derive(Serialize, Debug)]
pub struct Saida {
    pub code: i32,
    pub out: String,
    pub resultado: Option<Value>,
}

pub fn validar(args: &[String]) -> Result<(), String> {
    let cmd = args.first().map(String::as_str).unwrap_or("");
    if !PERMITIDOS.contains(&cmd) {
        return Err(format!("Comando do motor não permitido: {cmd}"));
    }
    if args.iter().any(|a| a.chars().any(|c| c.is_control() || c == '"')) {
        return Err("Argumento inválido.".into());
    }
    Ok(())
}

/// Ultima linha `RESULTADO:{json}` da saida.
pub fn ler_resultado(out: &str) -> Option<Value> {
    out.lines().rev().find_map(|l| l.trim().strip_prefix("RESULTADO:")).and_then(|j| serde_json::from_str(j).ok())
}

/// Garante `<raiz>\Engine\central.ps1` igual ao embutido.
pub fn garantir_motor(raiz: &Path) -> Result<PathBuf, String> {
    let arq = raiz.join("Engine").join("central.ps1");
    if std::fs::read(&arq).map(|atual| atual != MOTOR).unwrap_or(true) {
        std::fs::create_dir_all(arq.parent().unwrap_or(raiz)).map_err(|e| format!("Não consegui gravar o motor: {e}"))?;
        std::fs::write(&arq, MOTOR).map_err(|e| format!("Não consegui gravar o motor: {e}"))?;
    }
    Ok(arq)
}

pub fn rodar(raiz: &Path, args: &[String]) -> Result<Saida, String> {
    rodar_com_linhas(raiz, args, None, &mut |_| {})
}

/// Igual a `rodar`, mas entrega cada linha da saida assim que sai (o instalador mostra o progresso).
/// `motor` permite usar outra copia do motor (o desinstalador roda uma copia fora da pasta que vai apagar).
pub fn rodar_com_linhas(raiz: &Path, args: &[String], motor: Option<&Path>, linha: &mut dyn FnMut(&str)) -> Result<Saida, String> {
    use std::io::{BufRead, BufReader};
    validar(args)?;
    let motor = match motor {
        Some(m) => m.to_path_buf(),
        None => garantir_motor(raiz)?,
    };
    let exe = std::env::current_exe().map(|p| p.to_string_lossy().into_owned()).unwrap_or_default();
    let mut filho = Command::new("powershell.exe")
        .args(["-NoProfile", "-ExecutionPolicy", "Bypass", "-File"])
        .arg(&motor)
        .args(args)
        .current_dir(if raiz.is_dir() { raiz } else { Path::new(".") })
        .env("CENTRAL_ROOT", raiz)
        .env("CENTRAL_EXE", &exe)
        .env("CENTRAL_VERSION", env!("CARGO_PKG_VERSION"))
        .stdin(std::process::Stdio::null())
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::piped())
        .creation_flags(crate::processos::SEM_JANELA)
        .spawn()
        .map_err(|e| format!("Não consegui iniciar o motor de instalação: {e}"))?;
    let erro_h = filho.stderr.take().map(|mut e| {
        std::thread::spawn(move || {
            let mut s = Vec::new();
            let _ = std::io::Read::read_to_end(&mut e, &mut s);
            String::from_utf8_lossy(&s).into_owned()
        })
    });
    let mut texto = String::new();
    if let Some(o) = filho.stdout.take() {
        let mut r = BufReader::new(o);
        let mut buf = Vec::new();
        while r.read_until(b'\n', &mut buf).map(|n| n > 0).unwrap_or(false) {
            let l = String::from_utf8_lossy(&buf).trim_end_matches(['\r', '\n']).to_string();
            if !l.starts_with("RESULTADO:") && !l.trim().is_empty() {
                linha(&l);
            }
            texto.push_str(&l);
            texto.push('\n');
            buf.clear();
        }
    }
    let code = filho.wait().ok().and_then(|s| s.code()).unwrap_or(-1);
    let erro = erro_h.and_then(|h| h.join().ok()).unwrap_or_default();
    if !erro.trim().is_empty() {
        texto.push_str(erro.trim());
    }
    if texto.trim().is_empty() {
        texto = "sem saída do motor".into();
    }
    Ok(Saida { code, resultado: ler_resultado(&texto), out: texto })
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn so_subcomandos_permitidos_e_argumentos_limpos() {
        let v = |a: &[&str]| validar(&a.iter().map(|s| s.to_string()).collect::<Vec<_>>());
        assert!(v(&["list", "-Json"]).is_ok());
        assert!(v(&["install", "C:\\x y\\a.mrl", "-SoPlano"]).is_ok());
        assert!(v(&["desinstalar"]).unwrap_err().contains("não permitido"));
        assert!(v(&[]).is_err());
        assert_eq!(v(&["list", "a\"b"]).unwrap_err(), "Argumento inválido.");
        assert_eq!(v(&["list", "a\nb"]).unwrap_err(), "Argumento inválido.");
    }

    #[test]
    fn le_a_ultima_linha_de_resultado() {
        let out = "Instalando...\nRESULTADO:{\"ok\":false}\nmais log\nRESULTADO:{\"ok\":true,\"apps\":[]}\n";
        assert_eq!(ler_resultado(out).unwrap()["ok"], true);
        assert!(ler_resultado("nada").is_none());
    }

    #[test]
    fn motor_embutido_tem_a_versao_e_o_resultado() {
        let t = String::from_utf8_lossy(MOTOR);
        assert!(t.contains("$Script:Versao = '1.9.0'"));
        assert!(t.contains("RESULTADO:"));
    }

    #[test]
    fn loja_de_pasta_compara_versoes_e_confere_o_hash() {
        let r = std::env::temp_dir().join(format!("central-teste-loja-{}", std::process::id()));
        let loja = r.join("loja");
        let _ = std::fs::remove_dir_all(&r);
        std::fs::create_dir_all(r.join("Apps").join("Teste")).unwrap();
        std::fs::create_dir_all(&loja).unwrap();
        std::fs::write(r.join("Apps").join("Teste").join("central.json"), r#"{"id":"teste","name":"Teste","pacote":{"versao":"1.0.0"}}"#).unwrap();
        std::fs::write(
            loja.join("catalogo.json"),
            r#"{"apps":[{"id":"teste","nome":"Teste","versao":"1.1.0","arquivo":"teste.mrl","sha256":"00"},{"id":"outro","nome":"Outro","versao":"1.0.0","arquivo":"outro.mrl","sha256":"00"}]}"#,
        )
        .unwrap();
        std::fs::write(loja.join("teste.mrl"), "adulterado").unwrap();
        let motor = garantir_motor(&r).unwrap();
        let rodar_loja = |args: &[&str]| {
            let s = Command::new("powershell.exe")
                .args(["-NoProfile", "-ExecutionPolicy", "Bypass", "-File"])
                .arg(&motor)
                .args(args)
                .env("CENTRAL_ROOT", &r)
                .env("CENTRAL_LOJA_PASTA", &loja)
                .env("CENTRAL_TESTE", "1")
                .creation_flags(crate::processos::SEM_JANELA)
                .output()
                .unwrap();
            ler_resultado(&String::from_utf8_lossy(&s.stdout)).expect("RESULTADO")
        };
        let l = rodar_loja(&["loja", "-Json"]);
        assert_eq!(l["apps"][0]["estado"], "atualizar", "{l}");
        assert_eq!(l["apps"][1]["estado"], "instalar", "{l}");
        let i = rodar_loja(&["loja-instalar", "teste"]);
        assert_eq!(i["ok"], false, "{i}");
        assert!(i["erro"].as_str().unwrap().contains("SHA-256"), "{i}");
        let _ = std::fs::remove_dir_all(&r);
    }

    #[test]
    fn regrava_motor_que_falta_e_roda_list_de_verdade() {
        let r = std::env::temp_dir().join(format!("central-teste-motor-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&r);
        std::fs::create_dir_all(r.join("Apps").join("Teste")).unwrap();
        std::fs::write(r.join("Apps").join("Teste").join("central.json"), r#"{"id":"teste","name":"Teste"}"#).unwrap();
        let s = rodar(&r, &["list".into(), "-Json".into()]).unwrap();
        assert!(r.join("Engine").join("central.ps1").is_file(), "motor regravado");
        assert_eq!(s.code, 0, "saida: {}", s.out);
        let apps = s.resultado.expect("RESULTADO")["apps"].clone();
        assert!(apps.to_string().contains("teste"), "apps: {apps}");
    }
}
