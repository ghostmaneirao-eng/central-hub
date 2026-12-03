//! Grupo `central`: caixa de Entrada e arquivos abertos com a Central.
//! - `scan_inbox` -> caminhos de pacotes em `<raiz>\Entrada` (`.mrl`, `.capp`, `.mrl.zip`).
//! - `take_pending_open` -> pacotes recebidos pela linha de comando (duplo clique no `.mrl`); esvazia a lista.

use std::path::{Path, PathBuf};
use std::sync::Mutex;

/// Pacotes abertos com a Central que a interface ainda nao pegou (o original tinha `central_hub_lib::PendingOpen`).
#[derive(Default)]
pub struct PendingOpen(pub Mutex<Vec<String>>);

/// Pode ser um pacote: `.mrl`, `.capp` ou `.zip` (o `.zip` ainda passa por `preparar_pacote`).
pub fn e_pacote(nome: &str) -> bool {
    let l = nome.to_lowercase();
    l.ends_with(".mrl") || l.ends_with(".capp") || l.ends_with(".zip")
}

/// Um `.zip` que e pacote da Central tem `capp.json` na raiz (o `.mrl` e um zip).
fn zip_de_pacote(p: &Path) -> bool {
    let Ok(f) = std::fs::File::open(p) else { return false };
    let Ok(z) = zip::ZipArchive::new(f) else { return false };
    let ok = z.file_names().any(|n| n.eq_ignore_ascii_case("capp.json"));
    ok
}

/// `preparar_pacote {path}` (pedido do usuario, 2026-11-26): so pacote entra na Central, pasta nunca.
/// `.mrl`/`.capp` passam. `.zip` so se for pacote (WhatsApp e navegadores poem `.zip` no fim): vira `.mrl`
/// (tira o `.zip`; `app.zip` vira `app.mrl`), sem sobrescrever outro arquivo. O resto e recusado.
pub fn preparar_pacote(p: &Path) -> Result<PathBuf, String> {
    if p.is_dir() {
        return Err("Pastas não entram na Central: use o pacote .mrl do programa.".into());
    }
    if !p.is_file() {
        return Err(format!("Arquivo não encontrado: {}", p.display()));
    }
    let nome = p.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
    let l = nome.to_lowercase();
    if l.ends_with(".mrl") || l.ends_with(".capp") {
        return Ok(p.to_path_buf());
    }
    if !l.ends_with(".zip") {
        return Err(format!("\"{nome}\" não é um pacote da Central (.mrl): não foi vinculado."));
    }
    if !zip_de_pacote(p) {
        return Err(format!("\"{nome}\" é um .zip comum, não um pacote da Central: não foi vinculado."));
    }
    let base = &nome[..nome.len() - 4];
    let bl = base.to_lowercase();
    let (raiz, ext) = if bl.ends_with(".mrl") {
        (&base[..base.len() - 4], "mrl")
    } else if bl.ends_with(".capp") {
        (&base[..base.len() - 5], "capp")
    } else {
        (base, "mrl")
    };
    let pasta = p.parent().ok_or("arquivo sem pasta")?;
    let mut alvo = pasta.join(format!("{raiz}.{ext}"));
    let mut n = 2;
    while alvo.exists() {
        alvo = pasta.join(format!("{raiz} ({n}).{ext}"));
        n += 1;
    }
    std::fs::rename(p, &alvo).map_err(|e| format!("Não consegui renomear \"{nome}\" para .{ext}: {e}"))?;
    Ok(alvo)
}

/// Pacotes passados como argumento ao `.exe`.
pub fn pacotes_dos_argumentos<I: IntoIterator<Item = String>>(args: I) -> Vec<String> {
    args.into_iter().skip(1).filter(|a| e_pacote(a) && Path::new(a).is_file()).collect()
}

pub fn scan_inbox(raiz: &Path) -> Vec<String> {
    let entrada: PathBuf = raiz.join("Entrada");
    let Ok(ler) = std::fs::read_dir(&entrada) else { return Vec::new() };
    // .zip de pacote vira .mrl aqui mesmo; .zip comum fica parado na Entrada (nao vincula)
    let mut v: Vec<String> = ler
        .flatten()
        .filter(|e| e.path().is_file() && e_pacote(&e.file_name().to_string_lossy()))
        .filter_map(|e| preparar_pacote(&e.path()).ok())
        .map(|p| p.to_string_lossy().into_owned())
        .collect();
    v.sort();
    v
}

pub fn take_pending_open(p: &PendingOpen) -> Vec<String> {
    std::mem::take(&mut *p.0.lock().unwrap_or_else(|e| e.into_inner()))
}

/// `inbox_done {path, ok}`: tira o pacote da Entrada para `Entrada\instalados` ou `Entrada\com-erro`
/// (nunca apaga: o usuario pode querer o arquivo de volta).
pub fn inbox_done(raiz: &Path, path: &Path, ok: bool) -> Result<(), String> {
    let entrada = raiz.join("Entrada");
    let dentro = path.parent().map(|p| p.eq(&entrada)).unwrap_or(false);
    if !dentro {
        return Err("Arquivo fora da pasta Entrada.".into());
    }
    if !path.is_file() {
        return Ok(()); // ja foi movido (ex.: dois avisos seguidos)
    }
    let destino = entrada.join(if ok { "instalados" } else { "com-erro" });
    std::fs::create_dir_all(&destino).map_err(|e| e.to_string())?;
    let nome = path.file_name().ok_or("Arquivo sem nome.")?;
    let mut alvo = destino.join(nome);
    if alvo.exists() {
        // nao sobrescreve um pacote antigo com o mesmo nome
        let carimbo = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
        alvo = destino.join(format!("{carimbo}-{}", nome.to_string_lossy()));
    }
    std::fs::rename(path, &alvo).map_err(|e| format!("Não consegui mover o pacote: {e}"))
}

/// `read_log_tail {max}`: ultimas linhas do `<raiz>\Logs\engine.log` (o log do motor).
pub fn read_log_tail(raiz: &Path, max: usize) -> Vec<String> {
    let Ok(bytes) = std::fs::read(raiz.join("Logs").join("engine.log")) else { return Vec::new() };
    let texto = String::from_utf8_lossy(&bytes);
    let linhas: Vec<&str> = texto.lines().filter(|l| !l.trim().is_empty()).collect();
    let max = max.clamp(1, 500);
    linhas[linhas.len().saturating_sub(max)..].iter().map(|s| s.to_string()).collect()
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn reconhece_pacotes() {
        assert!(e_pacote("x.MRL") && e_pacote("a.mrl.zip") && e_pacote("b.capp") && e_pacote("app.zip"));
        assert!(!e_pacote("foto.png") && !e_pacote("mrl"));
    }

    fn zip_com(p: &Path, nome: &str) {
        let mut z = zip::ZipWriter::new(std::fs::File::create(p).unwrap());
        z.start_file(nome, zip::write::SimpleFileOptions::default()).unwrap();
        std::io::Write::write_all(&mut z, b"{}").unwrap();
        z.finish().unwrap();
    }

    #[test]
    fn so_pacote_entra_zip_de_pacote_vira_mrl() {
        let r = raiz_teste("preparar");
        let e = r.join("Entrada");
        // pasta: nunca
        assert!(preparar_pacote(&r).unwrap_err().contains("Pastas não entram"));
        // .mrl passa como esta
        std::fs::write(e.join("a.mrl"), "x").unwrap();
        assert_eq!(preparar_pacote(&e.join("a.mrl")).unwrap(), e.join("a.mrl"));
        // .mrl.zip de pacote -> .mrl ; app.zip de pacote -> app.mrl (sem sobrescrever)
        zip_com(&e.join("b.mrl.zip"), "capp.json");
        assert_eq!(preparar_pacote(&e.join("b.mrl.zip")).unwrap(), e.join("b.mrl"));
        assert!(!e.join("b.mrl.zip").exists());
        zip_com(&e.join("a.zip"), "capp.json");
        assert_eq!(preparar_pacote(&e.join("a.zip")).unwrap(), e.join("a (2).mrl"));
        // .zip comum e outros arquivos: recusados e intocados
        zip_com(&e.join("fotos.zip"), "foto.jpg");
        assert!(preparar_pacote(&e.join("fotos.zip")).unwrap_err().contains("zip comum"));
        assert!(e.join("fotos.zip").is_file());
        std::fs::write(e.join("leia.txt"), "").unwrap();
        assert!(preparar_pacote(&e.join("leia.txt")).is_err());
        // a Entrada so lista pacotes (e ja renomeia o .zip de pacote)
        zip_com(&e.join("c.zip"), "capp.json");
        let v = scan_inbox(&r);
        assert!(v.iter().any(|x| x.ends_with("c.mrl")) && !v.iter().any(|x| x.ends_with(".zip")), "{v:?}");
        let _ = std::fs::remove_dir_all(&r);
    }

    #[test]
    fn entrada_lista_so_pacotes() {
        let r = std::env::temp_dir().join(format!("central-teste-inbox-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&r);
        std::fs::create_dir_all(r.join("Entrada")).unwrap();
        std::fs::write(r.join("Entrada").join("a.mrl"), "").unwrap();
        std::fs::write(r.join("Entrada").join("leia.txt"), "").unwrap();
        let v = scan_inbox(&r);
        assert_eq!(v.len(), 1);
        assert!(v[0].ends_with("a.mrl"));
        assert!(scan_inbox(&r.join("nao-existe")).is_empty());
    }

    fn raiz_teste(nome: &str) -> PathBuf {
        let r = std::env::temp_dir().join(format!("central-teste-{nome}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&r);
        std::fs::create_dir_all(r.join("Entrada")).unwrap();
        r
    }

    #[test]
    fn inbox_done_move_sem_apagar_e_sem_sobrescrever() {
        let r = raiz_teste("inbox-done"); // nome unico: os testes rodam em paralelo
        let a = r.join("Entrada").join("a.mrl");
        std::fs::write(&a, "1").unwrap();
        inbox_done(&r, &a, true).unwrap();
        assert!(r.join("Entrada").join("instalados").join("a.mrl").is_file());
        std::fs::write(&a, "2").unwrap();
        inbox_done(&r, &a, true).unwrap();
        assert_eq!(std::fs::read_dir(r.join("Entrada").join("instalados")).unwrap().count(), 2);
        let b = r.join("Entrada").join("b.mrl");
        std::fs::write(&b, "x").unwrap();
        inbox_done(&r, &b, false).unwrap();
        assert!(r.join("Entrada").join("com-erro").join("b.mrl").is_file());
        let fora = r.join("fora.mrl");
        std::fs::write(&fora, "x").unwrap();
        assert_eq!(inbox_done(&r, &fora, true).unwrap_err(), "Arquivo fora da pasta Entrada.");
        assert!(fora.is_file());
    }

    #[test]
    fn log_tail_pega_as_ultimas() {
        let r = raiz_teste("log");
        std::fs::create_dir_all(r.join("Logs")).unwrap();
        std::fs::write(r.join("Logs").join("engine.log"), "a\nb\n\nc\nd\n").unwrap();
        assert_eq!(read_log_tail(&r, 2), vec!["c", "d"]);
        assert_eq!(read_log_tail(&r, 99).len(), 4);
        assert!(read_log_tail(&r.join("x"), 5).is_empty());
    }

    #[test]
    fn pendentes_esvaziam_ao_pegar() {
        let p = PendingOpen(Mutex::new(vec!["x.mrl".into()]));
        assert_eq!(take_pending_open(&p).len(), 1);
        assert!(take_pending_open(&p).is_empty());
    }
}
