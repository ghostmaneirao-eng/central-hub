//! desinstalar a propria Central (grupo `uninstaller`).
//!
//! - `central_pode_desinstalar` -> ok, ou a mensagem explicando por que nao (a tela Sobre mostra).
//! - `central_desinstalar` -> copia o `.exe` para %TEMP% e abre a copia com `--desinstalar --raiz <pasta>`
//!   (de fora da pasta, para conseguir remove-la); esta Central fecha.
//! - `des_info` -> `{versao, raiz, tamanhoMb, apps, auto}` (so na janela `desinstalador`).
//! - `des_executar {apagarDados}` -> encerra os programas, desinstala os apps pelo motor, tira atalhos, registro e a
//!   tarefa de administrador, e manda a pasta (e os dados, se pedido) **para a Lixeira**. Eventos `inst-passo` /
//!   `inst-fim {ok, erro, avisos}`.
//!
//! Nada e apagado de vez: tudo vai para a Lixeira (da para desfazer).

use serde::Serialize;
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{AppHandle, Emitter, Runtime};

use crate::processos::SEM_JANELA;
use crate::winreg;

pub struct Desinstalacao {
    pub raiz: PathBuf,
    pub rodando: AtomicBool,
}

fn normal(p: &Path) -> String {
    p.to_string_lossy().replace('/', "\\").trim_end_matches('\\').to_lowercase()
}

/// Travas antes de remover uma pasta de instalacao.
pub fn conferir_raiz(raiz: &Path) -> Result<(), String> {
    if raiz.as_os_str().is_empty() || !raiz.is_dir() {
        return Err("Pasta de instalação inválida.".into());
    }
    if ["Repositorio", "docs", "Construir.ps1", "src-tauri"].iter().any(|m| raiz.join(m).exists()) {
        return Err("Essa pasta parece um projeto, não uma instalação: por segurança não vou apagá-la.".into());
    }
    if !raiz.join("Central.exe").is_file() {
        return Err("Essa pasta não parece uma instalação da Central.".into());
    }
    if crate::projeto::caminho_protegido(raiz) && !winreg::em_teste() {
        return Err("Pasta de instalação inválida.".into());
    }
    let registrada = winreg::ler(winreg::chave_desinstalar(), "InstallLocation").map(PathBuf::from);
    if registrada.as_deref().map(normal) != Some(normal(raiz)) {
        return Err("Esta pasta não está registrada como uma instalação da Central neste PC.".into());
    }
    Ok(())
}

pub fn pode_desinstalar() -> Result<(), String> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let pasta = exe.parent().ok_or("sem pasta do executável")?;
    if winreg::ler(winreg::chave_desinstalar(), "InstallLocation").is_none() || pasta.components().any(|c| c.as_os_str().eq_ignore_ascii_case("src-tauri")) {
        return Err("Esta Central não foi instalada pelo instalador (ela roda direto de uma pasta), então não há o que desinstalar.".into());
    }
    conferir_raiz(pasta)
}

/// Abre o desinstalador a partir de uma copia em %TEMP%.
pub fn abrir_desinstalador() -> Result<(), String> {
    pode_desinstalar()?;
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let pasta = exe.parent().ok_or("sem pasta do executável")?.to_path_buf();
    let copia = std::env::temp_dir().join(format!("central-desinstalar-{}.exe", std::process::id()));
    std::fs::copy(&exe, &copia).map_err(|e| format!("Não consegui preparar o desinstalador: {e}"))?;
    Command::new(&copia).args(["--desinstalar", "--raiz"]).arg(&pasta).spawn().map(|_| ()).map_err(|e| format!("Não consegui preparar o desinstalador: {e}"))
}

#[derive(Serialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Info {
    pub versao: String,
    pub raiz: String,
    pub tamanho_mb: u64,
    pub apps: Vec<String>,
    pub auto: Option<String>,
}

fn apps_instalados(raiz: &Path) -> Vec<(String, String)> {
    // (id, nome) de Apps\*\central.json
    let mut v: Vec<(String, String)> = std::fs::read_dir(raiz.join("Apps"))
        .map(|l| {
            l.flatten()
                .filter_map(|e| {
                    let t = std::fs::read_to_string(e.path().join("central.json")).ok()?;
                    let j: serde_json::Value = serde_json::from_str(t.trim_start_matches('\u{feff}')).ok()?;
                    let id = j["id"].as_str()?.to_string();
                    let nome = j["name"].as_str().unwrap_or(&id).to_string();
                    Some((id, nome))
                })
                .collect()
        })
        .unwrap_or_default();
    v.sort_by_key(|a| a.1.to_lowercase());
    v
}

pub fn info(raiz: &Path) -> Info {
    Info {
        versao: winreg::ler(winreg::chave_desinstalar(), "DisplayVersion").unwrap_or_else(|| crate::instalador::VERSAO.into()),
        raiz: raiz.to_string_lossy().into_owned(),
        tamanho_mb: crate::projeto::tamanho(raiz) / (1024 * 1024),
        apps: apps_instalados(raiz).into_iter().map(|(_, n)| n).collect(),
        auto: std::env::var("CENTRAL_UI_AUTO").ok().filter(|s| !s.is_empty()),
    }
}

/// Encerra o que roda de dentro da pasta (menos este processo). Devolve quantos.
fn encerrar_programas(raiz: &Path) -> usize {
    let alvo = normal(raiz);
    let ps = format!(
        "$n=0; Get-CimInstance Win32_Process | Where-Object {{ $_.ProcessId -ne {} -and $_.ExecutablePath -and $_.ExecutablePath.ToLower().StartsWith('{}\\') }} | ForEach-Object {{ Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue; $n++ }}; $n",
        std::process::id(),
        alvo.replace('\'', "''")
    );
    Command::new("powershell")
        .args(["-NoProfile", "-Command", &ps])
        .creation_flags(SEM_JANELA)
        .output()
        .ok()
        .and_then(|o| String::from_utf8_lossy(&o.stdout).trim().parse().ok())
        .unwrap_or(0)
}

fn limpar_registro() {
    let cls = winreg::chave_classes();
    for ext in [".mrl", ".capp"] {
        let k = format!(r"{cls}\{ext}");
        if winreg::ler(&k, "").as_deref() == Some("Central.Pacote") {
            winreg::apagar_chave(&k);
        }
    }
    winreg::apagar_chave(&format!(r"{cls}\Central.Pacote"));
    winreg::apagar_chave(winreg::chave_desinstalar());
}

fn remover_tarefa_admin() -> bool {
    if !crate::admin::admin_disponivel() {
        return true;
    }
    if Command::new("schtasks").args(["/Delete", "/TN", crate::admin::TAREFA, "/F"]).creation_flags(SEM_JANELA).status().map(|s| s.success()).unwrap_or(false) {
        return true;
    }
    let ps = "try { Start-Process -FilePath schtasks.exe -ArgumentList '/Delete','/TN','Central-Admin','/F' -Verb RunAs -Wait -WindowStyle Hidden } catch {}";
    let _ = Command::new("powershell").args(["-NoProfile", "-Command", ps]).creation_flags(SEM_JANELA).status();
    !crate::admin::admin_disponivel()
}

fn desinstalar<R: Runtime>(app: &AppHandle<R>, raiz: &Path, apagar_dados: bool, lixeira: &dyn Fn(&Path) -> Result<(), String>) -> Result<Vec<String>, String> {
    let passo = |pct: f64, p: &str| {
        let _ = app.emit("inst-passo", serde_json::json!({ "pct": pct, "passo": p }));
    };
    let linha = |pct: f64, l: &str| {
        let _ = app.emit("inst-passo", serde_json::json!({ "pct": pct, "linha": l }));
    };
    let mut avisos = Vec::new();
    passo(0.05, "Preparando");
    conferir_raiz(raiz)?;
    linha(0.06, &format!("  Pasta: {}", raiz.display()));
    // o motor roda de uma copia fora da pasta que vai sair
    let motor = std::env::temp_dir().join(format!("central-desinstalar-motor-{}.ps1", std::process::id()));
    std::fs::write(&motor, crate::motor::MOTOR).map_err(|e| e.to_string())?;

    passo(0.12, "Encerrando programas");
    let n = encerrar_programas(raiz);
    linha(0.15, &format!("  {n} programa(s) encerrado(s)."));

    let apps = apps_instalados(raiz);
    for (i, (id, nome)) in apps.iter().enumerate() {
        let pct = 0.2 + 0.4 * (i as f64 / apps.len().max(1) as f64);
        passo(pct, &format!("Removendo {nome}"));
        let args = vec!["desinstalar-app".to_string(), id.clone(), "-Sim".into(), "-Raiz".into(), raiz.to_string_lossy().into_owned()];
        match crate::motor::rodar_com_linhas(raiz, &args, Some(&motor), &mut |l| linha(pct, l.trim())) {
            Ok(r) if r.code == 0 => {}
            Ok(_) | Err(_) => avisos.push(format!("{nome}: o motor não terminou a remoção (o resto sai com a pasta).")),
        }
    }
    let _ = std::fs::remove_file(&motor);

    passo(0.65, "Removendo atalhos e registro");
    if !winreg::em_teste() {
        for lnk in [crate::instalador::pasta_menu_iniciar().join("Central.lnk"), crate::instalador::pasta_area_de_trabalho().join("Central.lnk")] {
            let _ = std::fs::remove_file(lnk);
        }
        linha(0.68, "  Atalhos removidos (Menu Iniciar e Área de trabalho).");
        if !remover_tarefa_admin() {
            avisos.push("Não consegui remover a tarefa de administrador (a permissão foi recusada). Ela fica inativa e pode ser apagada no Agendador de Tarefas.".into());
        }
    }
    limpar_registro();
    linha(0.72, "  Registro limpo (arquivos .mrl, Aplicativos instalados).");

    if apagar_dados {
        passo(0.78, "Apagando dados e caches");
        let dados: Vec<PathBuf> = match std::env::var_os("CENTRAL_DATA_DIR") {
            Some(d) => vec![PathBuf::from(d)],
            None if winreg::em_teste() => vec![],
            None => ["APPDATA", "LOCALAPPDATA"].iter().filter_map(std::env::var_os).map(|b| PathBuf::from(b).join("app.central.hub")).collect(),
        };
        for d in dados.iter().filter(|d| d.exists()) {
            if let Err(e) = lixeira(d) {
                avisos.push(format!("Não consegui apagar {} (em uso?). {e}", d.display()));
            }
        }
        linha(0.82, "  Configurações e cache da Central apagados.");
    }

    passo(0.88, "Apagando os arquivos");
    linha(0.9, "  Apagando a pasta da Central…");
    match lixeira(raiz) {
        Ok(()) => linha(0.98, "  Pasta da Central enviada para a Lixeira."),
        Err(e) => avisos.push(format!("Não consegui apagar tudo em {} ({e}). Feche o que estiver aberto lá e apague a pasta.", raiz.display())),
    }
    passo(1.0, "Pronto");
    Ok(avisos)
}

pub fn executar<R: Runtime>(app: &AppHandle<R>, d: std::sync::Arc<Desinstalacao>, apagar_dados: bool) -> Result<(), String> {
    if d.rodando.swap(true, Ordering::SeqCst) {
        return Err("Já está desinstalando.".into());
    }
    conferir_raiz(&d.raiz).inspect_err(|_| d.rodando.store(false, Ordering::SeqCst))?;
    let app = app.clone();
    std::thread::spawn(move || {
        let r = desinstalar(&app, &d.raiz, apagar_dados, &crate::projeto::para_lixeira);
        let fim = match r {
            Ok(avisos) => serde_json::json!({ "ok": true, "avisos": avisos }),
            Err(e) => serde_json::json!({ "ok": false, "erro": e, "avisos": [] }),
        };
        d.rodando.store(false, Ordering::SeqCst);
        let _ = app.emit("inst-fim", fim);
    });
    Ok(())
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn recusa_projeto_pasta_sem_central_e_nao_registrada() {
        let base = std::env::temp_dir().join(format!("central-teste-des-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&base);
        std::fs::create_dir_all(base.join("src-tauri")).unwrap();
        std::fs::write(base.join("Central.exe"), "x").unwrap();
        assert!(conferir_raiz(&base).unwrap_err().contains("parece um projeto"));
        std::fs::remove_dir_all(base.join("src-tauri")).unwrap();
        std::fs::remove_file(base.join("Central.exe")).unwrap();
        assert_eq!(conferir_raiz(&base).unwrap_err(), "Essa pasta não parece uma instalação da Central.");
        assert_eq!(conferir_raiz(Path::new("")).unwrap_err(), "Pasta de instalação inválida.");
    }

    #[test]
    fn lista_os_apps_da_pasta() {
        let base = std::env::temp_dir().join(format!("central-teste-desapps-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&base);
        std::fs::create_dir_all(base.join("Apps").join("B")).unwrap();
        std::fs::create_dir_all(base.join("Apps").join("a")).unwrap();
        std::fs::write(base.join("Apps").join("B").join("central.json"), r#"{"id":"b","name":"Bravo"}"#).unwrap();
        std::fs::write(base.join("Apps").join("a").join("central.json"), "\u{feff}{\"id\":\"a\",\"name\":\"alfa\"}").unwrap();
        assert_eq!(apps_instalados(&base), vec![("a".into(), "alfa".into()), ("b".into(), "Bravo".into())]);
    }
}
