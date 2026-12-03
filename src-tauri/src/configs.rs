//! arquivos de configuracao de cada app (tokens do Discord, senha do OBS...), para a aba Configuracoes.
//! - `config_listar {path}` -> arquivos editaveis do app.
//! - `config_ler {path, arquivo}` -> texto atual (ou o do modelo, se o arquivo ainda nao existe).
//! - `config_gravar {path, arquivo, texto}` -> grava; a versao anterior fica em `<arquivo>.bak`.
//!
//! Quais arquivos: os de `central.json` -> `"configuracoes": ["config.json" | {arquivo, modelo}]`; sem isso,
//! os comuns na raiz do app (`config.json`, `settings.json`, `.env`), incluindo os que so tem modelo
//! (`config.example.json` -> `config.json`). So arquivos dessa lista podem ser lidos ou gravados.

use serde::Serialize;
use serde_json::Value;
use std::path::{Path, PathBuf};

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct ArquivoConfig {
    pub arquivo: String,
    pub modelo: Option<String>,
    pub existe: bool,
    /// "json" ou "env"
    pub formato: String,
}

#[derive(Serialize)]
pub struct Conteudo {
    pub texto: String,
    /// true quando o arquivo nao existe e o texto veio do modelo
    pub do_modelo: bool,
}

const COMUNS: &[&str] = &["config.json", "settings.json", ".env"];

fn formato(nome: &str) -> String {
    if nome.to_lowercase().ends_with(".json") { "json" } else { "env" }.into()
}

/// Nome relativo simples, sem sair da pasta do app.
fn nome_seguro(nome: &str) -> bool {
    let p = Path::new(nome);
    !nome.is_empty() && !p.is_absolute() && p.components().all(|c| matches!(c, std::path::Component::Normal(_)))
}

/// `config.json` -> `config.example.json`; `.env` -> `.env.example`.
fn modelo_padrao(pasta: &Path, nome: &str) -> Option<String> {
    let cand = match nome.rsplit_once('.') {
        Some(("", _)) | None => format!("{nome}.example"),
        Some((base, ext)) => format!("{base}.example.{ext}"),
    };
    pasta.join(&cand).is_file().then_some(cand)
}

fn item(pasta: &Path, arquivo: String, modelo: Option<String>) -> ArquivoConfig {
    let modelo = modelo.or_else(|| modelo_padrao(pasta, &arquivo));
    ArquivoConfig { existe: pasta.join(&arquivo).is_file(), formato: formato(&arquivo), arquivo, modelo }
}

pub fn listar(pasta: &Path) -> Vec<ArquivoConfig> {
    let manifesto: Option<Value> = std::fs::read_to_string(pasta.join("central.json")).ok().and_then(|t| serde_json::from_str(t.trim_start_matches('\u{feff}')).ok());
    if let Some(Value::Array(lista)) = manifesto.as_ref().and_then(|m| m.get("configuracoes")) {
        return lista
            .iter()
            .filter_map(|v| match v {
                Value::String(s) => Some((s.clone(), None)),
                Value::Object(o) => Some((o.get("arquivo")?.as_str()?.to_string(), o.get("modelo").and_then(Value::as_str).map(str::to_string))),
                _ => None,
            })
            .filter(|(a, m)| nome_seguro(a) && m.as_deref().is_none_or(nome_seguro))
            .map(|(a, m)| item(pasta, a, m))
            .collect();
    }
    COMUNS
        .iter()
        .map(|n| item(pasta, n.to_string(), None))
        .filter(|i| i.existe || i.modelo.is_some())
        .collect()
}

fn achar(pasta: &Path, arquivo: &str) -> Result<ArquivoConfig, String> {
    listar(pasta).into_iter().find(|i| i.arquivo == arquivo).ok_or_else(|| format!("{arquivo} não é um arquivo de configuração deste app."))
}

pub fn ler(pasta: &Path, arquivo: &str) -> Result<Conteudo, String> {
    let i = achar(pasta, arquivo)?;
    let (alvo, do_modelo): (PathBuf, bool) = match (&i.existe, &i.modelo) {
        (true, _) => (pasta.join(&i.arquivo), false),
        (false, Some(m)) => (pasta.join(m), true),
        (false, None) => return Ok(Conteudo { texto: String::new(), do_modelo: false }),
    };
    let texto = std::fs::read_to_string(&alvo).map_err(|e| format!("Não consegui ler {}: {e}", alvo.display()))?;
    Ok(Conteudo { texto: texto.trim_start_matches('\u{feff}').to_string(), do_modelo })
}

pub fn gravar(pasta: &Path, arquivo: &str, texto: &str) -> Result<(), String> {
    let i = achar(pasta, arquivo)?;
    if i.formato == "json" {
        serde_json::from_str::<Value>(texto).map_err(|e| format!("JSON inválido: {e}"))?;
    }
    let alvo = pasta.join(&i.arquivo);
    if alvo.is_file() {
        std::fs::copy(&alvo, pasta.join(format!("{}.bak", i.arquivo))).map_err(|e| format!("Não consegui guardar a cópia anterior: {e}"))?;
    }
    // grava num temporario e troca, para nao deixar o arquivo pela metade
    let tmp = pasta.join(format!("{}.tmp", i.arquivo));
    std::fs::write(&tmp, texto).map_err(|e| format!("Não consegui gravar: {e}"))?;
    std::fs::rename(&tmp, &alvo).map_err(|e| {
        let _ = std::fs::remove_file(&tmp);
        format!("Não consegui gravar: {e}")
    })
}

#[cfg(test)]
mod testes {
    use super::*;

    fn pasta(nome: &str) -> PathBuf {
        let r = std::env::temp_dir().join(format!("central-teste-cfg-{nome}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&r);
        std::fs::create_dir_all(&r).unwrap();
        r
    }

    #[test]
    fn acha_config_e_modelo_e_grava_com_bak() {
        let p = pasta("a");
        std::fs::write(p.join("config.example.json"), r#"{"token":"COLE"}"#).unwrap();
        let l = listar(&p);
        assert_eq!(l, vec![ArquivoConfig { arquivo: "config.json".into(), modelo: Some("config.example.json".into()), existe: false, formato: "json".into() }]);
        let c = ler(&p, "config.json").unwrap();
        assert!(c.do_modelo && c.texto.contains("COLE"));
        assert!(gravar(&p, "config.json", "{nao e json").is_err());
        gravar(&p, "config.json", r#"{"token":"a"}"#).unwrap();
        gravar(&p, "config.json", r#"{"token":"b"}"#).unwrap();
        assert!(!ler(&p, "config.json").unwrap().do_modelo);
        assert_eq!(std::fs::read_to_string(p.join("config.json.bak")).unwrap(), r#"{"token":"a"}"#);
        let _ = std::fs::remove_dir_all(&p);
    }

    #[test]
    fn so_mexe_em_arquivo_da_lista() {
        let p = pasta("b");
        std::fs::write(p.join("central.json"), r#"{"configuracoes":["opcoes.ini","../fora.json","C:\\x.json"]}"#).unwrap();
        let l = listar(&p);
        assert_eq!(l.len(), 1);
        assert_eq!((l[0].arquivo.as_str(), l[0].formato.as_str(), l[0].existe), ("opcoes.ini", "env", false));
        assert!(ler(&p, "central.json").is_err());
        assert!(gravar(&p, "../fora.json", "{}").is_err());
        gravar(&p, "opcoes.ini", "A=1").unwrap();
        assert_eq!(ler(&p, "opcoes.ini").unwrap().texto, "A=1");
        let _ = std::fs::remove_dir_all(&p);
    }
}
