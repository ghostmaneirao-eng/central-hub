//! Armazenamento: o que ocupa o disco.
//!
//! - `arm_discos` -> `[{letra, raiz, total, livre}]` dos discos fixos.
//! - `arm_analisar {raiz}` -> comeca a analise em segundo plano ("Já tem uma análise em andamento.",
//!   "Essa pasta não existe."); eventos `arm-progresso {arquivos, bytes, pasta}` e `arm-fim`.
//! - `arm_cancelar`, `arm_status` -> `{estado, raiz, arquivos, bytes, erro}` (estado: ocioso | analisando |
//!   pronto | cancelado | erro).
//! - `arm_pasta {caminho}` -> `{caminho, tamanho, arquivos, pastas:[{nome, caminho, tamanho, tem_filhos}],
//!   pequenos, categorias:[8]}`.
//! - `arm_maiores {categoria}` -> maiores arquivos `[{caminho, tamanho, categoria}]` (categoria 0..7 ou todos).
//! - `arm_categorias` -> totais das 8 categorias na raiz analisada.
//! - `arm_sugestoes` -> lugares que costumam acumular espaco `[{titulo, tamanho, dica, caminho}]`.
//! - `arm_abrir {caminho}` -> Explorer com o item selecionado. `arm_lixeira {caminho}` -> manda para a Lixeira
//!   (so de dentro da pasta analisada).
//! - `arm_programas` -> `[{id, nome, editora, tamanho}]`; `arm_desinstalar_programa {id}` -> abre o desinstalador
//!   do proprio programa.
//!
//! A analise guarda so totais por pasta (nao cada arquivo) e um ranking limitado dos maiores arquivos por categoria.

use serde::Serialize;
use serde_json::Value;
use std::cmp::Reverse;
use std::collections::{BinaryHeap, HashMap};
use std::os::windows::fs::MetadataExt;
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Runtime};

use crate::processos::SEM_JANELA;

// Categorias 0..7 (a interface tem os nomes): Documentos, Imagens, Vídeos, Áudio, Compactados, Programas,
// Sistema e cache, Outros.
const MAIORES_POR_CATEGORIA: usize = 150;
const REPARSE: u32 = 0x400; // FILE_ATTRIBUTE_REPARSE_POINT: junctions/links nao sao seguidos

pub fn categoria(nome: &str) -> u8 {
    let ext = nome.rsplit_once('.').map(|(_, e)| e.to_lowercase()).unwrap_or_default();
    match ext.as_str() {
        "pdf" | "doc" | "docx" | "xls" | "xlsx" | "ppt" | "pptx" | "txt" | "md" | "odt" | "rtf" | "csv" | "psd" | "psb" | "ai" | "aep" | "prproj" | "indd" | "blend" | "c4d" => 0,
        "jpg" | "jpeg" | "png" | "gif" | "webp" | "bmp" | "tif" | "tiff" | "heic" | "raw" | "cr2" | "nef" | "svg" | "ico" | "exr" => 1,
        "mp4" | "mov" | "mkv" | "avi" | "wmv" | "webm" | "m4v" | "mxf" | "flv" | "mts" | "m2ts" => 2,
        "mp3" | "wav" | "flac" | "aac" | "ogg" | "m4a" | "wma" | "aiff" | "aif" | "opus" => 3,
        "zip" | "rar" | "7z" | "tar" | "gz" | "bz2" | "xz" | "iso" | "cab" | "mrl" => 4,
        "exe" | "msi" | "dll" | "sys" | "appx" | "msix" | "jar" | "pak" | "bin" => 5,
        "tmp" | "log" | "dmp" | "cache" | "etl" | "db" | "dat" | "bak" | "old" | "pf" => 6,
        _ => 7,
    }
}

// ── arvore da analise ───────────────────────────────────────────────────────

struct No {
    nome: String,
    caminho: String,
    pai: usize,
    tamanho: u64,
    arquivos: u64,
    cats: [u64; 8],
    filhos: Vec<usize>,
}

pub struct Analise {
    raiz: String,
    nos: Vec<No>,
    indice: HashMap<String, usize>,
    maiores: Vec<Vec<(u64, String)>>, // por categoria, ja ordenado (maior primeiro)
}

fn chave(p: &str) -> String {
    p.replace('/', "\\").trim_end_matches('\\').to_lowercase()
}

/// Varre `raiz`. `parar` cancela; `progresso(arquivos, bytes, pasta)` e chamado de vez em quando.
pub fn analisar(raiz: &Path, parar: &AtomicBool, progresso: &mut dyn FnMut(u64, u64, &str)) -> Option<Analise> {
    let raiz_txt = raiz.to_string_lossy().into_owned();
    let mut nos = vec![No { nome: raiz_txt.clone(), caminho: raiz_txt.clone(), pai: usize::MAX, tamanho: 0, arquivos: 0, cats: [0; 8], filhos: Vec::new() }];
    let mut heaps: Vec<BinaryHeap<Reverse<(u64, String)>>> = (0..8).map(|_| BinaryHeap::new()).collect();
    let (mut total_arq, mut total_bytes) = (0u64, 0u64);
    let mut ultimo = Instant::now();
    let mut pilha = vec![0usize];
    while let Some(i) = pilha.pop() {
        if parar.load(Ordering::Relaxed) {
            return None;
        }
        let pasta = nos[i].caminho.clone();
        let Ok(ler) = std::fs::read_dir(&pasta) else { continue };
        for e in ler.flatten() {
            let Ok(m) = e.metadata() else { continue };
            if m.file_attributes() & REPARSE != 0 {
                continue;
            }
            let nome = e.file_name().to_string_lossy().into_owned();
            if m.is_dir() {
                let novo = nos.len();
                nos.push(No { nome, caminho: e.path().to_string_lossy().into_owned(), pai: i, tamanho: 0, arquivos: 0, cats: [0; 8], filhos: Vec::new() });
                nos[i].filhos.push(novo);
                pilha.push(novo);
            } else {
                let t = m.len();
                let c = categoria(&nome) as usize;
                nos[i].tamanho += t;
                nos[i].arquivos += 1;
                nos[i].cats[c] += t;
                total_arq += 1;
                total_bytes += t;
                let h = &mut heaps[c];
                if h.len() < MAIORES_POR_CATEGORIA {
                    h.push(Reverse((t, e.path().to_string_lossy().into_owned())));
                } else if h.peek().map(|Reverse((menor, _))| t > *menor).unwrap_or(false) {
                    h.pop();
                    h.push(Reverse((t, e.path().to_string_lossy().into_owned())));
                }
            }
        }
        if ultimo.elapsed() > Duration::from_millis(250) {
            progresso(total_arq, total_bytes, &pasta);
            ultimo = Instant::now();
        }
    }
    // soma de baixo para cima: filho sempre foi criado depois do pai
    for i in (1..nos.len()).rev() {
        let (p, t, a, c) = (nos[i].pai, nos[i].tamanho, nos[i].arquivos, nos[i].cats);
        nos[p].tamanho += t;
        nos[p].arquivos += a;
        for (x, y) in nos[p].cats.iter_mut().zip(c) {
            *x += y;
        }
    }
    let indice = nos.iter().enumerate().map(|(i, n)| (chave(&n.caminho), i)).collect();
    let maiores = heaps
        .into_iter()
        .map(|h| {
            let mut v: Vec<(u64, String)> = h.into_iter().map(|Reverse(x)| x).collect();
            v.sort_by_key(|x| Reverse(x.0));
            v
        })
        .collect();
    progresso(total_arq, total_bytes, &raiz_txt);
    Some(Analise { raiz: raiz_txt, nos, indice, maiores })
}

#[derive(Serialize, Debug, PartialEq)]
pub struct PastaFilha {
    pub nome: String,
    pub caminho: String,
    pub tamanho: u64,
    pub tem_filhos: bool,
    /// bytes por tipo de arquivo (mesma ordem de `categoria`): cor do bloco e filtro por tipo
    pub categorias: [u64; 8],
}

#[derive(Serialize, Debug)]
pub struct VistaPasta {
    pub caminho: String,
    pub tamanho: u64,
    pub arquivos: u64,
    pub pastas: Vec<PastaFilha>,
    pub pequenos: u64,
    pub categorias: [u64; 8],
}

impl Analise {
    pub fn pasta(&self, caminho: &str) -> Result<VistaPasta, String> {
        let &i = self.indice.get(&chave(caminho)).ok_or("Essa pasta não está na análise.")?;
        let n = &self.nos[i];
        let mut filhos: Vec<&No> = n.filhos.iter().map(|&f| &self.nos[f]).filter(|f| f.tamanho > 0).collect();
        filhos.sort_by_key(|f| Reverse(f.tamanho));
        let corte = (n.tamanho / 200).max(1024 * 1024); // 0,5% ou 1 MB
        let (grandes, pequenas): (Vec<&No>, Vec<&No>) = filhos.into_iter().partition(|f| f.tamanho >= corte);
        let mut pastas: Vec<PastaFilha> = grandes
            .iter()
            .map(|f| PastaFilha { nome: f.nome.clone(), caminho: f.caminho.clone(), tamanho: f.tamanho, tem_filhos: !f.filhos.is_empty(), categorias: f.cats })
            .collect();
        let mut pequenos: u64 = pequenas.iter().map(|f| f.tamanho).sum();
        if pastas.len() > 60 {
            pequenos += pastas.drain(60..).map(|f| f.tamanho).sum::<u64>();
        }
        Ok(VistaPasta { caminho: n.caminho.clone(), tamanho: n.tamanho, arquivos: n.arquivos, pastas, pequenos, categorias: n.cats })
    }

    pub fn maiores(&self, categoria: Option<u8>) -> Vec<Value> {
        let mut v: Vec<(u64, String, u8)> = match categoria {
            Some(c) if (c as usize) < 8 => self.maiores[c as usize].iter().map(|(t, p)| (*t, p.clone(), c)).collect(),
            _ => self.maiores.iter().enumerate().flat_map(|(c, l)| l.iter().map(move |(t, p)| (*t, p.clone(), c as u8))).collect(),
        };
        v.sort_by_key(|x| Reverse(x.0));
        v.truncate(200);
        v.into_iter().map(|(t, p, c)| serde_json::json!({ "caminho": p, "tamanho": t, "categoria": c })).collect()
    }

    pub fn sugestoes(&self) -> Vec<Value> {
        const SUG: [(&str, &str, &str); 6] = [
            ("windows.old", "Versão antiga do Windows", "Remova pela Limpeza de Disco do Windows (\"arquivos de instalações anteriores\")."),
            ("softwaredistribution", "Cache do Windows Update", "Na aba Limpar, marque \"Cache do Windows Update\" (precisa de administrador)."),
            ("temp", "Arquivos temporários", "Na aba Limpar, marque os temporários do usuário e do Windows."),
            ("$recycle.bin", "Lixeira", "Esvazie a Lixeira pela aba Limpar ou pelo Windows."),
            ("downloads", "Pasta de Downloads", "Abra e apague o que você já não usa (instaladores e arquivos compactados são os maiores)."),
            ("node_modules", "Dependências de projetos (node_modules)", "Podem ser apagadas e recriadas com npm install quando precisar."),
        ];
        let mut v: Vec<(u64, Value)> = Vec::new();
        for (nome, titulo, dica) in SUG {
            let mut achados: Vec<&No> = self.nos.iter().filter(|n| n.nome.eq_ignore_ascii_case(nome) && n.tamanho >= 50 * 1024 * 1024).collect();
            // node_modules dentro de node_modules nao conta de novo
            achados.retain(|n| !n.caminho.to_lowercase().matches("node_modules").nth(1).is_some());
            achados.sort_by_key(|n| Reverse(n.tamanho));
            for n in achados.into_iter().take(5) {
                v.push((n.tamanho, serde_json::json!({ "titulo": titulo, "tamanho": n.tamanho, "dica": dica, "caminho": n.caminho })));
            }
        }
        v.sort_by_key(|x| Reverse(x.0));
        v.into_iter().take(12).map(|x| x.1).collect()
    }

    /// Tira um item ja removido do disco da arvore e dos totais.
    pub fn remover(&mut self, caminho: &str) {
        let k = chave(caminho);
        if let Some(&i) = self.indice.get(&k) {
            let (t, a, c, pai) = (self.nos[i].tamanho, self.nos[i].arquivos, self.nos[i].cats, self.nos[i].pai);
            let mut p = pai;
            while p != usize::MAX {
                self.nos[p].tamanho = self.nos[p].tamanho.saturating_sub(t);
                self.nos[p].arquivos = self.nos[p].arquivos.saturating_sub(a);
                for (x, y) in self.nos[p].cats.iter_mut().zip(c) {
                    *x = x.saturating_sub(y);
                }
                p = self.nos[p].pai;
            }
            if pai != usize::MAX {
                self.nos[pai].filhos.retain(|&f| f != i);
            }
            self.indice.remove(&k);
        }
        for l in &mut self.maiores {
            l.retain(|(_, p)| !chave(p).starts_with(&k));
        }
    }
}

// ── estado compartilhado ────────────────────────────────────────────────────

#[derive(Default)]
pub struct Armazenamento {
    estado: Mutex<Status>,
    analise: Mutex<Option<Analise>>,
    parar: AtomicBool,
    programas: Mutex<Vec<Programa>>,
}

#[derive(Serialize, Clone, Debug)]
pub struct Status {
    pub estado: String,
    pub raiz: Option<String>,
    pub arquivos: u64,
    pub bytes: u64,
    pub erro: Option<String>,
}

impl Default for Status {
    fn default() -> Self {
        Status { estado: "ocioso".into(), raiz: None, arquivos: 0, bytes: 0, erro: None }
    }
}

impl Armazenamento {
    pub fn status(&self) -> Status {
        self.estado.lock().unwrap_or_else(|e| e.into_inner()).clone()
    }

    fn com_analise<T>(&self, f: impl FnOnce(&Analise) -> Result<T, String>) -> Result<T, String> {
        let g = self.analise.lock().unwrap_or_else(|e| e.into_inner());
        f(g.as_ref().ok_or("Ainda não tem uma análise.")?)
    }

    pub fn pasta(&self, caminho: &str) -> Result<VistaPasta, String> {
        self.com_analise(|a| a.pasta(caminho))
    }
    pub fn maiores(&self, categoria: Option<u8>) -> Result<Vec<Value>, String> {
        self.com_analise(|a| Ok(a.maiores(categoria)))
    }
    pub fn categorias(&self) -> Result<[u64; 8], String> {
        self.com_analise(|a| Ok(a.nos[0].cats))
    }
    pub fn sugestoes(&self) -> Result<Vec<Value>, String> {
        self.com_analise(|a| Ok(a.sugestoes()))
    }
    pub fn cancelar(&self) {
        self.parar.store(true, Ordering::Relaxed);
    }

    /// Manda para a Lixeira algo de dentro da pasta analisada e tira da arvore.
    pub fn lixeira(&self, caminho: &str, lixeira: &dyn Fn(&Path) -> Result<(), String>) -> Result<(), String> {
        let p = PathBuf::from(caminho);
        {
            let g = self.analise.lock().unwrap_or_else(|e| e.into_inner());
            let a = g.as_ref().ok_or("Ainda não tem uma análise.")?;
            let raiz = chave(&a.raiz);
            let alvo = chave(caminho);
            if alvo == raiz || !alvo.starts_with(&(raiz.clone() + "\\")) && !(raiz.ends_with(':') && alvo.starts_with(&raiz)) {
                return Err("Só dá para mandar para a Lixeira algo de dentro da pasta analisada.".into());
            }
        }
        if !p.exists() {
            return Err("Esse item já não existe.".into());
        }
        if crate::projeto::caminho_protegido(&p) {
            return Err("Essa pasta é do sistema ou do seu perfil: não mando para a Lixeira.".into());
        }
        lixeira(&p)?;
        if let Some(a) = self.analise.lock().unwrap_or_else(|e| e.into_inner()).as_mut() {
            a.remover(caminho);
        }
        Ok(())
    }
}

/// Devolve da Lixeira o item mais recente que veio de `caminho` (o "Desfazer" da analise).
pub fn restaurar(caminho: &str) -> Result<(), String> {
    let alvo = chave(caminho);
    let mut achados: Vec<trash::TrashItem> = trash::os_limited::list()
        .map_err(|e| e.to_string())?
        .into_iter()
        .filter(|i| chave(&i.original_path().to_string_lossy()) == alvo)
        .collect();
    achados.sort_by_key(|i| Reverse(i.time_deleted));
    let item = achados.into_iter().next().ok_or("Não achei esse item na Lixeira.")?;
    trash::os_limited::restore_all([item]).map_err(|e| e.to_string())
}

pub fn iniciar<R: Runtime>(app: &AppHandle<R>, arm: Arc<Armazenamento>, raiz: String) -> Result<(), String> {
    let p = PathBuf::from(&raiz);
    if !p.is_dir() {
        return Err("Essa pasta não existe.".into());
    }
    {
        let mut st = arm.estado.lock().unwrap_or_else(|e| e.into_inner());
        if st.estado == "analisando" {
            return Err("Já tem uma análise em andamento.".into());
        }
        *st = Status { estado: "analisando".into(), raiz: Some(raiz.clone()), ..Status::default() };
    }
    arm.parar.store(false, Ordering::Relaxed);
    let app = app.clone();
    std::thread::Builder::new()
        .name("armazenamento".into())
        .spawn(move || {
            let mut prog = |arquivos: u64, bytes: u64, pasta: &str| {
                {
                    let mut st = arm.estado.lock().unwrap_or_else(|e| e.into_inner());
                    st.arquivos = arquivos;
                    st.bytes = bytes;
                }
                let _ = app.emit("arm-progresso", serde_json::json!({ "arquivos": arquivos, "bytes": bytes, "pasta": pasta }));
            };
            let r = analisar(&p, &arm.parar, &mut prog);
            {
                let mut st = arm.estado.lock().unwrap_or_else(|e| e.into_inner());
                st.estado = if r.is_some() { "pronto" } else { "cancelado" }.into();
            }
            if r.is_some() {
                *arm.analise.lock().unwrap_or_else(|e| e.into_inner()) = r;
            }
            let _ = app.emit("arm-fim", ());
        })
        .map_err(|e| e.to_string())?;
    Ok(())
}

// ── discos ──────────────────────────────────────────────────────────────────

#[derive(Serialize, Debug)]
pub struct Disco {
    pub letra: String,
    pub raiz: String,
    pub total: u64,
    pub livre: u64,
}

pub fn discos() -> Vec<Disco> {
    use windows::Win32::Storage::FileSystem::{GetDiskFreeSpaceExW, GetDriveTypeW, GetLogicalDrives};
    let mascara = unsafe { GetLogicalDrives() };
    let mut v = Vec::new();
    for i in 0..26u32 {
        if mascara & (1 << i) == 0 {
            continue;
        }
        let letra = ((b'A' + i as u8) as char).to_string();
        let raiz = format!("{letra}:\\");
        let w: Vec<u16> = raiz.encode_utf16().chain(std::iter::once(0)).collect();
        let tipo = unsafe { GetDriveTypeW(windows::core::PCWSTR(w.as_ptr())) };
        if tipo != 3 {
            continue; // so DRIVE_FIXED
        }
        let (mut livre, mut total) = (0u64, 0u64);
        if unsafe { GetDiskFreeSpaceExW(windows::core::PCWSTR(w.as_ptr()), Some(&mut livre), Some(&mut total), None) }.is_ok() {
            v.push(Disco { letra, raiz, total, livre });
        }
    }
    v
}

pub fn abrir(caminho: &str) -> Result<(), String> {
    let p = Path::new(caminho);
    if !p.exists() {
        return Err("Não encontrei esse item.".into());
    }
    Command::new("explorer.exe").raw_arg(format!("/select,\"{}\"", p.display())).spawn().map(|_| ()).map_err(|e| e.to_string())
}

// ── programas instalados ────────────────────────────────────────────────────

#[derive(Serialize, Clone, Debug)]
pub struct Programa {
    pub id: String,
    pub nome: String,
    pub editora: String,
    pub tamanho: u64,
    #[serde(skip)]
    pub desinstalar: String,
}

/// Script (as tres chaves de desinstalacao; sem componentes do sistema nem atualizacoes).
const LISTA_PROGRAMAS: &str = "$k='HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*','HKLM:\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*','HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*'; Get-ItemProperty $k -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -and $_.UninstallString -and -not $_.SystemComponent -and -not $_.ParentKeyName } | ForEach-Object { [pscustomobject]@{ n=[string]$_.DisplayName; e=[string]$_.Publisher; t=[long]($_.EstimatedSize); u=[string]$_.UninstallString } } | ConvertTo-Json -Compress";

fn id_estavel(nome: &str, u: &str) -> String {
    // FNV-1a: mesmo programa, mesmo id entre listagens
    let mut h: u64 = 0xcbf2_9ce4_8422_2325;
    for b in nome.bytes().chain(u.bytes()) {
        h ^= b as u64;
        h = h.wrapping_mul(0x100_0000_01b3);
    }
    format!("{h:016x}")
}

pub fn ler_programas(json: &str) -> Vec<Programa> {
    let v: Value = serde_json::from_str(json.trim()).unwrap_or(Value::Null);
    let lista = match v {
        Value::Array(a) => a,
        Value::Object(_) => vec![v], // ConvertTo-Json com um item so nao faz lista
        _ => Vec::new(),
    };
    let mut out: Vec<Programa> = lista
        .iter()
        .filter_map(|x| {
            let nome = x["n"].as_str()?.trim().to_string();
            let u = x["u"].as_str()?.trim().to_string();
            (!nome.is_empty() && !u.is_empty()).then(|| Programa {
                id: id_estavel(&nome, &u),
                editora: x["e"].as_str().unwrap_or("").trim().to_string(),
                tamanho: x["t"].as_u64().unwrap_or(0) * 1024, // EstimatedSize vem em KB
                desinstalar: u,
                nome,
            })
        })
        .collect();
    out.sort_by_key(|p| p.nome.to_lowercase());
    out.dedup_by(|a, b| a.id == b.id);
    out
}

pub fn programas(arm: &Armazenamento) -> Result<Vec<Programa>, String> {
    let out = Command::new("powershell")
        .args(["-NoProfile", "-Command", &format!("[Console]::OutputEncoding=[Text.Encoding]::UTF8; {LISTA_PROGRAMAS}")])
        .creation_flags(SEM_JANELA)
        .output()
        .map_err(|_| "Não consegui ler a lista de programas.".to_string())?;
    let lista = ler_programas(&String::from_utf8_lossy(&out.stdout));
    *arm.programas.lock().unwrap_or_else(|e| e.into_inner()) = lista.clone();
    Ok(lista)
}

pub fn desinstalar_programa(arm: &Armazenamento, id: &str) -> Result<(), String> {
    let cmd = arm
        .programas
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .iter()
        .find(|p| p.id == id)
        .map(|p| p.desinstalar.clone())
        .ok_or("Programa não encontrado. Atualize a lista.")?;
    Command::new("cmd.exe").raw_arg(format!("/C \"{cmd}\"")).creation_flags(SEM_JANELA).spawn().map(|_| ()).map_err(|e| e.to_string())
}

#[cfg(test)]
mod testes {
    use super::*;

    fn arvore(nome: &str) -> PathBuf {
        let r = std::env::temp_dir().join(format!("central-teste-arm-{nome}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&r);
        std::fs::create_dir_all(r.join("Videos").join("2024")).unwrap();
        std::fs::create_dir_all(r.join("Docs")).unwrap();
        std::fs::create_dir_all(r.join("node_modules").join("x")).unwrap();
        std::fs::write(r.join("Videos").join("2024").join("filme.mp4"), vec![0u8; 3 * 1024 * 1024]).unwrap();
        std::fs::write(r.join("Docs").join("a.pdf"), vec![0u8; 2 * 1024 * 1024]).unwrap();
        std::fs::write(r.join("Docs").join("b.txt"), vec![0u8; 10]).unwrap();
        std::fs::write(r.join("solto.zip"), vec![0u8; 100]).unwrap();
        r
    }

    #[test]
    fn categorias_por_extensao() {
        assert_eq!(categoria("x.MP4"), 2);
        assert_eq!(categoria("y.psd"), 0);
        assert_eq!(categoria("z.mrl"), 4);
        assert_eq!(categoria("sem-extensao"), 7);
    }

    #[test]
    fn analisa_soma_de_baixo_para_cima_e_navega() {
        let r = arvore("navega");
        let mut chamadas = 0;
        let a = analisar(&r, &AtomicBool::new(false), &mut |_, _, _| chamadas += 1).unwrap();
        assert!(chamadas >= 1);
        let raiz = a.pasta(&r.to_string_lossy()).unwrap();
        assert_eq!(raiz.tamanho, 5 * 1024 * 1024 + 110);
        assert_eq!(raiz.arquivos, 4);
        assert_eq!(raiz.pastas[0].nome, "Videos");
        assert!(raiz.pastas[0].tem_filhos);
        assert_eq!(raiz.categorias[2], 3 * 1024 * 1024);
        let videos = a.pasta(&r.join("Videos").to_string_lossy().to_uppercase()).unwrap(); // sem diferenciar maiusculas
        assert_eq!(videos.tamanho, 3 * 1024 * 1024);
        assert!(a.pasta("C:\\fora").unwrap_err().contains("não está na análise"));
        let m = a.maiores(None);
        assert!(m[0]["caminho"].as_str().unwrap().ends_with("filme.mp4"));
        assert_eq!(a.maiores(Some(0)).len(), 2);
    }

    #[test]
    fn cancelar_para_a_analise() {
        let r = arvore("cancelar");
        assert!(analisar(&r, &AtomicBool::new(true), &mut |_, _, _| {}).is_none());
    }

    #[test]
    fn lixeira_so_dentro_da_analise_e_atualiza_totais() {
        let r = arvore("lixeira");
        let arm = Armazenamento::default();
        *arm.analise.lock().unwrap() = analisar(&r, &AtomicBool::new(false), &mut |_, _, _| {});
        let lixo = std::cell::RefCell::new(Vec::new());
        let fake = |p: &Path| {
            lixo.borrow_mut().push(p.to_path_buf());
            std::fs::remove_dir_all(p).map_err(|e| e.to_string())
        };
        assert!(arm.lixeira("C:\\Windows", &fake).unwrap_err().starts_with("Só dá"));
        assert!(arm.lixeira(&r.to_string_lossy(), &fake).is_err(), "a propria raiz nao");
        arm.lixeira(&r.join("Videos").to_string_lossy(), &fake).unwrap();
        assert_eq!(lixo.borrow().len(), 1);
        let raiz = arm.pasta(&r.to_string_lossy()).unwrap();
        assert_eq!(raiz.tamanho, 2 * 1024 * 1024 + 110);
        assert_eq!(raiz.categorias[2], 0);
        assert!(arm.maiores(None).unwrap().iter().all(|x| !x["caminho"].as_str().unwrap().contains("filme")));
        assert_eq!(arm.lixeira(&r.join("Videos").to_string_lossy(), &fake).unwrap_err(), "Esse item já não existe.");
    }

    #[test]
    fn le_programas_do_powershell() {
        let um = r#"{"n":"App","e":"Eu","t":2,"u":"C:\\x\\un.exe"}"#;
        let v = ler_programas(um);
        assert_eq!(v.len(), 1);
        assert_eq!(v[0].tamanho, 2048);
        let dois = r#"[{"n":"B","e":"","t":0,"u":"x"},{"n":"a","e":null,"t":null,"u":"y"},{"n":"","u":"z"}]"#;
        let v = ler_programas(dois);
        assert_eq!(v.iter().map(|p| p.nome.as_str()).collect::<Vec<_>>(), vec!["a", "B"]);
        assert_eq!(ler_programas(dois)[0].id, v[0].id, "id estavel");
    }

    #[test]
    fn programas_reais_pelo_script_do_original() {
        let arm = Armazenamento::default();
        let v = programas(&arm).unwrap();
        assert!(v.len() > 5, "so {} programas", v.len());
        assert!(v.iter().all(|p| !p.nome.is_empty()));
        assert!(desinstalar_programa(&arm, "id-que-nao-existe").unwrap_err().contains("Atualize a lista"));
    }

    #[test]
    fn discos_reais() {
        let d = discos();
        assert!(d.iter().any(|x| x.letra == "C" && x.total > 0));
    }
}
