// Markdown minimo do curriculo (titulos, negrito, italico, listas, links, linhas) -> HTML seguro.
// Escapa tudo antes; so gera as tags conhecidas.
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function inline(s) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2">$1</a>');
}

export function mdParaHtml(md = '') {
  const out = [];
  let lista = false;
  const fecharLista = () => {
    if (lista) out.push('</ul>');
    lista = false;
  };
  for (const linha of String(md).split(/\r?\n/)) {
    const l = linha.trimEnd();
    const h = l.match(/^(#{1,3})\s+(.*)$/);
    const li = l.match(/^\s*[-*•]\s+(.*)$/);
    if (h) {
      fecharLista();
      out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`);
    } else if (li) {
      if (!lista) out.push('<ul>');
      lista = true;
      out.push(`<li>${inline(li[1])}</li>`);
    } else if (/^-{3,}$/.test(l.trim())) {
      fecharLista();
      out.push('<hr>');
    } else if (!l.trim()) {
      fecharLista();
    } else {
      fecharLista();
      out.push(`<p>${inline(l)}</p>`);
    }
  }
  fecharLista();
  return out.join('\n');
}
