// Editor do curriculo visual: etapas a esquerda, previa A4 ao vivo a direita, salva sozinho.
// Entrada: abrirEditor({ api, aviso }). Texto do usuario so entra na previa pelo renderCV (que escapa tudo).
import { FONTES, ICONES_INTERESSE, icone, MODELOS, MODOS, renderCV, SECOES, siglaPadrao, TIPOS_CONTATO, TIPOS_LINK, TITULOS } from './cv-render.js';

const $ = (id) => document.getElementById(id);
const PAGINA = { w: 794, h: 1123 };
const CORES = ['#2f6df6', '#1f9d74', '#e0457b', '#f2b705', '#7a4ae8', '#e8602c', '#2b2f38'];
const DICA_MODO = {
  nivel: 'Recrutadores entendem melhor níveis em palavras (Básico, Intermediário, Avançado).',
  tags: 'Só os nomes: o mais limpo e o mais lido pelos sistemas de triagem.',
  barra: 'Visual e comum em currículos de design; o número exato não aparece.',
  pontos: 'Nota de 1 a 5, discreta.',
  circulo: 'Anéis com a sigla ou a porcentagem: bom para poucas ferramentas (até 6).',
  porcentagem: 'Mostra o número; use só se souber se avaliar com honestidade.',
  selos: 'Selos coloridos com a sigla (Ps, Ae...).',
};

let cv = null;
let ctx = null; // { api, aviso }
let timerSalvar = null;
let quadro = 0;

function el(tag, attrs = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'value') n.value = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const f of filhos.flat()) if (f !== null && f !== undefined && f !== false) n.append(f instanceof Node ? f : String(f));
  return n;
}
const svg = (html) => Object.assign(document.createElement('span'), { className: 'ed-ic', innerHTML: html });
let seq = 0;
const uid = (p) => `${p}-${++seq}`;

// ---------- salvar e previa ----------
function mudou() {
  cancelAnimationFrame(quadro);
  quadro = requestAnimationFrame(desenharPrevia);
  $('ed-salvo').textContent = 'Salvando…';
  clearTimeout(timerSalvar);
  timerSalvar = setTimeout(salvar, 700);
}
async function salvar() {
  try {
    await ctx.api('/api/cv', { cv });
    $('ed-salvo').textContent = 'Salvo';
  } catch (e) {
    $('ed-salvo').textContent = 'Não salvou';
    ctx.aviso(e.message);
  }
}

function desenharPrevia() {
  const alvo = $('ed-cv');
  alvo.innerHTML = renderCV(cv);
  const caixa = $('ed-previa-caixa');
  const escala = Math.min(1, caixa.clientWidth / PAGINA.w);
  const pagina = alvo.firstElementChild;
  const altura = Math.max(PAGINA.h, pagina?.scrollHeight || PAGINA.h);
  alvo.style.transform = `scale(${escala})`;
  $('ed-folha').style.height = `${altura * escala}px`;
  $('ed-folha').style.width = `${PAGINA.w * escala}px`;
  const passou = altura > PAGINA.h + 2;
  $('ed-aviso-pagina').classList.toggle('hidden', !passou);
}

// ---------- campos ----------
function campo({ rotulo, valor, tipo = 'text', onmuda, attrs = {}, largo = false, dica }) {
  const id = uid('c');
  const entrada =
    tipo === 'textarea'
      ? el('textarea', { id, rows: attrs.rows || 4, ...attrs, oninput: (e) => onmuda(e.target.value) })
      : tipo === 'select'
        ? el('select', { id, onchange: (e) => onmuda(e.target.value) }, Object.entries(attrs.opcoes).map(([v, t]) => el('option', { value: v, selected: v === valor }, t)))
        : el('input', { id, type: tipo, ...attrs, oninput: (e) => onmuda(tipo === 'range' ? Number(e.target.value) : e.target.value) });
  if (tipo !== 'select') entrada.value = valor ?? '';
  return el('div', { class: `ed-campo${largo ? ' largo' : ''}` }, el('label', { for: id }, rotulo), entrada, dica ? el('small', { class: 'mut' }, dica) : null);
}

function botaoIcone(rotulo, desenho, onclick, extra = '') {
  return el('button', { type: 'button', class: `ed-mini ${extra}`, 'aria-label': rotulo, title: rotulo, onclick }, desenho);
}

/** Lista editavel (experiencias, links...): itens com campos, subir/descer/remover e "adicionar". */
function lista({ itens, campos, novo, rotuloNovo, resumoItem }) {
  const caixa = el('div', { class: 'ed-lista' });
  const desenhar = () => {
    caixa.replaceChildren(
      ...itens.map((it, i) =>
        el(
          'div',
          { class: 'ed-item' },
          el(
            'div',
            { class: 'ed-item-topo' },
            el('span', { class: 'ed-item-nome' }, resumoItem?.(it) || `Item ${i + 1}`),
            botaoIcone('Subir', '↑', () => mover(i, -1), i === 0 ? 'off' : ''),
            botaoIcone('Descer', '↓', () => mover(i, 1), i === itens.length - 1 ? 'off' : ''),
            botaoIcone('Remover', '×', () => {
              itens.splice(i, 1);
              desenhar();
              mudou();
            }, 'perigo'),
          ),
          el('div', { class: 'ed-item-campos' }, campos(it, () => mudou())),
        ),
      ),
      el(
        'button',
        {
          type: 'button',
          class: 'botao ed-add',
          onclick: () => {
            itens.push(novo());
            desenhar();
            mudou();
            caixa.querySelector('.ed-item:last-of-type input, .ed-item:last-of-type select')?.focus();
          },
        },
        `+ ${rotuloNovo}`,
      ),
    );
  };
  const mover = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= itens.length) return;
    [itens[i], itens[j]] = [itens[j], itens[i]];
    desenhar();
    mudou();
  };
  desenhar();
  return caixa;
}

/** Grupo com nivel (habilidades, ferramentas, idiomas): modo + lista com controle deslizante. */
function grupoNivel(g, { ferramenta = false, rotuloNovo, exemplo }) {
  const corpo = el('div', {});
  const desenhar = () => {
    const usaNivel = g.modo !== 'tags';
    corpo.replaceChildren(
      campo({
        rotulo: 'Como mostrar',
        tipo: 'select',
        valor: g.modo,
        attrs: { opcoes: Object.fromEntries(Object.entries(MODOS).filter(([k]) => ferramenta || k !== 'selos')) },
        onmuda: (v) => {
          g.modo = v;
          desenhar();
          mudou();
        },
        dica: DICA_MODO[g.modo],
      }),
      lista({
        itens: g.itens,
        rotuloNovo,
        resumoItem: (it) => it.nome || exemplo,
        novo: () => ({ nome: '', nivel: 70 }),
        campos: (it, m) => [
          campo({
            rotulo: 'Nome',
            valor: it.nome,
            attrs: { placeholder: exemplo, autocomplete: 'off' },
            onmuda: (v) => {
              it.nome = v;
              if (ferramenta && !it.siglaManual) Object.assign(it, { sigla: siglaPadrao(v).sigla, cor: siglaPadrao(v).cor, fundo: siglaPadrao(v).fundo });
              m();
            },
          }),
          usaNivel
            ? campo({
                rotulo: `Nível: ${it.nivel}%`,
                tipo: 'range',
                valor: it.nivel,
                attrs: { min: 0, max: 100, step: 5 },
                onmuda: (v) => {
                  it.nivel = v;
                  document.activeElement?.previousElementSibling && (document.activeElement.previousElementSibling.textContent = `Nível: ${v}%`);
                  m();
                },
              })
            : null,
          ferramenta
            ? el(
                'div',
                { class: 'ed-sigla' },
                campo({
                  rotulo: 'Sigla',
                  valor: it.sigla || siglaPadrao(it.nome).sigla,
                  attrs: { maxlength: 4 },
                  onmuda: (v) => {
                    it.sigla = v;
                    it.siglaManual = true;
                    m();
                  },
                }),
                campo({ rotulo: 'Fundo', tipo: 'color', valor: it.fundo || siglaPadrao(it.nome).fundo, onmuda: (v) => ((it.fundo = v), m()) }),
                campo({ rotulo: 'Letra', tipo: 'color', valor: it.cor || siglaPadrao(it.nome).cor, onmuda: (v) => ((it.cor = v), m()) }),
              )
            : null,
        ],
      }),
    );
  };
  desenhar();
  return corpo;
}

// ---------- etapas ----------
function etapa(n, titulo, dica, corpo, aberta = false) {
  return el('details', { class: 'ed-etapa fosco', open: aberta }, el('summary', {}, el('b', { class: 'ed-num' }, n), el('span', {}, titulo)), el('div', { class: 'ed-corpo' }, dica ? el('p', { class: 'mut small' }, dica) : null, corpo));
}

function etapaVoce() {
  const ap = cv.aparencia;
  const fotoBox = el('div', { class: 'ed-foto' });
  const desenharFoto = () =>
    fotoBox.replaceChildren(
      cv.foto ? el('img', { src: cv.foto, alt: 'Sua foto' }) : el('span', { class: 'ed-foto-vazia' }, svg(icone('user'))),
      el(
        'div',
        { class: 'ed-foto-acoes' },
        el('label', { class: 'botao' }, cv.foto ? 'Trocar foto' : 'Escolher foto', el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', class: 'sr', onchange: (e) => lerFoto(e.target.files[0]).then(desenharFoto) })),
        cv.foto
          ? el('button', {
              type: 'button',
              class: 'botao',
              onclick: () => {
                cv.foto = '';
                desenharFoto();
                mudou();
              },
            }, 'Tirar foto')
          : null,
      ),
    );
  desenharFoto();
  return etapa(
    1,
    'Você',
    'Nome e cargo aparecem grandes no topo. Foto é opcional: no Brasil é comum; para vagas de fora, muitos preferem sem.',
    [
      campo({ rotulo: 'Nome', valor: cv.nome, attrs: { autocomplete: 'name' }, onmuda: (v) => ((cv.nome = v), mudou()) }),
      campo({ rotulo: 'Cargo que você busca', valor: cv.cargo, attrs: { placeholder: 'Motion Designer · Editor de Vídeo' }, onmuda: (v) => ((cv.cargo = v), mudou()) }),
      fotoBox,
      el(
        'div',
        { class: 'ed-linha' },
        campo({ rotulo: 'Formato da foto', tipo: 'select', valor: ap.formatoFoto, attrs: { opcoes: { retrato: 'Retrato (ocupa a coluna)', arco: 'Arco', circulo: 'Círculo', quadrado: 'Cantos arredondados' } }, onmuda: (v) => ((ap.formatoFoto = v), mudou()) }),
        el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: ap.fotoPB, onchange: (e) => ((ap.fotoPB = e.target.checked), mudou()) }), 'Preto e branco'),
        el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: ap.mostrarFoto, onchange: (e) => ((ap.mostrarFoto = e.target.checked), mudou()) }), 'Mostrar foto'),
      ),
    ],
    true,
  );
}

async function lerFoto(arq) {
  if (!arq) return;
  try {
    const img = await createImageBitmap(arq);
    const lado = 720;
    const k = Math.min(1, lado / Math.max(img.width, img.height));
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    cv.foto = c.toDataURL('image/jpeg', 0.86);
    mudou();
  } catch {
    ctx.aviso('Não consegui ler essa imagem. Use JPG, PNG ou WEBP.');
  }
}

function etapaContato() {
  return etapa(2, 'Contato e links', 'O que o recrutador usa para falar com você e ver seu trabalho. Portfólio primeiro.', [
    el('h3', { class: 'ed-sub' }, 'Contato'),
    lista({
      itens: cv.contatos,
      rotuloNovo: 'Contato',
      resumoItem: (c) => TIPOS_CONTATO[c.tipo] || 'Contato',
      novo: () => ({ tipo: 'email', valor: '' }),
      campos: (c, m) => [
        campo({ rotulo: 'Tipo', tipo: 'select', valor: c.tipo, attrs: { opcoes: TIPOS_CONTATO }, onmuda: (v) => ((c.tipo = v), m()) }),
        campo({ rotulo: 'Valor', valor: c.valor, attrs: { autocomplete: { email: 'email', telefone: 'tel', local: 'address-level2' }[c.tipo] || 'off', inputmode: { email: 'email', telefone: 'tel' }[c.tipo] }, onmuda: (v) => ((c.valor = v), m()) }),
      ],
    }),
    el('h3', { class: 'ed-sub' }, 'Links'),
    lista({
      itens: cv.links,
      rotuloNovo: 'Link (Behance, LinkedIn, Instagram…)',
      resumoItem: (l) => TIPOS_LINK[l.tipo] || 'Link',
      novo: () => ({ tipo: 'behance', rotulo: '', url: '' }),
      campos: (l, m) => [
        campo({ rotulo: 'Onde', tipo: 'select', valor: l.tipo, attrs: { opcoes: TIPOS_LINK }, onmuda: (v) => ((l.tipo = v), m()) }),
        campo({ rotulo: 'Endereço', valor: l.url, tipo: 'url', attrs: { inputmode: 'url', placeholder: 'https://…' }, onmuda: (v) => ((l.url = v), m()) }),
        campo({ rotulo: 'Texto (opcional)', valor: l.rotulo, attrs: { placeholder: 'behance.net/seunome' }, onmuda: (v) => ((l.rotulo = v), m()) }),
      ],
    }),
  ]);
}

function etapaResumo() {
  const conta = el('small', { class: 'mut' });
  const contar = () => (conta.textContent = `${cv.resumo.length} caracteres · ideal entre 300 e 600`);
  contar();
  return etapa(3, 'Perfil', '3 a 4 frases: quem você é, no que é bom e o que procura. Em cada vaga, a versão preparada pela IA troca este texto pelo ajustado.', [
    campo({
      rotulo: 'Texto do perfil',
      tipo: 'textarea',
      valor: cv.resumo,
      largo: true,
      attrs: { rows: 6 },
      onmuda: (v) => {
        cv.resumo = v;
        contar();
        mudou();
      },
    }),
    conta,
  ]);
}

function etapaExperiencia() {
  return etapa(4, 'Experiência', 'Do mais recente para o mais antigo. Uma conquista por linha, começando com um verbo (Criei, Editei, Ensinei…). Freelas contam.', [
    lista({
      itens: cv.experiencias,
      rotuloNovo: 'Experiência',
      resumoItem: (x) => [x.cargo, x.empresa].filter(Boolean).join(' · '),
      novo: () => ({ cargo: '', empresa: '', inicio: '', fim: '', descricao: '' }),
      campos: (x, m) => [
        campo({ rotulo: 'Cargo', valor: x.cargo, onmuda: (v) => ((x.cargo = v), m()) }),
        campo({ rotulo: 'Empresa ou cliente', valor: x.empresa, onmuda: (v) => ((x.empresa = v), m()) }),
        el('div', { class: 'ed-linha' }, campo({ rotulo: 'Início', valor: x.inicio, attrs: { placeholder: '2023' }, onmuda: (v) => ((x.inicio = v), m()) }), campo({ rotulo: 'Fim', valor: x.fim, attrs: { placeholder: 'Atual' }, onmuda: (v) => ((x.fim = v), m()) })),
        campo({ rotulo: 'O que você fez (uma linha por item)', tipo: 'textarea', valor: x.descricao, largo: true, onmuda: (v) => ((x.descricao = v), m()) }),
      ],
    }),
  ]);
}

function etapaFormacao() {
  return etapa(5, 'Formação e cursos', 'Cursos livres (Adobe, Domestika, YouTube com certificado) mostram que você estuda.', [
    el('h3', { class: 'ed-sub' }, 'Formação'),
    lista({
      itens: cv.formacao,
      rotuloNovo: 'Formação',
      resumoItem: (x) => x.curso,
      novo: () => ({ curso: '', instituicao: '', inicio: '', fim: '' }),
      campos: (x, m) => [
        campo({ rotulo: 'Curso', valor: x.curso, onmuda: (v) => ((x.curso = v), m()) }),
        campo({ rotulo: 'Instituição', valor: x.instituicao, onmuda: (v) => ((x.instituicao = v), m()) }),
        el('div', { class: 'ed-linha' }, campo({ rotulo: 'Início', valor: x.inicio, onmuda: (v) => ((x.inicio = v), m()) }), campo({ rotulo: 'Fim', valor: x.fim, onmuda: (v) => ((x.fim = v), m()) })),
      ],
    }),
    el('h3', { class: 'ed-sub' }, 'Cursos'),
    lista({
      itens: cv.cursos,
      rotuloNovo: 'Curso',
      resumoItem: (x) => x.nome,
      novo: () => ({ nome: '', instituicao: '', ano: '' }),
      campos: (x, m) => [
        campo({ rotulo: 'Curso', valor: x.nome, onmuda: (v) => ((x.nome = v), m()) }),
        el('div', { class: 'ed-linha' }, campo({ rotulo: 'Onde', valor: x.instituicao, onmuda: (v) => ((x.instituicao = v), m()) }), campo({ rotulo: 'Ano', valor: x.ano, attrs: { inputmode: 'numeric' }, onmuda: (v) => ((x.ano = v), m()) })),
      ],
    }),
  ]);
}

function etapaInteresses() {
  return etapa(9, 'Interesses', 'Opcional: 3 a 5 ícones que dizem algo sobre você.', [
    lista({
      itens: cv.interesses,
      rotuloNovo: 'Interesse',
      resumoItem: (x) => x.nome,
      novo: () => ({ nome: '', icone: 'star' }),
      campos: (x, m) => {
        const grade = el('div', { class: 'ed-icones', role: 'radiogroup', 'aria-label': 'Ícone' });
        const desenhar = () =>
          grade.replaceChildren(
            ...ICONES_INTERESSE.map((n) =>
              el(
                'button',
                {
                  type: 'button',
                  role: 'radio',
                  'aria-checked': String(x.icone === n),
                  'aria-label': n,
                  class: x.icone === n ? 'on' : '',
                  onclick: () => {
                    x.icone = n;
                    desenhar();
                    m();
                  },
                },
                svg(icone(n)),
              ),
            ),
          );
        desenhar();
        return [campo({ rotulo: 'Nome', valor: x.nome, attrs: { placeholder: 'Música' }, onmuda: (v) => ((x.nome = v), m()) }), grade];
      },
    }),
  ]);
}

function etapaAparencia() {
  const ap = cv.aparencia;
  const modelos = el('div', { class: 'ed-modelos', role: 'radiogroup', 'aria-label': 'Modelo' });
  const cores = el('div', { class: 'ed-cores', role: 'radiogroup', 'aria-label': 'Cor de destaque' });
  const desenhar = () => {
    modelos.replaceChildren(
      ...Object.entries(MODELOS).map(([k, m]) =>
        el(
          'button',
          {
            type: 'button',
            role: 'radio',
            'aria-checked': String(ap.modelo === k),
            class: `ed-modelo mm-${k}${ap.modelo === k ? ' on' : ''}`,
            onclick: () => {
              ap.modelo = k;
              desenhar();
              mudou();
            },
          },
          el('span', { class: 'mm-desenho', 'aria-hidden': 'true' }, el('i'), el('i'), el('i')),
          m.nome,
        ),
      ),
    );
    cores.replaceChildren(
      ...CORES.map((c) =>
        el('button', {
          type: 'button',
          role: 'radio',
          'aria-checked': String(ap.cor === c),
          'aria-label': `Cor ${c}`,
          class: ap.cor === c ? 'on' : '',
          style: `--c:${c}`,
          onclick: () => {
            ap.cor = c;
            desenhar();
            mudou();
          },
        }),
      ),
      el(
        'label',
        { class: 'ed-cor-livre', title: 'Outra cor' },
        el('input', {
          type: 'color',
          value: ap.cor,
          'aria-label': 'Outra cor',
          oninput: (e) => {
            ap.cor = e.target.value;
            mudou();
          },
        }),
      ),
    );
  };
  desenhar();
  return etapa(10, 'Aparência', 'Um modelo, uma cor de destaque, no máximo duas letras. Menos é mais profissional.', [
    modelos,
    el('h3', { class: 'ed-sub' }, 'Cor de destaque'),
    cores,
    el(
      'div',
      { class: 'ed-linha' },
      campo({ rotulo: 'Letra do texto', tipo: 'select', valor: ap.fonte, attrs: { opcoes: Object.fromEntries(Object.entries(FONTES).map(([k, f]) => [k, f.nome])) }, onmuda: (v) => ((ap.fonte = v), mudou()) }),
      campo({ rotulo: 'Letra dos títulos', tipo: 'select', valor: ap.titulos, attrs: { opcoes: Object.fromEntries(Object.entries(TITULOS).map(([k, f]) => [k, f.nome])) }, onmuda: (v) => ((ap.titulos = v), mudou()) }),
    ),
  ]);
}

function etapaSecoes() {
  const caixa = el('ol', { class: 'ed-secoes' });
  const desenhar = () =>
    caixa.replaceChildren(
      ...cv.secoes.map((s, i) =>
        el(
          'li',
          { class: s.visivel ? '' : 'oculta' },
          el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: s.visivel, 'aria-label': `Mostrar ${SECOES[s.id]}`, onchange: (e) => ((s.visivel = e.target.checked), desenhar(), mudou()) }), el('span', {}, SECOES[s.id])),
          el('input', { class: 'ed-sec-titulo', value: s.titulo || '', placeholder: SECOES[s.id], 'aria-label': `Título de ${SECOES[s.id]}`, oninput: (e) => ((s.titulo = e.target.value), mudou()) }),
          el('select', { 'aria-label': `Onde fica ${SECOES[s.id]}`, onchange: (e) => ((s.lado = e.target.value), mudou()) }, el('option', { value: 'lateral', selected: s.lado === 'lateral' }, 'Coluna'), el('option', { value: 'principal', selected: s.lado !== 'lateral' }, 'Principal')),
          botaoIcone('Subir', '↑', () => trocar(i, -1), i === 0 ? 'off' : ''),
          botaoIcone('Descer', '↓', () => trocar(i, 1), i === cv.secoes.length - 1 ? 'off' : ''),
        ),
      ),
    );
  const trocar = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= cv.secoes.length) return;
    [cv.secoes[i], cv.secoes[j]] = [cv.secoes[j], cv.secoes[i]];
    desenhar();
    mudou();
  };
  desenhar();
  return etapa(11, 'Seções', 'Ligue ou desligue, renomeie, mude de coluna e de ordem. Na coluna: o que é curto (contato, idiomas, ferramentas).', caixa);
}

function montarForm() {
  $('ed-form').replaceChildren(
    etapaVoce(),
    etapaContato(),
    etapaResumo(),
    etapaExperiencia(),
    etapaFormacao(),
    etapa(6, 'Habilidades', 'O que você sabe fazer (motion graphics, edição, identidade visual…). Use as palavras das vagas.', grupoNivel(cv.habilidades, { rotuloNovo: 'Habilidade', exemplo: 'Motion Graphics' })),
    etapa(7, 'Ferramentas', 'Programas que você usa. A sigla e as cores vêm sozinhas para os conhecidos.', grupoNivel(cv.ferramentas, { ferramenta: true, rotuloNovo: 'Ferramenta', exemplo: 'After Effects' })),
    etapa(8, 'Idiomas', 'Seja honesto no nível: costuma ser testado na entrevista.', grupoNivel(cv.idiomas, { rotuloNovo: 'Idioma', exemplo: 'Inglês' })),
    etapaInteresses(),
    etapaAparencia(),
    etapaSecoes(),
  );
}

// ---------- acoes ----------
async function importar() {
  if (cv.nome && !confirm('Trocar os dados atuais pelos do texto do seu Perfil? Foto, aparência, seções e interesses ficam como estão.')) return;
  try {
    const r = await ctx.api('/api/cv/importar', {});
    cv = r.cv;
    montarForm();
    mudou();
    $('ed-importar').classList.remove('chama');
    ctx.aviso('Preenchido com o texto do Perfil. Confira cada etapa.');
  } catch (e) {
    ctx.aviso(e.message);
  }
}

/** Gera o PDF (do curriculo salvo; se `vaga`, a versao ajustada a ela). Funciona com o editor fechado. */
export async function baixarPdf(vaga, botao, apiFn = ctx?.api) {
  if (botao) {
    botao.disabled = true;
    botao.dataset.texto = botao.textContent;
    botao.textContent = 'Gerando PDF…';
  }
  try {
    clearTimeout(timerSalvar);
    if (cv && ctx) await ctx.api('/api/cv', { cv });
    const r = await apiFn('/api/cv/pdf', vaga ? { vaga } : {});
    return r;
  } finally {
    if (botao) {
      botao.disabled = false;
      botao.textContent = botao.dataset.texto;
    }
  }
}

/**
 * Plano B do PDF: abre a janela de impressao do navegador com o curriculo (o usuario escolhe "Salvar como PDF").
 * Usa um iframe da pagina /cv/imprimir (mesma origem), entao funciona dentro da Central.
 */
export function imprimirCV(vaga) {
  document.getElementById('cv-imprimir')?.remove();
  const f = Object.assign(document.createElement('iframe'), { id: 'cv-imprimir', title: 'Currículo para imprimir', src: `/cv/imprimir${vaga ? `?vaga=${encodeURIComponent(vaga)}` : ''}` });
  f.style.cssText = 'position:fixed;width:0;height:0;border:0;opacity:0;pointer-events:none';
  f.addEventListener('load', () => setTimeout(() => f.contentWindow.print(), 300));
  document.body.append(f);
}

function mostrarPdf(r) {
  const box = $('ed-pdf');
  box.replaceChildren(
    el('span', {}, `Pronto: ${r.arquivo}`),
    el('a', { class: 'botao', href: r.url, target: '_blank', rel: 'noopener' }, 'Abrir PDF'),
    el('button', { type: 'button', class: 'botao', onclick: () => ctx.api('/api/cv/mostrar', { arquivo: r.arquivo }).catch((e) => ctx.aviso(e.message)) }, 'Mostrar na pasta'),
  );
  box.classList.remove('hidden');
}

let ligado = false;
export async function abrirEditor(contexto) {
  ctx = contexto;
  const r = await ctx.api('/api/cv');
  cv = r.cv;
  if (!ligado) {
    ligado = true;
    $('ed-voltar').addEventListener('click', fecharEditor);
    $('ed-form').addEventListener('submit', (e) => e.preventDefault());
    $('ed-importar').addEventListener('click', importar);
    $('ed-html').addEventListener('click', () => {
      clearTimeout(timerSalvar);
      ctx.api('/api/cv', { cv }).then(() => (location.href = '/api/cv/html'));
    });
    $('ed-baixar').addEventListener('click', async (e) => {
      try {
        mostrarPdf(await baixarPdf(null, e.currentTarget));
      } catch (err) {
        if (/nome/.test(err.message)) return ctx.aviso(err.message);
        ctx.aviso('Não consegui gerar o PDF sozinho. Abri a impressão: escolha "Salvar como PDF".');
        imprimirCV();
      }
    });
    for (const b of document.querySelectorAll('[data-ed-vista]'))
      b.addEventListener('click', () => {
        $('editor').dataset.vista = b.dataset.edVista;
        for (const x of document.querySelectorAll('[data-ed-vista]')) x.setAttribute('aria-pressed', String(x === b));
        desenharPrevia();
      });
    new ResizeObserver(() => cv && desenharPrevia()).observe($('ed-previa-caixa'));
  }
  montarForm();
  $('palco').classList.add('hidden');
  $('editor').classList.remove('hidden');
  $('ed-salvo').textContent = 'Salvo';
  desenharPrevia();
  // a primeira vez: oferece preencher com o texto do perfil
  if (!cv.nome && !cv.experiencias.length) $('ed-importar').classList.add('chama');
  $('ed-t').focus();
}

export function fecharEditor() {
  clearTimeout(timerSalvar);
  if (cv) ctx.api('/api/cv', { cv }).catch(() => {});
  $('editor').classList.add('hidden');
  $('palco').classList.remove('hidden');
  $('b-curriculo').focus();
}
