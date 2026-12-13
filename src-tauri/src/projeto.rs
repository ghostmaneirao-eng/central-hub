//! Grupo `project`: tamanho, limpeza e desinstalacao de um app.
//!
//! - `project_size {path}` -> bytes da pasta.
//! - `scan_cleanable {path, targets}` -> `[{name, path, size, is_dir}]` do que casa com `targets`
//!   (padrao: node_modules, __pycache__, .venv, *.bak, *.old, *.log). Nao desce no que ja casou nem em `.git`.
//! - `clean_items {project, items, targets}` -> bytes liberados. So apaga item **dentro** do app e que
//!   casa com `targets`. E o "Limpar" da interface:
//!   "Apaga só o que o app recria sozinho".
//! - `discover_installs {path}` -> `[{kind, value, source}]`: o que os scripts do app instalam fora da pasta
//!   (pip, winget, npm -g, ollama pull, schtasks /create).
//! - `uninstall_preview {path, spec, optional, others}` -> itens `{kind, value, label, detail, source, size,
//!   exists, checked, shared_by}`. Itens usados por outros apps (`others` = pastas deles) vem desmarcados.
//! - `uninstall_project {path, sel}` -> `{trashed, log}`: encerra os processos do app, remove o que foi
//!   marcado e manda a pasta do app para a **Lixeira**.

use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::Command;

use crate::processos::SEM_JANELA;

// ── tamanho ─────────────────────────────────────────────────────────────────

/// Soma os arquivos sem seguir atalhos/junctions (evita contar a mesma coisa duas vezes ou entrar em laco).
pub fn tamanho(path: &Path) -> u64 {
    let Ok(meta) = std::fs::symlink_metadata(path) else { return 0 };
    if meta.is_file() {
        return meta.len();
    }
    let mut total = 0u64;
    let mut pilha = vec![path.to_path_buf()];
    while let Some(p) = pilha.pop() {
        let Ok(ler) = std::fs::read_dir(&p) else { continue };
        for e in ler.flatten() {
            let Ok(meta) = std::fs::symlink_metadata(e.path()) else { continue };
            if meta.file_type().is_symlink() {
                continue;
            }
            if meta.is_dir() {
                pilha.push(e.path());
            } else {
                total += meta.len();
            }
        }
    }
    total
}

// ── seguranca ───────────────────────────────────────────────────────────────

fn env_path(nome: &str) -> Option<PathBuf> {
    std::env::var_os(nome).map(PathBuf::from)
}

/// Expande `%VAR%` (as specs do `central.json` usam `%APPDATA%` etc.).
pub fn expandir(s: &str) -> String {
    let mut out = String::new();
    let mut resto = s;
    while let Some(i) = resto.find('%') {
        out.push_str(&resto[..i]);
        let depois = &resto[i + 1..];
        match depois.find('%') {
            Some(j) => {
                let nome = &depois[..j];
                match std::env::var(nome) {
                    Ok(v) if !nome.is_empty() => out.push_str(&v),
                    _ => {
                        out.push('%');
                        out.push_str(nome);
                        out.push('%');
                    }
                }
                resto = &depois[j + 1..];
            }
            None => {
                out.push('%');
                resto = depois;
            }
        }
    }
    out.push_str(resto);
    out
}

fn normal(p: &Path) -> String {
    p.to_string_lossy().replace('/', "\\").trim_end_matches('\\').to_lowercase()
}

/// Pastas que nunca podem ser apagadas inteiras (raizes, sistema, perfil, a propria Central).
pub fn caminho_protegido(p: &Path) -> bool {
    let n = normal(p);
    if n.is_empty() || n.contains("..") || p.components().count() <= 2 {
        return true; // "C:\" ou "C:\Pasta": amplo demais
    }
    let mut proibidos: Vec<PathBuf> = ["SystemRoot", "ProgramFiles", "ProgramFiles(x86)", "ProgramData", "USERPROFILE", "APPDATA", "LOCALAPPDATA", "TEMP"]
        .iter()
        .filter_map(|v| env_path(v))
        .collect();
    if let Some(u) = env_path("USERPROFILE") {
        for s in ["Documents", "Desktop", "Downloads", "Pictures", "Videos", "Music", "AppData", "OneDrive"] {
            proibidos.push(u.join(s));
        }
    }
    if let Ok(r) = crate::registro::raiz() {
        for s in ["", "Apps", "Engine", "Entrada", "Logs"] {
            proibidos.push(if s.is_empty() { r.clone() } else { r.join(s) });
        }
    }
    proibidos.iter().any(|x| normal(x) == n)
}

fn dentro_de(filho: &Path, pai: &Path) -> bool {
    let (f, p) = (normal(filho), normal(pai));
    f.len() > p.len() && f.starts_with(&p) && f.as_bytes()[p.len()] == b'\\'
}

// ── limpeza ─────────────────────────────────────────────────────────────────

/// `*.log` casa por extensao; `node_modules` casa pelo nome exato (sem diferenciar maiusculas).
pub fn casa(nome: &str, padrao: &str) -> bool {
    let (n, p) = (nome.to_lowercase(), padrao.to_lowercase());
    match p.strip_prefix('*') {
        Some(fim) => n.ends_with(fim) && n.len() > fim.len(),
        None => n == p,
    }
}

#[derive(Serialize, Debug, Clone, PartialEq)]
pub struct Limpavel {
    pub name: String,
    pub path: String,
    pub size: u64,
    pub is_dir: bool,
}

pub fn scan_cleanable(raiz: &Path, targets: &[String]) -> Vec<Limpavel> {
    let mut out = Vec::new();
    let mut pilha = vec![(raiz.to_path_buf(), 0usize)];
    while let Some((p, prof)) = pilha.pop() {
        let Ok(ler) = std::fs::read_dir(&p) else { continue };
        for e in ler.flatten() {
            let nome = e.file_name().to_string_lossy().to_string();
            let Ok(meta) = std::fs::symlink_metadata(e.path()) else { continue };
            if meta.file_type().is_symlink() {
                continue;
            }
            if targets.iter().any(|t| casa(&nome, t)) {
                out.push(Limpavel { size: tamanho(&e.path()), path: e.path().to_string_lossy().into_owned(), name: nome, is_dir: meta.is_dir() });
            } else if meta.is_dir() && nome != ".git" && prof < 8 {
                pilha.push((e.path(), prof + 1));
            }
        }
    }
    out.sort_by_key(|l| std::cmp::Reverse(l.size));
    out
}

/// Apaga os itens escolhidos; devolve os bytes liberados. Recusa o que nao for do app ou nao casar com `targets`.
pub fn clean_items(projeto: &Path, itens: &[String], targets: &[String]) -> Result<u64, String> {
    let mut liberado = 0;
    for i in itens {
        let p = Path::new(i);
        let nome = p.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
        if !dentro_de(p, projeto) || !targets.iter().any(|t| casa(&nome, t)) || caminho_protegido(p) {
            return Err(format!("Item recusado por seguranca: {i}"));
        }
        let tam = tamanho(p);
        let r = if p.is_dir() { std::fs::remove_dir_all(p) } else { std::fs::remove_file(p) };
        if r.is_ok() {
            liberado += tam;
        }
    }
    Ok(liberado)
}

// ── o que os scripts instalam ───────────────────────────────────────────────

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
pub struct Instalado {
    pub kind: String,
    pub value: String,
    pub source: String,
}

fn limpar_nome(s: &str) -> Option<String> {
    let v = s.trim_matches(|c: char| c == '"' || c == '\'' || c == ',' || c == ';' || c == ')' || c == '(');
    let v = v.split(['=', '<', '>', '[']).next().unwrap_or("").to_string(); // pip: tira a versao
    let ok = !v.is_empty() && !v.starts_with('-') && !v.starts_with('$') && !v.starts_with('%') && v.chars().all(|c| c.is_ascii_alphanumeric() || "-_.@/:".contains(c));
    ok.then_some(v)
}

/// Le um script e acha instalacoes "fora da pasta". Regras simples por linha.
pub fn achar_instalacoes(texto: &str, source: &str) -> Vec<Instalado> {
    let mut out = Vec::new();
    let mut add = |kind: &str, v: &str| {
        if let Some(value) = limpar_nome(v) {
            if !out.iter().any(|x: &Instalado| x.kind == kind && x.value == value) {
                out.push(Instalado { kind: kind.into(), value, source: source.into() });
            }
        }
    };
    for linha in texto.lines() {
        let l = linha.trim();
        if l.starts_with('#') || l.starts_with("REM ") || l.starts_with("::") || l.starts_with("//") {
            continue;
        }
        let palavras: Vec<&str> = l.split_whitespace().collect();
        let baixo: Vec<String> = palavras.iter().map(|p| p.to_lowercase()).collect();
        for (i, w) in baixo.iter().enumerate() {
            let resto = || palavras[i + 1..].iter().filter(|p| !p.starts_with('-')).copied().collect::<Vec<_>>();
            match w.as_str() {
                "pip" | "pip3" | "pip.exe" if baixo.get(i + 1).map(String::as_str) == Some("install") => {
                    for p in palavras[i + 2..].iter().filter(|p| !p.starts_with('-')) {
                        if p.ends_with(".txt") || p.contains('\\') || p.contains('/') || *p == "." {
                            continue; // -r requirements.txt, caminhos locais
                        }
                        add("pip", p);
                    }
                }
                "winget" if baixo.get(i + 1).map(String::as_str) == Some("install") => {
                    let id = palavras.iter().position(|p| p.eq_ignore_ascii_case("--id")).and_then(|j| palavras.get(j + 1)).copied();
                    if let Some(id) = id.or_else(|| resto().get(1).copied()) {
                        add("winget", id);
                    }
                }
                "npm" if (baixo.get(i + 1).map(String::as_str) == Some("install") || baixo.get(i + 1).map(String::as_str) == Some("i"))
                    && baixo.iter().any(|x| x == "-g" || x == "--global") =>
                {
                    for p in resto().iter().skip(1) {
                        add("npm", p);
                    }
                }
                "ollama" if matches!(baixo.get(i + 1).map(String::as_str), Some("pull") | Some("create")) => {
                    if let Some(m) = palavras.get(i + 2) {
                        add("ollama", m);
                    }
                }
                "schtasks" | "schtasks.exe" if baixo.iter().any(|x| x == "/create") => {
                    if let Some(j) = baixo.iter().position(|x| x == "/tn") {
                        if let Some(n) = palavras.get(j + 1) {
                            add("task", n);
                        }
                    }
                }
                _ => {}
            }
        }
    }
    out
}

const EXT_SCRIPT: &[&str] = &["bat", "cmd", "ps1", "psm1", "py", "pyw", "sh", "js", "mjs"];

pub fn discover_installs(raiz: &Path) -> Vec<Instalado> {
    let mut out: Vec<Instalado> = Vec::new();
    let mut pilha = vec![(raiz.to_path_buf(), 0usize)];
    let mut lidos = 0;
    while let Some((p, prof)) = pilha.pop() {
        let Ok(ler) = std::fs::read_dir(&p) else { continue };
        for e in ler.flatten() {
            let nome = e.file_name().to_string_lossy().to_lowercase();
            let path = e.path();
            if path.is_dir() {
                let pular = ["node_modules", ".venv", "venv", ".git", "__pycache__", "dist", "build", "target"].contains(&nome.as_str());
                if !pular && prof < 3 {
                    pilha.push((path, prof + 1));
                }
                continue;
            }
            let ext = path.extension().map(|x| x.to_string_lossy().to_lowercase()).unwrap_or_default();
            if !EXT_SCRIPT.contains(&ext.as_str()) || lidos > 300 {
                continue;
            }
            if std::fs::metadata(&path).map(|m| m.len() > 512 * 1024).unwrap_or(true) {
                continue;
            }
            lidos += 1;
            let Ok(b) = std::fs::read(&path) else { continue };
            let rel = path.strip_prefix(raiz).unwrap_or(&path).to_string_lossy().into_owned();
            for i in achar_instalacoes(&String::from_utf8_lossy(&b), &rel) {
                if !out.iter().any(|x| x.kind == i.kind && x.value == i.value) {
                    out.push(i);
                }
            }
        }
    }
    out
}

// ── desinstalar: previa ─────────────────────────────────────────────────────

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Default)]
pub struct Spec {
    #[serde(default)]
    pub dirs: Vec<String>,
    #[serde(default)]
    pub files: Vec<String>,
    #[serde(default)]
    pub run_values: Vec<String>,
    #[serde(default)]
    pub pip: Vec<String>,
    #[serde(default)]
    pub ollama: Vec<String>,
    #[serde(default)]
    pub winget: Vec<String>,
    #[serde(default)]
    pub npm: Vec<String>,
    #[serde(default)]
    pub tasks: Vec<String>,
}

#[derive(Serialize, Debug, Clone, PartialEq)]
pub struct Item {
    pub kind: String,
    pub value: String,
    pub label: String,
    pub detail: String,
    pub source: Option<String>,
    pub size: u64,
    pub exists: bool,
    pub checked: bool,
    pub shared_by: Vec<String>,
}

fn saida(prog: &str, args: &[&str]) -> Option<String> {
    let out = Command::new(prog).args(args).creation_flags(SEM_JANELA).output().ok()?;
    Some(String::from_utf8_lossy(&out.stdout).into_owned() + &String::from_utf8_lossy(&out.stderr))
}

fn existe_run(nome: &str) -> bool {
    saida("reg", &["query", r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run", "/v", nome]).map(|s| s.contains(nome) && !s.to_lowercase().contains("erro")).unwrap_or(false)
}

fn existe_tarefa(nome: &str) -> bool {
    Command::new("schtasks").args(["/query", "/tn", nome]).creation_flags(SEM_JANELA).output().map(|o| o.status.success()).unwrap_or(false)
}

/// Lista o que ja esta instalado de cada tipo (uma chamada por tipo, so se for preciso).
#[derive(Default)]
struct Instalados {
    pip: Option<Vec<String>>,
    npm: Option<String>,
    ollama: Option<String>,
}

impl Instalados {
    fn tem(&mut self, kind: &str, valor: &str) -> bool {
        let v = valor.to_lowercase();
        match kind {
            "pip" => {
                let lista = self.pip.get_or_insert_with(|| {
                    let py = crate::processos::achar_python().map(|p| p.to_string_lossy().into_owned()).unwrap_or_else(|| "python".into());
                    let txt = saida(&py, &["-m", "pip", "list", "--format=json"]).unwrap_or_default();
                    serde_json::from_str::<Vec<Value>>(txt.lines().find(|l| l.trim_start().starts_with('[')).unwrap_or("[]"))
                        .unwrap_or_default()
                        .iter()
                        .filter_map(|x| x["name"].as_str().map(|s| s.to_lowercase().replace('_', "-")))
                        .collect()
                });
                lista.contains(&v.replace('_', "-"))
            }
            "npm" => self.npm.get_or_insert_with(|| saida("cmd", &["/C", "npm", "ls", "-g", "--depth=0"]).unwrap_or_default().to_lowercase()).contains(&v),
            "ollama" => self.ollama.get_or_insert_with(|| saida("ollama", &["list"]).unwrap_or_default().to_lowercase()).contains(&v),
            "winget" => saida("winget", &["list", "--id", valor, "-e", "--disable-interactivity"]).map(|s| s.to_lowercase().contains(&v)).unwrap_or(false),
            _ => false,
        }
    }
}

/// Le `central.json` de outra pasta de app: (nome, spec + optional).
fn spec_de_outro(pasta: &Path) -> Option<(String, Spec, Spec)> {
    let t = std::fs::read_to_string(pasta.join("central.json")).ok()?;
    let v: Value = serde_json::from_str(t.trim_start_matches('\u{feff}')).ok()?;
    let nome = v["name"].as_str().map(str::to_string).unwrap_or_else(|| pasta.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default());
    let spec = serde_json::from_value(v["spec"].clone()).unwrap_or_default();
    let opt = serde_json::from_value(v["optional"].clone()).unwrap_or_default();
    Some((nome, spec, opt))
}

fn valores(s: &Spec, kind: &str) -> Vec<String> {
    match kind {
        "dir" => s.dirs.clone(),
        "file" => s.files.clone(),
        "run" => s.run_values.clone(),
        "pip" => s.pip.clone(),
        "ollama" => s.ollama.clone(),
        "winget" => s.winget.clone(),
        "npm" => s.npm.clone(),
        "task" => s.tasks.clone(),
        _ => Vec::new(),
    }
}

const TIPOS: &[&str] = &["dir", "file", "run", "task", "pip", "winget", "npm", "ollama"];

pub fn uninstall_preview(app: &Path, spec: &Spec, optional: &Spec, others: &[String]) -> Vec<Item> {
    let outros: Vec<(String, Spec, Spec)> = others.iter().filter_map(|o| spec_de_outro(Path::new(o))).collect();
    let mut inst = Instalados::default();
    let mut itens = vec![Item {
        kind: "folder".into(),
        value: app.to_string_lossy().into_owned(),
        label: "Pasta do app e tudo dentro dela".into(),
        detail: "vai para a Lixeira".into(),
        source: None,
        size: tamanho(app),
        exists: app.is_dir(),
        checked: true,
        shared_by: Vec::new(),
    }];
    let descobertos = discover_installs(app);
    for (opcional, s) in [(false, spec), (true, optional)] {
        for &kind in TIPOS {
            let mut vals = valores(s, kind);
            if !opcional {
                vals.extend(descobertos.iter().filter(|d| d.kind == kind).map(|d| d.value.clone()));
            }
            for valor in vals {
                if itens.iter().any(|i| i.kind == kind && i.value.eq_ignore_ascii_case(&valor)) {
                    continue;
                }
                let shared_by: Vec<String> = outros
                    .iter()
                    .filter(|(_, a, b)| valores(a, kind).iter().chain(valores(b, kind).iter()).any(|x| x.eq_ignore_ascii_case(&valor)))
                    .map(|(n, _, _)| n.clone())
                    .collect();
                let source = descobertos.iter().find(|d| d.kind == kind && d.value == valor).map(|d| d.source.clone());
                let (label, detail, exists, size, protegido) = match kind {
                    "dir" | "file" => {
                        let p = PathBuf::from(expandir(&valor));
                        let prot = caminho_protegido(&p);
                        let detail = if prot { "uso comum no Windows" } else if kind == "dir" { "pasta de dados" } else { "atalho / arquivo" };
                        (p.to_string_lossy().into_owned(), detail.to_string(), p.exists(), if p.exists() { tamanho(&p) } else { 0 }, prot)
                    }
                    "run" => (format!("Inicialização automática: {valor}"), "registro do usuário".into(), existe_run(&valor), 0, false),
                    "task" => (format!("Tarefa agendada: {valor}"), "Agendador de Tarefas".into(), existe_tarefa(&valor), 0, false),
                    "pip" => (format!("Pacote Python: {valor}"), "pip".into(), inst.tem("pip", &valor), 0, false),
                    "npm" => (format!("Pacote npm global: {valor}"), "npm -g".into(), inst.tem("npm", &valor), 0, false),
                    "winget" => (format!("Programa (winget): {valor}"), "winget".into(), inst.tem("winget", &valor), 0, false),
                    "ollama" => (format!("Modelo Ollama: {valor}"), "Ollama".into(), inst.tem("ollama", &valor), 0, false),
                    _ => continue,
                };
                let checked = !opcional && shared_by.is_empty() && !protegido;
                itens.push(Item { kind: kind.into(), value: valor, label, detail, source, size, exists, checked, shared_by });
            }
        }
    }
    itens
}

// ── desinstalar: executar ───────────────────────────────────────────────────

#[derive(Deserialize, Debug, Clone)]
pub struct Sel {
    pub kind: String,
    pub value: String,
}

#[derive(Serialize, Debug)]
pub struct Resultado {
    pub trashed: bool,
    pub log: Vec<String>,
}

/// Encerra os processos cuja linha de comando cita a pasta do app (menos a propria Central).
fn encerrar_processos(app: &Path) {
    let alvo = app.to_string_lossy().replace('\'', "''");
    let ps = format!(
        "Get-CimInstance Win32_Process | Where-Object {{ $_.ProcessId -ne $PID -and $_.ProcessId -ne {} -and $_.CommandLine -and $_.CommandLine.ToLower().Contains('{}') }} | ForEach-Object {{ Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }}",
        std::process::id(),
        alvo.to_lowercase()
    );
    let _ = Command::new("powershell").args(["-NoProfile", "-Command", &ps]).creation_flags(SEM_JANELA).output();
}

/// Nome de pacote npm: so letras, numeros e @ / . _ -; barra metacaracteres do cmd (& | > ^ etc).
fn nome_npm_seguro(v: &str) -> bool {
    !v.is_empty() && v.len() <= 214 && v.chars().all(|c| c.is_ascii_alphanumeric() || "@/._-".contains(c))
}

fn rodou(prog: &str, args: &[&str]) -> bool {
    Command::new(prog).args(args).creation_flags(SEM_JANELA).output().map(|o| o.status.success()).unwrap_or(false)
}

/// `lixeira` e injetavel: o app usa `trash::delete`; os testes usam uma pasta temporaria.
pub fn uninstall_project(app: &Path, sel: &[Sel], lixeira: &dyn Fn(&Path) -> Result<(), String>) -> Resultado {
    let mut log = Vec::new();
    if caminho_protegido(app) || !app.is_dir() {
        log.push(format!("Caminho recusado por seguranca: {}", app.display()));
        return Resultado { trashed: false, log };
    }
    encerrar_processos(app);
    log.push("Processos do app encerrados".into());
    let mut pip: Vec<&str> = Vec::new();
    for s in sel {
        let v = s.value.as_str();
        match s.kind.as_str() {
            "pip" => pip.push(v),
            "npm" if !nome_npm_seguro(v) => log.push(format!("npm: nome recusado por seguranca: {v}")),
            "npm" => log.push(if rodou("cmd", &["/C", "npm", "rm", "-g", v]) { format!("Pacote npm global removido: {v}") } else { format!("npm: não foi possível remover {v}") }),
            "winget" => log.push(if rodou("winget", &["uninstall", "--id", v, "-e", "--silent", "--disable-interactivity"]) {
                format!("Programa desinstalado (winget): {v}")
            } else {
                format!("winget: {v} não foi desinstalado (pode exigir administrador)")
            }),
            "ollama" => log.push(if rodou("ollama", &["rm", v]) { format!("Modelo Ollama removido: {v}") } else { format!("Modelo {v} não removido (Ollama não encontrado?)") }),
            "run" => log.push(if rodou("reg", &["delete", r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run", "/v", v, "/f"]) {
                format!("Inicialização automática removida: {v}")
            } else {
                format!("Inicialização '{v}' não existia")
            }),
            "task" => log.push(if rodou("schtasks", &["/delete", "/tn", v, "/f"]) { format!("Tarefa agendada removida: {v}") } else { format!("Tarefa {v} não removida") }),
            "dir" | "file" => {
                let p = PathBuf::from(expandir(v));
                if caminho_protegido(&p) {
                    log.push(format!("Ignorado por segurança: {}", p.display()));
                } else if p.exists() {
                    log.push(match lixeira(&p) {
                        Ok(()) => format!("Removido: {}", p.display()),
                        Err(e) => format!("Não foi possível remover {} ({e})", p.display()),
                    });
                }
            }
            _ => {}
        }
    }
    if !pip.is_empty() {
        match crate::processos::achar_python() {
            Some(py) => {
                let mut a = vec!["-m", "pip", "uninstall", "-y"];
                a.extend(pip.iter());
                let ok = rodou(&py.to_string_lossy(), &a);
                log.push(if ok { format!("Pacotes Python removidos: {}", pip.join(", ")) } else { format!("pip: falhou ao remover {}", pip.join(", ")) });
            }
            None => log.push("Python não encontrado; pip ignorado".into()),
        }
    }
    let trashed = match lixeira(app) {
        Ok(()) => {
            log.push("Pasta do app movida para a Lixeira".into());
            true
        }
        Err(e) => {
            log.push(format!("Não foi possível mover a pasta: {e}"));
            false
        }
    };
    Resultado { trashed, log }
}

pub fn para_lixeira(p: &Path) -> Result<(), String> {
    trash::delete(p).map_err(|e| e.to_string())
}

#[cfg(test)]
mod testes {
    use super::*;
    #[test]
    fn npm_recusa_metacaracteres() {
        assert!(nome_npm_seguro("@scope/pacote-1.2"));
        assert!(!nome_npm_seguro("x & del C:\\"));
        assert!(!nome_npm_seguro("a|b"));
        assert!(!nome_npm_seguro(""));
    }


    fn pasta(nome: &str) -> PathBuf {
        let r = std::env::temp_dir().join(format!("central-teste-proj-{nome}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&r);
        std::fs::create_dir_all(&r).unwrap();
        r
    }

    #[test]
    fn soma_arquivos_em_subpastas() {
        let r = pasta("tam");
        std::fs::create_dir_all(r.join("a").join("b")).unwrap();
        std::fs::write(r.join("x.bin"), vec![0u8; 100]).unwrap();
        std::fs::write(r.join("a").join("b").join("y.bin"), vec![0u8; 23]).unwrap();
        assert_eq!(tamanho(&r), 123);
    }

    #[test]
    fn padroes_de_limpeza() {
        assert!(casa("server.log", "*.log") && casa("NODE_MODULES", "node_modules"));
        assert!(!casa(".log", "*.log") && !casa("catalog", "*.log") && !casa("node_modules2", "node_modules"));
    }

    #[test]
    fn varre_e_limpa_so_o_permitido() {
        let r = pasta("limpar");
        std::fs::create_dir_all(r.join("src").join("__pycache__")).unwrap();
        std::fs::write(r.join("src").join("__pycache__").join("a.pyc"), vec![0u8; 50]).unwrap();
        std::fs::write(r.join("server.log"), vec![0u8; 10]).unwrap();
        std::fs::write(r.join("dados.json"), "{}").unwrap();
        let t: Vec<String> = ["__pycache__", "*.log"].iter().map(|s| s.to_string()).collect();
        let achados = scan_cleanable(&r, &t);
        assert_eq!(achados.len(), 2);
        assert_eq!(achados[0].size, 50);
        let itens: Vec<String> = achados.iter().map(|a| a.path.clone()).collect();
        assert_eq!(clean_items(&r, &itens, &t).unwrap(), 60);
        assert!(r.join("dados.json").is_file());
        assert!(!r.join("server.log").exists());
        // fora do app, ou nao casa com targets: recusado
        assert!(clean_items(&r, &[r.join("dados.json").to_string_lossy().into_owned()], &t).unwrap_err().starts_with("Item recusado"));
        let fora = std::env::temp_dir().join("algum.log");
        assert!(clean_items(&r, &[fora.to_string_lossy().into_owned()], &t).is_err());
    }

    #[test]
    fn acha_instalacoes_nos_scripts() {
        let s = "@echo off\r\nREM pip install comentado\r\npip install -r requirements.txt\r\npython -m pip install yt-dlp==2024.1 requests\r\n\
                 winget install --id Gyan.FFmpeg -e\r\nnpm install -g pnpm\r\nnpm install\r\nollama pull llama3\r\n\
                 schtasks /create /tn \"Minha Tarefa\" /tr x.exe /sc onlogon\r\n";
        let v = achar_instalacoes(s, "instalar.bat");
        let par = |k: &str, x: &str| v.iter().any(|i| i.kind == k && i.value == x);
        assert!(par("pip", "yt-dlp") && par("pip", "requests"), "{v:?}");
        assert!(par("winget", "Gyan.FFmpeg") && par("npm", "pnpm") && par("ollama", "llama3"));
        assert!(!v.iter().any(|i| i.value.contains("requirements") || i.value == "comentado"));
        assert!(v.iter().any(|i| i.kind == "task"), "{v:?}");
        assert!(v.iter().all(|i| i.source == "instalar.bat"));
    }

    #[test]
    fn protege_pastas_amplas_e_do_sistema() {
        assert!(caminho_protegido(Path::new("C:\\")));
        assert!(caminho_protegido(Path::new("C:\\Windows")));
        assert!(caminho_protegido(&PathBuf::from(std::env::var("APPDATA").unwrap())));
        assert!(caminho_protegido(&PathBuf::from(std::env::var("USERPROFILE").unwrap()).join("Documents")));
        assert!(caminho_protegido(Path::new("C:\\a\\..\\Windows")));
        assert!(!caminho_protegido(&PathBuf::from(std::env::var("APPDATA").unwrap()).join("AeWhisper")));
    }

    #[test]
    fn expande_variaveis() {
        let a = std::env::var("APPDATA").unwrap();
        assert_eq!(expandir("%APPDATA%\\X"), format!("{a}\\X"));
        assert_eq!(expandir("%NAO_EXISTE_XYZ%\\a"), "%NAO_EXISTE_XYZ%\\a");
        assert_eq!(expandir("100%"), "100%");
    }

    #[test]
    fn previa_marca_compartilhados_e_desinstala_para_a_lixeira() {
        let base = pasta("desins");
        let app = base.join("MeuApp");
        let outro = base.join("Outro");
        let dados = base.join("dados-do-app");
        std::fs::create_dir_all(&app).unwrap();
        std::fs::create_dir_all(&outro).unwrap();
        std::fs::create_dir_all(&dados).unwrap();
        std::fs::write(app.join("x.txt"), "1").unwrap();
        let compart = base.join("compartilhado");
        std::fs::create_dir_all(&compart).unwrap();
        let spec = Spec { dirs: vec![dados.to_string_lossy().into(), compart.to_string_lossy().into()], ..Default::default() };
        std::fs::write(outro.join("central.json"), serde_json::json!({"name": "Outro", "spec": {"dirs": [compart.to_string_lossy()]}}).to_string()).unwrap();
        let itens = uninstall_preview(&app, &spec, &Spec::default(), &[outro.to_string_lossy().into()]);
        let achar = |v: &Path| itens.iter().find(|i| i.value == v.to_string_lossy()).unwrap().clone();
        assert_eq!(itens[0].kind, "folder");
        assert!(achar(&dados).checked && achar(&dados).exists);
        let c = achar(&compart);
        assert!(!c.checked && c.shared_by == vec!["Outro".to_string()]);

        // "lixeira" de teste: move para uma pasta temporaria
        let lixo = base.join("_lixeira");
        std::fs::create_dir_all(&lixo).unwrap();
        let lixeira = |p: &Path| std::fs::rename(p, lixo.join(p.file_name().unwrap())).map_err(|e| e.to_string());
        let sel = vec![Sel { kind: "dir".into(), value: dados.to_string_lossy().into() }];
        let r = uninstall_project(&app, &sel, &lixeira);
        assert!(r.trashed, "{:?}", r.log);
        assert!(!app.exists() && !dados.exists() && compart.exists());
        assert!(lixo.join("MeuApp").join("x.txt").is_file());
        assert!(r.log.iter().any(|l| l == "Pasta do app movida para a Lixeira"));
    }

    #[test]
    fn nao_desinstala_pasta_protegida() {
        let r = uninstall_project(Path::new("C:\\Windows"), &[], &|_| panic!("nao podia chamar a lixeira"));
        assert!(!r.trashed);
        assert!(r.log[0].starts_with("Caminho recusado"));
    }
}
