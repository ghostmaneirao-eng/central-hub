//! Grupo `proc`: processos dos apps.
//!
//! Contrato (interface original, hook `Fj()` do bundle):
//! - `start_process {id, path, command}` -> roda `command` (via `cmd /C`) na pasta do app, sem janela.
//!   Cada linha de saida vira o evento `proc-log {id, line, err}`; ao terminar, `proc-exit {id, code}`
//!   (`code: null` quando foi parado pela Central -> a interface mostra "— parado").
//! - `stop_process {id, port?, parar?}` -> parada educada (ADR-007): `POST 127.0.0.1:<port><parar>` se `parar`
//!   comecar com `/api/admin/` e a porta for >= 1024; espera ate 3 s; depois `taskkill /T /F`.
//! - `start_bridge {id, dir, args}` -> `python -Xutf8 central_bridge.py <args>` (ponte do Baixador), mesmos eventos.
//! - `stop_port {port}` -> encerra quem esta ouvindo a porta (`netstat -ano -p TCP` + `taskkill /T /F`).
//! - `port_open {port}` -> `true` se 127.0.0.1:<port> aceita conexao.
//! - `status_now` / evento `central-status` -> `{<id do app>: true}` dos apps do registro com porta aberta.
//! - `set_keep_alive {on}` -> ha apps rodando (a bandeja usa para esconder em vez de fechar).
//!
//! Todo processo entra num Job Object com KILL_ON_JOB_CLOSE: se a Central fechar ou travar, os apps fecham junto.

use serde::Serialize;
use serde_json::{Map, Value};
use std::collections::HashMap;
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{SocketAddr, TcpStream};
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager, Runtime};

pub const SEM_JANELA: u32 = 0x0800_0000; // CREATE_NO_WINDOW

#[derive(Default)]
pub struct KeepAlive(pub AtomicBool);

pub fn set_keep_alive(k: &KeepAlive, on: bool) {
    k.0.store(on, Ordering::Relaxed);
}

// ── Job Object ──────────────────────────────────────────────────────────────
struct Job(windows::Win32::Foundation::HANDLE);
// O HANDLE do job so e usado para AssignProcessToJobObject, que e seguro entre threads.
unsafe impl Send for Job {}
unsafe impl Sync for Job {}

impl Job {
    fn novo() -> Option<Job> {
        use windows::Win32::System::JobObjects::*;
        unsafe {
            let job = CreateJobObjectW(None, windows::core::PCWSTR::null()).ok()?;
            let mut info = JOBOBJECT_EXTENDED_LIMIT_INFORMATION::default();
            info.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
            SetInformationJobObject(
                job,
                JobObjectExtendedLimitInformation,
                &info as *const _ as *const core::ffi::c_void,
                std::mem::size_of::<JOBOBJECT_EXTENDED_LIMIT_INFORMATION>() as u32,
            )
            .ok()?;
            Some(Job(job))
        }
    }

    fn incluir(&self, filho: &Child) {
        use std::os::windows::io::AsRawHandle;
        unsafe {
            let _ = windows::Win32::System::JobObjects::AssignProcessToJobObject(
                self.0,
                windows::Win32::Foundation::HANDLE(filho.as_raw_handle()),
            );
        }
    }
}

// ── estado ──────────────────────────────────────────────────────────────────
struct Vivo {
    pid: u32,
    parado: Arc<AtomicBool>,
}

pub struct Processos {
    vivos: Mutex<HashMap<String, Vivo>>,
    job: Option<Job>,
}

impl Default for Processos {
    fn default() -> Self {
        Processos { vivos: Mutex::new(HashMap::new()), job: Job::novo() }
    }
}

impl Processos {
    fn vivos(&self) -> std::sync::MutexGuard<'_, HashMap<String, Vivo>> {
        self.vivos.lock().unwrap_or_else(|e| e.into_inner())
    }
    pub fn rodando(&self, id: &str) -> bool {
        self.vivos().contains_key(id)
    }
}

#[derive(Serialize, Clone)]
struct Linha<'a> {
    id: &'a str,
    line: String,
    err: bool,
}

#[derive(Serialize, Clone)]
struct Saida<'a> {
    id: &'a str,
    code: Option<i32>,
}

/// O que rodar: uma linha de comando (via `cmd /C`) ou um programa com argumentos.
pub enum Alvo {
    Shell(String),
    Programa(PathBuf, Vec<String>),
}

/// Python "de verdade" (nao o atalho da Microsoft Store em `WindowsApps`).
pub fn achar_python() -> Option<PathBuf> {
    let no_path = std::env::var_os("PATH").into_iter().flat_map(|p| std::env::split_paths(&p).collect::<Vec<_>>());
    for d in no_path {
        let c = d.join("python.exe");
        if c.is_file() && !d.to_string_lossy().to_lowercase().contains("windowsapps") {
            return Some(c);
        }
    }
    let base = PathBuf::from(std::env::var_os("LOCALAPPDATA")?).join("Programs").join("Python");
    let mut versoes: Vec<PathBuf> = std::fs::read_dir(&base).ok()?.flatten().map(|e| e.path().join("python.exe")).filter(|p| p.is_file()).collect();
    versoes.sort();
    versoes.pop()
}

fn ler_linhas<R: Runtime>(app: AppHandle<R>, id: String, fonte: impl Read + Send + 'static, err: bool) {
    std::thread::spawn(move || {
        let mut r = BufReader::new(fonte);
        let mut buf = Vec::new();
        loop {
            buf.clear();
            match r.read_until(b'\n', &mut buf) {
                Ok(0) | Err(_) => break,
                Ok(_) => {
                    let line = String::from_utf8_lossy(&buf).trim_end_matches(['\r', '\n']).to_string();
                    let _ = app.emit("proc-log", Linha { id: &id, line, err });
                }
            }
        }
    });
}

/// Quando a linha comeca por um arquivo da pasta do app (ex.: `INICIAR SERVIDOR.bat --x`), troca por
/// `".\INICIAR SERVIDOR.bat" --x`: as aspas evitam o corte no espaco e o `.\` faz o cmd achar o arquivo
/// mesmo com `NoDefaultCurrentDirectoryInExePath` ligado. Sem achar o arquivo, a linha fica como esta.
pub fn citar_programa(pasta: &Path, linha: &str) -> String {
    let linha = linha.trim();
    if linha.starts_with('"') {
        return linha.to_string();
    }
    let fins: Vec<usize> = linha.match_indices(' ').map(|(i, _)| i).chain(std::iter::once(linha.len())).collect();
    for &fim in fins.iter().rev() {
        let prog = &linha[..fim];
        if !prog.contains(['\\', '/', ':']) && pasta.join(prog).is_file() {
            return format!("\".\\{prog}\"{}", &linha[fim..]);
        }
    }
    linha.to_string()
}

pub fn iniciar<R: Runtime>(app: &AppHandle<R>, p: &Processos, id: &str, pasta: &Path, alvo: Alvo) -> Result<(), String> {
    if p.rodando(id) {
        return Err("Este app já está em execução.".into());
    }
    if !pasta.is_dir() {
        return Err(format!("Não encontrei a pasta do app: {}", pasta.display()));
    }
    let mut cmd = match &alvo {
        Alvo::Shell(linha) => {
            let mut c = Command::new("cmd.exe");
            c.raw_arg(format!("/S /C \"{}\"", citar_programa(pasta, linha)));
            c
        }
        Alvo::Programa(prog, args) => {
            let mut c = Command::new(prog);
            c.args(args);
            c
        }
    };
    cmd.current_dir(pasta)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .env("PYTHONIOENCODING", "utf-8")
        .env("PYTHONUNBUFFERED", "1")
        .creation_flags(SEM_JANELA);
    if let Some(py) = achar_python().and_then(|p| p.parent().map(Path::to_path_buf)) {
        // os apps chamam "python": o de verdade entra na frente do PATH (como o motor faz)
        let path = std::env::var_os("PATH").unwrap_or_default();
        let novo = std::env::join_paths(std::iter::once(py).chain(std::env::split_paths(&path))).unwrap_or(path);
        cmd.env("PATH", novo);
    }
    let mut filho = cmd.spawn().map_err(|e| format!("Não consegui iniciar: {e}"))?;
    if let Some(job) = &p.job {
        job.incluir(&filho);
    }
    let pid = filho.id();
    let parado = Arc::new(AtomicBool::new(false));
    {
        // confere de novo sob a trava: duas chamadas ao mesmo tempo nao podem rodar o mesmo app duas vezes
        let mut v = p.vivos();
        if v.contains_key(id) {
            drop(v);
            matar_arvore(pid);
            return Err("Este app já está em execução.".into());
        }
        v.insert(id.to_string(), Vivo { pid, parado: parado.clone() });
    }
    if let Some(o) = filho.stdout.take() {
        ler_linhas(app.clone(), id.to_string(), o, false);
    }
    if let Some(e) = filho.stderr.take() {
        ler_linhas(app.clone(), id.to_string(), e, true);
    }
    let (app2, id2) = (app.clone(), id.to_string());
    std::thread::spawn(move || {
        let code = filho.wait().ok().and_then(|s| s.code());
        let code = if parado.load(Ordering::Relaxed) { None } else { code };
        let _ = app2.emit("proc-exit", Saida { id: &id2, code });
        app2.state::<Processos>().esquecer(&id2, pid);
        // caiu sozinho com erro: avisa (so apps do registro, nao a ponte nem downloads)
        if matches!(code, Some(c) if c != 0) && crate::rotas::nome_do_app(&app2, &id2).is_some() {
            crate::casca::avisar_que_parou(&app2, &id2);
        }
    });
    Ok(())
}

impl Processos {
    /// Tira do mapa so se ainda for o mesmo processo (um novo com o mesmo id pode ter comecado).
    fn esquecer(&self, id: &str, pid: u32) {
        let mut v = self.vivos();
        if v.get(id).map(|x| x.pid) == Some(pid) {
            v.remove(id);
        }
    }
}

pub fn matar_arvore(pid: u32) {
    let _ = Command::new("taskkill").args(["/T", "/F", "/PID", &pid.to_string()]).creation_flags(SEM_JANELA).output();
}

/// `POST` sem corpo, so para 127.0.0.1. Devolve `true` se a conexao foi aceita.
pub fn post_local(porta: u16, rota: &str) -> bool {
    let end = SocketAddr::from(([127, 0, 0, 1], porta));
    let Ok(mut s) = TcpStream::connect_timeout(&end, Duration::from_millis(800)) else { return false };
    let _ = s.set_write_timeout(Some(Duration::from_secs(1)));
    let _ = s.set_read_timeout(Some(Duration::from_secs(2)));
    let pedido = format!("POST {rota} HTTP/1.1\r\nHost: 127.0.0.1:{porta}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
    if s.write_all(pedido.as_bytes()).is_err() {
        return false;
    }
    let mut lixo = [0u8; 256];
    let _ = s.read(&mut lixo);
    true
}

pub fn parada_educada_valida(porta: Option<u16>, parar: Option<&str>) -> Option<(u16, String)> {
    let (porta, rota) = (porta?, parar?);
    (porta >= 1024 && rota.starts_with("/api/admin/") && !rota.contains("..")).then(|| (porta, rota.to_string()))
}

pub fn parar(p: &Processos, id: &str, porta: Option<u16>, rota: Option<&str>) {
    if let Some((porta, rota)) = parada_educada_valida(porta, rota) {
        if p.rodando(id) && post_local(porta, &rota) {
            let ate = Instant::now() + Duration::from_secs(3);
            while Instant::now() < ate && p.rodando(id) {
                std::thread::sleep(Duration::from_millis(100));
            }
        }
    }
    let alvo = p.vivos().get(id).map(|v| (v.pid, v.parado.clone()));
    if let Some((pid, parado)) = alvo {
        parado.store(true, Ordering::Relaxed);
        matar_arvore(pid);
    }
}

/// PIDs ouvindo a porta, a partir da saida do `netstat -ano -p TCP`.
pub fn pids_na_porta(netstat: &str, porta: u16) -> Vec<u32> {
    let mut v: Vec<u32> = netstat
        .lines()
        .filter_map(|l| {
            let c: Vec<&str> = l.split_whitespace().collect();
            if c.len() < 5 || !c[0].eq_ignore_ascii_case("TCP") {
                return None;
            }
            let local_porta = c[1].rsplit(':').next()?.parse::<u16>().ok()?;
            let ouvindo = c[3].eq_ignore_ascii_case("LISTENING") || c[3].eq_ignore_ascii_case("ESCUTANDO");
            (local_porta == porta && ouvindo).then(|| c[4].parse::<u32>().ok()).flatten()
        })
        .filter(|&pid| pid > 4 && pid != std::process::id())
        .collect();
    v.sort_unstable();
    v.dedup();
    v
}

pub fn stop_port(porta: u16) -> usize {
    let Ok(out) = Command::new("netstat").args(["-ano", "-p", "TCP"]).creation_flags(SEM_JANELA).output() else { return 0 };
    let pids = pids_na_porta(&String::from_utf8_lossy(&out.stdout), porta);
    for &pid in &pids {
        matar_arvore(pid);
    }
    pids.len()
}

pub fn porta_aberta(porta: u16) -> bool {
    let end = SocketAddr::from(([127, 0, 0, 1], porta));
    TcpStream::connect_timeout(&end, Duration::from_millis(150)).is_ok()
}

/// `registro` = conteudo do `projects.v8.json` ja lido.
pub fn status_now(registro: &Value) -> Map<String, Value> {
    let mut m = Map::new();
    for app in registro.as_array().into_iter().flatten() {
        let (Some(id), Some(porta)) = (app["id"].as_str(), app["port"].as_u64()) else { continue };
        if porta > 0 && porta <= u16::MAX as u64 && porta_aberta(porta as u16) {
            m.insert(id.to_string(), Value::Bool(true));
        }
    }
    m
}

/// Ponte do Baixador: programa e argumentos de `python -Xutf8 central_bridge.py <args>`.
pub fn partes_ponte(dir: &Path, args: &[String]) -> Result<(PathBuf, Vec<String>), String> {
    let ponte = dir.join("central_bridge.py");
    if !ponte.is_file() {
        return Err("Ponte do Baixador não encontrada (central_bridge.py).".into());
    }
    let py = achar_python().ok_or("Python não encontrado: instale o Python 3.12 (python.org) e abra a Central de novo.")?;
    let mut a = vec!["-Xutf8".to_string(), ponte.to_string_lossy().into_owned()];
    a.extend(args.iter().cloned());
    Ok((py, a))
}

pub fn alvo_ponte(dir: &Path, args: &[String]) -> Result<Alvo, String> {
    let (py, a) = partes_ponte(dir, args)?;
    Ok(Alvo::Programa(py, a))
}

/// Emite `central-status` sempre que o conjunto de apps ativos muda (a cada 2 s) e atualiza a dica da bandeja
/// (apps com porta aberta + apps rodando pela Central).
pub fn vigiar_status<R: Runtime>(app: AppHandle<R>, ler_registro: fn(&AppHandle<R>) -> Value) {
    std::thread::spawn(move || {
        let mut antes: Option<Map<String, Value>> = None;
        let mut antes_n = usize::MAX;
        loop {
            let reg = ler_registro(&app);
            let agora = status_now(&reg);
            let ids: Vec<&str> = reg.as_array().into_iter().flatten().filter_map(|a| a["id"].as_str()).collect();
            let rodando = app.state::<Processos>().vivos().keys().filter(|k| ids.contains(&k.as_str()) && !agora.contains_key(*k)).count();
            let n = agora.len() + rodando;
            if n != antes_n {
                crate::casca::atualizar_dica(&app, n);
                antes_n = n;
            }
            if antes.as_ref() != Some(&agora) {
                let _ = app.emit("central-status", &agora);
                antes = Some(agora);
            }
            std::thread::sleep(Duration::from_secs(2));
        }
    });
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn status_marca_so_porta_aberta() {
        let l = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let porta = l.local_addr().unwrap().port();
        let reg = serde_json::json!([{"id": "aberto", "port": porta}, {"id": "sem-porta"}, {"id": "fechado", "port": 1}]);
        let s = status_now(&reg);
        assert_eq!(s.get("aberto"), Some(&Value::Bool(true)));
        assert_eq!(s.len(), 1);
    }

    #[test]
    fn netstat_acha_so_quem_escuta_a_porta() {
        let saida = "\r\nConexões ativas\r\n\r\n  Proto  Endereço local  Endereço externo  Estado  PID\r\n\
  TCP    0.0.0.0:5000    0.0.0.0:0    LISTENING    1234\r\n\
  TCP    127.0.0.1:5000  127.0.0.1:6000  ESTABLISHED  999\r\n\
  TCP    [::]:5000       [::]:0       LISTENING    1234\r\n\
  TCP    0.0.0.0:50000   0.0.0.0:0    LISTENING    77\r\n\
  TCP    0.0.0.0:5000    0.0.0.0:0    LISTENING    4\r\n";
        assert_eq!(pids_na_porta(saida, 5000), vec![1234]);
    }

    #[test]
    fn parada_educada_so_rota_admin_e_porta_alta() {
        assert!(parada_educada_valida(Some(5000), Some("/api/admin/parar")).is_some());
        assert!(parada_educada_valida(Some(80), Some("/api/admin/parar")).is_none());
        assert!(parada_educada_valida(Some(5000), Some("/shutdown")).is_none());
        assert!(parada_educada_valida(Some(5000), Some("/api/admin/../x")).is_none());
        assert!(parada_educada_valida(None, Some("/api/admin/x")).is_none());
    }

    type Eventos = Arc<Mutex<Vec<(String, Value)>>>;

    /// Sobe um app simulado do Tauri e devolve os eventos `proc-log`/`proc-exit` recebidos.
    fn app_com_eventos() -> (tauri::App<tauri::test::MockRuntime>, Eventos) {
        use tauri::Listener;
        let app = tauri::test::mock_builder().manage(Processos::default()).build(tauri::test::mock_context(tauri::test::noop_assets())).unwrap();
        let ev: Eventos = Arc::default();
        for nome in ["proc-log", "proc-exit"] {
            let ev = ev.clone();
            app.listen_any(nome, move |e| ev.lock().unwrap().push((nome.to_string(), serde_json::from_str(e.payload()).unwrap())));
        }
        (app, ev)
    }

    fn esperar(ate: impl Fn() -> bool) {
        let fim = Instant::now() + Duration::from_secs(10);
        while !ate() && Instant::now() < fim {
            std::thread::sleep(Duration::from_millis(50));
        }
    }

    #[test]
    fn citar_programa_so_mexe_em_arquivo_da_pasta() {
        let d = std::env::temp_dir().join(format!("central-citar-{}", std::process::id()));
        std::fs::create_dir_all(&d).unwrap();
        std::fs::write(d.join("INICIAR SERVIDOR.bat"), "@echo ok").unwrap();
        std::fs::write(d.join("servidor.cmd"), "@echo ok").unwrap();
        assert_eq!(citar_programa(&d, "INICIAR SERVIDOR.bat"), "\".\\INICIAR SERVIDOR.bat\"");
        assert_eq!(citar_programa(&d, "INICIAR SERVIDOR.bat -SemObs"), "\".\\INICIAR SERVIDOR.bat\" -SemObs");
        assert_eq!(citar_programa(&d, "servidor.cmd --no-open"), "\".\\servidor.cmd\" --no-open");
        assert_eq!(citar_programa(&d, "npm run dev"), "npm run dev");
        assert_eq!(citar_programa(&d, "\"x y.bat\" a"), "\"x y.bat\" a");
        assert_eq!(citar_programa(&d, "echo ola & exit 3"), "echo ola & exit 3");
        let _ = std::fs::remove_dir_all(&d);
    }

    #[test]
    fn roda_bat_com_espaco_no_nome() {
        let d = std::env::temp_dir().join(format!("central-bat-{}", std::process::id()));
        std::fs::create_dir_all(&d).unwrap();
        std::fs::write(d.join("LIGAR TUDO.bat"), "@echo ligou %1
").unwrap();
        let (app, ev) = app_com_eventos();
        let h = app.handle().clone();
        let p = h.state::<Processos>();
        iniciar(&h, &p, "t9", &d, Alvo::Shell("LIGAR TUDO.bat x".into())).unwrap();
        esperar(|| ev.lock().unwrap().iter().any(|(n, _)| n == "proc-exit"));
        let ev = ev.lock().unwrap();
        let linhas: Vec<String> = ev.iter().filter(|(n, _)| n == "proc-log").map(|(_, v)| v["line"].as_str().unwrap().to_string()).collect();
        assert!(linhas.iter().any(|l| l.trim() == "ligou x"), "{linhas:?}");
        let _ = std::fs::remove_dir_all(&d);
    }

    #[test]
    fn roda_comando_manda_linhas_e_codigo_de_saida() {
        let (app, ev) = app_com_eventos();
        let h = app.handle().clone();
        let p = h.state::<Processos>();
        iniciar(&h, &p, "t1", &std::env::temp_dir(), Alvo::Shell("echo ola & exit 3".into())).unwrap();
        esperar(|| ev.lock().unwrap().iter().any(|(n, _)| n == "proc-exit"));
        let ev = ev.lock().unwrap();
        assert!(ev.iter().any(|(n, v)| n == "proc-log" && v["id"] == "t1" && v["line"].as_str().unwrap().trim() == "ola"));
        let saida = ev.iter().find(|(n, _)| n == "proc-exit").unwrap();
        assert_eq!(saida.1["code"], 3);
        esperar(|| !p.rodando("t1"));
        assert!(!p.rodando("t1"));
    }

    #[test]
    fn parar_encerra_e_manda_code_null_e_nao_deixa_rodar_duas_vezes() {
        let (app, ev) = app_com_eventos();
        let h = app.handle().clone();
        let p = h.state::<Processos>();
        iniciar(&h, &p, "t2", &std::env::temp_dir(), Alvo::Shell("ping -n 30 127.0.0.1 >nul".into())).unwrap();
        let de_novo = iniciar(&h, &p, "t2", &std::env::temp_dir(), Alvo::Shell("echo x".into()));
        assert_eq!(de_novo.unwrap_err(), "Este app já está em execução.");
        let t0 = Instant::now();
        parar(&p, "t2", None, None);
        esperar(|| ev.lock().unwrap().iter().any(|(n, _)| n == "proc-exit"));
        assert!(t0.elapsed() < Duration::from_secs(8), "demorou para parar");
        let ev = ev.lock().unwrap();
        let saida = ev.iter().find(|(n, _)| n == "proc-exit").unwrap();
        assert!(saida.1["code"].is_null(), "parado pela Central deve mandar code null");
    }

    #[test]
    fn pasta_inexistente_da_erro_do_original() {
        let (app, _) = app_com_eventos();
        let h = app.handle().clone();
        let e = iniciar(&h, &h.state::<Processos>(), "t3", Path::new("C:\\nao-existe-xyz"), Alvo::Shell("echo".into())).unwrap_err();
        assert!(e.starts_with("Não encontrei a pasta do app:"));
    }

    #[test]
    fn ponte_sem_arquivo_da_erro_claro() {
        let e = alvo_ponte(Path::new("C:\\nao-existe"), &[]).err().unwrap();
        assert!(e.contains("central_bridge.py"));
    }
}
