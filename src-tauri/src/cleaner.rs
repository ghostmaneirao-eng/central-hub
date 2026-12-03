//! Limpeza do PC.
//!
//! - `clean_catalog` -> `[{id, label, group, note, admin, default}]`.
//! - `clean_scan_one {id}` -> `{id, size, files, found}`.
//! - `clean_run_one {id}` -> `{id, freed, files, kept}` (`kept` = arquivos em uso que ficaram).
//! - `disk_free` -> `{drive, free, total}` do disco do Windows.
//!
//! Pastas: apaga o **conteudo**, nunca a pasta em si. Caminhos aceitam `%VAR%` e `*`.
//! Itens `admin` precisam de administrador (feito pela tarefa `Central-Admin`, ver `admin.rs`).
//! `default` (vem marcado): nao aparece nas strings; escolhido aqui (nao verificado).

use serde::Serialize;
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::Command;

use crate::processos::SEM_JANELA;

#[derive(Serialize, Debug, Clone)]
pub struct Entrada {
    pub id: &'static str,
    pub label: &'static str,
    pub group: &'static str,
    pub note: &'static str,
    pub admin: bool,
    pub default: bool,
    #[serde(skip)]
    pub caminhos: &'static [&'static str],
    #[serde(skip)]
    pub excluir: &'static [&'static str],
}

const fn e(
    id: &'static str,
    label: &'static str,
    group: &'static str,
    note: &'static str,
    admin: bool,
    default: bool,
    caminhos: &'static [&'static str],
) -> Entrada {
    Entrada { id, label, group, note, admin, default, caminhos, excluir: &[] }
}

// Os 22 itens e textos copiados do Central.exe 1.8.11. Os caminhos sao fixos (nunca vem de quem chama).
pub static CATALOGO: &[Entrada] = &[
    Entrada {
        excluir: &["Adobe", "claude"],
        ..e("temp_user", "Temporários do usuário", "Windows", "Arquivos temporários de apps. Não mexe na pasta do Adobe nem na do Claude.", false, true, &["%TEMP%", "%LOCALAPPDATA%\\Temp"])
    },
    e("temp_adobe", "Temporários do Adobe", "Windows", "Cache temporário do Premiere e do After Effects. Feche os apps da Adobe antes; projetos abertos podem perder pré-visualizações.", false, false, &["%TEMP%\\Adobe"]),
    e("temp_win", "Temporários do Windows", "Windows", "Pasta Temp do sistema.", true, true, &["%windir%\\Temp"]),
    e("thumbs", "Miniaturas e ícones", "Windows", "O Explorer recria sozinho.", false, true, &["%LOCALAPPDATA%\\Microsoft\\Windows\\Explorer\\thumbcache_*.db", "%LOCALAPPDATA%\\Microsoft\\Windows\\Explorer\\iconcache_*.db"]),
    e("wer", "Relatórios de erro", "Windows", "Relatórios de travamento já enviados ou pendentes.", true, true, &["%ProgramData%\\Microsoft\\Windows\\WER\\ReportQueue", "%ProgramData%\\Microsoft\\Windows\\WER\\ReportArchive", "%ProgramData%\\Microsoft\\Windows\\WER\\Temp", "%LOCALAPPDATA%\\Microsoft\\Windows\\WER"]),
    e("dumps", "Despejos de memória", "Windows", "MEMORY.DMP e minidumps de travamentos antigos.", true, true, &["%windir%\\MEMORY.DMP", "%windir%\\Minidump", "%windir%\\LiveKernelReports", "%LOCALAPPDATA%\\CrashDumps"]),
    e("winlogs", "Logs do Windows", "Windows", "CBS, DISM e Panther.", true, true, &["%windir%\\Logs\\CBS\\*.log", "%windir%\\Logs\\CBS\\*.cab", "%windir%\\Logs\\DISM\\*.log", "%windir%\\Panther\\*.log"]),
    e("inet", "Cache do Office e da internet", "Windows", "INetCache e OfficeFileCache.", false, true, &["%LOCALAPPDATA%\\Microsoft\\Office\\16.0\\OfficeFileCache", "%LOCALAPPDATA%\\Microsoft\\Windows\\INetCache"]),
    e("prefetch", "Prefetch", "Windows", "Acelera a abertura de apps; apagar deixa a próxima abertura um pouco mais lenta.", true, false, &["%windir%\\Prefetch"]),
    e("shaders", "Cache de shaders (jogos)", "Windows", "DirectX, NVIDIA e AMD. Os jogos recompilam na próxima vez e podem engasgar no início.", false, false, &["%LOCALAPPDATA%\\D3DSCache", "%LOCALAPPDATA%\\NVIDIA\\DXCache", "%LOCALAPPDATA%\\NVIDIA\\GLCache", "%LOCALAPPDATA%\\AMD\\DxCache", "%LOCALAPPDATA%\\AMD\\GLCache"]),
    e("chrome", "Google Chrome", "Navegadores", "Só cache; cookies, senhas e histórico ficam.", false, true, &[
        "%LOCALAPPDATA%\\Google\\Chrome\\User Data\\*\\Cache", "%LOCALAPPDATA%\\Google\\Chrome\\User Data\\*\\Code Cache", "%LOCALAPPDATA%\\Google\\Chrome\\User Data\\*\\GPUCache",
        "%LOCALAPPDATA%\\Google\\Chrome\\User Data\\*\\Service Worker\\CacheStorage", "%LOCALAPPDATA%\\Google\\Chrome\\User Data\\ShaderCache", "%LOCALAPPDATA%\\Google\\Chrome\\User Data\\GrShaderCache",
    ]),
    e("edge", "Microsoft Edge", "Navegadores", "Só cache.", false, true, &[
        "%LOCALAPPDATA%\\Microsoft\\Edge\\User Data\\*\\Cache", "%LOCALAPPDATA%\\Microsoft\\Edge\\User Data\\*\\Code Cache", "%LOCALAPPDATA%\\Microsoft\\Edge\\User Data\\*\\GPUCache",
        "%LOCALAPPDATA%\\Microsoft\\Edge\\User Data\\*\\Service Worker\\CacheStorage", "%LOCALAPPDATA%\\Microsoft\\Edge\\User Data\\ShaderCache", "%LOCALAPPDATA%\\Microsoft\\Edge\\User Data\\GrShaderCache",
    ]),
    e("firefox", "Mozilla Firefox", "Navegadores", "Só cache.", false, true, &["%LOCALAPPDATA%\\Mozilla\\Firefox\\Profiles\\*\\cache2", "%LOCALAPPDATA%\\Mozilla\\Firefox\\Profiles\\*\\startupCache"]),
    e("brave", "Brave", "Navegadores", "Só cache (o perfil do Brave usado pelo Claude fica intacto).", false, true, &[
        "%LOCALAPPDATA%\\BraveSoftware\\Brave-Browser\\User Data\\*\\Cache", "%LOCALAPPDATA%\\BraveSoftware\\Brave-Browser\\User Data\\*\\Code Cache", "%LOCALAPPDATA%\\BraveSoftware\\Brave-Browser\\User Data\\*\\GPUCache",
    ]),
    e("opera", "Opera", "Navegadores", "Só cache.", false, true, &["%LOCALAPPDATA%\\Opera Software\\Opera Stable\\Cache", "%APPDATA%\\Opera Software\\Opera Stable\\Cache"]),
    e("discord", "Discord", "Apps", "Cache de imagens e vídeos.", false, true, &["%APPDATA%\\discord\\Cache", "%APPDATA%\\discord\\Code Cache", "%APPDATA%\\discord\\GPUCache"]),
    e("teams", "Microsoft Teams", "Apps", "Cache temporário.", false, true, &["%APPDATA%\\Microsoft\\Teams\\Cache", "%APPDATA%\\Microsoft\\Teams\\Code Cache", "%APPDATA%\\Microsoft\\Teams\\GPUCache", "%APPDATA%\\Microsoft\\Teams\\tmp"]),
    e("spotify", "Spotify", "Apps", "Músicas em cache; baixa de novo se tocar offline.", false, false, &["%LOCALAPPDATA%\\Spotify\\Storage", "%LOCALAPPDATA%\\Spotify\\Data"]),
    e("steam", "Steam", "Apps", "Cache web, logs e dumps (não toca nos jogos).", false, true, &["%LOCALAPPDATA%\\Steam\\htmlcache", "%ProgramFiles(x86)%\\Steam\\logs", "%ProgramFiles(x86)%\\Steam\\dumps"]),
    e("wu", "Cache do Windows Update", "Atualizações", "Downloads de atualizações já instaladas.", true, true, &["%windir%\\SoftwareDistribution\\Download"]),
    e("delivery", "Otimização de entrega", "Atualizações", "Cache de entrega do Windows Update.", true, true, &[
        "%ProgramData%\\Microsoft\\Windows\\DeliveryOptimization\\Cache",
        "%windir%\\ServiceProfiles\\NetworkService\\AppData\\Local\\Microsoft\\Windows\\DeliveryOptimization\\Cache",
    ]),
    e("recycle", "Lixeira", "Lixeira", "Esvazia a Lixeira de todos os discos. Não dá para recuperar depois...", false, false, &[]),
];

pub fn achar(id: &str) -> Result<&'static Entrada, String> {
    CATALOGO.iter().find(|x| x.id == id).ok_or_else(|| format!("Item de limpeza desconhecido: {id}"))
}

/// Caminhos reais (variaveis expandidas, `*` resolvido, sem repetir: %TEMP% e %LOCALAPPDATA%\Temp sao o mesmo).
pub fn resolver(item: &Entrada) -> Vec<PathBuf> {
    let mut out: Vec<PathBuf> = Vec::new();
    for c in item.caminhos {
        let exp = crate::projeto::expandir(c);
        if exp.contains('%') {
            continue; // variavel que nao existe neste PC
        }
        let alvos: Vec<PathBuf> = if exp.contains('*') {
            glob::glob_with(&exp, glob::MatchOptions { case_sensitive: false, ..Default::default() }).map(|g| g.flatten().collect()).unwrap_or_default()
        } else {
            vec![PathBuf::from(exp)]
        };
        for a in alvos {
            let canon = std::fs::canonicalize(&a).unwrap_or(a.clone());
            if !out.iter().any(|x| std::fs::canonicalize(x).unwrap_or(x.clone()) == canon) {
                out.push(a);
            }
        }
    }
    out
}

/// O que dentro de uma pasta pode ir (respeita `excluir` no primeiro nivel).
fn filhos(pasta: &Path, excluir: &[&str]) -> Vec<PathBuf> {
    std::fs::read_dir(pasta)
        .map(|l| {
            l.flatten()
                .filter(|e| !excluir.iter().any(|x| e.file_name().to_string_lossy().eq_ignore_ascii_case(x)))
                .map(|e| e.path())
                .collect()
        })
        .unwrap_or_default()
}

fn contar(p: &Path) -> (u64, u64) {
    let Ok(meta) = std::fs::symlink_metadata(p) else { return (0, 0) };
    if meta.is_file() {
        return (meta.len(), 1);
    }
    let (mut tam, mut n) = (0u64, 0u64);
    let mut pilha = vec![p.to_path_buf()];
    while let Some(d) = pilha.pop() {
        let Ok(ler) = std::fs::read_dir(&d) else { continue };
        for e in ler.flatten() {
            let Ok(m) = std::fs::symlink_metadata(e.path()) else { continue };
            if m.file_type().is_symlink() {
                continue;
            }
            if m.is_dir() {
                pilha.push(e.path());
            } else {
                tam += m.len();
                n += 1;
            }
        }
    }
    (tam, n)
}

#[derive(Serialize, Debug, Clone, PartialEq)]
pub struct Varredura {
    pub id: String,
    pub size: u64,
    pub files: u64,
    pub found: bool,
}

#[derive(Serialize, Debug, Clone, PartialEq)]
pub struct Limpeza {
    pub id: String,
    pub freed: u64,
    pub files: u64,
    pub kept: u64,
}

fn powershell(cmd: &str) -> Option<String> {
    let out = Command::new("powershell").args(["-NoProfile", "-Command", cmd]).creation_flags(SEM_JANELA).output().ok()?;
    Some(String::from_utf8_lossy(&out.stdout).into_owned())
}

const LIXEIRA_TAMANHO: &str = "$ns=(New-Object -ComObject Shell.Application).NameSpace(0xA); $s=0; $c=0; foreach($i in $ns.Items()){ $c++; $s+=[int64]$i.ExtendedProperty('Size') }; \"$s $c\"";

pub fn escanear(id: &str) -> Result<Varredura, String> {
    let item = achar(id)?;
    if item.id == "recycle" {
        let t = powershell(LIXEIRA_TAMANHO).unwrap_or_default();
        let mut p = t.split_whitespace().map(|x| x.parse::<u64>().unwrap_or(0));
        let (size, files) = (p.next().unwrap_or(0), p.next().unwrap_or(0));
        return Ok(Varredura { id: id.into(), size, files, found: true });
    }
    let (mut size, mut files, mut found) = (0, 0, false);
    for c in resolver(item) {
        if !c.exists() {
            continue;
        }
        found = true;
        let partes = if c.is_dir() { filhos(&c, item.excluir) } else { vec![c] };
        for p in partes {
            let (t, n) = contar(&p);
            size += t;
            files += n;
        }
    }
    Ok(Varredura { id: id.into(), size, files, found })
}

/// Apaga o que der; arquivo em uso fica (conta em `kept`). Nunca apaga a pasta-alvo em si.
fn apagar(p: &Path, freed: &mut u64, files: &mut u64, kept: &mut u64) {
    let Ok(meta) = std::fs::symlink_metadata(p) else { return };
    if meta.file_type().is_symlink() {
        let _ = std::fs::remove_file(p).or_else(|_| std::fs::remove_dir(p));
        return;
    }
    if meta.is_file() {
        if std::fs::remove_file(p).is_ok() {
            *freed += meta.len();
            *files += 1;
        } else {
            *kept += 1;
        }
        return;
    }
    if let Ok(ler) = std::fs::read_dir(p) {
        for e in ler.flatten() {
            apagar(&e.path(), freed, files, kept);
        }
    }
    let _ = std::fs::remove_dir(p); // so sai se ficou vazia
}

pub fn limpar(id: &str) -> Result<Limpeza, String> {
    let item = achar(id)?;
    if item.id == "recycle" {
        let antes = escanear(id)?;
        powershell("Clear-RecycleBin -Force -ErrorAction SilentlyContinue");
        let depois = escanear(id)?;
        return Ok(Limpeza { id: id.into(), freed: antes.size.saturating_sub(depois.size), files: antes.files.saturating_sub(depois.files), kept: depois.files });
    }
    let (mut freed, mut files, mut kept) = (0, 0, 0);
    for c in resolver(item) {
        if c.is_dir() {
            for f in filhos(&c, item.excluir) {
                apagar(&f, &mut freed, &mut files, &mut kept);
            }
        } else if c.is_file() {
            apagar(&c, &mut freed, &mut files, &mut kept);
        }
    }
    Ok(Limpeza { id: id.into(), freed, files, kept })
}

#[derive(Serialize, Debug)]
pub struct Disco {
    pub drive: String,
    pub free: u64,
    pub total: u64,
}

pub fn disk_free() -> Result<Disco, String> {
    let drive = std::env::var("SystemDrive").unwrap_or_else(|_| "C:".into());
    let raiz: Vec<u16> = format!("{drive}\\").encode_utf16().chain(std::iter::once(0)).collect();
    let (mut livre, mut total) = (0u64, 0u64);
    unsafe {
        windows::Win32::Storage::FileSystem::GetDiskFreeSpaceExW(windows::core::PCWSTR(raiz.as_ptr()), Some(&mut livre), Some(&mut total), None)
            .map_err(|e| e.to_string())?;
    }
    Ok(Disco { drive, free: livre, total })
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn catalogo_igual_ao_original() {
        assert_eq!(CATALOGO.len(), 22);
        let mut ids: Vec<&str> = CATALOGO.iter().map(|x| x.id).collect();
        ids.sort_unstable();
        ids.dedup();
        assert_eq!(ids.len(), 22, "id repetido");
        assert!(achar("temp_user").unwrap().excluir.contains(&"claude"));
        assert!(achar("wu").unwrap().admin && !achar("chrome").unwrap().admin);
        assert!(!achar("recycle").unwrap().default, "Lixeira nunca vem marcada");
        assert!(achar("nao-existe").is_err());
        let v = serde_json::to_value(achar("edge").unwrap()).unwrap();
        assert_eq!(v["label"], "Microsoft Edge");
        assert!(v.get("caminhos").is_none());
    }

    #[test]
    fn resolve_curinga_e_nao_repete_temp() {
        let r = resolver(achar("temp_user").unwrap());
        assert!(r.len() <= 2);
        let canon: Vec<_> = r.iter().map(|p| std::fs::canonicalize(p).unwrap_or(p.clone())).collect();
        let mut u = canon.clone();
        u.dedup();
        assert_eq!(u.len(), canon.len());
    }

    #[test]
    fn limpa_conteudo_respeita_excluir_e_mantem_a_pasta() {
        let base = std::env::temp_dir().join(format!("central-teste-limpeza-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&base);
        std::fs::create_dir_all(base.join("Adobe")).unwrap();
        std::fs::create_dir_all(base.join("lixo").join("sub")).unwrap();
        std::fs::write(base.join("Adobe").join("fica.tmp"), "x").unwrap();
        std::fs::write(base.join("lixo").join("sub").join("vai.tmp"), vec![0u8; 40]).unwrap();
        std::fs::write(base.join("solto.tmp"), vec![0u8; 2]).unwrap();
        let (mut freed, mut files, mut kept) = (0, 0, 0);
        for f in filhos(&base, &["Adobe"]) {
            apagar(&f, &mut freed, &mut files, &mut kept);
        }
        assert_eq!((freed, files, kept), (42, 2, 0));
        assert!(base.is_dir() && base.join("Adobe").join("fica.tmp").is_file());
        assert!(!base.join("lixo").exists());
    }

    #[test]
    fn disco_tem_tamanho() {
        let d = disk_free().unwrap();
        assert!(d.total > d.free && d.free > 0);
    }

    #[test]
    fn escaneia_item_real_sem_apagar() {
        let v = escanear("thumbs").unwrap();
        assert_eq!(v.id, "thumbs");
    }
}
