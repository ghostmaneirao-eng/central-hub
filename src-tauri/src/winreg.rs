//! Registro do Windows pelo `reg.exe` (o original fazia assim: sem crate de registro).
//! Em modo de teste (`CENTRAL_TESTE=1`, o mesmo do motor) tudo vai para `HKCU\Software\CentralTeste`.

use std::os::windows::process::CommandExt;
use std::process::Command;

use crate::processos::SEM_JANELA;

pub fn em_teste() -> bool {
    std::env::var("CENTRAL_TESTE").as_deref() == Ok("1")
}

pub fn chave_desinstalar() -> &'static str {
    if em_teste() {
        r"HKCU\Software\CentralTeste\Uninstall\Central"
    } else {
        r"HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\Central"
    }
}

pub fn chave_classes() -> &'static str {
    if em_teste() {
        r"HKCU\Software\CentralTeste\Classes"
    } else {
        r"HKCU\Software\Classes"
    }
}

/// Saida de programas de console (reg, netstat, cmd): vem na pagina de codigo OEM (cp850 no Windows em
/// portugues), nao em UTF-8. Sem isto "Usuários" vira lixo.
pub fn oem_para_texto(bytes: &[u8]) -> String {
    use windows::Win32::Globalization::{MultiByteToWideChar, CP_OEMCP, MULTI_BYTE_TO_WIDE_CHAR_FLAGS};
    if bytes.is_empty() {
        return String::new();
    }
    unsafe {
        let n = MultiByteToWideChar(CP_OEMCP, MULTI_BYTE_TO_WIDE_CHAR_FLAGS(0), bytes, None);
        if n <= 0 {
            return String::from_utf8_lossy(bytes).into_owned();
        }
        let mut w = vec![0u16; n as usize];
        MultiByteToWideChar(CP_OEMCP, MULTI_BYTE_TO_WIDE_CHAR_FLAGS(0), bytes, Some(&mut w));
        String::from_utf16_lossy(&w)
    }
}

/// Le um valor (REG_SZ/REG_EXPAND_SZ/REG_DWORD) como texto.
pub fn ler(chave: &str, nome: &str) -> Option<String> {
    let mut c = Command::new("reg");
    c.args(["query", chave]);
    if nome.is_empty() {
        c.arg("/ve");
    } else {
        c.args(["/v", nome]);
    }
    let out = c.creation_flags(SEM_JANELA).output().ok()?;
    if !out.status.success() {
        return None;
    }
    let txt = oem_para_texto(&out.stdout);
    txt.lines().find_map(|l| {
        let l = l.trim();
        let (_, resto) = l.split_once("REG_")?;
        let (_, valor) = resto.split_once(char::is_whitespace)?;
        Some(valor.trim().to_string())
    })
}

pub fn gravar(chave: &str, nome: &str, tipo: &str, valor: &str) -> bool {
    let mut c = Command::new("reg");
    c.args(["add", chave]);
    if nome.is_empty() {
        c.arg("/ve");
    } else {
        c.args(["/v", nome]);
    }
    c.args(["/t", tipo, "/d", valor, "/f"]).creation_flags(SEM_JANELA).output().map(|o| o.status.success()).unwrap_or(false)
}

pub fn apagar_chave(chave: &str) -> bool {
    Command::new("reg").args(["delete", chave, "/f"]).creation_flags(SEM_JANELA).output().map(|o| o.status.success()).unwrap_or(false)
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn grava_le_e_apaga_numa_chave_de_teste() {
        let k = format!(r"HKCU\Software\CentralTeste\Unidade{}", std::process::id());
        assert!(gravar(&k, "Nome", "REG_SZ", "Valor com espaço"));
        assert!(gravar(&k, "", "REG_SZ", "padrão"));
        assert!(gravar(&k, "N", "REG_DWORD", "1"));
        assert_eq!(ler(&k, "Nome").as_deref(), Some("Valor com espaço"));
        assert_eq!(ler(&k, "").as_deref(), Some("padrão"));
        assert_eq!(ler(&k, "N").as_deref(), Some("0x1"));
        assert!(apagar_chave(&k));
        assert_eq!(ler(&k, "Nome"), None);
    }
}
