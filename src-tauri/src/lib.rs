//! Central: launcher e gerenciador dos apps.
//!
//! Comandos Tauri (14, igual ao original): 8 de grupo (`rotas.rs`, `{req:{action,...}}`) + 6 diretos.

mod abrir;
mod admin;
mod armazenamento;
mod atualizacao;
mod casca;
mod central;
mod configs;
mod cleaner;
mod desinstalacao;
mod instalador;
mod localhttp;
mod monitor;
mod motor;
mod novidades;
mod processos;
mod projeto;
mod registro;
mod rotas;
mod setup;
mod stubs;
mod winreg;

use tauri::ipc::Invoke;
use tauri::Wry;

/// Comandos diretos ja refeitos (os outros diretos caem em `stubs::atender`).
const DIRETOS_REFEITOS: &[&str] = &["load_projects", "save_projects", "scan_apps", "local_http", "bridge_call", "engine_run"];

/// Comando direto `engine_run {args}`.
#[tauri::command]
async fn engine_run(args: Vec<String>) -> Result<motor::Saida, String> {
    let raiz = registro::raiz()?;
    tauri::async_runtime::spawn_blocking(move || motor::rodar(&raiz, &args)).await.map_err(|e| e.to_string())?
}

/// Modos de linha de comando que rodam ANTES do Tauri (sem janela). Devolve o codigo de saida se tratou.
pub fn modo_especial(args: &[String]) -> Option<i32> {
    match args.get(1).map(String::as_str) {
        Some("--preparar-admin") => Some(admin::criar_tarefa()),
        Some("--tarefa-admin") => Some(admin::executar_tarefa()),
        _ => None,
    }
}

pub fn run() {
    let handler: Box<dyn Fn(Invoke<Wry>) -> bool + Send + Sync> = Box::new(tauri::generate_handler![
        rotas::proc,
        rotas::project,
        rotas::open_target,
        rotas::central,
        rotas::cleaner,
        rotas::installer,
        rotas::uninstaller,
        rotas::storage,
        registro::load_projects,
        registro::save_projects,
        registro::scan_apps,
        localhttp::local_http,
        localhttp::bridge_call,
        engine_run,
    ]);
    // ADR-003: sem WebView2 nenhuma janela abre; pergunta e instala antes
    if !casca::garantir_webview2() {
        return;
    }
    let args: Vec<String> = std::env::args().collect();
    let modo = setup::descobrir(&args);
    let mut b = tauri::Builder::default();
    // instancia unica so na Central (o instalador e o desinstalador usam o mesmo identificador) e so no release:
    // no debug a Central de desenvolvimento roda ao lado da Central instalada, que tem o mesmo identificador
    if modo == setup::Modo::Central && !cfg!(debug_assertions) {
        b = b.plugin(tauri_plugin_single_instance::init(|app, argv, _cwd| {
            casca::mostrar_principal(app);
            let pacotes = central::pacotes_dos_argumentos(argv);
            if !pacotes.is_empty() {
                use tauri::Emitter;
                let _ = app.emit("open-capp", pacotes);
            }
        }));
    }
    b = b
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .on_window_event(casca::ao_evento_da_janela)
        .manage(central::PendingOpen(std::sync::Mutex::new(central::pacotes_dos_argumentos(args.clone()))))
        .manage(processos::KeepAlive::default())
        .manage(processos::Processos::default())
        .manage(std::sync::Arc::new(armazenamento::Armazenamento::default()));
    // estados que so existem no modo certo (a acao responde "nao e instalador/desinstalador" sem eles)
    match &modo {
        setup::Modo::Instalador { exe, inicio, tamanho } => {
            let p = instalador::Pacote { exe: exe.clone(), inicio: *inicio, tamanho: *tamanho };
            b = b.manage(std::sync::Arc::new(instalador::Instalacao::nova(p)));
        }
        setup::Modo::Desinstalador { raiz } => {
            b = b.manage(std::sync::Arc::new(desinstalacao::Desinstalacao { raiz: raiz.clone(), rodando: Default::default() }));
        }
        setup::Modo::Central => {}
    }
    let modo_setup = modo.clone();
    b = b.setup(move |app| {
        let h = app.handle().clone();
        setup::criar_janela(&h, &modo_setup)?;
        if modo_setup == setup::Modo::Central {
            let _ = abrir::preparar_notch(&h);
        }
        if modo_setup == setup::Modo::Central {
            casca::criar_bandeja(&h)?;
            processos::vigiar_status(h.clone(), rotas::ler_registro);
            let registro = registro::pasta_dados(&h)?.join("projects.v8.json");
            let pasta_exe = std::env::current_exe()?.parent().map(std::path::Path::to_path_buf).unwrap_or_default();
            if !cfg!(debug_assertions) {
                novidades::vigiar(h.clone());
            }
            monitor::vigiar(h, registro, registro::raiz()?, pasta_exe);
        }
        Ok(())
    });
    if cfg!(debug_assertions) {
        let mut js = stubs::DIAG_JS.to_string();
        if std::env::var("CENTRAL_AUTOTESTE").as_deref() == Ok("1") {
            js.push_str(stubs::AUTOTESTE_JS);
        }
        b = b.plugin(tauri::plugin::Builder::<Wry>::new("diag").js_init_script(js).build());
    }
    b.invoke_handler(move |invoke| {
        let cmd = invoke.message.command();
        if (stubs::DIRETOS.contains(&cmd) && !DIRETOS_REFEITOS.contains(&cmd)) || cmd == "__diag" {
            stubs::atender(invoke)
        } else {
            handler(invoke)
        }
    })
    .run(tauri::generate_context!())
    .expect("erro ao abrir a Central");
}

#[cfg(test)]
mod testes {
    #[test]
    fn diretos_refeitos_estao_no_contrato() {
        for c in super::DIRETOS_REFEITOS {
            assert!(super::stubs::DIRETOS.contains(c), "{c} nao esta no contrato");
        }
    }
}
