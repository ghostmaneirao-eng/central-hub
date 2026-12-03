// Janela "Desinstalar a Central" (`pse`, janela `desinstalador`): confirma, mostra o andamento
// (eventos `inst-passo`/`inst-fim`) e o resultado. Com `auto`, roda e fecha sozinha.
import { listen } from "@tauri-apps/api/event";
import { useCallback, useEffect, useRef, useState } from "react";
import { chamar } from "../api";
import { Botao } from "../ui/Botao";
import { LogoEngrenagem } from "../ui/Icones";
import { useClasseInst } from "./comum";

interface Info {
  versao?: string;
  raiz: string;
  tamanhoMb: number;
  apps?: string[];
  auto?: string | null;
}

export function Desinstalador() {
  const [info, setInfo] = useState<Info | null>(null);
  const [fase, setFase] = useState<"confirmar" | "rodando" | "pronto">("confirmar");
  const [apagarDados, setApagarDados] = useState(true);
  const [pct, setPct] = useState(0);
  const [passo, setPasso] = useState("Preparando");
  const [linhas, setLinhas] = useState<string[]>([]);
  const [avisos, setAvisos] = useState<string[]>([]);
  const [erro, setErro] = useState("");
  const maior = useRef(0);
  const rodando = useRef(false);
  useClasseInst();

  const sair = useCallback((codigo: number) => {
    void chamar("inst_sair", { codigo });
  }, []);
  const executar = useCallback(async (apagar: boolean) => {
    if (rodando.current) return;
    rodando.current = true;
    maior.current = 0;
    setPct(0.03);
    setLinhas([]);
    setPasso("Preparando");
    setFase("rodando");
    try {
      await chamar("des_executar", { apagarDados: apagar });
    } catch (e) {
      setErro(String(e));
      setFase("pronto");
      rodando.current = false;
    }
  }, []);

  useEffect(() => {
    const fora: (() => void)[] = [];
    let vivo = true;
    listen<{ pct: number; passo?: string; linha?: string }>("inst-passo", ({ payload: p }) => {
      if (p.pct > maior.current) {
        maior.current = p.pct;
        setPct(p.pct);
      }
      if (p.passo) setPasso(p.passo);
      if (p.linha) setLinhas((l) => [...l.slice(-4), p.linha!]);
    }).then((u) => (vivo ? fora.push(u) : u()));
    listen<{ ok: boolean; erro?: string; avisos?: string[] }>("inst-fim", ({ payload: p }) => {
      rodando.current = false;
      setAvisos(p.avisos ?? []);
      setErro(p.erro ?? "");
      if (p.ok) {
        maior.current = 1;
        setPct(1);
      }
      setFase("pronto");
    }).then((u) => (vivo ? fora.push(u) : u()));
    return () => {
      vivo = false;
      fora.forEach((u) => u());
    };
  }, []);

  useEffect(() => {
    chamar<Info>("des_info")
      .then((i) => {
        setInfo(i);
        if (i.auto) executar(i.auto !== "manter-dados");
      })
      .catch((e) => {
        setErro(String(e));
        setFase("pronto");
      });
  }, [executar]);
  useEffect(() => {
    if (fase === "pronto" && info?.auto) setTimeout(() => sair(erro ? 1 : 0), 300);
  }, [fase, info, erro, sair]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && fase !== "rodando" && sair(0);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [fase, sair]);

  const falhou = !!erro;
  const apps = info?.apps ?? [];
  const resumo = apps.length > 6 ? [...apps.slice(0, 6), `e mais ${apps.length - 6}`] : apps;

  return (
    <div className="inst-janela">
      <div className="inst-cartao">
        <div className="inst-barra" data-tauri-drag-region>
          <span className="inst-barra-nome" data-tauri-drag-region>
            Desinstalar a Central
          </span>
          <Botao variant="ghost" size="sm" icon className="inst-x" aria-label="Fechar" disabled={fase === "rodando"} onClick={() => sair(0)}>
            ✕
          </Botao>
        </div>
        <div className="inst-paginas">
          {fase === "confirmar" && (
            <section key="confirmar" className="inst-pg inst-centro">
              <div className="inst-logo">
                <LogoEngrenagem className="inst-engrenagem" />
              </div>
              <h1 className="inst-h2 inst-mt">Desinstalar a Central?</h1>
              <p className="inst-sub">{info ? `${info.versao ? `Versão ${info.versao} · ` : ""}${info.raiz} · ${info.tamanhoMb.toLocaleString("pt-BR")} MB` : "Procurando a instalação…"}</p>
              <ul className="inst-pontos">
                <li>{apps.length > 0 ? `Remove ${apps.length === 1 ? "o app instalado" : `os ${apps.length} apps instalados`}: ${resumo.join(", ")}` : "Nenhum app instalado por pacote"}</li>
                <li>Apaga os atalhos, o ícone do .mrl e a entrada em Aplicativos instalados</li>
                <li>Apaga os arquivos baixados pela Central, o registro e os caches</li>
                <li>Seus arquivos fora da pasta da Central ficam como estão</li>
              </ul>
              <label className="inst-chk">
                <input type="checkbox" checked={apagarDados} onChange={(e) => setApagarDados(e.target.checked)} />
                <span>Apagar também as configurações da Central (lista de projetos e preferências)</span>
              </label>
            </section>
          )}
          {fase === "rodando" && (
            <section key="rodando" className="inst-pg inst-centro">
              <h1 className="inst-h2">Desinstalando…</h1>
              <p className="inst-sub">{passo}</p>
              <div className="inst-trilho">
                <div className="inst-preenche inst-perigo-fundo" style={{ transform: `scaleX(${Math.max(0.02, pct)})` }} />
              </div>
              <span className="inst-mut inst-pct">{Math.round(pct * 100)}%</span>
              <div className="inst-log" aria-live="polite">
                {linhas.map((l, i) => (
                  <div key={i}>{l}</div>
                ))}
              </div>
            </section>
          )}
          {fase === "pronto" && (
            <section key="pronto" className="inst-pg inst-centro">
              <div className={`inst-disco ${falhou ? "falha" : avisos.length ? "aviso" : "ok"}`} aria-hidden="true">
                <svg viewBox="0 0 76 76">
                  <path d={falhou ? "M26 26 L50 50 M50 26 L26 50" : "M22 40 L34 52 L56 28"} />
                </svg>
              </div>
              <h1 className="inst-titulo inst-t34">{falhou ? "Não deu certo" : "Central removida"}</h1>
              <p className="inst-sub inst-largo">
                {falhou
                  ? erro
                  : avisos.length
                    ? "Tudo saiu, menos o que está abaixo (provavelmente em uso). Feche o que estiver aberto e apague à mão."
                    : "A Central, os apps instalados por ela, os atalhos e os dados foram apagados deste PC."}
              </p>
              {!falhou && avisos.length > 0 && (
                <div className="inst-log inst-avisos">
                  {avisos.map((a, i) => (
                    <div key={i} title={a}>
                      {a}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
        <div className="inst-rodape">
          <div />
          <div className="inst-acoes">
            {fase === "confirmar" && (
              <Botao variant="ghost" size="lg" onClick={() => sair(0)}>
                Cancelar
              </Botao>
            )}
            {fase === "confirmar" && (
              <Botao variant="danger" size="lg" disabled={!info} onClick={() => void executar(apagarDados)} autoFocus>
                Desinstalar tudo
              </Botao>
            )}
            {fase === "rodando" && (
              <Botao variant="primary" size="lg" disabled>
                Desinstalando…
              </Botao>
            )}
            {fase === "pronto" && (
              <Botao variant="primary" size="lg" onClick={() => sair(falhou ? 1 : 0)} autoFocus>
                Fechar
              </Botao>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
