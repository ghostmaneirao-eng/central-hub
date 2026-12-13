//! Contrato dos comandos entre a interface e o Rust. Acao sem implementacao responde `null`
//! e fica registrada em `.dados-dev\logs\chamadas.log` (so no debug grava log).
//!
//! Sao 8 comandos de GRUPO com `{req: {action, ...args}}` e 6 comandos DIRETOS.

use std::io::Write;
use tauri::ipc::{Invoke, InvokeBody};
use tauri::Runtime;

/// Os grupos e suas acoes. Usado pelos testes de contrato.
#[cfg_attr(not(test), allow(dead_code))]
pub const GRUPOS: &[(&str, &[&str])] = &[
    ("proc", &["start_process", "stop_process", "start_bridge", "stop_port", "port_open", "set_keep_alive", "status_now"]),
    ("project", &["project_size", "scan_cleanable", "clean_items", "discover_installs", "uninstall_preview", "uninstall_project", "detect_project",
        "config_listar", "config_ler", "config_gravar"]),
    ("open_target", &["run_action", "open_folder", "open_app_window", "open_steam", "open_panel", "open_notch", "close_notch"]),
    ("central", &["app_root", "read_log_tail", "scan_inbox", "inbox_done", "take_pending_open", "update_pending", "apply_update", "preparar_pacote"]),
    ("cleaner", &["clean_catalog", "clean_scan_one", "clean_run_one", "is_admin", "disk_free", "relaunch_admin", "preparar_admin",
        "limpar_admin", "escanear_admin", "admin_disponivel"]),
    ("installer", &["inst_info", "inst_conteudo", "inst_arvore", "inst_abrir_pasta", "inst_fechar_tudo", "inst_validar", "inst_livre_gb",
        "inst_executar", "inst_abrir", "inst_ver_registro", "inst_atalhos", "inst_sair"]),
    ("uninstaller", &["des_info", "des_executar", "central_desinstalar", "central_pode_desinstalar"]),
    ("storage", &["arm_discos", "arm_analisar", "arm_cancelar", "arm_status", "arm_pasta", "arm_maiores", "arm_categorias", "arm_abrir",
        "arm_lixeira", "arm_restaurar", "arm_sugestoes", "arm_programas", "arm_desinstalar_programa"]),
];

/// Comandos Tauri diretos (argumentos nomeados, sem `req`).
pub const DIRETOS: &[&str] = &["load_projects", "save_projects", "scan_apps", "engine_run", "local_http", "bridge_call"];

/// Logs de desenvolvimento: `<projeto>\.dados-dev\logs`.
fn pasta_logs() -> std::path::PathBuf {
    let p = std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("..").join(".dados-dev").join("logs");
    let _ = std::fs::create_dir_all(&p);
    p
}

fn anexar(arquivo: &str, linha: &str) {
    if !cfg!(debug_assertions) {
        return;
    }
    if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(pasta_logs().join(arquivo)) {
        let _ = writeln!(f, "{linha}");
    }
}

/// Resposta de uma acao ainda nao refeita.
pub fn stub(nome: &str, corpo: &serde_json::Value) -> serde_json::Value {
    let c: String = corpo.to_string().chars().take(400).collect();
    anexar("chamadas.log", &format!("{nome}\t{c}"));
    serde_json::Value::Null
}

/// Script (so no debug) que manda para `js-erros.log` os erros da interface.
pub const DIAG_JS: &str = r#"(() => {
  const enviar = (tipo, args) => { try { window.__TAURI_INTERNALS__.invoke('__diag', { tipo, texto: args.map(a => a instanceof Error ? (a.stack || a.message) : (typeof a === 'string' ? a : JSON.stringify(a))).join(' ') }); } catch (_) {} };
  for (const k of ['error', 'warn']) { const o = console[k]; console[k] = (...a) => { enviar(k, a); o.apply(console, a); }; }
  addEventListener('error', e => enviar('exception', [e.error || e.message]));
  addEventListener('unhandledrejection', e => enviar('promise', [e.reason]));
})();"#;

/// Autoteste (so debug, com `CENTRAL_AUTOTESTE=1`): exercita o grupo `proc` pelo IPC real, do jeito que a
/// interface chama, e manda o que aconteceu para `js-erros.log` com o prefixo `[auto]`.
pub const AUTOTESTE_JS: &str = r#"setTimeout(async () => {
  const T = window.__TAURI_INTERNALS__, log = (t) => T.invoke('__diag', { tipo: 'auto', texto: t });
  const ouvir = (ev) => T.invoke('plugin:event|listen', { event: ev, target: { kind: 'Any' }, handler: T.transformCallback(e => log(ev + ' ' + JSON.stringify(e.payload))) });
  await ouvir('proc-log'); await ouvir('proc-exit'); await ouvir('central-status');
  const p = (action, args) => T.invoke('proc', { req: { action, ...args } });
  try {
    await p('start_process', { id: 'auto1', path: 'C:\\Windows', command: 'echo autoteste-ok & exit 7' });
    await new Promise(r => setTimeout(r, 1500));
    await p('start_process', { id: 'auto2', path: 'C:\\Windows', command: 'ping -n 30 127.0.0.1 >nul' });
    try { await p('start_process', { id: 'auto2', path: 'C:\\Windows', command: 'echo x' }); log('ERRO: rodou duas vezes'); } catch (e) { log('duas vezes recusado: ' + e); }
    await p('stop_process', { id: 'auto2', port: null, parar: null });
    log('port_open 1 = ' + await p('port_open', { port: 1 }));
    log('status_now = ' + JSON.stringify(await p('status_now', {})));
    await p('start_process', { id: 'auto3', path: 'C:\\Windows', command: 'ping -n 90 127.0.0.1 >nul' });
    log('auto3 rodando (deve morrer junto com a Central)');
    const o = (action, args) => T.invoke('open_target', { req: { action, ...args } }).then(r => 'ok ' + JSON.stringify(r), e => 'erro: ' + e);
    log('open_steam "x" -> ' + await o('open_steam', { appId: 'x' }));
    log('open_folder inexistente -> ' + await o('open_folder', { path: 'C:\\nao-existe-xyz' }));
    log('open_panel -> ' + await o('open_panel', { panel: 'qualquer' }));
    log('open_app_window externo -> ' + await o('open_app_window', { url: 'https://exemplo.com' }));
    log('open_panel limpeza -> ' + await o('open_panel', { id: 'limpeza' }));
  } catch (e) { log('FALHA ' + e); }
  setTimeout(() => log('FIM'), 1500);
}, 3000);"#;

/// Atende `__diag` e os comandos diretos ainda sem implementacao. Devolve `false` se nao for nenhum deles.
pub fn atender<R: Runtime>(invoke: Invoke<R>) -> bool {
    let cmd = invoke.message.command().to_string();
    let corpo = match invoke.message.payload() {
        InvokeBody::Json(v) => v.clone(),
        InvokeBody::Raw(b) => serde_json::json!(format!("<{} bytes>", b.len())),
    };
    if cmd == "__diag" && cfg!(debug_assertions) {
        let texto: String = corpo["texto"].as_str().unwrap_or("").chars().take(1500).collect();
        anexar("js-erros.log", &format!("[{}] {}", corpo["tipo"].as_str().unwrap_or("?"), texto.replace('\n', " | ")));
        invoke.resolver.resolve(serde_json::Value::Null);
        return true;
    }
    if !DIRETOS.contains(&cmd.as_str()) {
        return false;
    }
    invoke.resolver.resolve(stub(&cmd, &corpo));
    true
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn contrato_tem_64_acoes_mais_5_novas_em_8_grupos_e_6_diretos() {
        let mut acoes: Vec<&str> = GRUPOS.iter().flat_map(|(_, a)| a.iter().copied()).collect();
        assert_eq!(GRUPOS.len(), 8);
        assert_eq!(acoes.len(), 71);
        acoes.sort_unstable();
        acoes.dedup();
        assert_eq!(acoes.len(), 71, "acao repetida");
        assert_eq!(DIRETOS.len(), 6);
    }
}
