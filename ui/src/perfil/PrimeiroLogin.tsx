// Primeiro login (estilo instalacao do Windows): boas-vindas com a engrenagem e a roda de pessoas,
// depois uma etapa por tela (nome, @, foto, banner e cor, moldura, recado) com o cartao ao vivo ao lado.
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { EngrenagemMetalica } from "../efeitos/EngrenagemMetalica";
import { perfilVazio, salvarPerfil, sugerirUsuario, validarUsuario, type Perfil } from "../lib/perfil";
import { Botao } from "../ui/Botao";
import { EscolherCor, EscolherImagem, EscolherMoldura } from "./Campos";
import { CartaoPerfil } from "./CartaoPerfil";
import { FundoIntro, IntroAvatares } from "./IntroAvatares";

type Etapa = { id: string; titulo: string; texto: string; opcional?: boolean };
const ETAPAS: Etapa[] = [
  { id: "nome", titulo: "Como podemos te chamar?", texto: "É o nome que aparece no seu perfil e nos programas." },
  { id: "usuario", titulo: "Escolha seu @", texto: "Seu nome de usuário, único e fácil de passar para os amigos." },
  { id: "foto", titulo: "Uma foto para o perfil", texto: "Pode ser GIF animado. Dá para trocar depois.", opcional: true },
  { id: "banner", titulo: "Banner e cor", texto: "O banner fica no topo do cartão; a cor pinta os detalhes.", opcional: true },
  { id: "moldura", titulo: "Moldura do avatar", texto: "Uma moldura animada em volta da sua foto." },
  { id: "recado", titulo: "Um recado curto", texto: "Uma frase que seus amigos veem no cartão.", opcional: true },
];

export function PrimeiroLogin({ apps, onFim }: { apps: number; onFim: () => void }) {
  const reduzir = useReducedMotion();
  const [passo, setPasso] = useState(-1); // -1 = boas-vindas; ETAPAS.length = pronto
  const [dir, setDir] = useState(1);
  const [p, setP] = useState<Perfil>(perfilVazio);
  const [mexeuUsuario, setMexeuUsuario] = useState(false);
  const [erroSalvar, setErroSalvar] = useState("");
  // "Pular" (1.13.16): botao, Esc, Enter ou clique terminam a intro na hora; quem pulou uma vez nao ve de novo
  const [pulou, setPulou] = useState(() => localStorage.getItem("central.intro.pulada") === "1");
  const [introRodando, setIntroRodando] = useState(!pulou);
  const pular = () => {
    setPulou(true);
    setIntroRodando(false);
    try {
      localStorage.setItem("central.intro.pulada", "1");
    } catch {}
  };
  useEffect(() => {
    if (!introRodando) return;
    const fim = window.setTimeout(() => setIntroRodando(false), 2200);
    const tecla = (e: KeyboardEvent) => (e.key === "Escape" || e.key === "Enter" || e.key === " ") && pular();
    window.addEventListener("keydown", tecla);
    return () => {
      clearTimeout(fim);
      window.removeEventListener("keydown", tecla);
    };
  }, [introRodando]);
  const campo = useRef<HTMLInputElement>(null);
  const muda = (parte: Partial<Perfil>) => setP((a) => ({ ...a, ...parte }));

  const etapa = ETAPAS[passo];
  const erroUsuario = useMemo(() => (p.usuario ? validarUsuario(p.usuario) : null), [p.usuario]);
  const podeSeguir = !etapa || (etapa.id === "nome" ? p.nome.trim().length >= 2 : etapa.id === "usuario" ? !validarUsuario(p.usuario) : true);

  const ir = (n: number) => {
    setDir(n > passo ? 1 : -1);
    setPasso(n);
  };
  const seguir = () => {
    if (!podeSeguir) return;
    if (etapa?.id === "nome" && !mexeuUsuario) muda({ usuario: sugerirUsuario(p.nome) });
    ir(passo + 1);
  };
  const concluir = () => {
    if (!salvarPerfil({ ...p, nome: p.nome.trim(), recado: p.recado.trim(), criadoEm: Date.now() })) {
      setErroSalvar("As imagens não couberam. Tente uma foto ou banner menor.");
      return;
    }
    onFim();
  };

  useEffect(() => {
    const t = window.setTimeout(() => campo.current?.focus(), 250);
    return () => window.clearTimeout(t);
  }, [passo]);

  const slide = {
    initial: reduzir ? { opacity: 0 } : { opacity: 0, x: 40 * dir, filter: "blur(4px)" },
    animate: { opacity: 1, x: 0, filter: "blur(0px)" },
    exit: reduzir ? { opacity: 0 } : { opacity: 0, x: -40 * dir, filter: "blur(4px)", transition: { duration: 0.16 } },
    transition: { duration: 0.32, ease: [0.22, 1, 0.36, 1] as const },
  };

  return (
    <motion.div className="pf-oobe" role="dialog" aria-modal="true" aria-label="Criar seu perfil" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.3 } }}>
      <div className="pf-oobe-fundo" aria-hidden="true" style={{ ["--pf-cor" as string]: p.cor }} />
      <FundoIntro pular={pulou} />
      {/* fora da secao animada: fixed dentro de pai com transform fica preso ao pai */}
      <AnimatePresence>
        {passo === -1 && introRodando && !reduzir && (
          <motion.button key="pular" type="button" className="pf-pular" onClick={pular} initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.3, duration: 0.2 } }} exit={{ opacity: 0, transition: { duration: 0.15 } }}>
            Pular <kbd>Esc</kbd>
          </motion.button>
        )}
      </AnimatePresence>
      <AnimatePresence mode="wait">
        {passo === -1 ? (
          <motion.section key="bv" className="pf-bv" {...slide}>
            <motion.div key={pulou ? "texto-ja" : "texto-intro"} className="pf-bv-texto" initial={reduzir ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduzir || pulou ? 0 : 1.75, duration: pulou ? 0.2 : 0.45, ease: [0.22, 1, 0.36, 1] }}>
              <span className="pf-bv-gear">
                <EngrenagemMetalica className="gira-devagar" />
              </span>
              <h1>Bem-vindo à Central</h1>
              <p>Seus programas num lugar só. Antes de começar, vamos montar o seu perfil: leva menos de um minuto.</p>
              <div className="pf-acoes">
                <Botao variant="primary" size="lg" onClick={() => ir(0)}>
                  Começar
                </Botao>
              </div>
            </motion.div>
            <IntroAvatares pular={pulou} />
          </motion.section>
        ) : (
          <motion.section key="etapas" className="pf-etapas" {...slide}>
            <div className="pf-form">
              <div className="pf-progresso" aria-hidden="true">
                {ETAPAS.map((e, i) => (
                  <i key={e.id} className={i < passo ? "feito" : i === passo ? "on" : ""} />
                ))}
              </div>
              <AnimatePresence mode="wait" initial={false} custom={dir}>
                <motion.form
                  key={passo}
                  className="pf-passo"
                  {...slide}
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (etapa) seguir();
                    else concluir();
                  }}
                >
                  {etapa ? (
                    <>
                      <span className="pf-conta">
                        Etapa {passo + 1} de {ETAPAS.length}
                        {etapa.opcional ? " · opcional" : ""}
                      </span>
                      <h2>{etapa.titulo}</h2>
                      <p className="muted">{etapa.texto}</p>
                      {etapa.id === "nome" && <input ref={campo} className="pf-input" value={p.nome} maxLength={32} placeholder="Seu nome" onChange={(e) => muda({ nome: e.target.value })} />}
                      {etapa.id === "usuario" && (
                        <>
                          <label className="pf-arroba">
                            <span>@</span>
                            <input
                              ref={campo}
                              className="pf-input"
                              value={p.usuario}
                              maxLength={20}
                              placeholder="usuario"
                              onChange={(e) => {
                                setMexeuUsuario(true);
                                muda({ usuario: e.target.value.toLowerCase().replace(/\s/g, "") });
                              }}
                            />
                          </label>
                          <span className={`small ${erroUsuario ? "pf-erro" : "pf-ok"}`}>{erroUsuario ?? (p.usuario ? `@${p.usuario} está livre neste PC` : " ")}</span>
                        </>
                      )}
                      {etapa.id === "foto" && (
                        <EscolherImagem valor={p.foto} onChange={(foto) => muda({ foto })} largura={256} altura={256} formato="redondo">
                          <span>Escolher foto</span>
                        </EscolherImagem>
                      )}
                      {etapa.id === "banner" && (
                        <>
                          <EscolherImagem valor={p.banner} onChange={(banner) => muda({ banner })} largura={960} altura={320} formato="banner">
                            <span>Escolher banner</span>
                          </EscolherImagem>
                          <EscolherCor valor={p.cor} onChange={(cor) => muda({ cor })} />
                        </>
                      )}
                      {etapa.id === "moldura" && <EscolherMoldura perfil={p} onChange={(moldura) => muda({ moldura })} />}
                      {etapa.id === "recado" && <input ref={campo} className="pf-input" value={p.recado} maxLength={80} placeholder="ex.: jogando à noite" onChange={(e) => muda({ recado: e.target.value })} />}
                    </>
                  ) : (
                    <>
                      <span className="pf-conta">Tudo pronto</span>
                      <h2>Prazer, {p.nome.trim().split(" ")[0]}!</h2>
                      <p className="muted">Seu perfil fica neste PC. Redes sociais e o resto ficam em Perfil › Avançado.</p>
                      {erroSalvar && <p className="pf-erro small">{erroSalvar}</p>}
                    </>
                  )}
                  <div className="pf-acoes">
                    <Botao type="button" variant="ghost" onClick={() => ir(passo - 1)}>
                      Voltar
                    </Botao>
                    {etapa?.opcional && (
                      <Botao type="button" variant="ghost" onClick={() => ir(passo + 1)}>
                        Pular
                      </Botao>
                    )}
                    <Botao type="submit" variant="primary" size="lg" disabled={!podeSeguir}>
                      {etapa ? "Continuar" : "Entrar na Central"}
                    </Botao>
                  </div>
                </motion.form>
              </AnimatePresence>
            </div>
            <div className="pf-previa">
              <span className="pf-conta">Prévia</span>
              <CartaoPerfil perfil={p} apps={apps} />
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
