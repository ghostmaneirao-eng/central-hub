// Folha Editar (`_ne`): nome, emoji, cor, descricao, acoes ("Nome = comando | url=... | janela") e alvos
// de limpeza.
import { useState } from "react";
import type { Acao, Projeto } from "../lib/projetos";
import { Botao } from "../ui/Botao";

/** Acao -> linha de texto. */
export const acaoParaTexto = (a: Acao) => [`${a.label} = ${a.command}`, a.url ? `url=${a.url}` : "", a.window ? "janela" : ""].filter(Boolean).join(" | ");

/** Linha de texto -> acao. */
export function textoParaAcao(linha: string): Acao {
  const [primeira, ...resto] = linha.split("|").map((s) => s.trim());
  const i = primeira.indexOf("=");
  const a: Acao = i < 0 ? { label: primeira, command: primeira } : { label: primeira.slice(0, i).trim(), command: primeira.slice(i + 1).trim() };
  for (const r of resto) {
    if (r.startsWith("url=")) a.url = r.slice(4);
    if (r === "janela") a.window = true;
  }
  return a;
}

export function Editar({ project: p, onClose, onSave }: { project: Projeto; onClose: () => void; onSave: (p: Projeto) => void }) {
  const [nome, setNome] = useState(p.name);
  const [glyph, setGlyph] = useState(p.glyph);
  const [hue, setHue] = useState(p.hue);
  const [descricao, setDescricao] = useState(p.description);
  const [alvos, setAlvos] = useState(p.targets.join(", "));
  const [acoes, setAcoes] = useState(p.actions.map(acaoParaTexto).join("\n"));

  const salvar = () =>
    onSave({
      ...p,
      name: nome.trim() || p.name,
      glyph: glyph || "📦",
      hue,
      description: descricao,
      targets: alvos
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      actions: acoes
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean)
        .map(textoParaAcao),
    });

  return (
    <>
      <h3 className="sheet-title">Editar</h3>
      <label>
        Nome
        <input value={nome} onChange={(e) => setNome(e.target.value)} />
      </label>
      <div className="row">
        <label className="grow">
          Ícone (emoji)
          <input value={glyph} onChange={(e) => setGlyph(e.target.value)} />
        </label>
        <label className="grow">
          Cor
          <input type="range" min={0} max={359} value={hue} onChange={(e) => setHue(+e.target.value)} />
        </label>
        <span className="tile mini" style={{ background: "var(--surface2)" }}>
          <span className="glyph">{glyph}</span>
        </span>
      </div>
      <label>
        Descrição
        <textarea rows={3} value={descricao} onChange={(e) => setDescricao(e.target.value)} />
      </label>
      <label>
        Ações (uma por linha: <code>Nome = comando | url=http://127.0.0.1:3000 | janela</code>)
        <textarea rows={4} value={acoes} onChange={(e) => setAcoes(e.target.value)} />
      </label>
      <label>
        Alvos de limpeza (vírgula; <code>*.log</code> vale para extensão)
        <input value={alvos} onChange={(e) => setAlvos(e.target.value)} />
      </label>
      <div className="row end">
        <Botao variant="secondary" onClick={onClose}>
          Cancelar
        </Botao>
        <Botao variant="primary" onClick={salvar}>
          Salvar
        </Botao>
      </div>
    </>
  );
}
