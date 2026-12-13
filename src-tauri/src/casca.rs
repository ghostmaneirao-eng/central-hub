//! E2A — a casca da Central: bandeja, fechar com apps rodando, notificacao de app que parou, WebView2.
//!
//! - Bandeja: dica "Central — N apps ativos", menu "Abrir Central" / "Encerrar tudo e sair",
//!   clique abre a janela.
//! - Fechar a janela com apps rodando (`set_keep_alive`) so esconde: a Central segue na bandeja com os apps.
//!   Sem apps rodando, fecha de verdade.
//! - Notificacao "<app> parou de rodar" quando um app cai sozinho (codigo != 0, nao parado pela Central).
//! - WebView2 garantido antes de abrir qualquer janela (ADR-003), com os textos.

use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, Runtime, WindowEvent};

pub const ID_BANDEJA: &str = "central";

pub fn dica(n: usize) -> String {
    match n {
        0 => "Central — 0 apps ativos".into(),
        1 => "Central — 1 app ativo".into(),
        n => format!("Central — {n} apps ativos"),
    }
}

pub fn mostrar_principal<R: Runtime>(app: &AppHandle<R>) {
    // a barra so se esconde: fica carregada para a proxima vez
    if let Some(n) = app.get_webview_window("notch") {
        let _ = n.hide();
    }
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

pub fn criar_bandeja<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<()> {
    let abrir = MenuItem::with_id(app, "abrir", "Abrir Central", true, None::<&str>)?;
    let sair = MenuItem::with_id(app, "sair", "Encerrar tudo e sair", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&abrir, &sair])?;
    let mut b = TrayIconBuilder::with_id(ID_BANDEJA).tooltip(dica(0)).menu(&menu).show_menu_on_left_click(false);
    if let Some(icone) = app.default_window_icon() {
        b = b.icon(icone.clone());
    }
    b.on_menu_event(|app, ev| match ev.id().as_ref() {
        "abrir" => mostrar_principal(app),
        "sair" => app.exit(0), // o Job Object fecha os apps junto
        _ => {}
    })
    .on_tray_icon_event(|tray, ev| {
        if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = ev {
            mostrar_principal(tray.app_handle());
        }
    })
    .build(app)?;
    Ok(())
}

pub fn atualizar_dica<R: Runtime>(app: &AppHandle<R>, ativos: usize) {
    if let Some(t) = app.tray_by_id(ID_BANDEJA) {
        let _ = t.set_tooltip(Some(dica(ativos)));
    }
}

/// Fechar a janela principal com apps rodando so esconde.
pub fn ao_evento_da_janela<R: Runtime>(janela: &tauri::Window<R>, ev: &WindowEvent) {
    if janela.label() != "main" {
        return;
    }
    if let WindowEvent::CloseRequested { api, .. } = ev {
        // o X nao encerra: esconde a Central, mostra a barra do topo e segue na bandeja.
        // Encerrar de verdade e pelo menu da bandeja ("Encerrar tudo e sair").
        // a interface anima a janela subindo e depois chama `open_notch`
        api.prevent_close();
        use tauri::Emitter;
        let _ = janela.emit_to("main", "fechar-para-barra", ());
    }
}

pub fn avisar_que_parou<R: Runtime>(app: &AppHandle<R>, id: &str) {
    use tauri_plugin_notification::NotificationExt;
    let nome = crate::rotas::nome_do_app(app, id).unwrap_or_else(|| id.to_string());
    let _ = app.notification().builder().title("Central").body(format!("{nome} parou de rodar")).show();
}

// ── WebView2 (ADR-003) ──────────────────────────────────────────────────────

const CHAVE_WV2: &str = "{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}";
const LINK_WV2: &str = "https://go.microsoft.com/fwlink/p/?LinkId=2124703";

pub fn webview2_instalado() -> bool {
    if std::env::var_os("WEBVIEW2_BROWSER_EXECUTABLE_FOLDER").is_some() {
        return true;
    }
    [r"HKLM\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients", r"HKLM\SOFTWARE\Microsoft\EdgeUpdate\Clients", r"HKCU\Software\Microsoft\EdgeUpdate\Clients"]
        .iter()
        .filter_map(|k| crate::winreg::ler(&format!(r"{k}\{CHAVE_WV2}"), "pv"))
        .any(|pv| !pv.is_empty() && pv != "0.0.0.0")
}

fn caixa(texto: &str, sim_nao: bool) -> bool {
    use windows::core::PCWSTR;
    use windows::Win32::UI::WindowsAndMessaging::{MessageBoxW, IDYES, MB_ICONINFORMATION, MB_OK, MB_YESNO};
    let w = |s: &str| s.encode_utf16().chain(std::iter::once(0)).collect::<Vec<u16>>();
    let (t, c) = (w(texto), w("Central"));
    let r = unsafe { MessageBoxW(None, PCWSTR(t.as_ptr()), PCWSTR(c.as_ptr()), if sim_nao { MB_YESNO | MB_ICONINFORMATION } else { MB_OK | MB_ICONINFORMATION }) };
    r == IDYES
}

/// `true` = pode abrir a janela. Se faltar o WebView2, oferece baixar e instalar.
pub fn garantir_webview2() -> bool {
    use std::os::windows::process::CommandExt;
    if webview2_instalado() {
        return true;
    }
    let pergunta = "A Central precisa do Microsoft Edge WebView2, um componente oficial da Microsoft que este Windows ainda não tem.\n\nBaixar e instalar agora? Precisa de internet e leva cerca de um minuto. A janela abre sozinha quando terminar.";
    if !caixa(pergunta, true) {
        return false;
    }
    let ps = "$ErrorActionPreference='Stop'; [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; $f=Join-Path $env:TEMP 'MicrosoftEdgeWebview2Setup.exe'; Invoke-WebRequest -UseBasicParsing -Uri $env:CENTRAL_WV2_LINK -OutFile $f; $p=Start-Process $f -ArgumentList '/silent','/install' -Wait -PassThru; exit $p.ExitCode";
    let ok = std::process::Command::new("powershell")
        .args(["-NoProfile", "-Command", ps])
        .env("CENTRAL_WV2_LINK", LINK_WV2)
        .creation_flags(crate::processos::SEM_JANELA)
        .status()
        .map(|s| s.success())
        .unwrap_or(false);
    if ok && webview2_instalado() {
        return true;
    }
    caixa(&format!("Não consegui instalar o WebView2 sozinha (sem internet?).\n\nSe a janela não abrir, baixe e instale por este endereço e abra a Central de novo:\n{LINK_WV2}"), false);
    webview2_instalado()
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn dica_igual_ao_original() {
        assert_eq!(dica(0), "Central — 0 apps ativos");
        assert_eq!(dica(1), "Central — 1 app ativo");
        assert_eq!(dica(3), "Central — 3 apps ativos");
    }

    #[test]
    fn webview2_deste_pc_e_encontrado() {
        assert!(webview2_instalado(), "a Central ja roda aqui, entao o WebView2 existe");
    }
}
