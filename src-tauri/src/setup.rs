//! modo de abertura e janelas.
//!
//! O mesmo `.exe` abre de tres jeitos, e a interface escolhe a tela pelo **rotulo da janela**
//! (fim do bundle: `instalador`, `desinstalador`, `panel-<id>`, senao a Central):
//! - **Instalador:** o `.exe` tem um zip anexado no fim:
//!   `[exe][zip: instalador.json + Pacotes/*.mrl][tamanho do zip: int64][CENTRALP]` (formato do `pack -Instalador`).
//! - **Desinstalador:** `Central.exe --desinstalar --raiz <pasta>` (roda de uma copia em %TEMP%).
//! - **Central:** o resto.

use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Runtime, WebviewUrl, WebviewWindowBuilder};

pub const MARCA: &[u8; 8] = b"CENTRALP";

/// Onde esta o zip anexado: (inicio, tamanho). `None` = nao e instalador.
pub fn achar_pacote(exe: &Path) -> Option<(u64, u64)> {
    let mut f = std::fs::File::open(exe).ok()?;
    let total = f.metadata().ok()?.len();
    if total < 16 {
        return None;
    }
    f.seek(SeekFrom::Start(total - 16)).ok()?;
    let mut fim = [0u8; 16];
    f.read_exact(&mut fim).ok()?;
    if &fim[8..] != MARCA {
        return None;
    }
    let tam = u64::from_le_bytes(fim[..8].try_into().ok()?);
    (tam > 0 && tam < total - 16).then(|| (total - 16 - tam, tam))
}

#[derive(Debug, Clone, PartialEq)]
pub enum Modo {
    Central,
    Instalador { exe: PathBuf, inicio: u64, tamanho: u64 },
    Desinstalador { raiz: PathBuf },
}

pub fn descobrir(args: &[String]) -> Modo {
    if args.iter().any(|a| a == "--desinstalar") {
        let raiz = args.iter().position(|a| a == "--raiz").and_then(|i| args.get(i + 1)).map(PathBuf::from).unwrap_or_default();
        return Modo::Desinstalador { raiz };
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some((inicio, tamanho)) = achar_pacote(&exe) {
            return Modo::Instalador { exe, inicio, tamanho };
        }
    }
    Modo::Central
}

/// Os mesmos argumentos do WebView2 em todas as janelas (WebView2 exige que sejam iguais).
/// Cursor da Central (mira + faiscas) injetado em todos os frames: assim ele aparece tambem dentro das paginas
/// dos apps (iframes) e nas janelas de app. Gerado de ui/src/efeitos/cursor-vanilla.ts
/// (`node ferramentas/gerar-fios-apps.mjs`); monta uma vez por pagina.
pub const CURSOR_CENTRAL: &str = include_str!("../cursor-central.js");

pub const ARGS_WEBVIEW: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,CalculateNativeWinOcclusion --enable-features=WebRtcAllowWgcUsingTexture --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --disable-background-timer-throttling";

pub fn criar_janela<R: Runtime>(app: &AppHandle<R>, modo: &Modo) -> tauri::Result<()> {
    let url = WebviewUrl::App("index.html".into());
    match modo {
        Modo::Central => {
            WebviewWindowBuilder::new(app, "main", url)
                .title("Central")
                .inner_size(1200.0, 800.0)
                .min_inner_size(820.0, 560.0)
                // sem a barra do Windows: a interface desenha cantos arredondados e arrasta pelo cabecalho
                .decorations(false)
                .transparent(true)
                .shadow(false)
                .additional_browser_args(ARGS_WEBVIEW)
                .initialization_script_for_all_frames(CURSOR_CENTRAL)
                .center()
                .build()?;
        }
        Modo::Instalador { .. } | Modo::Desinstalador { .. } => {
            // medido: 720x500, sem bordas, sem redimensionar (a interface desenha a propria barra)
            let (rotulo, titulo) = if matches!(modo, Modo::Instalador { .. }) { ("instalador", "Instalar a Central") } else { ("desinstalador", "Desinstalar a Central") };
            WebviewWindowBuilder::new(app, rotulo, url)
                .title(titulo)
                .inner_size(720.0, 500.0)
                .decorations(false)
                .resizable(false)
                .maximizable(false)
                .additional_browser_args(ARGS_WEBVIEW)
                .center()
                .build()?;
        }
    }
    Ok(())
}

#[cfg(test)]
mod testes {
    use super::*;
    use std::io::Write;

    #[test]
    fn acha_o_zip_anexado_e_ignora_exe_comum() {
        let p = std::env::temp_dir().join(format!("central-teste-setup-{}.exe", std::process::id()));
        std::fs::write(&p, b"MZ fingindo ser um exe").unwrap();
        assert_eq!(achar_pacote(&p), None);
        let zip = b"PK\x05\x06 zip de mentira";
        let mut f = std::fs::OpenOptions::new().append(true).open(&p).unwrap();
        f.write_all(zip).unwrap();
        f.write_all(&(zip.len() as u64).to_le_bytes()).unwrap();
        f.write_all(MARCA).unwrap();
        drop(f);
        let (inicio, tam) = achar_pacote(&p).unwrap();
        assert_eq!(tam, zip.len() as u64);
        assert_eq!(inicio, b"MZ fingindo ser um exe".len() as u64);
    }

    #[test]
    fn modo_desinstalar_pelos_argumentos() {
        let a: Vec<String> = ["x.exe", "--desinstalar", "--raiz", "C:\\Central"].iter().map(|s| s.to_string()).collect();
        assert_eq!(descobrir(&a), Modo::Desinstalador { raiz: PathBuf::from("C:\\Central") });
    }

    #[test]
    fn le_o_instalador_original_se_existir() {
        // o launcher_central.exe gerado pelo original (guardado em Central\Pacotes)
        let l = Path::new("C:\\Central\\Pacotes\\launcher_central.exe");
        if l.is_file() {
            assert!(achar_pacote(l).is_some(), "o instalador original devia ter o zip anexado");
        }
    }
}
