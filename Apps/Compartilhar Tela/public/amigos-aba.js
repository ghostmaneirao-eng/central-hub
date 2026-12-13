// Aba Amigos: perfil, codigo de amigo, pedidos e quem esta ao vivo. Quem tem o programa recebe o aviso aqui e
// assiste na janela propria (com mais opcoes); sem o programa, o link de sempre continua abrindo no navegador.
import { atualizarLista } from './lista.js';
import { aCada } from './ritmo.js';
import { abrirJanela, assistidos, duracao, grupos, haQuanto, quando, recortar, som } from './amigos-extras.js';

const $ = (id) => document.getElementById(id);
const CORES = [215, 265, 330, 15, 40, 145, 185];
const admin = (corpo) =>
  fetch('/api/admin/amigos', { method: 'POST', headers: { 'X-CT': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }).then(async (r) => {
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Falhou.');
    return j;
  });

const ctx = { toast: () => {}, abrirAba: () => {}, linkAtual: () => '', titulo: () => '', previa: () => null, aoMudarPerfil: () => {} };
const st = { dados: null, vivos: new Set(), anunciado: '', primeira: true, cor: CORES[0], prefill: '', convitePendente: '', grupo: '', lembrados: new Set() };
const pref = {
  get avisar() { return localStorage.getItem('ct.amigos.avisar') !== '0'; },
  set avisar(v) { localStorage.setItem('ct.amigos.avisar', v ? '1' : '0'); },
  get abrirSozinho() { return localStorage.getItem('ct.amigos.abrir') === '1'; },
  set abrirSozinho(v) { localStorage.setItem('ct.amigos.abrir', v ? '1' : '0'); },
};

const el = (tag, props = {}, ...filhos) => {
  const n = Object.assign(document.createElement(tag), props);
  for (const f of filhos) if (f != null) n.append(f);
  return n;
};
const botao = (texto, classe, fn) => el('button', { className: 'botao ' + (classe || ''), textContent: texto, type: 'button', onclick: fn });
/** Endereco da foto/banner no ponto de encontro (?v= muda quando a pessoa troca, e o cache acompanha). */
const imagem = (p, tipo) => (p[tipo] && st.dados?.nuvem ? `${st.dados.nuvem}/img/${p.id}/${tipo}?v=${p[tipo]}` : '');
const PRESENCA = { online: 'online', ausente: 'ausente', ocupado: 'não perturbe', invisivel: 'invisível', fora: 'fora do ar' };
const avatar = (p, grande) => {
  const a = el('span', { className: 'avatar' + (grande ? ' grande' : '') + (p.aoVivo ? ' ao-vivo' : ''), style: `--h:${p.cor ?? 215}` });
  if (p.presenca && !grande) a.dataset.presenca = p.aoVivo ? 'online' : p.presenca;
  const src = imagem(p, 'avatar');
  if (src) a.append(el('img', { src, alt: '', loading: 'lazy' }));
  else a.textContent = (p.nome || '?').trim()[0]?.toUpperCase() || '?';
  return a;
};
const formatarCodigo = (c) => `${c.slice(0, 4)}-${c.slice(4)}`;
const tempo = (desde) => {
  const m = Math.max(0, Math.round((Date.now() - desde) / 60000));
  return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : `há ${Math.floor(m / 60)} h`;
};
const copiar = (texto, msg) => navigator.clipboard.writeText(texto).then(() => ctx.toast(msg), () => ctx.toast('Não deu para copiar'));

async function agir(corpo, ok) {
  try {
    const r = await admin(corpo);
    if (ok) ctx.toast(typeof ok === 'function' ? ok(r) : ok);
    await atualizar();
    return r;
  } catch (e) {
    ctx.toast(e.message);
    return null;
  }
}

function assistir(a) {
  assistidos.marcar(a);
  admin({ acao: 'assistir', link: a.aoVivo.link, id: a.id }).then(
    (r) => ctx.toast(r.ok ? `Abrindo a tela de ${a.nome}` : 'Sem Edge/Chrome: abrindo no navegador') || (!r.ok && open(a.aoVivo.link)),
    () => open(a.aoVivo.link),
  );
}

// ---------- telas ----------
function telaConfigurar() {
  const campo = el('input', { className: 'campo', placeholder: 'Cole aqui o link de convite de um amigo ou o endereço do ponto de encontro', spellcheck: false });
  const ir = async () => {
    const v = campo.value.trim();
    if (!v) return campo.focus();
    if (/\/amigo\/[A-Za-z0-9]{8}\/?$/.test(v)) {
      const r = await agir({ acao: 'adicionar', codigo: v });
      if (r?.precisaPerfil) st.convitePendente = v;
    } else await agir({ acao: 'nuvem', url: v }, 'Ponto de encontro ligado');
  };
  campo.onkeydown = (e) => e.key === 'Enter' && ir();
  return el('div', { className: 'cartao centro amigos-boas' },
    el('div', { className: 'amigos-ilustra', innerHTML: '<i></i><i></i><i></i>' }),
    el('h1', { textContent: 'Transmita para seus amigos' }),
    el('p', { className: 'lead', textContent: 'Com um perfil, seus amigos veem quando você entra ao vivo e assistem com um clique, aqui no programa. Quem não tem o programa continua entrando pelo código ou link, como sempre.' }),
    campo,
    botao('Continuar', 'primario grande', ir),
    el('p', { className: 'mut small', innerHTML: 'É o primeiro do grupo? Crie o ponto de encontro grátis na sua conta Cloudflare: <code>node nuvem/configurar.mjs</code> na pasta do programa. Depois é só mandar o seu convite.' }),
  );
}

function telaCriar(erro) {
  const nome = el('input', { className: 'campo', placeholder: 'Seu nome', maxLength: 32, autocomplete: 'nickname' });
  const previa = avatar({ nome: '?', cor: st.cor }, true);
  nome.oninput = () => (previa.textContent = nome.value.trim()[0]?.toUpperCase() || '?');
  const cores = el('div', { className: 'cores', role: 'radiogroup', ariaLabel: 'Cor' });
  for (const h of CORES) {
    const b = el('button', { type: 'button', className: 'cor', style: `--h:${h}`, ariaLabel: 'Cor ' + h });
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(h === st.cor));
    b.onclick = () => {
      st.cor = h;
      previa.style.setProperty('--h', h);
      for (const x of cores.children) x.setAttribute('aria-checked', String(x === b));
    };
    cores.append(b);
  }
  const criar = async () => {
    if (!nome.value.trim()) return nome.focus();
    const r = await agir({ acao: 'criar', nome: nome.value, cor: st.cor }, 'Perfil criado');
    if (r && st.convitePendente) {
      await agir({ acao: 'adicionar', codigo: st.convitePendente }, (x) => (x.aceito ? `Agora vocês são amigos` : 'Pedido de amizade enviado'));
      st.convitePendente = '';
    }
  };
  nome.onkeydown = (e) => e.key === 'Enter' && criar();
  setTimeout(() => nome.focus(), 50);
  return el('div', { className: 'cartao centro amigos-boas' },
    previa,
    el('h1', { textContent: 'Crie seu perfil' }),
    el('p', { className: 'lead', textContent: 'É o nome que seus amigos veem. Nada de e-mail nem senha: o perfil fica guardado neste PC.' }),
    erro ? el('p', { className: 'aviso erro', textContent: erro }) : null,
    nome,
    cores,
    botao('Criar perfil', 'primario grande', criar),
  );
}

const LIMITE = { avatar: 1_000_000, banner: 3_000_000 };
const TAMANHO = { avatar: [256, 256], banner: [1200, 400] };

/** Foto e banner: imagem parada vira WebP recortado no tamanho certo; GIF vai como esta (para continuar animado). */
async function prepararImagem(arquivo, tipo) {
  if (!/^image\/(png|jpe?g|gif|webp)$/.test(arquivo.type)) throw new Error('Use PNG, JPG, GIF ou WebP.');
  let blob = arquivo;
  if (arquivo.type !== 'image/gif') {
    // escolhe a parte da imagem (arrastar + zoom); GIF vai inteiro para nao perder a animacao
    blob = await recortar(arquivo, TAMANHO[tipo], tipo === 'avatar' ? 'Ajustar a foto' : 'Ajustar o banner');
    if (!blob) throw new Error('Cancelado.');
  }
  if (blob.size > LIMITE[tipo]) throw new Error(`Grande demais: o máximo é ${LIMITE[tipo] / 1_000_000} MB${arquivo.type === 'image/gif' ? ' (GIF não é reduzido, para não perder a animação)' : ''}.`);
  const b64 = await new Promise((ok, erro) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(',')[1]);
    r.onerror = erro;
    r.readAsDataURL(blob);
  });
  return { b64, url: URL.createObjectURL(blob) };
}

function escolherImagem(tipo, aoTrocar) {
  const inp = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/gif,image/webp' });
  inp.onchange = async () => {
    const f = inp.files[0];
    if (!f) return;
    try {
      const { b64, url } = await prepararImagem(f, tipo);
      aoTrocar(url); // mostra na hora, antes de subir
      ctx.toast(tipo === 'avatar' ? 'Enviando a foto…' : 'Enviando o banner…');
      await agir({ acao: 'imagem', tipo, dados: b64 }, tipo === 'avatar' ? 'Foto atualizada' : 'Banner atualizado');
    } catch (e) {
      if (e.message !== 'Cancelado.') ctx.toast(e.message);
    }
  };
  inp.click();
}

/** Arquivo solto em cima da foto ou do banner tambem troca. */
function soltavel(alvo, tipo, aoTrocar) {
  alvo.ondragover = (e) => (e.preventDefault(), alvo.classList.add('soltando'));
  alvo.ondragleave = () => alvo.classList.remove('soltando');
  alvo.ondrop = async (e) => {
    e.preventDefault();
    alvo.classList.remove('soltando');
    const f = e.dataTransfer.files[0];
    if (!f) return;
    try {
      const { b64, url } = await prepararImagem(f, tipo);
      aoTrocar(url);
      await agir({ acao: 'imagem', tipo, dados: b64 }, tipo === 'avatar' ? 'Foto atualizada' : 'Banner atualizado');
    } catch (err) {
      ctx.toast(err.message);
    }
  };
}

function anelCodigo(ate) {
  const s = el('span', { className: 'anel-codigo', title: 'O código muda sozinho' });
  s.innerHTML = '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="8"/><circle class="arco" cx="10" cy="10" r="8"/></svg><small></small>';
  const tick = () => {
    if (!s.isConnected && s.dataset.ok) return clearInterval(t);
    s.dataset.ok = '1';
    const r = Math.max(0, ate - Date.now());
    s.querySelector('.arco').style.strokeDashoffset = String(50.27 * (1 - r / 600_000));
    s.querySelector('small').textContent = r > 60_000 ? `muda em ${Math.ceil(r / 60_000)} min` : `muda em ${Math.ceil(r / 1000)} s`;
    s.classList.toggle('quase', r < 60_000);
    if (r <= 0) {
      clearInterval(t);
      atualizar();
    }
  };
  const t = setInterval(tick, 1000);
  tick();
  return s;
}

function cartaoEu(d) {
  const eu = d.perfil;
  const banner = el('div', { className: 'banner', style: `--h:${eu.cor}`, title: 'Trocar banner (imagem ou GIF)' });
  if (eu.banner) banner.append(el('img', { src: imagem(eu, 'banner'), alt: '' }));
  const trocarBanner = (url) => banner.replaceChildren(el('img', { src: url, alt: '' }));
  banner.onclick = () => escolherImagem('banner', trocarBanner);
  soltavel(banner, 'banner', trocarBanner);
  banner.append(el('span', { className: 'banner-dica', textContent: eu.banner ? 'Trocar banner' : 'Adicionar banner · imagem ou GIF' }));

  const foto = avatar(eu, true);
  foto.classList.add('editavel');
  foto.title = 'Trocar foto (imagem ou GIF)';
  const trocarFoto = (url) => foto.replaceChildren(el('img', { src: url, alt: '' }));
  foto.onclick = () => escolherImagem('avatar', trocarFoto);
  soltavel(foto, 'avatar', trocarFoto);

  const nome = el('h2', { textContent: eu.nome, title: 'Clique duas vezes para renomear' });
  const editar = () => {
    const campo = el('input', { className: 'campo', value: eu.nome, maxLength: 32 });
    const salvar = () => agir({ acao: 'editar', nome: campo.value }, 'Nome atualizado');
    campo.onkeydown = (e) => (e.key === 'Enter' ? salvar() : e.key === 'Escape' && atualizar());
    campo.onblur = salvar;
    nome.replaceWith(campo);
    campo.select();
  };
  nome.ondblclick = editar;
  const recado = el('input', { className: 'recado', value: eu.recado || '', placeholder: 'Um recado para os amigos (ex.: jogando à noite)', maxLength: 80 });
  recado.onchange = () => agir({ acao: 'editar', recado: recado.value }, 'Recado salvo');
  recado.onkeydown = (e) => e.key === 'Enter' && recado.blur();

  const menuImg = el('div', { className: 'linha eu-img' },
    botao('Trocar foto', 'fantasma mini', () => escolherImagem('avatar', trocarFoto)),
    eu.avatar ? botao('Tirar foto', 'fantasma mini', () => agir({ acao: 'imagem', tipo: 'avatar', apagar: true }, 'Foto removida')) : null,
    eu.banner ? botao('Tirar banner', 'fantasma mini', () => agir({ acao: 'imagem', tipo: 'banner', apagar: true }, 'Banner removido')) : null,
    botao('Renomear', 'fantasma mini', editar),
  );
  const status = el('div', { className: 'segmento status', role: 'radiogroup', ariaLabel: 'Status' });
  for (const [v, t] of [['online', 'Online'], ['ausente', 'Ausente'], ['ocupado', 'Não perturbe'], ['invisivel', 'Invisível']]) {
    const b = el('button', { type: 'button', textContent: t, className: 'st-' + v });
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String((eu.status || 'online') === v));
    b.onclick = () => agir({ acao: 'editar', status: v }, `Status: ${t}`);
    status.append(b);
  }
  const cores = el('div', { className: 'cores pequenas', role: 'radiogroup', ariaLabel: 'Cor de destaque' });
  for (const h of CORES) {
    const b = el('button', { type: 'button', className: 'cor', style: `--h:${h}`, ariaLabel: 'Cor ' + h, title: 'Cor de destaque (vale também na tela de quem te assiste)' });
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(h === eu.cor));
    b.onclick = () => agir({ acao: 'editar', cor: h }, 'Cor atualizada').then(() => ctx.aoMudarPerfil());
    cores.append(b);
  }
  const opcoes = el('div', { className: 'amigos-opcoes' },
    interruptor('Avisar quando um amigo entrar ao vivo', pref.avisar, (v) => {
      pref.avisar = v;
      if (v && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    }),
    interruptor('Abrir a tela sozinho quando um amigo entrar', pref.abrirSozinho, (v) => (pref.abrirSozinho = v)),
    interruptor('Abrir com o Windows (avisos mesmo com o painel fechado)', !!st.dados?.inicializacao, (v) => agir({ acao: 'inicializacao', ligar: v }, v ? 'Vai abrir com o Windows, escondido' : 'Não abre mais com o Windows')),
    volumeAviso(),
  );
  return el('div', { className: 'cartao eu' },
    banner,
    el('div', { className: 'eu-topo' },
      foto,
      el('div', { className: 'eu-nome' }, nome, el('small', { className: 'mut', textContent: d.aoVivo ? 'Você está ao vivo · seus amigos foram avisados' : 'Seus amigos veem quando você entra ao vivo' })),
    ),
    recado,
    menuImg,
    el('div', { className: 'eu-codigo' },
      el('div', {}, el('small', { className: 'mut', textContent: 'Seu código de amigo' }), el('b', { className: 'mono', textContent: formatarCodigo(eu.codigo) })),
      anelCodigo(eu.codigoAte || Date.now() + 600_000),
      el('span', { className: 'grow' }),
      botao('Copiar convite', 'primario', () => copiar(d.convite, 'Convite copiado: vale até o código mudar')),
      botao('Copiar código', '', () => copiar(formatarCodigo(eu.codigo), 'Código copiado')),
      botao('QR', 'fantasma mini', () => mostrarQr(d)),
      botao('Novo código', 'fantasma mini', () => agir({ acao: 'novo-codigo' }, 'Código novo: o anterior parou de valer')),
    ),
    el('div', { className: 'linha eu-presenca' }, status, cores),
    opcoes,
  );
}

function volumeAviso() {
  const r = el('input', { type: 'range', min: '0', max: '1', step: '0.05', value: String(som.volume), className: 'volume' });
  r.setAttribute('aria-label', 'Volume do aviso');
  r.oninput = () => (som.volume = Number(r.value));
  r.onchange = () => som.tocar();
  return el('label', { className: 'opcao' }, el('span', { textContent: 'Som do aviso' }), r);
}

function cartaoAgenda(d) {
  const eu = d.perfil;
  const campo = el('input', { type: 'datetime-local', className: 'campo' });
  const titulo = el('input', { className: 'campo', placeholder: 'O que vai mostrar (opcional)', maxLength: 60 });
  const proxima = new Date(Date.now() + 3_600_000);
  proxima.setMinutes(0, 0, 0);
  campo.value = new Date(proxima - proxima.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const marcar = () => {
    const t = new Date(campo.value).getTime();
    if (!t) return campo.focus();
    agir({ acao: 'editar', agenda: { quando: t, titulo: titulo.value } }, `Marcado para ${quando(t)}: seus amigos vão ver`);
  };
  const hist = (eu.historico || []).slice(-5).reverse();
  return el('div', { className: 'cartao' },
    el('header', {}, el('h2', { textContent: 'Agenda e histórico' })),
    eu.agenda
      ? el('div', { className: 'agenda-marcada' }, el('b', { textContent: `Ao vivo ${quando(eu.agenda.quando)}` }), el('small', { className: 'mut', textContent: eu.agenda.titulo || 'Seus amigos recebem um lembrete na hora.' }), el('span', { className: 'grow' }), botao('Desmarcar', 'fantasma mini', () => agir({ acao: 'editar', agenda: null }, 'Desmarcado')))
      : el('div', { className: 'linha agenda' }, campo, titulo, botao('Marcar', '', marcar)),
    hist.length
      ? el('ol', { className: 'historico' }, ...hist.map((h) => el('li', {}, el('span', { textContent: h.titulo || 'Transmissão' }), el('small', { className: 'mut', textContent: `${haQuanto(h.desde)} · ${duracao(h.ate - h.desde)}` }))))
      : el('p', { className: 'mut small', textContent: 'Suas transmissões aparecem aqui.' }),
    el('p', { className: 'mut small', textContent: `Você assistiu ${assistidos.naSemana()} transmissões de amigos nesta semana.` }),
  );
}

function cartaoFigurinhas() {
  const grade = el('div', { className: 'figurinhas' });
  const encher = (total) => {
    grade.replaceChildren();
    for (let i = 0; i < total; i++) {
      const f = el('button', { type: 'button', className: 'figurinha', title: 'Tirar esta figurinha' }, el('img', { src: `/reacao/${i}?v=${Date.now()}`, alt: '' }));
      f.onclick = () => figurinha({ apagar: i }).then(encher);
      grade.append(f);
    }
    if (total < 6) {
      const mais = el('button', { type: 'button', className: 'figurinha nova', textContent: '+', title: 'Adicionar figurinha (imagem ou GIF até 300 KB)' });
      mais.onclick = () => {
        const inp = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/gif,image/webp' });
        inp.onchange = async () => {
          const arq = inp.files[0];
          if (!arq) return;
          let blob = arq;
          if (arq.type !== 'image/gif') {
            const bmp = await createImageBitmap(arq);
            const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 });
            const k = Math.min(128 / bmp.width, 128 / bmp.height);
            c.getContext('2d').drawImage(bmp, (128 - bmp.width * k) / 2, (128 - bmp.height * k) / 2, bmp.width * k, bmp.height * k);
            blob = await new Promise((ok) => c.toBlob(ok, 'image/webp', 0.9));
          }
          const b64 = await new Promise((ok) => {
            const r = new FileReader();
            r.onload = () => ok(String(r.result).split(',')[1]);
            r.readAsDataURL(blob);
          });
          figurinha({ dados: b64 }).then(encher);
        };
        inp.click();
      };
      grade.append(mais);
    }
  };
  fetch('/api/reacoes').then((r) => r.json()).then((j) => encher(j.total), () => encher(0));
  return el('div', { className: 'cartao' },
    el('header', {}, el('h2', { textContent: 'Figurinhas de reação' })),
    el('p', { className: 'mut small', textContent: 'Até 6 imagens ou GIFs que quem te assiste pode mandar como reação. Clique numa para tirar.' }),
    grade,
  );
}
async function figurinha(corpo) {
  const r = await fetch('/api/admin/reacoes', { method: 'POST', headers: { 'X-CT': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    ctx.toast(j.error || 'Não deu.');
    return (await fetch('/api/reacoes').then((x) => x.json())).total;
  }
  ctx.aoMudarPerfil();
  return j.total;
}

function cartaoConta(d) {
  return el('div', { className: 'cartao conta' },
    el('header', {}, el('h2', { textContent: 'Conta' })),
    el('p', { className: 'mut small', textContent: 'Sair deixa o perfil guardado no ponto de encontro (dá para voltar só neste PC, com o mesmo arquivo). Apagar tira tudo: perfil, fotos e amizades.' }),
    el('div', { className: 'linha' },
      botao('Sair deste PC', 'fantasma mini', () => confirm('Sair do perfil neste PC? Sem a chave guardada aqui, não dá para voltar a ele.') && agir({ acao: 'sair' }, 'Você saiu do perfil')),
      botao('Apagar conta', 'perigo mini', () => {
        if (!confirm(`Apagar o perfil "${d.perfil.nome}" para sempre? Some para todos os seus amigos e não dá para desfazer.`)) return;
        if (prompt('Para confirmar, digite APAGAR') !== 'APAGAR') return ctx.toast('Nada foi apagado');
        agir({ acao: 'apagar' }, 'Conta apagada');
      }),
    ),
  );
}

function mostrarQr(d) {
  abrirJanela('Convite por QR',
    el('img', { className: 'qr-convite', src: `/api/qr?text=${encodeURIComponent(d.convite)}`, alt: 'QR do convite' }),
    el('p', { className: 'mut small', textContent: 'Aponte a câmera do celular. Vale até o código mudar.' }),
  );
}

/** "Chamar amigos": escolhe quem recebe o aviso "vem assistir" (online primeiro). */
export function chamarAmigos() {
  const d = st.dados;
  if (!d?.perfil) return ctx.toast('Crie seu perfil na aba Amigos para chamar amigos');
  const ordem = { online: 0, ausente: 1, ocupado: 2, fora: 3 };
  const lista = [...d.amigos].sort((a, b) => (ordem[a.presenca] ?? 3) - (ordem[b.presenca] ?? 3));
  if (!lista.length) return ctx.toast('Você ainda não tem amigos adicionados');
  const ul = el('ul', { className: 'lista pessoas' });
  for (const a of lista) {
    const b = botao('Chamar', 'primario mini', async () => {
      b.disabled = true;
      const r = await agir({ acao: 'chamar', id: a.id }, `${a.nome} foi chamado`);
      b.textContent = r ? 'Chamado' : 'Chamar';
      if (!r) b.disabled = false;
    });
    ul.append(linhaPessoa(a, [b], PRESENCA[a.presenca] || ''));
  }
  const todos = botao('Chamar todos que estão online', '', () => lista.filter((a) => a.presenca === 'online').forEach((a) => agir({ acao: 'chamar', id: a.id })) || ctx.toast('Chamados'));
  const g = grupos.nomes();
  const porGrupo = g.length ? el('div', { className: 'linha' }, ...g.map((n) => botao(`Chamar ${n}`, 'fantasma mini', () => grupos.todos()[n].forEach((id) => agir({ acao: 'chamar', id })) || ctx.toast(`Grupo ${n} chamado`)))) : null;
  abrirJanela('Chamar para assistir', ul, porGrupo, todos);
}

export async function opcoesSala() {
  if (!st.dados) await atualizar();
  const eu = st.dados?.perfil;
  const reacoes = await fetch('/api/reacoes').then((r) => r.json()).then((j) => j.total, () => 0);
  return { nome: eu?.nome || '', cor: eu?.cor ?? null, reacoes };
}

export async function conferirBilhete(bilhete) {
  if (!bilhete) return null;
  const r = await admin({ acao: 'conferir', bilhete }).catch(() => null);
  return r?.ok ? r.amigo : null;
}

function interruptor(texto, ligado, fn) {
  const b = el('button', { className: 'interruptor', type: 'button', ariaLabel: texto });
  b.setAttribute('role', 'switch');
  b.setAttribute('aria-checked', String(ligado));
  b.onclick = () => {
    const v = b.getAttribute('aria-checked') !== 'true';
    b.setAttribute('aria-checked', String(v));
    fn(v);
  };
  return el('label', { className: 'opcao' }, el('span', { textContent: texto }), b);
}

function cartaoAdicionar() {
  const campo = el('input', { className: 'campo', placeholder: 'Código (ABCD-EFGH) ou link de convite', spellcheck: false, maxLength: 200 });
  const ir = async () => {
    if (!campo.value.trim()) return campo.focus();
    const r = await agir({ acao: 'adicionar', codigo: campo.value }, (x) => (x.aceito ? `Agora você e ${x.nome} são amigos` : `Pedido enviado para ${x.nome}`));
    if (r) campo.value = '';
  };
  campo.onkeydown = (e) => e.key === 'Enter' && ir();
  return el('div', { className: 'cartao' }, el('header', {}, el('h2', { textContent: 'Adicionar amigo' })), el('div', { className: 'linha' }, campo, botao('Adicionar', '', ir)));
}

function secaoAoVivo(vivos) {
  if (!vivos.length) return null;
  const grade = el('div', { className: 'vivos' });
  for (const a of vivos)
    grade.append(
      el('div', { className: 'vivo-cartao', style: `--h:${a.cor}` },
        el('div', { className: 'vivo-fundo' }, a.aoVivo.miniatura ? el('img', { src: a.aoVivo.miniatura, alt: '', className: 'mini-viva' }) : a.banner ? el('img', { src: imagem(a, 'banner'), alt: '' }) : null),
        el('div', { className: 'vivo-topo' }, avatar(a), el('span', { className: 'selo vivo', innerHTML: '<i></i><span>Ao vivo</span>' })),
        el('b', { textContent: a.nome }),
        el('small', { className: 'mut', textContent: `${a.aoVivo.titulo ? a.aoVivo.titulo + ' · ' : ''}começou ${tempo(a.aoVivo.desde)}` }),
        el('div', { className: 'linha' },
          botao('Assistir', 'primario', () => assistir(a)),
          botao('No navegador', 'fantasma mini', () => open(a.aoVivo.link)),
        ),
      ),
    );
  return el('section', { className: 'amigos-secao' }, el('h3', { textContent: 'Ao vivo agora' }), grade);
}

function detalheAmigo(a) {
  if (a.aoVivo) return a.aoVivo.titulo ? `ao vivo · ${a.aoVivo.titulo}` : 'ao vivo agora';
  if (a.agenda) return `ao vivo ${quando(a.agenda.quando)}${a.agenda.titulo ? ' · ' + a.agenda.titulo : ''}`;
  const base = PRESENCA[a.presenca] || 'fora do ar';
  if (a.recado) return `${base} · ${a.recado}`;
  if (a.ultima && a.presenca === 'fora') return `transmitiu ${haQuanto(a.ultima.desde)} por ${duracao(a.ultima.ate - a.ultima.desde)}`;
  return base;
}

function menuGrupo(a) {
  const s = el('select', { className: 'grupo-sel', title: 'Grupos' });
  s.append(el('option', { value: '', textContent: grupos.de(a.id).join(', ') || 'Grupo…' }));
  for (const n of grupos.nomes()) s.append(el('option', { value: n, textContent: (grupos.de(a.id).includes(n) ? '✓ ' : '') + n }));
  s.append(el('option', { value: '+', textContent: 'Novo grupo…' }));
  s.onchange = () => {
    let n = s.value;
    if (n === '+') n = grupos.criar(prompt('Nome do grupo (ex.: Família, Jogo)'));
    if (n) grupos.alternar(n, a.id);
    st.dados && (document.getElementById('amigos').dataset.tela = '', desenhar());
  };
  return s;
}

function linhaPessoa(p, acoes, detalhe) {
  return el('li', { className: 'pessoa' }, avatar(p), el('div', { className: 'pessoa-txt' }, el('b', { textContent: p.nome }), el('small', { className: 'mut', textContent: detalhe })), el('span', { className: 'grow' }), el('div', { className: 'pessoa-acoes' }, ...acoes));
}

function cartaoLista(d) {
  const ul = el('ul', { className: 'lista pessoas' });
  const g = grupos.nomes();
  if (st.grupo && !g.includes(st.grupo)) st.grupo = '';
  const ordem = { online: 0, ausente: 1, ocupado: 2, fora: 3 };
  const amigos = d.amigos
    .filter((a) => !st.grupo || grupos.todos()[st.grupo].includes(a.id))
    .sort((a, b) => (b.aoVivo ? 1 : 0) - (a.aoVivo ? 1 : 0) || (ordem[a.presenca] ?? 3) - (ordem[b.presenca] ?? 3) || a.nome.localeCompare(b.nome, 'pt-BR'));
  const filtros = g.length
    ? el('div', { className: 'filtros' }, ...['', ...g].map((n) => {
        const b = el('button', { type: 'button', className: 'pilula-filtro', textContent: n || 'Todos' });
        b.setAttribute('aria-pressed', String(st.grupo === n));
        b.onclick = () => {
          st.grupo = n;
          document.getElementById('amigos').dataset.tela = '';
          desenhar();
        };
        b.oncontextmenu = (e) => n && (e.preventDefault(), confirm(`Apagar o grupo ${n}?`) && (grupos.apagar(n), (document.getElementById('amigos').dataset.tela = ''), desenhar()));
        return b;
      }))
    : null;
  const itens = [
    ...d.pedidos.map((p) => ({ tipo: 'pedido', p })),
    ...amigos.map((p) => ({ tipo: 'amigo', p })),
    ...d.enviados.map((p) => ({ tipo: 'enviado', p })),
  ];
  const vazio = !itens.length;
  const corpo = vazio
    ? el('p', { className: 'vazio', textContent: 'Ninguém ainda. Copie seu convite e mande para um amigo; quando ele aceitar, aparece aqui.' })
    : ul;
  if (!vazio)
    atualizarLista(ul, itens, {
      chave: (i) => i.tipo + i.p.id,
      assinatura: (i) => `${i.p.nome}|${i.p.cor}|${!!i.p.aoVivo}|${i.p.avatar}|${i.p.recado}|${i.p.presenca}|${i.p.agenda?.quando}|${grupos.de(i.p.id)}`,
      criar: (i) =>
        i.tipo === 'pedido'
          ? linhaPessoa(i.p, [botao('Aceitar', 'primario mini', () => agir({ acao: 'aceitar', id: i.p.id }, `Agora você e ${i.p.nome} são amigos`)), botao('Recusar', 'fantasma mini', () => agir({ acao: 'recusar', id: i.p.id })), botao('Bloquear', 'fantasma mini perigo-texto', () => agir({ acao: 'bloquear', id: i.p.id }, `${i.p.nome} bloqueado`))], 'quer ser seu amigo')
          : i.tipo === 'enviado'
            ? linhaPessoa(i.p, [botao('Cancelar', 'fantasma mini', () => agir({ acao: 'remover', id: i.p.id }))], 'pedido enviado, esperando aceitar')
            : linhaPessoa(i.p, [
                i.p.aoVivo ? botao('Assistir', 'primario mini', () => assistir(i.p)) : null,
                menuGrupo(i.p),
                botao('Remover', 'fantasma mini perigo-texto', () => confirm(`Remover ${i.p.nome} dos amigos?`) && agir({ acao: 'remover', id: i.p.id })),
                botao('Bloquear', 'fantasma mini perigo-texto', () => confirm(`Bloquear ${i.p.nome}? Some da sua lista e não consegue te adicionar de novo.`) && agir({ acao: 'bloquear', id: i.p.id }, `${i.p.nome} bloqueado`)),
              ].filter(Boolean), detalheAmigo(i.p)),
    });
  const online = d.amigos.filter((a) => a.presenca === 'online' || a.aoVivo).length;
  const bloq = d.bloqueados?.length
    ? el('details', { className: 'bloqueados' }, el('summary', { textContent: `Bloqueados (${d.bloqueados.length})` }), el('ul', { className: 'lista pessoas' }, ...d.bloqueados.map((p) => linhaPessoa(p, [botao('Desbloquear', 'fantasma mini', () => agir({ acao: 'desbloquear', id: p.id }, `${p.nome} desbloqueado`))], 'bloqueado'))))
    : null;
  return el('div', { className: 'cartao' }, el('header', {}, el('h2', { textContent: 'Amigos' }), el('span', { className: 'grow' }), el('small', { className: 'mut', textContent: d.amigos.length ? `${online} online de ${d.amigos.length}` : '' }), botao('Chamar', 'fantasma mini', chamarAmigos)), filtros, corpo, bloq);
}

function desenhar() {
  const d = st.dados;
  const raiz = $('amigos');
  if (!d) return;
  let conteudo;
  if (!d.configurado) conteudo = [telaConfigurar()];
  else if (!d.perfil) conteudo = [telaCriar(d.erro)];
  else {
    const vivos = d.amigos.filter((a) => a.aoVivo);
    conteudo = [
      d.offline ? el('p', { className: 'aviso', textContent: `Sem contato com o ponto de encontro (${d.erro}). Tentando de novo…` }) : null,
      secaoAoVivo(vivos),
      el('div', { className: 'duas' }, el('div', { className: 'coluna' }, cartaoEu(d), cartaoAdicionar(), cartaoAgenda(d)), el('div', { className: 'coluna' }, cartaoLista(d), cartaoFigurinhas(), cartaoConta(d))),
    ].filter(Boolean);
  }
  // so redesenha a tela de entrada se ela mudou (nao apagar o que a pessoa esta digitando)
  const chave = !d.configurado ? 'cfg' : !d.perfil ? 'criar' : 'perfil';
  if (chave !== 'perfil' && raiz.dataset.tela === chave) return;
  if (chave === 'perfil' && raiz.dataset.tela === 'perfil' && raiz.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
  raiz.dataset.tela = chave;
  raiz.replaceChildren(...conteudo);
}

function contador(d) {
  const n = (d?.pedidos?.length || 0) + (d?.amigos?.filter((a) => a.aoVivo).length || 0);
  const c = $('amigos-contador');
  c.textContent = String(n);
  c.classList.toggle('hidden', !n);
}

function avisarNovos(d) {
  const agora = new Set((d.amigos || []).filter((a) => a.aoVivo).map((a) => a.id));
  if (!st.primeira)
    for (const a of d.amigos)
      if (a.aoVivo && !st.vivos.has(a.id)) {
        if (pref.abrirSozinho && !ctx.linkAtual()) assistir(a);
        else if (pref.avisar && st.dados?.perfil?.status !== 'ocupado') {
          som.tocar('vivo');
          ctx.toast(`${a.nome} entrou ao vivo${a.aoVivo.titulo ? ': ' + a.aoVivo.titulo : ''}`);
          if ('Notification' in window && Notification.permission === 'granted' && document.hidden) {
            const n = new Notification(`${a.nome} está ao vivo`, { body: 'Clique para assistir no Transmitir Tela.', tag: 'ct-' + a.id });
            n.onclick = () => (focus(), assistir(a));
          }
        }
      }
  st.vivos = agora;
  st.primeira = false;
  const quieto = d.perfil?.status === 'ocupado';
  for (const av of d.avisos || [])
    if (av.tipo === 'chamado') {
      if (!quieto) som.tocar('chamado');
      ctx.toast(`${av.de.nome} te chamou para assistir`);
      notificar(`${av.de.nome} te chamou para assistir`, 'ct-chamado-' + av.de.id, () => {
        const a = d.amigos.find((x) => x.id === av.de.id);
        if (a?.aoVivo) assistir(a);
      });
    }
  // lembrete das transmissoes marcadas pelos amigos (uma vez, na hora)
  for (const a of d.amigos)
    if (a.agenda && !a.aoVivo && Math.abs(Date.now() - a.agenda.quando) < 90_000 && !st.lembrados.has(a.id + a.agenda.quando)) {
      st.lembrados.add(a.id + a.agenda.quando);
      if (!quieto) som.tocar('vivo');
      ctx.toast(`${a.nome} marcou de entrar ao vivo agora`);
    }
}

function notificar(titulo, tag, aoClicar) {
  if (!('Notification' in window) || Notification.permission !== 'granted' || !document.hidden) return;
  const n = new Notification(titulo, { body: 'Clique para abrir no Transmitir Tela.', tag });
  n.onclick = () => (focus(), aoClicar());
}

export async function atualizar() {
  try {
    const d = await fetch('/api/amigos').then((r) => r.json());
    st.dados = d;
    if (d.perfil) avisarNovos(d);
    contador(d);
    desenhar();
    const l = ctx.linkAtual();
    if (l && l !== st.anunciado) anunciarAoVivo(l);
  } catch {}
}

/** Chamado pelo painel quando a sala ganha ou troca de codigo. So avisa com link publico (https). */
export function anunciarAoVivo(link) {
  if (!link || !/^https:\/\//.test(link) || !st.dados?.perfil || link === st.anunciado) return;
  st.anunciado = link;
  admin({ acao: 'aovivo', link, titulo: ctx.titulo(), miniatura: miniatura() }).catch(() => (st.anunciado = ''));
}

/** Foto pequena da tela ao vivo (320x180 WebP) para o cartao dos amigos; vazio com a previa oculta. */
function miniatura() {
  const v = ctx.previa();
  if (!v || !v.videoWidth) return '';
  const c = Object.assign(document.createElement('canvas'), { width: 320, height: 180 });
  const k = Math.min(320 / v.videoWidth, 180 / v.videoHeight);
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, 320, 180);
  g.drawImage(v, (320 - v.videoWidth * k) / 2, (180 - v.videoHeight * k) / 2, v.videoWidth * k, v.videoHeight * k);
  return c.toDataURL('image/webp', 0.6);
}

export function saiuDoAr() {
  if (!st.anunciado) return;
  st.anunciado = '';
  admin({ acao: 'fora' }).catch(() => {});
}

export function iniciarAmigos(c) {
  Object.assign(ctx, c);
  const h = /^#amigos(?:=(.*))?$/.exec(location.hash);
  if (h) {
    st.prefill = h[1] ? decodeURIComponent(h[1]) : '';
    history.replaceState(null, '', location.pathname + location.search);
    setTimeout(ctx.abrirAba, 0);
  }
  atualizar().then(async () => {
    if (!st.prefill) return;
    const convite = st.prefill;
    st.prefill = '';
    if (!st.dados?.perfil) {
      st.convitePendente = convite;
      if (st.dados?.configurado === false) await agir({ acao: 'adicionar', codigo: convite }); // liga o ponto de encontro
      return;
    }
    await agir({ acao: 'adicionar', codigo: convite }, (x) => (x.aceito ? `Agora você e ${x.nome} são amigos` : `Pedido enviado para ${x.nome}`));
  });
  aCada(20_000, atualizar, { sempre: true });
  // a miniatura vai junto do aviso de 60 s do servidor (nao gasta escrita a mais no ponto de encontro)
  aCada(30_000, () => st.anunciado && admin({ acao: 'miniatura', miniatura: miniatura() }).catch(() => {}), { sempre: true }); // avisos de ao vivo chegam mesmo com a janela escondida
}
