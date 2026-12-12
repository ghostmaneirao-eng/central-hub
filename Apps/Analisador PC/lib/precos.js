// Precos: catalogo pesquisado em lojas publicas (link + data de cada preco). O app nao compra nada.
// "Atualizar" le de novo as paginas de produto que aceitam leitura automatica (dados schema.org da Kabum, por
// exemplo); Pichau, Terabyte e a busca do Mercado Livre bloqueiam robos: ficam com o preco e a data da pesquisa.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';

/** Preco de uma pagina de produto: preco a vista (PIX) da Kabum ou o "offers" do schema.org. */
export function precoDaPagina(html) {
  const pix = /"priceWithDiscount":\s*([\d.]+)/.exec(html);
  let preco = pix ? Number(pix[1]) : null;
  let disponivel = null;
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let dado;
    try {
      dado = JSON.parse(m[1]);
    } catch {
      continue;
    }
    for (const d of [dado].flat()) {
      const ofertas = [d?.offers].flat().filter(Boolean);
      for (const o of ofertas) {
        const p = Number(o.lowPrice ?? o.price);
        if (preco == null && Number.isFinite(p) && p > 0) preco = p;
        if (o.availability && disponivel == null) disponivel = /InStock/i.test(o.availability);
      }
    }
  }
  return preco != null && preco > 0 ? { preco, disponivel } : null;
}

export const loja = (url) => {
  const h = new URL(url).hostname.replace(/^www\./, '');
  return h.includes('kabum') ? 'Kabum' : h.includes('pichau') ? 'Pichau' : h.includes('terabyte') ? 'Terabyte' : h.includes('mercadoli') ? 'Mercado Livre' : h.includes('aliexpress') ? 'AliExpress' : h;
};

/** Links de busca nas lojas (para conferir na hora). */
export function linksDeBusca(termo) {
  const q = encodeURIComponent(termo);
  const slug = termo.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return [
    { loja: 'Kabum', url: `https://www.kabum.com.br/busca/${slug}` },
    { loja: 'Pichau', url: `https://www.pichau.com.br/search?q=${q}` },
    { loja: 'Terabyte', url: `https://www.terabyteshop.com.br/busca?str=${q}` },
    { loja: 'Mercado Livre', url: `https://lista.mercadolivre.com.br/${slug}` },
  ];
}

/** Gasto medio e menor preco das ofertas de um item. */
export function resumoDoItem(item) {
  const precos = (item.ofertas || []).map((o) => o.preco).filter((p) => p > 0);
  if (!precos.length) return { medio: null, menor: null, n: 0 };
  return { medio: Math.round(precos.reduce((s, p) => s + p, 0) / precos.length), menor: Math.min(...precos), n: precos.length };
}

/** Le de novo as ofertas com pagina de produto legivel. Devolve o catalogo novo e quantas mudaram. */
export async function atualizarCatalogo(catalogo, { fetchImpl = fetch, hoje = new Date().toISOString().slice(0, 10) } = {}) {
  let lidas = 0;
  let falhas = 0;
  const itens = [];
  for (const item of catalogo.itens) {
    const ofertas = [];
    for (const o of item.ofertas || []) {
      if (!o.auto) {
        ofertas.push(o);
        continue;
      }
      try {
        const r = await fetchImpl(o.url, { headers: { 'User-Agent': UA, 'Accept-Language': 'pt-BR' }, signal: AbortSignal.timeout(15000) });
        const lido = r.ok ? precoDaPagina(await r.text()) : null;
        if (lido) {
          lidas++;
          ofertas.push({ ...o, preco: lido.preco, disponivel: lido.disponivel, data: hoje, origem: 'página do produto' });
        } else {
          falhas++;
          ofertas.push(o);
        }
      } catch {
        falhas++;
        ofertas.push(o);
      }
    }
    // guarda o gasto medio de cada atualizacao (ate 12) para a pagina mostrar se baixou ou subiu
    const antes = resumoDoItem(item).medio;
    const depois = resumoDoItem({ ofertas }).medio;
    const historico = [...(item.historico || []).filter((h) => h.data !== hoje), ...(depois != null ? [{ data: hoje, medio: depois }] : [])].slice(-12);
    itens.push({ ...item, ofertas, anterior: antes, historico });
  }
  return { catalogo: { ...catalogo, itens, atualizado: hoje }, lidas, falhas };
}
