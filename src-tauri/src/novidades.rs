//! Aviso de atualizacao: pergunta ao motor (`loja`) o que ha de novo no GitHub ao abrir e a cada 6 horas.
//! Manda o evento `novidades` (a interface marca o botao Adicionar) e uma notificacao do Windows
//! quando aparece algo que ainda nao tinha sido avisado. Sem login ou sem internet, fica quieto.

use serde_json::Value;
use std::time::Duration;
use tauri::{AppHandle, Emitter};
use tauri_plugin_notification::NotificationExt;

const ESPERA: Duration = Duration::from_secs(15);
const INTERVALO: Duration = Duration::from_secs(6 * 60 * 60);

/// "Nome versao" de cada coisa que tem versao mais nova (programa ainda nao instalado nao conta).
pub fn pendentes(r: &Value) -> Vec<String> {
    let mut v = Vec::new();
    if r["central"]["atualizar"] == true {
        v.push(format!("Central {}", r["central"]["versao"].as_str().unwrap_or("")));
    }
    for a in r["apps"].as_array().into_iter().flatten().filter(|a| a["estado"] == "atualizar") {
        v.push(format!("{} {}", a["nome"].as_str().unwrap_or(""), a["versao"].as_str().unwrap_or("")));
    }
    v
}

pub fn vigiar(app: AppHandle) {
    std::thread::spawn(move || {
        let mut avisadas: Vec<String> = Vec::new();
        std::thread::sleep(ESPERA);
        loop {
            let resposta = crate::registro::raiz().and_then(|raiz| crate::motor::rodar(&raiz, &["loja".into(), "-Json".into()]));
            if let Some(r) = resposta.ok().and_then(|s| s.resultado).filter(|r| r["ok"] == true) {
                let agora = pendentes(&r);
                let _ = app.emit("novidades", &agora);
                if agora.iter().any(|n| !avisadas.contains(n)) {
                    let _ = app.notification().builder().title("Atualização disponível").body(agora.join(", ")).show();
                }
                avisadas = agora;
            }
            std::thread::sleep(INTERVALO);
        }
    });
}

#[cfg(test)]
mod testes {
    #[test]
    fn so_conta_o_que_tem_versao_mais_nova() {
        let r = serde_json::json!({"central": {"atualizar": true, "versao": "2.0.0"},
            "apps": [{"nome": "A", "versao": "1.1", "estado": "atualizar"}, {"nome": "B", "versao": "1.0", "estado": "instalar"}]});
        assert_eq!(super::pendentes(&r), vec!["Central 2.0.0", "A 1.1"]);
        assert!(super::pendentes(&serde_json::json!({})).is_empty());
    }
}
