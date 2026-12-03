//! auto-atualizacao da Central.
//!
//! Uma versao nova chega como `Central.novo.exe` + `Central.novo.exe.sha256` ao lado do `Central.exe`.
//! - `update_pending` -> `true` se os dois arquivos existem.
//! - `apply_update` -> confere o SHA-256, grava um `.cmd` que espera esta Central
//!   fechar, troca o `.exe` e abre a nova; depois fecha a Central (o Job Object fecha os apps junto).
//!   So troca com o hash conferido.

use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::Command;

pub const NOVO: &str = "Central.novo.exe";

pub fn arquivos(pasta_exe: &Path) -> (PathBuf, PathBuf) {
    (pasta_exe.join(NOVO), pasta_exe.join(format!("{NOVO}.sha256")))
}

pub fn pendente(pasta_exe: &Path) -> bool {
    let (novo, sha) = arquivos(pasta_exe);
    novo.is_file() && sha.is_file()
}

/// O `.sha256` pode ser so o hash ou "hash  nome" (formato do sha256sum).
pub fn ler_hash_esperado(texto: &str) -> Result<String, String> {
    let h = texto.split_whitespace().next().unwrap_or("").trim_start_matches('\u{feff}').to_lowercase();
    if h.len() == 64 && h.chars().all(|c| c.is_ascii_hexdigit()) {
        Ok(h)
    } else {
        Err("Atualização inválida — o arquivo .sha256 está malformado".into())
    }
}

/// SHA-256 pelo `certutil` do Windows (o original fazia igual; evita uma crate so para isso).
pub fn sha256(arquivo: &Path) -> Result<String, String> {
    let out = Command::new("certutil")
        .args(["-hashfile", &arquivo.to_string_lossy(), "SHA256"])
        .creation_flags(crate::processos::SEM_JANELA)
        .output()
        .map_err(|e| format!("não consegui calcular o hash: {e}"))?;
    String::from_utf8_lossy(&out.stdout)
        .lines()
        .map(|l| l.replace(' ', "").to_lowercase())
        .find(|l| l.len() == 64 && l.chars().all(|c| c.is_ascii_hexdigit()))
        .ok_or_else(|| "não consegui calcular o hash: saída do certutil inesperada".to_string())
}

pub fn conferir(pasta_exe: &Path) -> Result<(), String> {
    let (novo, sha) = arquivos(pasta_exe);
    if !sha.is_file() {
        return Err("Atualização inválida — falta o arquivo .sha256 ao lado".into());
    }
    let esperado = ler_hash_esperado(&std::fs::read_to_string(&sha).map_err(|e| e.to_string())?)?;
    if sha256(&novo)? != esperado {
        return Err("Atualização inválida — hash não confere".into());
    }
    Ok(())
}

/// Script que espera o PID sair, troca o `.exe` e abre a Central nova.
pub fn script_troca(pasta_exe: &Path, exe_nome: &str, pid: u32) -> String {
    let d = pasta_exe.display();
    format!(
        "@echo off\r\n\
         :espera\r\n\
         tasklist /FI \"PID eq {pid}\" | find \"{pid}\" >nul && (timeout /t 1 /nobreak >nul & goto espera)\r\n\
         move /Y \"{d}\\{NOVO}\" \"{d}\\{exe_nome}\" >nul || (timeout /t 2 /nobreak >nul & move /Y \"{d}\\{NOVO}\" \"{d}\\{exe_nome}\" >nul)\r\n\
         del \"{d}\\{NOVO}.sha256\" >nul 2>&1\r\n\
         start \"\" \"{d}\\{exe_nome}\"\r\n\
         del \"%~f0\"\r\n"
    )
}

/// Prepara a troca e devolve o caminho do `.cmd` (quem chama fecha a Central logo depois).
pub fn preparar() -> Result<PathBuf, String> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let pasta = exe.parent().ok_or("sem pasta do executável")?;
    conferir(pasta)?;
    let nome = exe.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_else(|| "Central.exe".into());
    let cmd = std::env::temp_dir().join(format!("central-atualizar-{}.cmd", std::process::id()));
    std::fs::write(&cmd, script_troca(pasta, &nome, std::process::id())).map_err(|e| format!("Não consegui preparar a atualização: {e}"))?;
    // So CREATE_NO_WINDOW (console invisivel). NAO usar DETACHED_PROCESS: sem console o `tasklist | find`
    // trava para sempre (visto no teste de 2026-11-25). Fora do Job Object, o script sobrevive a Central.
    Command::new("cmd.exe")
        .args(["/C", &cmd.to_string_lossy()])
        .stdin(std::process::Stdio::null())
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .creation_flags(crate::processos::SEM_JANELA)
        .spawn()
        .map_err(|e| format!("Não consegui preparar a atualização: {e}"))?;
    Ok(cmd)
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn hash_esperado_aceita_os_dois_formatos() {
        let h = "a".repeat(64);
        assert_eq!(ler_hash_esperado(&h).unwrap(), h);
        assert_eq!(ler_hash_esperado(&format!("{}  Central.novo.exe\n", h.to_uppercase())).unwrap(), h);
        assert!(ler_hash_esperado("123").unwrap_err().contains("malformado"));
    }

    #[test]
    fn confere_hash_de_verdade_com_certutil() {
        let p = std::env::temp_dir().join(format!("central-teste-upd-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&p);
        std::fs::create_dir_all(&p).unwrap();
        let (novo, sha) = arquivos(&p);
        std::fs::write(&novo, b"abc").unwrap();
        assert!(!pendente(&p));
        assert!(conferir(&p).unwrap_err().contains("falta o arquivo .sha256"));
        // SHA-256("abc")
        std::fs::write(&sha, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad").unwrap();
        assert!(pendente(&p));
        conferir(&p).unwrap();
        std::fs::write(&novo, b"abd").unwrap();
        assert_eq!(conferir(&p).unwrap_err(), "Atualização inválida — hash não confere");
    }

    #[test]
    fn script_espera_troca_e_abre() {
        let s = script_troca(Path::new("C:\\Central"), "Central.exe", 1234);
        assert!(s.contains("PID eq 1234"));
        assert!(s.contains("move /Y \"C:\\Central\\Central.novo.exe\" \"C:\\Central\\Central.exe\""));
        assert!(s.contains("start \"\" \"C:\\Central\\Central.exe\""));
    }
}
