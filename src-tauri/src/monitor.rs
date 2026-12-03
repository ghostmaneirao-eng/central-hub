//! monitor: avisa a interface quando algo muda no disco.
//! - `central-changed`: mudou o registro (`projects.v8.json`), algum `central.json` (em `Apps\*` ou na raiz)
//!   ou a pasta `Entrada`. A interface relê a lista de apps.
//! - `update-ready`: apareceu `Central.novo.exe` + `.sha256` ao lado do `.exe`.
//!
//! Feito por varredura leve (assinatura de nomes + datas) a cada 1,5 s: robusto e sem crates extras.

use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};
use tauri::{AppHandle, Emitter, Runtime};

fn carimbo(p: &Path) -> Option<SystemTime> {
    std::fs::metadata(p).and_then(|m| m.modified()).ok()
}

/// Tudo que, se mudar, merece `central-changed`.
pub fn assinatura(registro: &Path, raiz: &Path) -> Vec<(PathBuf, Option<SystemTime>)> {
    let mut v = vec![(registro.to_path_buf(), carimbo(registro))];
    for base in [raiz.join("Apps"), raiz.to_path_buf()] {
        if let Ok(ler) = std::fs::read_dir(&base) {
            for e in ler.flatten().filter(|e| e.path().is_dir()) {
                let m = e.path().join("central.json");
                if m.is_file() {
                    let c = carimbo(&m);
                    v.push((m, c));
                }
            }
            if base != raiz {
                // a pasta Apps em si: app novo/removido muda a lista
                v.push((base.clone(), carimbo(&base)));
            }
        }
    }
    let entrada = raiz.join("Entrada");
    if let Ok(ler) = std::fs::read_dir(&entrada) {
        for e in ler.flatten().filter(|e| e.path().is_file()) {
            let c = carimbo(&e.path());
            v.push((e.path(), c));
        }
    }
    v.sort();
    v
}

/// so arquivos de codigo contam como "o app mudou" (logs, configs e dados mudam sozinhos com o app rodando).
const EXT_CODIGO: &[&str] = &["js", "mjs", "cjs", "ts", "py", "bat", "cmd", "ps1", "html", "css", "exe", "dll"];
const ARQS_CODIGO: &[&str] = &["package.json", "requirements.txt"];
/// Pastas que nunca entram (pesadas, geradas ou de dados).
const PASTAS_IGNORADAS: &[&str] = &["node_modules", ".venv", "venv", "__pycache__", ".git", "logs", "backup", "sons", "cache", ".webview", "models", "data", "dist", "target"];
const PROFUNDIDADE: usize = 3;

fn eh_codigo(p: &Path) -> bool {
    let nome = p.file_name().map(|n| n.to_string_lossy().to_lowercase()).unwrap_or_default();
    if ARQS_CODIGO.contains(&nome.as_str()) {
        return true;
    }
    p.extension().map(|e| EXT_CODIGO.contains(&e.to_string_lossy().to_lowercase().as_str())).unwrap_or(false)
}

fn juntar_codigo(pasta: &Path, nivel: usize, v: &mut Vec<(PathBuf, Option<SystemTime>)>) {
    let Ok(ler) = std::fs::read_dir(pasta) else { return };
    for e in ler.flatten() {
        let p = e.path();
        if p.is_dir() {
            let nome = e.file_name().to_string_lossy().to_lowercase();
            if nivel + 1 < PROFUNDIDADE && !PASTAS_IGNORADAS.contains(&nome.as_str()) && !nome.starts_with('.') {
                juntar_codigo(&p, nivel + 1, v);
            }
        } else if eh_codigo(&p) {
            v.push((p.clone(), carimbo(&p)));
        }
    }
}

/// Assinatura dos arquivos de codigo de um app (ate 3 niveis, sem pastas pesadas).
pub fn assinatura_codigo(pasta: &Path) -> Vec<(PathBuf, Option<SystemTime>)> {
    let mut v = Vec::new();
    juntar_codigo(pasta, 0, &mut v);
    v.sort();
    v
}

/// Pastas de app a vigiar: `Apps\*` e as `path` do registro (o usuario pode ter apps fora de `Apps`).
pub fn pastas_de_apps(registro: &Path, raiz: &Path) -> Vec<PathBuf> {
    let mut v: Vec<PathBuf> = std::fs::read_dir(raiz.join("Apps")).map(|l| l.flatten().map(|e| e.path()).filter(|p| p.is_dir()).collect()).unwrap_or_default();
    if let Ok(t) = std::fs::read_to_string(registro) {
        if let Ok(serde_json::Value::Array(lista)) = serde_json::from_str::<serde_json::Value>(t.trim_start_matches('\u{feff}')) {
            for p in lista.iter().filter_map(|a| a.get("path").and_then(|x| x.as_str())) {
                let p = PathBuf::from(p);
                if p.is_dir() && !v.iter().any(|x| x.as_os_str().eq_ignore_ascii_case(p.as_os_str())) {
                    v.push(p);
                }
            }
        }
    }
    v
}

#[derive(serde::Serialize, Clone)]
struct AppMudou {
    path: String,
}

pub fn vigiar<R: Runtime>(app: AppHandle<R>, registro: PathBuf, raiz: PathBuf, pasta_exe: PathBuf) {
    std::thread::spawn(move || {
        let mut antes = assinatura(&registro, &raiz);
        let mut atualizacao_avisada = false;
        let mut codigo: std::collections::HashMap<PathBuf, Vec<(PathBuf, Option<SystemTime>)>> =
            pastas_de_apps(&registro, &raiz).into_iter().map(|p| { let a = assinatura_codigo(&p); (p, a) }).collect();
        loop {
            std::thread::sleep(Duration::from_millis(1500));
            let agora = assinatura(&registro, &raiz);
            if agora != antes {
                let _ = app.emit("central-changed", ());
                antes = agora;
            }
            // codigo de algum app mudou -> a interface oferece reiniciar o app atualizado.
            for pasta in pastas_de_apps(&registro, &raiz) {
                let a = assinatura_codigo(&pasta);
                match codigo.get(&pasta) {
                    Some(velha) if *velha != a => {
                        let _ = app.emit("app-changed", AppMudou { path: pasta.to_string_lossy().into_owned() });
                    }
                    _ => {}
                }
                codigo.insert(pasta, a);
            }
            let pendente = crate::atualizacao::pendente(&pasta_exe);
            if pendente && !atualizacao_avisada {
                let _ = app.emit("update-ready", ());
            }
            atualizacao_avisada = pendente;
        }
    });
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn assinatura_muda_com_app_novo_manifesto_e_entrada() {
        let r = std::env::temp_dir().join(format!("central-teste-mon-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&r);
        std::fs::create_dir_all(r.join("Apps").join("A")).unwrap();
        let reg = r.join("projects.v8.json");
        std::fs::write(&reg, "[]").unwrap();
        let a0 = assinatura(&reg, &r);
        std::fs::write(r.join("Apps").join("A").join("central.json"), "{}").unwrap();
        let a1 = assinatura(&reg, &r);
        assert_ne!(a0, a1, "manifesto novo");
        std::fs::create_dir_all(r.join("Entrada")).unwrap();
        std::fs::write(r.join("Entrada").join("x.mrl"), "").unwrap();
        let a2 = assinatura(&reg, &r);
        assert_ne!(a1, a2, "pacote na Entrada");
        assert_eq!(a2, assinatura(&reg, &r), "sem mudanca, mesma assinatura");
    }

    #[test]
    fn codigo_do_app_muda_so_com_arquivo_de_codigo() {
        let r = std::env::temp_dir().join(format!("central-teste-cod-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&r);
        let app = r.join("Apps").join("Bot");
        std::fs::create_dir_all(app.join("src")).unwrap();
        std::fs::create_dir_all(app.join("node_modules").join("x")).unwrap();
        std::fs::write(app.join("src").join("bot.js"), "1").unwrap();
        let a0 = assinatura_codigo(&app);
        assert_eq!(a0.len(), 1);
        // log, config e node_modules nao contam
        std::fs::write(app.join("server.log"), "x").unwrap();
        std::fs::write(app.join("config.json"), "{}").unwrap();
        std::fs::write(app.join("node_modules").join("x").join("i.js"), "1").unwrap();
        assert_eq!(a0, assinatura_codigo(&app));
        // codigo novo conta
        std::fs::write(app.join("Iniciar.bat"), "@echo").unwrap();
        assert_ne!(a0, assinatura_codigo(&app));
        // o registro tambem traz pastas fora de Apps
        let fora = r.join("Fora");
        std::fs::create_dir_all(&fora).unwrap();
        let reg = r.join("projects.v8.json");
        std::fs::write(&reg, format!("[{{\"path\":{}}}]", serde_json::to_string(&fora.to_string_lossy()).unwrap())).unwrap();
        let pastas = pastas_de_apps(&reg, &r);
        assert!(pastas.contains(&app) && pastas.contains(&fora), "{pastas:?}");
        let _ = std::fs::remove_dir_all(&r);
    }
}
