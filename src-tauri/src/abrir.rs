//! Grupo `open_target`: abrir coisas fora da Central (o original chamava isto de `shell.rs`).
//!
//! - `run_action {path, command}` -> acoes com `window: true` no `central.json` (ex.: `Iniciar.bat` do bot):
//!   roda o comando **numa janela propria e visivel**, na pasta do app, fora do Job Object (e um programa
//!   do usuario, nao um processo de fundo da Central). Tambem chamado por paineis em iframe
//!   (`postMessage({central:"run", label})`).
//! - `open_folder {path}` -> abre no Explorer. "Não encontrei esse item." se nao existe.
//! - `open_steam {appId}` -> `steam://rungameid/<appId>`.
//! - `open_panel {id}` -> janela `panel-<id>` com o painel nativo (a interface mostra o painel pelo rotulo;
//!   so `limpeza` e `aewhisper` existem; senao "Painel desconhecido").
//! - `open_app_window {url, title?}`: a interface 1.8.11 **nunca chama**; versao minima e segura (so endereco
//!   local); comportamento original nao verificado.

use std::os::windows::process::CommandExt;
use std::path::Path;
use std::process::Command;
use tauri::{AppHandle, Runtime, WebviewUrl, WebviewWindowBuilder};

const NOVO_CONSOLE: u32 = 0x0000_0010; // CREATE_NEW_CONSOLE
const SEM_JANELA: u32 = crate::processos::SEM_JANELA;

pub fn run_action(path: &Path, command: &str) -> Result<(), String> {
    if !path.is_dir() {
        return Err(format!("Não encontrei a pasta do app: {}", path.display()));
    }
    if command.trim().is_empty() {
        return Err("Ação sem comando.".into());
    }
    Command::new("cmd.exe")
        .raw_arg(format!("/S /C \"{}\"", crate::processos::citar_programa(path, command)))
        .current_dir(path)
        .creation_flags(NOVO_CONSOLE)
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("Não consegui abrir: {e}"))
}

pub fn open_folder(path: &Path) -> Result<(), String> {
    if !path.exists() {
        return Err("Não encontrei esse item.".into());
    }
    let mut c = Command::new("explorer.exe");
    if path.is_file() {
        c.raw_arg(format!("/select,\"{}\"", path.display()));
    } else {
        c.arg(path);
    }
    c.spawn().map(|_| ()).map_err(|e| e.to_string())
}

/// So digitos: o id vai numa URL `steam://`.
pub fn validar_app_steam(app_id: &str) -> Result<&str, String> {
    let id = app_id.trim();
    if id.is_empty() || id.len() > 12 || !id.chars().all(|c| c.is_ascii_digit()) {
        return Err("Id de jogo da Steam inválido.".into());
    }
    Ok(id)
}

pub fn open_steam(app_id: &str) -> Result<(), String> {
    let id = validar_app_steam(app_id)?;
    Command::new("cmd.exe")
        .raw_arg(format!("/C start \"\" \"steam://rungameid/{id}\""))
        .creation_flags(SEM_JANELA)
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("Não consegui abrir a Steam: {e}"))
}

/// So endereco local (os apps da Central servem em 127.0.0.1/localhost).
pub fn url_local(url: &str) -> Result<tauri::Url, String> {
    let u: tauri::Url = url.parse().map_err(|_| "Esse endereço não é válido.".to_string())?;
    let local = matches!(u.host_str(), Some("127.0.0.1") | Some("localhost"));
    if !matches!(u.scheme(), "http" | "https") || !local {
        return Err("Só abro endereços locais (127.0.0.1 ou localhost).".into());
    }
    Ok(u)
}

pub fn open_app_window<R: Runtime>(app: &AppHandle<R>, url: &str, titulo: Option<&str>) -> Result<(), String> {
    let u = url_local(url)?;
    let rotulo = format!("app-{}", u.port().unwrap_or(80));
    WebviewWindowBuilder::new(app, rotulo, WebviewUrl::External(u))
        .title(titulo.unwrap_or("Central"))
        .inner_size(1100.0, 760.0)
        .additional_browser_args(crate::setup::ARGS_WEBVIEW)
        .initialization_script_for_all_frames(crate::setup::CURSOR_CENTRAL)
        .build()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

/// Paineis que a janela `panel-<id>` sabe mostrar (o bundle: `limpeza` e `aewhisper`).
const PAINEIS: &[&str] = &["limpeza", "aewhisper"];

pub fn painel_valido(id: &str) -> Result<(), String> {
    if PAINEIS.contains(&id) {
        Ok(())
    } else {
        Err("Painel desconhecido".into())
    }
}

/// Abre (ou traz para frente) a janela `panel-<id>` com o painel nativo do app.
pub fn open_panel<R: Runtime>(app: &AppHandle<R>, id: &str) -> Result<(), String> {
    use tauri::Manager;
    painel_valido(id)?;
    let rotulo = format!("panel-{id}");
    if let Some(w) = app.get_webview_window(&rotulo) {
        let _ = w.show();
        return w.set_focus().map_err(|e| e.to_string());
    }
    WebviewWindowBuilder::new(app, rotulo, WebviewUrl::App("index.html".into()))
        .title("Central")
        .inner_size(1000.0, 720.0)
        .additional_browser_args(crate::setup::ARGS_WEBVIEW)
        .initialization_script_for_all_frames(crate::setup::CURSOR_CENTRAL)
        .build()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

/// Cria a janela `notch` escondida (na abertura da Central): assim ao fechar no X ela ja esta
/// carregada e aparece sem piscar. Faixa sem borda, transparente, sempre por cima, no topo do monitor.
pub fn preparar_notch<R: Runtime>(app: &AppHandle<R>) -> Result<(), String> {
    use tauri::Manager;
    if app.get_webview_window("notch").is_some() {
        return Ok(());
    }
    let (x, y, larg) = match app.get_webview_window("main").and_then(|w| w.current_monitor().ok().flatten()) {
        Some(m) => {
            let f = m.scale_factor();
            let pos = m.position().to_logical::<f64>(f);
            let tam = m.size().to_logical::<f64>(f);
            (pos.x, pos.y, tam.width)
        }
        None => (0.0, 0.0, 1920.0),
    };
    // tamanho fixo: a barra anima dentro da janela transparente; a interface deixa o mouse atravessar
    // tudo fora da barra (set_ignore_cursor_events), entao a janela nunca muda de tamanho
    let (w, h) = (700.0, 320.0);
    WebviewWindowBuilder::new(app, "notch", WebviewUrl::App("index.html".into()))
        .title("Central")
        .inner_size(w, h)
        .position(x + (larg - w) / 2.0, y)
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .resizable(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .focused(false)
        .visible(false)
        .additional_browser_args(crate::setup::ARGS_WEBVIEW)
        .build()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

/// Modo notch: esconde a Central e mostra a barra (a interface ja fez a animacao de subir).
pub fn open_notch<R: Runtime>(app: &AppHandle<R>) -> Result<(), String> {
    use tauri::{Emitter, Manager};
    preparar_notch(app)?;
    if let Some(p) = app.get_webview_window("main") {
        let _ = p.hide();
    }
    if let Some(n) = app.get_webview_window("notch") {
        let _ = n.show();
        let _ = app.emit_to("notch", "notch-mostrar", ());
    }
    Ok(())
}

/// Sai do modo notch: fecha a faixa e devolve a janela principal.
pub fn close_notch<R: Runtime>(app: &AppHandle<R>) {
    crate::casca::mostrar_principal(app);
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn steam_aceita_so_digitos() {
        assert_eq!(validar_app_steam(" 730 ").unwrap(), "730");
        assert!(validar_app_steam("730&calc").is_err());
        assert!(validar_app_steam("").is_err());
    }

    #[test]
    fn janela_de_app_so_local() {
        assert!(url_local("http://127.0.0.1:5000/").is_ok());
        assert!(url_local("http://localhost:3000/x").is_ok());
        assert!(url_local("https://exemplo.com").is_err());
        assert!(url_local("file:///C:/x").is_err());
        assert!(url_local("nada").is_err());
    }

    #[test]
    fn pasta_inexistente_da_erro_do_original() {
        assert_eq!(open_folder(Path::new("C:\\nao-existe-xyz")).unwrap_err(), "Não encontrei esse item.");
        assert!(run_action(Path::new("C:\\nao-existe-xyz"), "x").is_err());
    }

    #[test]
    fn run_action_roda_na_pasta_do_app_com_aspas_e_espacos() {
        let r = std::env::temp_dir().join(format!("central teste acao {}", std::process::id()));
        let _ = std::fs::remove_dir_all(&r);
        std::fs::create_dir_all(&r).unwrap();
        run_action(&r, "echo ok> \"marca da acao.txt\"").unwrap();
        let marca = r.join("marca da acao.txt");
        let fim = std::time::Instant::now() + std::time::Duration::from_secs(10);
        while !marca.exists() && std::time::Instant::now() < fim {
            std::thread::sleep(std::time::Duration::from_millis(100));
        }
        assert!(marca.exists(), "o comando nao rodou na pasta do app");
    }

    #[test]
    fn painel_desconhecido() {
        assert!(painel_valido("limpeza").is_ok() && painel_valido("aewhisper").is_ok());
        assert!(painel_valido("x").unwrap_err().starts_with("Painel desconhecido"));
    }
}

