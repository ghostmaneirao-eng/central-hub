//! Os 8 comandos de grupo da interface: `invoke("<grupo>", {req: {action, ...args}})`.
//! Cada acao refeita ganha uma linha no `match`; o resto cai em `stubs::stub`.

use serde::de::DeserializeOwned;
use serde_json::Value;
use tauri::{AppHandle, Wry};

use crate::{abrir, admin, armazenamento, atualizacao, central, cleaner, configs, desinstalacao, instalador, processos, projeto, registro, stubs};
use tauri::Manager;

type Resp = Result<Value, String>;

/// Roda trabalho bloqueante (disco, rede) fora da thread do Tauri.
async fn bloqueante<T: Send + 'static>(f: impl FnOnce() -> T + Send + 'static) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(f).await.map_err(|e| e.to_string())
}

fn arm(app: &AppHandle<Wry>) -> std::sync::Arc<armazenamento::Armazenamento> {
    app.state::<std::sync::Arc<armazenamento::Armazenamento>>().inner().clone()
}

/// Nome de um app do registro pelo id (para avisos).
pub fn nome_do_app<R: tauri::Runtime>(app: &AppHandle<R>, id: &str) -> Option<String> {
    let t = registro::load_projects(app.clone()).ok().flatten()?;
    let v: Value = serde_json::from_str(&t).ok()?;
    v.as_array()?.iter().find(|a| a["id"] == id).and_then(|a| a["name"].as_str().map(str::to_string))
}

pub fn ler_registro(app: &AppHandle<Wry>) -> Value {
    registro::load_projects(app.clone()).ok().flatten().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or(Value::Null)
}

/// Le um argumento da `req` (nome igual ao da interface).
pub fn arg<T: DeserializeOwned>(req: &Value, nome: &str) -> Result<T, String> {
    serde_json::from_value(req.get(nome).cloned().unwrap_or(Value::Null)).map_err(|e| format!("argumento '{nome}' inválido: {e}"))
}

fn json<T: serde::Serialize>(v: T) -> Resp {
    serde_json::to_value(v).map_err(|e| e.to_string())
}

async fn despachar(app: AppHandle<Wry>, grupo: &str, req: Value) -> Resp {
    let acao = req.get("action").and_then(Value::as_str).ok_or("pedido sem 'action'")?.to_string();
    match (grupo, acao.as_str()) {
        // central
        ("central", "app_root") => json(registro::app_root()?),
        ("central", "scan_inbox") => {
            let raiz = registro::raiz()?;
            json(bloqueante(move || central::scan_inbox(&raiz)).await?)
        }
        ("central", "preparar_pacote") => {
            let path: String = arg(&req, "path")?;
            json(bloqueante(move || central::preparar_pacote(std::path::Path::new(&path)).map(|p| p.to_string_lossy().into_owned())).await??)
        }
        ("central", "take_pending_open") => json(central::take_pending_open(&app.state::<central::PendingOpen>())),
        ("central", "inbox_done") => {
            let (path, ok): (String, bool) = (arg(&req, "path")?, arg(&req, "ok")?);
            let raiz = registro::raiz()?;
            bloqueante(move || central::inbox_done(&raiz, std::path::Path::new(&path), ok)).await??;
            Ok(Value::Null)
        }
        ("central", "read_log_tail") => {
            let max: usize = arg::<Option<usize>>(&req, "max")?.unwrap_or(30);
            let raiz = registro::raiz()?;
            json(bloqueante(move || central::read_log_tail(&raiz, max)).await?)
        }
        ("central", "update_pending") => {
            let exe = std::env::current_exe().map_err(|e| e.to_string())?;
            json(exe.parent().map(atualizacao::pendente).unwrap_or(false))
        }
        ("central", "apply_update") => {
            bloqueante(atualizacao::preparar).await??;
            // fecha logo depois de responder: o .cmd espera este processo sair para trocar o .exe
            let a = app.clone();
            std::thread::spawn(move || {
                std::thread::sleep(std::time::Duration::from_millis(300));
                a.exit(0);
            });
            Ok(Value::Null)
        }
        // inst_sair: o desinstalador tambem usa para fechar (nao depende do pacote do instalador)
        ("installer", "inst_sair") => {
            app.exit(arg::<Option<i32>>(&req, "codigo")?.unwrap_or(0));
            Ok(Value::Null)
        }
        // installer (so na janela "instalador")
        ("installer", a) => {
            let inst = app.try_state::<std::sync::Arc<instalador::Instalacao>>().ok_or("Este executável não é um instalador.")?.inner().clone();
            match a {
                "inst_info" => {
                    let p = inst.pacote.clone();
                    json(bloqueante(move || instalador::info(&p)).await?)
                }
                "inst_conteudo" => json(inst.pacote.conteudo_do_app()),
                "inst_arvore" => {
                    let (dest, sub): (String, String) = (arg(&req, "dest")?, arg::<Option<String>>(&req, "sub")?.unwrap_or_default());
                    json(instalador::arvore(&inst.pacote, &dest, &sub))
                }
                "inst_validar" => {
                    let t: String = arg(&req, "texto")?;
                    json(bloqueante(move || instalador::validar(&t)).await??)
                }
                "inst_livre_gb" => json(instalador::livre_gb(&arg::<String>(&req, "texto")?)),
                "inst_executar" => {
                    instalador::executar(&app, inst, arg(&req, "dest")?)?;
                    Ok(Value::Null)
                }
                "inst_fechar_tudo" => json(bloqueante(instalador::fechar_tudo).await?),
                "inst_abrir" => {
                    instalador::abrir_central(&inst.destino()?)?;
                    Ok(Value::Null)
                }
                "inst_abrir_pasta" => {
                    let d: String = arg(&req, "dest")?;
                    abrir::open_folder(std::path::Path::new(&d))?;
                    Ok(Value::Null)
                }
                "inst_ver_registro" => {
                    let log = inst.destino()?.join("Logs").join("engine.log");
                    std::process::Command::new("notepad.exe").arg(log).spawn().map_err(|e| e.to_string())?;
                    Ok(Value::Null)
                }
                "inst_atalhos" => {
                    let (mesa, barra): (bool, bool) = (arg(&req, "mesa")?, arg(&req, "barra")?);
                    let d = inst.destino()?;
                    json(bloqueante(move || instalador::atalhos(&d, mesa, barra)).await?)
                }
                _ => Ok(stubs::stub(&format!("{grupo}.{acao}"), &req)),
            }
        }
        // uninstaller
        ("uninstaller", "central_pode_desinstalar") => {
            bloqueante(desinstalacao::pode_desinstalar).await??;
            Ok(Value::Null)
        }
        ("uninstaller", "central_desinstalar") => {
            bloqueante(desinstalacao::abrir_desinstalador).await??;
            let a = app.clone();
            std::thread::spawn(move || {
                std::thread::sleep(std::time::Duration::from_millis(400));
                a.exit(0);
            });
            Ok(Value::Null)
        }
        ("uninstaller", a @ ("des_info" | "des_executar")) => {
            let d = app.try_state::<std::sync::Arc<desinstalacao::Desinstalacao>>().ok_or("Esta janela não é o desinstalador.")?.inner().clone();
            if a == "des_info" {
                let raiz = d.raiz.clone();
                json(bloqueante(move || desinstalacao::info(&raiz)).await?)
            } else {
                desinstalacao::executar(&app, d, arg::<Option<bool>>(&req, "apagarDados")?.unwrap_or(false))?;
                Ok(Value::Null)
            }
        }
        // storage
        ("storage", "arm_discos") => json(bloqueante(armazenamento::discos).await?),
        ("storage", "arm_analisar") => {
            let raiz: String = arg(&req, "raiz")?;
            armazenamento::iniciar(&app, arm(&app), raiz)?;
            Ok(Value::Null)
        }
        ("storage", "arm_cancelar") => {
            arm(&app).cancelar();
            Ok(Value::Null)
        }
        ("storage", "arm_status") => json(arm(&app).status()),
        ("storage", "arm_pasta") => {
            let c: String = arg(&req, "caminho")?;
            json(arm(&app).pasta(&c)?)
        }
        ("storage", "arm_maiores") => json(arm(&app).maiores(arg::<Option<u8>>(&req, "categoria").unwrap_or(None))?),
        ("storage", "arm_categorias") => json(arm(&app).categorias()?),
        ("storage", "arm_sugestoes") => json(arm(&app).sugestoes()?),
        ("storage", "arm_abrir") => {
            let c: String = arg(&req, "caminho")?;
            armazenamento::abrir(&c)?;
            Ok(Value::Null)
        }
        ("storage", "arm_lixeira") => {
            let c: String = arg(&req, "caminho")?;
            let a = arm(&app);
            bloqueante(move || a.lixeira(&c, &projeto::para_lixeira)).await??;
            Ok(Value::Null)
        }
        ("storage", "arm_restaurar") => {
            let c: String = arg(&req, "caminho")?;
            bloqueante(move || armazenamento::restaurar(&c)).await??;
            Ok(Value::Null)
        }
        ("storage", "arm_programas") => {
            let a = arm(&app);
            json(bloqueante(move || armazenamento::programas(&a)).await??)
        }
        ("storage", "arm_desinstalar_programa") => {
            let id: String = arg(&req, "id")?;
            armazenamento::desinstalar_programa(&arm(&app), &id)?;
            Ok(Value::Null)
        }
        // cleaner (+ administrador)
        ("cleaner", "clean_catalog") => json(cleaner::CATALOGO),
        ("cleaner", "clean_scan_one") => {
            let id: String = arg(&req, "id")?;
            json(bloqueante(move || cleaner::escanear(&id)).await??)
        }
        ("cleaner", "clean_run_one") => {
            let id: String = arg(&req, "id")?;
            json(bloqueante(move || cleaner::limpar(&id)).await??)
        }
        ("cleaner", "disk_free") => json(cleaner::disk_free()?),
        ("cleaner", "is_admin") => json(admin::is_admin()),
        ("cleaner", "admin_disponivel") => json(bloqueante(admin::admin_disponivel).await?),
        ("cleaner", "preparar_admin") => json(bloqueante(admin::preparar_admin).await??),
        ("cleaner", "escanear_admin") => {
            let ids: Vec<String> = arg(&req, "ids")?;
            json(bloqueante(move || admin::pedir("escanear", &ids, std::time::Duration::from_secs(90))).await??)
        }
        ("cleaner", "limpar_admin") => {
            let ids: Vec<String> = arg(&req, "ids")?;
            json(bloqueante(move || admin::pedir("limpar", &ids, std::time::Duration::from_secs(600))).await??)
        }
        ("cleaner", "relaunch_admin") => {
            bloqueante(admin::relaunch_admin).await??;
            let a = app.clone();
            std::thread::spawn(move || {
                std::thread::sleep(std::time::Duration::from_millis(300));
                a.exit(0);
            });
            Ok(Value::Null)
        }
        // open_target
        ("open_target", "run_action") => {
            let (path, command): (String, String) = (arg(&req, "path")?, arg(&req, "command")?);
            abrir::run_action(std::path::Path::new(&path), &command)?;
            Ok(Value::Null)
        }
        ("open_target", "open_folder") => {
            let path: String = arg(&req, "path")?;
            abrir::open_folder(std::path::Path::new(&path))?;
            Ok(Value::Null)
        }
        ("open_target", "open_steam") => {
            let id: Value = arg(&req, "appId")?;
            let id = match id { Value::Number(n) => n.to_string(), Value::String(s) => s, _ => String::new() };
            abrir::open_steam(&id)?;
            Ok(Value::Null)
        }
        ("open_target", "open_app_window") => {
            let url: String = arg(&req, "url")?;
            let titulo: Option<String> = arg(&req, "title").unwrap_or(None);
            abrir::open_app_window(&app, &url, titulo.as_deref())?;
            Ok(Value::Null)
        }
        ("open_target", "open_panel") => {
            // o nome do argumento nao aparece no bundle (a acao nunca e chamada): aceita "id" ou "panel"
            let id: String = arg::<Option<String>>(&req, "id")?.or(arg::<Option<String>>(&req, "panel")?).unwrap_or_default();
            abrir::open_panel(&app, &id)?;
            Ok(Value::Null)
        }
        ("open_target", "open_notch") => {
            abrir::open_notch(&app)?;
            Ok(Value::Null)
        }
        ("open_target", "close_notch") => {
            abrir::close_notch(&app);
            Ok(Value::Null)
        }
        // proc
        ("proc", "start_process") => {
            let (id, path, command): (String, String, String) = (arg(&req, "id")?, arg(&req, "path")?, arg(&req, "command")?);
            processos::iniciar(&app, &app.state::<processos::Processos>(), &id, std::path::Path::new(&path), processos::Alvo::Shell(command))?;
            Ok(Value::Null)
        }
        ("proc", "start_bridge") => {
            let (id, dir, args): (String, String, Vec<String>) = (arg(&req, "id")?, arg(&req, "dir")?, arg(&req, "args")?);
            let alvo = processos::alvo_ponte(std::path::Path::new(&dir), &args)?;
            processos::iniciar(&app, &app.state::<processos::Processos>(), &id, std::path::Path::new(&dir), alvo)?;
            Ok(Value::Null)
        }
        ("proc", "stop_process") => {
            let id: String = arg(&req, "id")?;
            let porta: Option<u16> = arg(&req, "port").unwrap_or(None);
            let rota: Option<String> = arg(&req, "parar").unwrap_or(None);
            let app2 = app.clone();
            bloqueante(move || processos::parar(&app2.state::<processos::Processos>(), &id, porta, rota.as_deref())).await?;
            Ok(Value::Null)
        }
        ("proc", "stop_port") => {
            let porta: u16 = arg(&req, "port")?;
            json(bloqueante(move || processos::stop_port(porta)).await?)
        }
        ("proc", "port_open") => {
            let porta: u16 = arg(&req, "port")?;
            json(bloqueante(move || processos::porta_aberta(porta)).await?)
        }
        ("proc", "status_now") => {
            let reg = ler_registro(&app);
            json(bloqueante(move || processos::status_now(&reg)).await?)
        }
        ("proc", "set_keep_alive") => {
            processos::set_keep_alive(&app.state::<processos::KeepAlive>(), arg(&req, "on")?);
            Ok(Value::Null)
        }
        // project
        ("project", "detect_project") => {
            let path: String = arg(&req, "path")?;
            json(bloqueante(move || registro::detect_project(path)).await??)
        }
        ("project", "scan_cleanable") => {
            let (path, targets): (String, Vec<String>) = (arg(&req, "path")?, arg::<Option<Vec<String>>>(&req, "targets")?.unwrap_or_default());
            json(bloqueante(move || projeto::scan_cleanable(std::path::Path::new(&path), &targets)).await?)
        }
        ("project", "clean_items") => {
            let (proj, items): (String, Vec<String>) = (arg(&req, "project")?, arg(&req, "items")?);
            let targets: Vec<String> = arg::<Option<Vec<String>>>(&req, "targets")?.unwrap_or_default();
            json(bloqueante(move || projeto::clean_items(std::path::Path::new(&proj), &items, &targets)).await??)
        }
        ("project", "discover_installs") => {
            let path: String = arg(&req, "path")?;
            json(bloqueante(move || projeto::discover_installs(std::path::Path::new(&path))).await?)
        }
        ("project", "uninstall_preview") => {
            let path: String = arg(&req, "path")?;
            let spec: projeto::Spec = arg::<Option<projeto::Spec>>(&req, "spec")?.unwrap_or_default();
            let optional: projeto::Spec = arg::<Option<projeto::Spec>>(&req, "optional")?.unwrap_or_default();
            let others: Vec<String> = arg::<Option<Vec<String>>>(&req, "others")?.unwrap_or_default();
            json(bloqueante(move || projeto::uninstall_preview(std::path::Path::new(&path), &spec, &optional, &others)).await?)
        }
        ("project", "uninstall_project") => {
            let path: String = arg(&req, "path")?;
            let sel: Vec<projeto::Sel> = arg::<Option<Vec<projeto::Sel>>>(&req, "sel")?.unwrap_or_default();
            json(bloqueante(move || projeto::uninstall_project(std::path::Path::new(&path), &sel, &projeto::para_lixeira)).await?)
        }
        // aba Configuracoes
        ("project", "config_listar") => {
            let path: String = arg(&req, "path")?;
            json(bloqueante(move || configs::listar(std::path::Path::new(&path))).await?)
        }
        ("project", "config_ler") => {
            let (path, arquivo): (String, String) = (arg(&req, "path")?, arg(&req, "arquivo")?);
            json(bloqueante(move || configs::ler(std::path::Path::new(&path), &arquivo)).await??)
        }
        ("project", "config_gravar") => {
            let (path, arquivo, texto): (String, String, String) = (arg(&req, "path")?, arg(&req, "arquivo")?, arg(&req, "texto")?);
            bloqueante(move || configs::gravar(std::path::Path::new(&path), &arquivo, &texto)).await??;
            Ok(Value::Null)
        }
        ("project", "project_size") => {
            let path: String = arg(&req, "path")?;
            json(bloqueante(move || projeto::tamanho(std::path::Path::new(&path))).await?)
        }
        _ => Ok(stubs::stub(&format!("{grupo}.{acao}"), &req)),
    }
}

macro_rules! grupos {
    ($($g:ident),*) => {$(
        #[tauri::command]
        pub async fn $g(app: AppHandle<Wry>, req: Value) -> Resp {
            despachar(app, stringify!($g), req).await
        }
    )*};
}

grupos!(proc, project, open_target, central, cleaner, installer, uninstaller, storage);
