// Sem console no release.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    // --preparar-admin / --tarefa-admin: antes do Tauri (ADR-004)
    let args: Vec<String> = std::env::args().collect();
    if let Some(codigo) = central_hub_lib::modo_especial(&args) {
        std::process::exit(codigo);
    }
    central_hub_lib::run()
}
