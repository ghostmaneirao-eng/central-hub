// aba Configuracoes de um app. Um cartao por arquivo de config (config.json, .env...), com os campos
// gerados do proprio arquivo: texto, numero, liga/desliga, lista e grupos. Tokens e senhas vem escondidos.
// Salvar grava pelo Rust (guarda `<arquivo>.bak`); se o app esta rodando, oferece reiniciar.
import { motion } from "motion/react";
import { useEffect, useId, useState } from "react";
import { explicarErro, useAvancado } from "../lib/avancado";
import {
  comValor,
  ehMarcador,
  ehSegredo,
  envParaTexto,
  gravarConfig,
  jsonParaTexto,
  lerConfig,
  lerEnv,
  listaParaTexto,
  listaSimples,
  listarConfigs,
  rotulo,
  textoParaLista,
  type ArquivoConfig,
  type LinhaEnv,
} from "../lib/configs";
import { EASE_PAGINA } from "../lib/movimento";
import { Botao } from "../ui/Botao";

type Caminho = (string | number)[];

function Segredo({ id, valor, onChange, falta }: { id: string; valor: string; onChange: (v: string) => void; falta: boolean }) {
  const [ver, setVer] = useState(false);
  return (
    <span className="cfg-segredo">
      <input id={id} type={ver ? "text" : "password"} autoComplete="off" spellCheck={false} value={valor} aria-invalid={falta || undefined} onChange={(e) => onChange(e.target.value)} />
      <Botao variant="ghost" size="sm" aria-pressed={ver} onClick={() => setVer(!ver)}>
        {ver ? "Esconder" : "Mostrar"}
      </Botao>
    </span>
  );
}

/** Lista de objetos ou mista: edita como JSON, so aplica quando o texto e valido. */
function CampoJson({ id, valor, onChange }: { id: string; valor: unknown; onChange: (v: unknown) => void }) {
  const [texto, setTexto] = useState(() => JSON.stringify(valor, null, 2));
  const [ruim, setRuim] = useState(false);
  return (
    <>
      <textarea
        id={id}
        className="mono"
        rows={Math.min(10, texto.split("\n").length)}
        spellCheck={false}
        value={texto}
        aria-invalid={ruim || undefined}
        onChange={(e) => {
          setTexto(e.target.value);
          try {
            onChange(JSON.parse(e.target.value));
            setRuim(false);
          } catch {
            setRuim(true);
          }
        }}
      />
      {ruim && <small className="cfg-erro">JSON incompleto: só vale quando estiver certo.</small>}
    </>
  );
}

function Campo({ chave, valor, caminho, onChange }: { chave: string; valor: unknown; caminho: Caminho; onChange: (c: Caminho, v: unknown) => void }) {
  const id = useId();
  const mudar = (v: unknown) => onChange(caminho, v);

  if (valor && typeof valor === "object" && !Array.isArray(valor)) {
    return (
      <fieldset className="cfg-grupo">
        <legend>{rotulo(chave)}</legend>
        {Object.entries(valor).map(([k, v]) => (
          <Campo key={k} chave={k} valor={v} caminho={[...caminho, k]} onChange={onChange} />
        ))}
      </fieldset>
    );
  }

  const falta = ehMarcador(valor);
  let controle: React.ReactNode;
  let dica = "";
  if (typeof valor === "boolean") {
    controle = (
      <button id={id} type="button" className={`switch${valor ? " on" : ""}`} role="switch" aria-checked={valor} onClick={() => mudar(!valor)}>
        <motion.span className="knob" layout transition={{ type: "spring", stiffness: 520, damping: 34 }} />
      </button>
    );
  } else if (typeof valor === "number") {
    controle = <input id={id} type="number" inputMode="decimal" value={Number.isFinite(valor) ? valor : ""} onChange={(e) => mudar(e.target.value === "" ? 0 : Number(e.target.value))} />;
  } else if (listaSimples(valor)) {
    dica = "Separe por vírgula.";
    controle = <input id={id} defaultValue={listaParaTexto(valor)} onChange={(e) => mudar(textoParaLista(e.target.value, valor))} />;
  } else if (Array.isArray(valor)) {
    controle = <CampoJson id={id} valor={valor} onChange={mudar} />;
  } else {
    const s = valor == null ? "" : String(valor);
    const m = (v: string) => mudar(valor === null && v === "" ? null : v);
    controle = ehSegredo(chave) ? <Segredo id={id} valor={s} falta={falta} onChange={m} /> : <input id={id} value={s} aria-invalid={falta || undefined} onChange={(e) => m(e.target.value)} />;
  }
  if (falta) dica = "Ainda é o valor de exemplo: preencha.";

  return (
    <div className="cfg-campo">
      <label htmlFor={id}>{rotulo(chave)}</label>
      <div className="cfg-ctrl">
        {controle}
        {dica && <small className={falta ? "cfg-erro" : "muted"}>{dica}</small>}
      </div>
    </div>
  );
}

interface Estado {
  original: string;
  doModelo: boolean;
  json?: unknown;
  env?: LinhaEnv[];
  bruto?: string; // json que nao abriu: edita como texto
}

function textoAtual(e: Estado) {
  if (e.env) return envParaTexto(e.env, e.original);
  if (e.bruto !== undefined) return e.bruto;
  return jsonParaTexto(e.json, e.original);
}

function CartaoConfig({ path, info, rodando, onReiniciar }: { path: string; info: ArquivoConfig; rodando: boolean; onReiniciar?: () => Promise<void> }) {
  const avancado = useAvancado();
  const [base, setBase] = useState<Estado | null>(null);
  const [atual, setAtual] = useState<Estado | null>(null);
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [salvo, setSalvo] = useState(false);
  const [versao, setVersao] = useState(0); // remonta os campos ao desfazer

  useEffect(() => {
    let vivo = true;
    lerConfig(path, info.arquivo)
      .then(({ texto, do_modelo }) => {
        if (!vivo) return;
        const e: Estado = { original: texto, doModelo: do_modelo };
        if (info.formato === "env") e.env = lerEnv(texto);
        else
          try {
            e.json = texto.trim() ? JSON.parse(texto) : {};
          } catch {
            e.bruto = texto;
          }
        setBase(e);
        setAtual(e);
      })
      .catch((x) => vivo && setErro(String(x)));
    return () => {
      vivo = false;
    };
  }, [path, info.arquivo, info.formato]);

  if (!atual || !base) {
    return <div className="box cfg-card">{erro ? <p className="cfg-erro">{explicarErro(erro, avancado)}</p> : <span className="sk inline" />}</div>;
  }

  const texto = textoAtual(atual);
  const mudou = atual.doModelo || texto !== base.original;
  const editar = (n: Estado) => {
    setAtual(n);
    setSalvo(false);
    setErro("");
  };

  async function salvar() {
    setSalvando(true);
    setErro("");
    try {
      await gravarConfig(path, info.arquivo, texto);
      const novo = { ...atual!, original: texto, doModelo: false };
      setBase(novo);
      setAtual(novo);
      setSalvo(true);
    } catch (x) {
      setErro(String(x));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <motion.section className="box cfg-card" aria-labelledby={`cfg-${info.arquivo}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE_PAGINA }}>
      <header className="cfg-head">
        <h3 id={`cfg-${info.arquivo}`} className="mono">
          {info.arquivo}
        </h3>
        {atual.doModelo && <span className="chip">Novo, a partir de {info.modelo}</span>}
      </header>
      {atual.doModelo && <p className="muted">Este arquivo ainda não existe. Os valores abaixo vêm do exemplo; ao salvar, ele é criado.</p>}

      <div className="cfg-campos" key={versao}>
        {atual.env &&
          atual.env.map((l, i) =>
            l.tipo === "par" ? (
              <Campo
                key={`${l.chave}-${i}`}
                chave={l.chave}
                valor={l.valor}
                caminho={[i]}
                onChange={(_, v) => editar({ ...atual, env: atual.env!.map((x, j) => (j === i && x.tipo === "par" ? { ...x, valor: String(v ?? "") } : x)) })}
              />
            ) : null,
          )}
        {atual.bruto !== undefined && (
          <div className="cfg-campo">
            <label htmlFor={`cfg-bruto-${info.arquivo}`}>Conteúdo</label>
            <div className="cfg-ctrl">
              <textarea id={`cfg-bruto-${info.arquivo}`} className="mono" rows={12} spellCheck={false} value={atual.bruto} onChange={(e) => editar({ ...atual, bruto: e.target.value })} />
              <small className="cfg-erro">O arquivo não é um JSON válido; edite o texto direto.</small>
            </div>
          </div>
        )}
        {atual.json !== undefined &&
          (atual.json && typeof atual.json === "object" && !Array.isArray(atual.json) ? (
            Object.entries(atual.json).map(([k, v]) => <Campo key={k} chave={k} valor={v} caminho={[k]} onChange={(c, nv) => editar({ ...atual, json: comValor(atual.json, c, nv) })} />)
          ) : (
            <Campo chave="valor" valor={atual.json} caminho={[]} onChange={(_, nv) => editar({ ...atual, json: nv })} />
          ))}
      </div>

      <footer className="cfg-acoes">
        <span className="grow" role="status" aria-live="polite">
          {erro && <span className="cfg-erro">{explicarErro(erro, avancado)}</span>}
          {!erro && salvo && (rodando ? "Salvo. O app está rodando: reinicie para usar a configuração nova." : "Salvo.")}
        </span>
        {salvo && rodando && onReiniciar && (
          <Botao variant="secondary" size="sm" loading={salvando} disabled={salvando} onClick={async () => {
            setSalvando(true);
            try {
              await onReiniciar();
              setSalvo(false);
            } catch (x) {
              setErro(String(x));
            } finally {
              setSalvando(false);
            }
          }}>
            Reiniciar o app
          </Botao>
        )}
        <Botao
          variant="ghost"
          size="sm"
          disabled={!mudou || salvando || atual.doModelo}
          onClick={() => {
            editar(base);
            setVersao((v) => v + 1);
          }}
        >
          Desfazer
        </Botao>
        <Botao variant="primary" size="sm" loading={salvando && !salvo} disabled={!mudou || salvando} onClick={salvar}>
          Salvar
        </Botao>
      </footer>
    </motion.section>
  );
}

/** Lista os arquivos do app; `null` enquanto carrega. A aba so aparece se houver algum. */
export function useConfigsDoApp(path: string) {
  const [lista, setLista] = useState<ArquivoConfig[] | null>(null);
  useEffect(() => {
    let vivo = true;
    setLista(null);
    listarConfigs(path)
      .then((l) => vivo && setLista(l ?? []))
      .catch(() => vivo && setLista([]));
    return () => {
      vivo = false;
    };
  }, [path]);
  return lista;
}

export function Configuracoes({ path, arquivos, rodando, onReiniciar }: { path: string; arquivos: ArquivoConfig[]; rodando: boolean; onReiniciar?: () => Promise<void> }) {
  return (
    <motion.div className="ws-detail cfg" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE_PAGINA }}>
      {arquivos.map((a) => (
        <CartaoConfig key={a.arquivo} path={path} info={a} rodando={rodando} onReiniciar={onReiniciar} />
      ))}
    </motion.div>
  );
}
