//! registro dos apps e raiz da Central.
//!
//! Contrato (interface original):
//! - comando `load_projects()` -> texto do `projects.v8.json` (a interface faz o `JSON.parse`) ou `null`.
//! - comando `save_projects({json})` -> grava o texto.
//! - comando `scan_apps({root})` -> `[{path, manifest}]` das subpastas; `manifest` = texto do `central.json` ou `null`.
//! - acao `central.app_root` -> pasta raiz (onde ficam `Apps\`, `Engine\`, `Entrada\`, `Logs\`).
//! - acao `project.detect_project {path}` -> `{name, kind, actions}` de uma pasta sem `central.json`.

use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager, Runtime};

const ARQ_REGISTRO: &str = "projects.v8.json";
/// Acima disso a pasta "provavelmente nao e um app". Valor exato nao verificado.
const MAX_ITENS_APP: usize = 4000;

/// Pasta dos dados da Central. Release: `%APPDATA%\app.central.hub`.
/// Debug: `<projeto>\.dados-dev`, para o desenvolvimento nunca gravar no registro real.
pub fn pasta_dados<R: Runtime>(app: &AppHandle<R>) -> Result<PathBuf, String> {
    if let Ok(p) = std::env::var("CENTRAL_DATA_DIR") {
        // mesmo nome de variavel
        return Ok(PathBuf::from(p));
    }
    if let Some(d) = dados_locais() {
        return Ok(d);
    }
    if cfg!(debug_assertions) {
        return Ok(PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("..").join(".dados-dev"));
    }
    app.path().app_config_dir().map_err(|e| e.to_string())
}

/// Central local (sem instalar, rodando da pasta do codigo-fonte): um arquivo `central.local` ao lado do
/// `.exe` faz os dados ficarem em `<pasta do exe>\.dados-local`, separados da Central instalada.
pub const MARCA_LOCAL: &str = "central.local";

fn dados_locais() -> Option<PathBuf> {
    let pasta = std::env::current_exe().ok()?.parent()?.to_path_buf();
    pasta.join(MARCA_LOCAL).is_file().then(|| pasta.join(".dados-local"))
}

/// Raiz da Central: `CENTRAL_ROOT`, senao a pasta do `.exe`. Rodando de dentro de `src-tauri\target`
/// (desenvolvimento), sobe ate achar uma pasta com `Apps\`.
pub fn raiz() -> Result<PathBuf, String> {
    if let Ok(p) = std::env::var("CENTRAL_ROOT") {
        return Ok(PathBuf::from(p));
    }
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let pasta = exe.parent().ok_or("sem pasta do executável")?.to_path_buf();
    if pasta.components().any(|c| c.as_os_str().eq_ignore_ascii_case("src-tauri")) {
        for anc in pasta.ancestors() {
            if anc.join("Apps").is_dir() {
                return Ok(anc.to_path_buf());
            }
        }
    }
    Ok(pasta)
}

fn gravar_atomico(arq: &Path, texto: &str) -> Result<(), String> {
    if let Some(p) = arq.parent() {
        fs::create_dir_all(p).map_err(|e| e.to_string())?;
    }
    let tmp = arq.with_extension("json.tmp");
    fs::write(&tmp, texto).map_err(|e| e.to_string())?;
    fs::rename(&tmp, arq).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn load_projects<R: Runtime>(app: AppHandle<R>) -> Result<Option<String>, String> {
    let arq = pasta_dados(&app)?.join(ARQ_REGISTRO);
    match fs::read_to_string(&arq) {
        Ok(t) => Ok(Some(t.trim_start_matches('\u{feff}').to_string())),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
pub fn save_projects<R: Runtime>(app: AppHandle<R>, json: String) -> Result<(), String> {
    serde_json::from_str::<serde_json::Value>(&json).map_err(|e| format!("Registro inválido: {e}"))?;
    gravar_atomico(&pasta_dados(&app)?.join(ARQ_REGISTRO), &json)
}

/// Acao `central.app_root`.
pub fn app_root() -> Result<String, String> {
    Ok(raiz()?.to_string_lossy().into_owned())
}

#[derive(Serialize, Debug, PartialEq)]
pub struct AppAchado {
    pub path: String,
    pub manifest: Option<String>,
}

pub fn varrer(root: &Path) -> Vec<AppAchado> {
    let mut out = Vec::new();
    let Ok(ler) = fs::read_dir(root) else { return out };
    for e in ler.flatten() {
        let p = e.path();
        if !p.is_dir() {
            continue;
        }
        let nome = e.file_name().to_string_lossy().to_string();
        if nome.starts_with('.') || nome.starts_with('_') {
            continue; // .git, _arquivo, _recuperado...
        }
        let manifest = fs::read_to_string(p.join("central.json")).ok().map(|t| t.trim_start_matches('\u{feff}').to_string());
        out.push(AppAchado { path: p.to_string_lossy().into_owned(), manifest });
    }
    out.sort_by_key(|a| a.path.to_lowercase());
    out
}

#[tauri::command]
pub fn scan_apps(root: String) -> Vec<AppAchado> {
    varrer(Path::new(&root))
}

#[derive(Serialize, Debug, PartialEq)]
pub struct Acao {
    pub label: String,
    pub command: String,
}

#[derive(Serialize, Debug, PartialEq)]
pub struct Detectado {
    pub name: String,
    pub kind: String,
    pub actions: Vec<Acao>,
}

/// Detecta como rodar uma pasta sem `central.json` (nao verificado contra o original: so as pistas do `.exe`).
pub fn detectar(path: &Path) -> Result<Detectado, String> {
    if !path.is_dir() {
        return Err(format!("Não encontrei a pasta do app: {}", path.display()));
    }
    let nome = path.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
    let itens = fs::read_dir(path).map_err(|e| e.to_string())?.flatten().filter(|e| e.file_name() != ".git").count();
    if itens > MAX_ITENS_APP {
        return Err(format!("A pasta tem mais de {MAX_ITENS_APP} itens: provavelmente não é um app."));
    }
    let mut actions = Vec::new();
    let mut kind = String::new();
    if let Ok(t) = fs::read_to_string(path.join("package.json")) {
        kind = "node".into();
        if let Ok(v) = serde_json::from_str::<serde_json::Value>(&t) {
            for s in ["dev", "start"] {
                if v["scripts"][s].is_string() {
                    let command = if s == "start" { "npm start".to_string() } else { format!("npm run {s}") };
                    actions.push(Acao { label: "Rodar".into(), command });
                    break;
                }
            }
        }
    }
    let mut bats: Vec<String> = fs::read_dir(path)
        .map_err(|e| e.to_string())?
        .flatten()
        .map(|e| e.file_name().to_string_lossy().to_string())
        .filter(|n| {
            let l = n.to_lowercase();
            (l.ends_with(".bat") || l.ends_with(".cmd")) && !l.contains("desinstal") && !l.contains("uninstall")
        })
        .collect();
    bats.sort();
    for b in bats {
        if kind.is_empty() {
            kind = "script".into();
        }
        let label = Path::new(&b).file_stem().map(|s| s.to_string_lossy().to_string()).unwrap_or(b.clone());
        actions.push(Acao { label, command: b });
    }
    if actions.is_empty() {
        return Err(format!("\"{nome}\" não parece um app."));
    }
    Ok(Detectado { name: nome, kind, actions })
}

/// Acao `project.detect_project`.
pub fn detect_project(path: String) -> Result<Detectado, String> {
    detectar(Path::new(&path))
}

#[cfg(test)]
mod testes {
    use super::*;

    fn pasta_temp(nome: &str) -> PathBuf {
        let p = std::env::temp_dir().join(format!("central-teste-{nome}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&p);
        fs::create_dir_all(&p).unwrap();
        p
    }

    #[test]
    fn varre_subpastas_com_e_sem_manifesto() {
        let r = pasta_temp("varrer");
        fs::create_dir_all(r.join("B App")).unwrap();
        fs::write(r.join("B App").join("central.json"), "\u{feff}{\"id\":\"b\"}").unwrap();
        fs::create_dir_all(r.join("a-sem")).unwrap();
        fs::create_dir_all(r.join("_arquivo")).unwrap();
        fs::write(r.join("solto.txt"), "x").unwrap();
        let v = varrer(&r);
        assert_eq!(v.len(), 2);
        assert!(v[0].path.ends_with("a-sem") && v[0].manifest.is_none());
        assert_eq!(v[1].manifest.as_deref(), Some("{\"id\":\"b\"}"));
    }

    #[test]
    fn detecta_node_e_bat_e_ignora_desinstalador() {
        let r = pasta_temp("detectar");
        fs::write(r.join("package.json"), r#"{"scripts":{"start":"node x"}}"#).unwrap();
        fs::write(r.join("Iniciar.bat"), "").unwrap();
        fs::write(r.join("Desinstalar.bat"), "").unwrap();
        let d = detectar(&r).unwrap();
        assert_eq!(d.kind, "node");
        assert_eq!(d.actions.len(), 2);
        assert_eq!(d.actions[0].command, "npm start");
        assert_eq!(d.actions[1].command, "Iniciar.bat");
    }

    #[test]
    fn pasta_vazia_nao_parece_app() {
        let r = pasta_temp("vazia");
        assert!(detectar(&r).unwrap_err().contains("não parece um app"));
    }
}
