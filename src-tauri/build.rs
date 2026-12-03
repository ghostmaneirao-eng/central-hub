fn main() {
    // O manifest (Common Controls v6) vai pelo linker para TODOS os alvos, inclusive o binario de testes:
    // sem ele, `cargo test` com `tauri::test` termina com STATUS_ENTRYPOINT_NOT_FOUND (0xc0000139).
    let manifest = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("windows-app-manifest.xml");
    println!("cargo:rerun-if-changed={}", manifest.display());
    println!("cargo:rustc-link-arg=/MANIFEST:EMBED");
    println!("cargo:rustc-link-arg=/MANIFESTINPUT:{}", manifest.display());
    let windows = tauri_build::WindowsAttributes::new_without_app_manifest();
    tauri_build::try_build(tauri_build::Attributes::new().windows_attributes(windows)).expect("falha no tauri-build");
}
