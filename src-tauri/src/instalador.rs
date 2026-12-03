//! instalador. So funciona na janela `instalador`
//! (o `.exe` com o zip anexado, ver `setup.rs`).
//!
//! - `inst_info` -> `{ehCentral, nome, versao, existente, versaoInstalada, pastaInstalada, destPadrao, tamanhoMb,
//!   win11, pacotes, auto}`; `existente` = "atualizar" | "igual" | "mais-nova" | null (comparado com a versao
//!   registrada em Aplicativos instalados).
//! - `inst_conteudo` -> arquivos do app (instalador de um app so).
//! - `inst_arvore {dest, sub}` -> `[{nome, filhos}]`: previa do que vai ficar na pasta.
//! - `inst_validar {texto}` -> pasta normalizada, ou erro com as mensagens.
//! - `inst_livre_gb {texto}` -> GB livres no disco da pasta.
//! - `inst_executar {dest}` -> instala em segundo plano: `inst-passo {pct, passo, linha}` e `inst-fim {ok, erro, pendente}`.
//! - `inst_fechar_tudo` -> fecha a Central aberta (para atualizar); `inst_abrir` -> abre a Central instalada;
//!   `inst_abrir_pasta {dest}`; `inst_ver_registro` -> log do motor no Bloco de Notas;
//!   `inst_atalhos {mesa, barra}` -> lista de avisos (vazia = tudo certo); `inst_sair {codigo}`.

use serde::Serialize;
use serde_json::Value;
use std::io::{Read, Seek, SeekFrom, Write};
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{AppHandle, Emitter, Runtime};

use crate::processos::SEM_JANELA;
use crate::winreg;

pub const VERSAO: &str = env!("CARGO_PKG_VERSION");
pub const PACOTE_ICO: &[u8] = include_bytes!("../icons/pacote.ico");

/// O pacote anexado ao `.exe` (posicao do zip dentro do arquivo).
#[derive(Clone, Debug)]
pub struct Pacote {
    pub exe: PathBuf,
    pub inicio: u64,
    pub tamanho: u64,
}

pub struct Instalacao {
    pub pacote: Pacote,
    pub rodando: AtomicBool,
    /// Pasta da ultima instalacao (para `inst_abrir`, `inst_atalhos`, `inst_ver_registro`).
    pub destino: std::sync::Mutex<Option<PathBuf>>,
}

impl Instalacao {
    pub fn nova(pacote: Pacote) -> Self {
        Instalacao { pacote, rodando: AtomicBool::new(false), destino: std::sync::Mutex::new(None) }
    }
    pub fn destino(&self) -> Result<PathBuf, String> {
        self.destino.lock().unwrap_or_else(|e| e.into_inner()).clone().ok_or_else(|| "Ainda não instalei.".to_string())
    }
}

impl Pacote {
    fn zip(&self) -> Result<zip::ZipArchive<std::io::Cursor<Vec<u8>>>, String> {
        let mut f = std::fs::File::open(&self.exe).map_err(|e| e.to_string())?;
        f.seek(SeekFrom::Start(self.inicio)).map_err(|e| e.to_string())?;
        let mut buf = vec![0u8; self.tamanho as usize];
        f.read_exact(&mut buf).map_err(|e| e.to_string())?;
        zip::ZipArchive::new(std::io::Cursor::new(buf)).map_err(|_| "Pacote do instalador ilegível.".to_string())
    }

    /// `instalador.json` -> `{"central": true|false}`.
    pub fn com_central(&self) -> bool {
        let Ok(mut z) = self.zip() else { return true };
        let Ok(mut f) = z.by_name("instalador.json") else { return true };
        let mut s = String::new();
        let _ = f.read_to_string(&mut s);
        serde_json::from_str::<Value>(&s).ok().and_then(|v| v["central"].as_bool()).unwrap_or(true)
    }

    /// Nomes dos `.mrl` em `Pacotes/` (aceita tambem `Pacotes\`: o ZipFile do .NET Framework grava assim).
    pub fn pacotes(&self) -> Vec<String> {
        let Ok(z) = self.zip() else { return Vec::new() };
        let mut v: Vec<String> = z.file_names().filter(|n| (n.starts_with("Pacotes/") || n.starts_with("Pacotes\\")) && n.len() > 8).map(str::to_string).collect();
        v.sort();
        v
    }

    /// Extrai um `.mrl` do pacote para `pasta`.
    pub fn extrair(&self, nome: &str, pasta: &Path) -> Result<PathBuf, String> {
        let mut z = self.zip()?;
        let mut f = z.by_name(nome).map_err(|e| e.to_string())?;
        let base = nome.rsplit(['/', '\\']).next().filter(|b| !b.is_empty()).ok_or("nome inválido")?;
        let destino = pasta.join(base);
        let mut out = std::fs::File::create(&destino).map_err(|e| e.to_string())?;
        std::io::copy(&mut f, &mut out).map_err(|e| e.to_string())?;
        Ok(destino)
    }

    /// `capp.json` de dentro de um `.mrl` (que tambem e zip): nome e versao do app.
    pub fn cabecalho_do_app(&self, nome: &str) -> Option<Value> {
        let mut z = self.zip().ok()?;
        let mut f = z.by_name(nome).ok()?;
        let mut bytes = Vec::new();
        f.read_to_end(&mut bytes).ok()?;
        let mut mrl = zip::ZipArchive::new(std::io::Cursor::new(bytes)).ok()?;
        let mut cab = mrl.by_name("capp.json").ok()?;
        let mut s = String::new();
        cab.read_to_string(&mut s).ok()?;
        serde_json::from_str(s.trim_start_matches('\u{feff}')).ok()
    }

    /// Arquivos do primeiro app (`app/...`, primeiro nivel) para a previa do instalador de um app so.
    pub fn conteudo_do_app(&self) -> Vec<String> {
        let Some(nome) = self.pacotes().into_iter().next() else { return Vec::new() };
        let Ok(mut z) = self.zip() else { return Vec::new() };
        let Ok(mut f) = z.by_name(&nome) else { return Vec::new() };
        let mut bytes = Vec::new();
        if f.read_to_end(&mut bytes).is_err() {
            return Vec::new();
        }
        let Ok(mrl) = zip::ZipArchive::new(std::io::Cursor::new(bytes)) else { return Vec::new() };
        let mut v: Vec<String> = mrl
            .file_names()
            .filter_map(|n| n.strip_prefix("app/"))
            .filter_map(|n| {
                let mut p = n.splitn(2, '/');
                let primeiro = p.next()?;
                (!primeiro.is_empty()).then(|| if p.next().is_some() { format!("{primeiro}\\") } else { primeiro.to_string() })
            })
            .collect();
        v.sort();
        v.dedup();
        v
    }

    /// So o `.exe` (sem o zip anexado) — e isso que vira o `Central.exe` instalado.
    pub fn copiar_exe(&self, destino: &Path) -> Result<(), String> {
        let mut f = std::fs::File::open(&self.exe).map_err(|e| e.to_string())?;
        let mut out = std::fs::File::create(destino).map_err(|e| e.to_string())?;
        std::io::copy(&mut (&mut f).take(self.inicio), &mut out).map_err(|e| e.to_string())?;
        out.flush().map_err(|e| e.to_string())
    }
}

// ── informacoes ─────────────────────────────────────────────────────────────

pub fn comparar_versao(nova: &str, instalada: &str) -> &'static str {
    let num = |v: &str| v.trim().split('.').map(|p| p.trim().parse::<u64>().unwrap_or(0)).collect::<Vec<_>>();
    match num(nova).cmp(&num(instalada)) {
        std::cmp::Ordering::Greater => "atualizar",
        std::cmp::Ordering::Equal => "igual",
        std::cmp::Ordering::Less => "mais-nova",
    }
}

pub fn dest_padrao() -> String {
    PathBuf::from(std::env::var_os("LOCALAPPDATA").unwrap_or_default()).join("Central").to_string_lossy().into_owned()
}

fn win11() -> bool {
    winreg::ler(r"HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion", "CurrentBuild").and_then(|b| b.parse::<u32>().ok()).map(|b| b >= 22000).unwrap_or(false)
}

#[derive(Serialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Info {
    pub eh_central: bool,
    pub nome: String,
    pub versao: String,
    pub existente: Option<&'static str>,
    pub versao_instalada: Option<String>,
    pub pasta_instalada: Option<String>,
    pub dest_padrao: String,
    pub tamanho_mb: u64,
    pub win11: bool,
    pub pacotes: usize,
    pub auto: Option<String>,
}

pub fn info(p: &Pacote) -> Info {
    let eh_central = p.com_central();
    let pacotes = p.pacotes();
    let (mut nome, mut versao) = ("Central".to_string(), VERSAO.to_string());
    if !eh_central {
        if let Some(cab) = pacotes.first().and_then(|n| p.cabecalho_do_app(n)) {
            nome = cab["nome"].as_str().unwrap_or("App").to_string();
            versao = cab["versao"].as_str().unwrap_or("1.0.0").to_string();
        }
    }
    let versao_instalada = winreg::ler(winreg::chave_desinstalar(), "DisplayVersion");
    let pasta_instalada = winreg::ler(winreg::chave_desinstalar(), "InstallLocation").filter(|p| Path::new(p).join("Central.exe").is_file());
    let existente = match (&versao_instalada, &pasta_instalada, eh_central) {
        (Some(v), Some(_), true) => Some(comparar_versao(&versao, v)),
        _ => None,
    };
    let tamanho_mb = std::fs::metadata(&p.exe).map(|m| m.len() / (1024 * 1024)).unwrap_or(0).max(1);
    Info {
        eh_central,
        nome,
        versao,
        existente,
        versao_instalada,
        dest_padrao: pasta_instalada.clone().unwrap_or_else(dest_padrao),
        pasta_instalada,
        tamanho_mb,
        win11: win11(),
        pacotes: pacotes.len(),
        auto: std::env::var("CENTRAL_UI_AUTO").ok().filter(|s| !s.is_empty()),
    }
}

// ── pasta de destino ────────────────────────────────────────────────────────

/// Normaliza e confere a pasta.
pub fn validar(texto: &str) -> Result<String, String> {
    let t = texto.trim().trim_matches('"');
    if t.is_empty() {
        return Err("Escolha uma pasta.".into());
    }
    let p = PathBuf::from(crate::projeto::expandir(t));
    let ok = p.is_absolute() && !t.contains(['<', '>', '|', '?', '*', '"']) && !t.contains("..");
    if !ok {
        return Err("Esse endereço não é válido.".into());
    }
    if p.parent().is_none() || p.components().count() <= 1 {
        return Err("Escolha uma pasta, não o disco inteiro.".into());
    }
    if p.to_string_lossy().len() > 180 {
        return Err("O caminho é longo demais. Escolha uma pasta mais curta.".into());
    }
    // da para gravar? cria a pasta (se nao existir) e um arquivo de teste
    let existia = p.exists();
    if std::fs::create_dir_all(&p).is_err() {
        return Err("Não consigo gravar nessa pasta. Escolha outra.".into());
    }
    let teste = p.join(".testex");
    let pode = std::fs::write(&teste, b"x").is_ok();
    let _ = std::fs::remove_file(&teste);
    if !existia {
        let _ = std::fs::remove_dir(&p);
    }
    if !pode {
        return Err("Não consigo gravar nessa pasta. Escolha outra.".into());
    }
    Ok(p.to_string_lossy().into_owned())
}

pub fn livre_gb(texto: &str) -> Option<f64> {
    let mut p = PathBuf::from(crate::projeto::expandir(texto.trim()));
    while !p.exists() {
        p = p.parent()?.to_path_buf();
    }
    let w: Vec<u16> = p.to_string_lossy().encode_utf16().chain(std::iter::once(0)).collect();
    let mut livre = 0u64;
    unsafe { windows::Win32::Storage::FileSystem::GetDiskFreeSpaceExW(windows::core::PCWSTR(w.as_ptr()), Some(&mut livre), None, None) }.ok()?;
    Some((livre as f64 / 1024f64.powi(3) * 10.0).round() / 10.0)
}

#[derive(Serialize, Debug, PartialEq)]
pub struct Galho {
    pub nome: String,
    pub filhos: Vec<String>,
}

/// Previa do que fica na pasta depois de instalar.
pub fn arvore(p: &Pacote, dest: &str, sub: &str) -> Vec<Galho> {
    let dest = Path::new(dest);
    let apps: Vec<String> = p
        .pacotes()
        .iter()
        .map(|n| p.cabecalho_do_app(n).and_then(|c| c["pasta"].as_str().or(c["nome"].as_str()).map(str::to_string)).unwrap_or_else(|| n.trim_start_matches("Pacotes/").trim_end_matches(".mrl").to_string()))
        .collect();
    if !sub.is_empty() {
        return vec![Galho { nome: sub.to_string(), filhos: p.conteudo_do_app() }];
    }
    let mut existentes: Vec<String> = std::fs::read_dir(dest.join("Apps")).map(|l| l.flatten().map(|e| e.file_name().to_string_lossy().into_owned()).collect()).unwrap_or_default();
    existentes.extend(apps);
    existentes.sort();
    existentes.dedup();
    let mut v = Vec::new();
    if p.com_central() {
        v.push(Galho { nome: "Central.exe".into(), filhos: vec![] });
        v.push(Galho { nome: "Engine".into(), filhos: vec!["central.ps1".into()] });
    }
    v.push(Galho { nome: "Apps".into(), filhos: existentes });
    v.push(Galho { nome: "Entrada".into(), filhos: vec![] });
    v.push(Galho { nome: "Logs".into(), filhos: vec!["engine.log".into()] });
    v
}

// ── instalar ────────────────────────────────────────────────────────────────

struct Passos<'a, R: Runtime> {
    app: &'a AppHandle<R>,
}

impl<R: Runtime> Passos<'_, R> {
    fn passo(&self, pct: f64, passo: &str) {
        let _ = self.app.emit("inst-passo", serde_json::json!({ "pct": pct, "passo": passo }));
    }
    fn linha(&self, pct: f64, linha: &str) {
        let _ = self.app.emit("inst-passo", serde_json::json!({ "pct": pct, "linha": linha }));
    }
}

pub fn registrar_no_windows(dest: &Path, versao: &str) -> bool {
    let exe = dest.join("Central.exe");
    let ico = dest.join("pacote.ico");
    let cls = winreg::chave_classes();
    let mut ok = true;
    for ext in [".mrl", ".capp"] {
        ok &= winreg::gravar(&format!(r"{cls}\{ext}"), "", "REG_SZ", "Central.Pacote");
    }
    ok &= winreg::gravar(&format!(r"{cls}\Central.Pacote"), "", "REG_SZ", "Pacote da Central (.mrl)");
    ok &= winreg::gravar(&format!(r"{cls}\Central.Pacote\DefaultIcon"), "", "REG_SZ", &ico.to_string_lossy());
    ok &= winreg::gravar(&format!(r"{cls}\Central.Pacote\shell\open"), "", "REG_SZ", "Instalar na Central");
    ok &= winreg::gravar(&format!(r"{cls}\Central.Pacote\shell\open\command"), "", "REG_SZ", &format!("\"{}\" \"%1\"", exe.display()));
    let u = winreg::chave_desinstalar();
    ok &= winreg::gravar(u, "DisplayName", "REG_SZ", "Central");
    ok &= winreg::gravar(u, "DisplayVersion", "REG_SZ", versao);
    ok &= winreg::gravar(u, "Publisher", "REG_SZ", "@mais_um_murilo");
    ok &= winreg::gravar(u, "InstallLocation", "REG_SZ", &dest.to_string_lossy());
    ok &= winreg::gravar(u, "DisplayIcon", "REG_SZ", &exe.to_string_lossy());
    ok &= winreg::gravar(u, "UninstallString", "REG_SZ", &format!("\"{}\" --desinstalar", exe.display()));
    ok &= winreg::gravar(u, "NoModify", "REG_DWORD", "1");
    ok &= winreg::gravar(u, "NoRepair", "REG_DWORD", "1");
    ok
}

pub fn pasta_menu_iniciar() -> PathBuf {
    PathBuf::from(std::env::var_os("APPDATA").unwrap_or_default()).join(r"Microsoft\Windows\Start Menu\Programs")
}

pub fn pasta_area_de_trabalho() -> PathBuf {
    winreg::ler(r"HKCU\Software\Microsoft\Windows\CurrentVersion\Explorer\Shell Folders", "Desktop")
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from(std::env::var_os("USERPROFILE").unwrap_or_default()).join("Desktop"))
}

pub fn criar_atalho(alvo: &Path, lnk: &Path) -> Result<(), String> {
    let mut l = mslnk::ShellLink::new(alvo).map_err(|e| e.to_string())?;
    l.set_working_dir(alvo.parent().map(|p| p.to_string_lossy().into_owned()));
    l.create_lnk(lnk).map_err(|e| e.to_string())
}

/// Script para fixar na barra (no Windows 11 o sistema nao deixa).
const FIXAR: &str = "$ErrorActionPreference='Stop'; $l=$env:CENTRAL_LNK; $f=(New-Object -ComObject Shell.Application).Namespace([IO.Path]::GetDirectoryName($l)); $i=$f.ParseName([IO.Path]::GetFileName($l)); foreach($v in $i.Verbs()){ $n=($v.Name -replace '&',''); if($n -match '^(Desafixar da barra de tarefas|Unpin from taskbar)$'){ exit 0 }; if($n -match '^(Fixar na barra de tarefas|Pin to taskbar)$'){ $v.DoIt(); exit 0 } }; exit 1";

pub fn atalhos(dest: &Path, mesa: bool, barra: bool) -> Vec<String> {
    let mut avisos = Vec::new();
    if winreg::em_teste() {
        return avisos;
    }
    let exe = dest.join("Central.exe");
    let menu = pasta_menu_iniciar().join("Central.lnk");
    if mesa {
        if let Err(e) = criar_atalho(&exe, &pasta_area_de_trabalho().join("Central.lnk")) {
            avisos.push(format!("Não consegui criar o atalho na área de trabalho: {e}"));
        }
    }
    if barra {
        if !menu.is_file() {
            avisos.push("Atalho do programa não encontrado para fixar.".into());
        } else {
            let ok = Command::new("powershell").args(["-NoProfile", "-Command", FIXAR]).env("CENTRAL_LNK", &menu).creation_flags(SEM_JANELA).status().map(|s| s.success()).unwrap_or(false);
            if !ok {
                avisos.push("O Windows não deixou fixar pelo programa (no Windows 11 isso não é permitido). Arraste o atalho do Menu Iniciar para a barra de tarefas.".into());
            }
        }
    }
    avisos
}

/// A instalacao em si (roda numa thread). Devolve `(pendente, avisos)` ou o erro.
fn instalar<R: Runtime>(app: &AppHandle<R>, p: &Pacote, dest: &Path) -> Result<bool, String> {
    let s = Passos { app };
    let com_central = p.com_central();
    s.passo(0.05, "Preparando o programa");
    for sub in ["Apps", "Engine", "Entrada", "Logs"] {
        std::fs::create_dir_all(dest.join(sub)).map_err(|e| format!("Não consegui criar a pasta {}: {e}", dest.join(sub).display()))?;
    }
    let mut pendente = false;
    if com_central {
        s.passo(0.12, "Copiando a Central…");
        let alvo = dest.join("Central.exe");
        let mesmo = std::fs::canonicalize(&alvo).ok() == std::fs::canonicalize(&p.exe).ok();
        if !mesmo {
            match p.copiar_exe(&alvo) {
                Ok(()) => s.linha(0.2, "Central.exe copiado"),
                Err(_) if alvo.is_file() => {
                    // a Central instalada esta aberta: deixa a nova ao lado, com o hash (auto-atualizacao)
                    let novo = dest.join(crate::atualizacao::NOVO);
                    p.copiar_exe(&novo).map_err(|e| format!("Não consegui copiar a Central: {e}"))?;
                    let h = crate::atualizacao::sha256(&novo)?;
                    std::fs::write(dest.join(format!("{}.sha256", crate::atualizacao::NOVO)), h).map_err(|e| e.to_string())?;
                    s.linha(0.2, "A Central está aberta: a versão nova entra quando ela for reaberta.");
                    pendente = true;
                }
                Err(e) => return Err(format!("Não consegui copiar a Central: {e}")),
            }
        }
        std::fs::write(dest.join("pacote.ico"), PACOTE_ICO).map_err(|e| e.to_string())?;
    }
    std::fs::write(dest.join("Engine").join("central.ps1"), crate::motor::MOTOR).map_err(|e| format!("Não consegui gravar o motor: {e}"))?;
    let pacotes = p.pacotes();
    if !pacotes.is_empty() {
        let tmp = std::env::temp_dir().join(format!("central-inst-{}", std::process::id()));
        std::fs::create_dir_all(&tmp).map_err(|e| e.to_string())?;
        let n = pacotes.len() as f64;
        for (i, nome) in pacotes.iter().enumerate() {
            let pct = 0.3 + 0.5 * (i as f64 / n);
            let rotulo = p.cabecalho_do_app(nome).and_then(|c| c["nome"].as_str().map(str::to_string)).unwrap_or_else(|| nome[8..].to_string());
            s.passo(pct, &format!("Instalando {rotulo}"));
            let mrl = p.extrair(nome, &tmp)?;
            let args = vec!["install".to_string(), mrl.to_string_lossy().into_owned(), "-Sim".into(), "-Raiz".into(), dest.to_string_lossy().into_owned()];
            let r = crate::motor::rodar_com_linhas(dest, &args, None, &mut |l| s.linha(pct, l.trim()))?;
            if r.code != 0 {
                let erro = r.resultado.as_ref().and_then(|v| v["erro"].as_str().map(str::to_string)).unwrap_or_else(|| format!("{rotulo} não foi instalado."));
                let _ = std::fs::remove_dir_all(&tmp);
                return Err(erro);
            }
        }
        let _ = std::fs::remove_dir_all(&tmp);
    }
    if com_central {
        if !winreg::em_teste() && !crate::admin::admin_disponivel() {
            s.passo(0.85, "Permissão de administrador");
            s.linha(0.85, "Pedindo a permissão de administrador (uma vez, para a limpeza profunda)…");
            let exe = dest.join("Central.exe");
            let ps = "try { $p = Start-Process -FilePath $env:CENTRAL_EXE -ArgumentList '--preparar-admin' -Verb RunAs -Wait -PassThru -WindowStyle Hidden; exit $p.ExitCode } catch { exit 99 }";
            let ok = Command::new("powershell").args(["-NoProfile", "-Command", ps]).env("CENTRAL_EXE", &exe).creation_flags(SEM_JANELA).status().map(|s| s.success()).unwrap_or(false);
            s.linha(0.88, if ok { "Permissão de administrador preparada: a limpeza não vai pedir de novo." } else { "A limpeza profunda vai pedir a permissão a cada vez." });
        }
        s.passo(0.9, "Criando os atalhos");
        if !winreg::em_teste() {
            match criar_atalho(&dest.join("Central.exe"), &pasta_menu_iniciar().join("Central.lnk")) {
                Ok(()) => s.linha(0.92, "Atalhos criados (Menu Iniciar)."),
                Err(e) => s.linha(0.92, &format!("Não consegui criar atalhos: {e}")),
            }
        }
        s.passo(0.95, "Registrando no Windows");
        s.linha(
            0.97,
            if registrar_no_windows(dest, VERSAO) {
                "Registrado no Windows (arquivos .mrl abrem na Central; aparece em Aplicativos instalados)."
            } else {
                "O registro no Windows falhou em parte."
            },
        );
    }
    s.passo(1.0, "Pronto");
    Ok(pendente)
}

pub fn executar<R: Runtime>(app: &AppHandle<R>, inst: std::sync::Arc<Instalacao>, dest: String) -> Result<(), String> {
    if inst.rodando.swap(true, Ordering::SeqCst) {
        return Err("Já está instalando.".into());
    }
    let dest = match validar(&dest) {
        Ok(d) => PathBuf::from(d),
        Err(e) => {
            inst.rodando.store(false, Ordering::SeqCst);
            return Err(e);
        }
    };
    *inst.destino.lock().unwrap_or_else(|e| e.into_inner()) = Some(dest.clone());
    let app = app.clone();
    std::thread::spawn(move || {
        let r = instalar(&app, &inst.pacote, &dest);
        inst.rodando.store(false, Ordering::SeqCst);
        let fim = match r {
            Ok(pendente) => serde_json::json!({ "ok": true, "pendente": pendente }),
            Err(e) => serde_json::json!({ "ok": false, "erro": e }),
        };
        let _ = app.emit("inst-fim", fim);
    });
    Ok(())
}

/// Fecha toda Central aberta (menos este processo): `taskkill /F /T /IM Central.exe /FI "PID ne <eu>"`.
pub fn fechar_tudo() -> bool {
    Command::new("taskkill")
        .args(["/F", "/T", "/IM", "Central.exe", "/FI", &format!("PID ne {}", std::process::id())])
        .creation_flags(SEM_JANELA)
        .status()
        .map(|s| s.success())
        .unwrap_or(false)
}

pub fn abrir_central(dest: &Path) -> Result<(), String> {
    let exe = dest.join("Central.exe");
    if !exe.is_file() {
        return Err("Não achei a Central instalada.".into());
    }
    Command::new(&exe).current_dir(dest).spawn().map(|_| ()).map_err(|e| e.to_string())
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn compara_versoes() {
        assert_eq!(comparar_versao("1.8.11", "1.8.2"), "atualizar");
        assert_eq!(comparar_versao("1.8.11", "1.8.11"), "igual");
        assert_eq!(comparar_versao("1.8.9", "1.10.0"), "mais-nova");
    }

    #[test]
    fn valida_pasta_com_as_mensagens_do_original() {
        assert_eq!(validar("  ").unwrap_err(), "Escolha uma pasta.");
        assert_eq!(validar("C:\\").unwrap_err(), "Escolha uma pasta, não o disco inteiro.");
        assert_eq!(validar("pasta relativa").unwrap_err(), "Esse endereço não é válido.");
        assert_eq!(validar("C:\\a|b").unwrap_err(), "Esse endereço não é válido.");
        let longo = format!("C:\\{}", "x".repeat(200));
        assert!(validar(&longo).unwrap_err().contains("longo demais"));
        let ok = std::env::temp_dir().join(format!("central teste inst {}", std::process::id()));
        assert_eq!(validar(&format!("\"{}\"", ok.display())).unwrap(), ok.to_string_lossy());
        assert!(!ok.exists(), "nao deixa pasta criada so para testar");
    }

    #[test]
    fn espaco_livre_sobe_ate_achar_pasta_que_existe() {
        let g = livre_gb("C:\\nao\\existe\\ainda").unwrap();
        assert!(g > 0.0);
    }

    fn instalador_original() -> Option<Pacote> {
        let l = PathBuf::from("C:\\Central\\Pacotes\\launcher_central.exe");
        let (inicio, tamanho) = crate::setup::achar_pacote(&l)?;
        Some(Pacote { exe: l, inicio, tamanho })
    }

    #[test]
    fn le_o_instalador_original() {
        // o launcher_central.exe guardado e do tipo "so a Central": instalador.json {"central":true}, sem pacotes
        let Some(p) = instalador_original() else { return };
        assert!(p.com_central());
        let tmp = std::env::temp_dir().join(format!("central-teste-exe-{}", std::process::id()));
        std::fs::create_dir_all(&tmp).unwrap();
        let exe = tmp.join("Central.exe");
        p.copiar_exe(&exe).unwrap();
        assert_eq!(std::fs::metadata(&exe).unwrap().len(), p.inicio);
        assert!(crate::setup::achar_pacote(&exe).is_none(), "a Central copiada nao carrega o zip");
        let a = arvore(&p, &tmp.to_string_lossy(), "");
        assert!(a.iter().any(|g| g.nome == "Central.exe") && a.iter().any(|g| g.nome == "Engine"));
    }

    fn zip_de(arquivos: &[(&str, &[u8])]) -> Vec<u8> {
        let mut buf = std::io::Cursor::new(Vec::new());
        {
            let mut z = zip::ZipWriter::new(&mut buf);
            let op = zip::write::SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);
            for (n, d) in arquivos {
                z.start_file(*n, op).unwrap();
                z.write_all(d).unwrap();
            }
            z.finish().unwrap();
        }
        buf.into_inner()
    }

    #[test]
    fn instalador_sintetico_de_um_app() {
        let mrl = zip_de(&[("capp.json", br#"{"nome":"Meu App","versao":"2.1.0","pasta":"MeuApp"}"#), ("app/central.json", b"{}"), ("app/server.js", b"x"), ("app/public/a.html", b"y")]);
        let payload = zip_de(&[("instalador.json", br#"{"central":false}"#), ("Pacotes/meu-app.mrl", &mrl)]);
        let exe = std::env::temp_dir().join(format!("central-teste-sint-{}.exe", std::process::id()));
        let cabeca = b"MZ exe de mentira".to_vec();
        let mut tudo = cabeca.clone();
        tudo.extend_from_slice(&payload);
        tudo.extend_from_slice(&(payload.len() as u64).to_le_bytes());
        tudo.extend_from_slice(crate::setup::MARCA);
        std::fs::write(&exe, tudo).unwrap();
        let (inicio, tamanho) = crate::setup::achar_pacote(&exe).unwrap();
        let p = Pacote { exe, inicio, tamanho };
        assert!(!p.com_central());
        assert_eq!(p.pacotes(), vec!["Pacotes/meu-app.mrl".to_string()]);
        assert_eq!(p.cabecalho_do_app("Pacotes/meu-app.mrl").unwrap()["versao"], "2.1.0");
        assert_eq!(p.conteudo_do_app(), vec!["central.json", "public\\", "server.js"]);
        let i = info(&p);
        assert!(!i.eh_central && i.nome == "Meu App" && i.versao == "2.1.0" && i.pacotes == 1);
        let tmp = std::env::temp_dir().join(format!("central-teste-sint-x-{}", std::process::id()));
        std::fs::create_dir_all(&tmp).unwrap();
        let extraido = p.extrair("Pacotes/meu-app.mrl", &tmp).unwrap();
        assert_eq!(std::fs::read(extraido).unwrap(), mrl);
        let a = arvore(&p, &tmp.to_string_lossy(), "");
        assert!(a.iter().any(|g| g.nome == "Apps" && g.filhos.contains(&"MeuApp".to_string())));
        assert!(!a.iter().any(|g| g.nome == "Central.exe"), "instalador de app nao traz a Central");
    }
}
