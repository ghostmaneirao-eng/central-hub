// Perfil e amigos: fala com o ponto de encontro (nuvem/worker.js) usando o segredo do perfil, que fica so
// neste PC (estado.json, privado). O painel nunca ve o segredo: chama /api/amigos e /api/admin/amigos.
import fs from 'node:fs';
import path from 'node:path';
import { avisoWindows as avisoPadrao, inicializacao as criarInicializacao } from './avisos-windows.js';

const ler = (arq) => {
  try {
    return JSON.parse(fs.readFileSync(arq, 'utf8').replace(/^﻿/, ''));
  } catch {
    return {};
  }
};

/** Le o que a pessoa colou: codigo solto (ABCD-EFGH) ou link de convite https://x.workers.dev/amigo/ABCDEFGH. */
export function lerConvite(texto) {
  const t = String(texto || '').trim();
  const m = /^(https:\/\/[\w.-]+(?::\d+)?)\/amigo\/([A-Za-z0-9]{8})\/?$/.exec(t);
  if (m) return { nuvem: m[1], codigo: m[2].toUpperCase() };
  const c = t.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return c.length === 8 ? { nuvem: '', codigo: c } : null;
}

/** Endereco da sala que os amigos recebem: https://... / CODIGO (o mesmo do "Copiar link"). */
export const linkSalaValido = (l) => typeof l === 'string' && /^https:\/\/[\w.-]+(:\d+)?\/[A-Z0-9]{4,12}$/.test(l);

export function createAmigos({ root, log = () => {}, fetchImpl = globalThis.fetch, abrir = () => false, aoMudarNuvem = () => {}, painelAberto = () => false, avisoWindows = avisoPadrao, inicio = criarInicializacao({ root }) }) {
  const arq = path.join(root, 'estado.json');
  const estado = () => ler(arq);
  const gravar = (patch) => {
    const novo = { ...estado(), ...patch };
    for (const k of Object.keys(patch)) if (patch[k] === undefined) delete novo[k];
    fs.writeFileSync(arq, JSON.stringify(novo, null, 2));
    if ('nuvemUrl' in patch) aoMudarNuvem(novo.nuvemUrl || '');
  };
  const nuvem = () => String(estado().nuvemUrl || '').replace(/\/+$/, '');
  aoMudarNuvem(nuvem());
  const token = () => estado().perfilToken || '';

  async function chamar(metodo, rota, corpo, base = nuvem(), tok = token()) {
    if (!base) throw Object.assign(new Error('O ponto de encontro dos amigos ainda não foi configurado.'), { status: 412 });
    const bruto = corpo instanceof Uint8Array;
    const r = await fetchImpl(base + rota, {
      method: metodo,
      headers: { 'Content-Type': bruto ? 'application/octet-stream' : 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) },
      body: bruto ? corpo : corpo ? JSON.stringify(corpo) : undefined,
      signal: AbortSignal.timeout(bruto ? 30_000 : 10_000),
    });
    const dados = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(dados.error || `Erro ${r.status}`), { status: r.status });
    return dados;
  }

  let aoVivo = null; // { link, titulo } enquanto transmite
  let renovar = 0;
  async function anunciar() {
    if (!aoVivo || !token()) return;
    try {
      await chamar('PUT', '/aovivo', aoVivo);
    } catch (e) {
      log(`Não deu para avisar os amigos: ${e.message}`, 'warn');
    }
  }

  // Avisos ("te chamou") saem do ponto de encontro uma vez so: ficam aqui ate o painel buscar.
  // Com o painel fechado, viram aviso do Windows; amigo que entra ao vivo tambem.
  let filaAvisos = [];
  let vivosAntes = null;
  async function buscar() {
    const d = await chamar('GET', '/eu');
    const avisos = d.avisos || [];
    const vivos = new Set(d.amigos.filter((a) => a.aoVivo).map((a) => a.id));
    if (!painelAberto() && d.eu.status !== 'ocupado') {
      for (const av of avisos) if (av.tipo === 'chamado') avisoWindows(`${av.de.nome} te chamou para assistir`, 'Abra o Transmitir Tela para assistir.', { log });
      if (vivosAntes) for (const a of d.amigos) if (a.aoVivo && !vivosAntes.has(a.id)) avisoWindows(`${a.nome} está ao vivo`, a.aoVivo.titulo || 'Abra o Transmitir Tela para assistir.', { log });
    } else filaAvisos = [...filaAvisos, ...avisos].slice(-20);
    vivosAntes = vivos;
    if (d.eu?.id && estado().perfilCache?.id !== d.eu.id) gravar({ perfilCache: { id: d.eu.id, nome: d.eu.nome, cor: d.eu.cor } });
    return d;
  }
  let vigia = 0;
  function vigiar() {
    clearInterval(vigia);
    vigia = setInterval(() => token() && !painelAberto() && buscar().catch(() => {}), 30_000);
    vigia.unref?.();
  }
  vigiar();

  async function situacao() {
    const base = nuvem();
    if (!base) return { configurado: false, perfil: null };
    if (!token()) return { configurado: true, nuvem: base, perfil: null };
    try {
      const d = await buscar();
      const avisos = filaAvisos;
      filaAvisos = [];
      return { configurado: true, nuvem: base, perfil: d.eu, convite: `${base}/amigo/${d.eu.codigo}`, amigos: d.amigos, pedidos: d.pedidos, enviados: d.enviados, bloqueados: d.bloqueados || [], avisos, inicializacao: await inicio.ligada(), aoVivo: !!aoVivo };
    } catch (e) {
      if (e.status === 401) return { configurado: true, nuvem: base, perfil: null, erro: 'Seu perfil não existe mais nesse ponto de encontro. Crie outro.' };
      return { configurado: true, nuvem: base, perfil: estado().perfilCache || null, offline: true, erro: e.message, amigos: [], pedidos: [], enviados: [] };
    }
  }

  async function acao(m) {
    switch (m.acao) {
      case 'nuvem': {
        const u = String(m.url || '').trim().replace(/\/+$/, '');
        if (!/^https:\/\/[\w.-]+(:\d+)?$/.test(u)) throw Object.assign(new Error('Endereço inválido (use https://…).'), { status: 400 });
        await chamar('GET', '/', null, u, '');
        gravar({ nuvemUrl: u });
        return { ok: true };
      }
      case 'criar': {
        const d = await chamar('POST', '/perfil', { nome: m.nome, cor: m.cor }, nuvem(), '');
        gravar({ perfilToken: d.token, perfilCache: { id: d.id, nome: d.nome, codigo: d.codigo, cor: d.cor } });
        log(`Perfil "${d.nome}" criado.`, 'ok');
        return { ok: true };
      }
      case 'editar': {
        const d = await chamar('PATCH', '/eu', { nome: m.nome, cor: m.cor, recado: m.recado, status: m.status, agenda: m.agenda });
        gravar({ perfilCache: d.eu });
        return { ok: true };
      }
      case 'imagem': {
        // { tipo: 'avatar'|'banner', dados: base64 } ou { tipo, apagar: true }
        if (m.tipo !== 'avatar' && m.tipo !== 'banner') throw Object.assign(new Error('Tipo de imagem inválido.'), { status: 400 });
        if (m.apagar) await chamar('DELETE', '/eu/' + m.tipo);
        else await chamar('PUT', '/eu/' + m.tipo, new Uint8Array(Buffer.from(String(m.dados || ''), 'base64')));
        return { ok: true };
      }
      case 'novo-codigo':
        return { ok: true, ...(await chamar('POST', '/eu/codigo')) };
      case 'adicionar': {
        const c = lerConvite(m.codigo);
        if (!c) throw Object.assign(new Error('Cole o código de 8 caracteres ou o link de convite.'), { status: 400 });
        if (c.nuvem && !nuvem()) gravar({ nuvemUrl: c.nuvem }); // primeiro convite configura o ponto de encontro
        if (c.nuvem && c.nuvem !== nuvem()) throw Object.assign(new Error('Esse convite é de outro ponto de encontro.'), { status: 409 });
        if (!token()) return { ok: true, precisaPerfil: true, codigo: c.codigo };
        const d = await chamar('POST', '/amigos', { codigo: c.codigo });
        return { ok: true, aceito: d.aceito, nome: d.amigo?.nome };
      }
      case 'bloquear':
      case 'desbloquear':
      case 'chamar':
      case 'aceitar':
      case 'recusar':
        await chamar('POST', `/amigos/${encodeURIComponent(m.id)}/${m.acao}`);
        return { ok: true };
      case 'remover':
        await chamar('DELETE', `/amigos/${encodeURIComponent(m.id)}`);
        return { ok: true };
      case 'aovivo':
        if (!linkSalaValido(m.link)) {
          aoVivo = null;
          return { ok: false, motivo: 'sem link público' };
        }
        aoVivo = { link: m.link, titulo: String(m.titulo || '').slice(0, 60), miniatura: typeof m.miniatura === 'string' ? m.miniatura : aoVivo?.miniatura || '' };
        clearInterval(renovar);
        renovar = setInterval(anunciar, 60_000);
        renovar.unref?.();
        await anunciar();
        return { ok: true };
      case 'fora':
        aoVivo = null;
        clearInterval(renovar);
        if (token()) await chamar('DELETE', '/aovivo').catch(() => {});
        return { ok: true };
      case 'inicializacao':
        return { ok: true, ligada: await inicio.definir(!!m.ligar) };
      case 'miniatura':
        // so atualiza a imagem; vai junto no proximo aviso de 60 s (nao gasta uma escrita a mais)
        if (aoVivo && typeof m.miniatura === 'string') aoVivo.miniatura = m.miniatura;
        return { ok: true };
      case 'assistir': {
        if (!linkSalaValido(m.link)) throw Object.assign(new Error('Link de sala inválido.'), { status: 400 });
        // com o bilhete, a sala "so para amigos" libera sem perguntar
        let t = '';
        if (m.id && token()) t = (await chamar('POST', `/amigos/${encodeURIComponent(m.id)}/bilhete`).catch(() => ({}))).bilhete || '';
        return { ok: abrir(m.link + '?app=1' + (t ? '&t=' + encodeURIComponent(t) : '')) };
      }
      case 'conferir': {
        // alguem pediu para entrar com bilhete: e amigo meu de verdade?
        const d = await chamar('POST', '/bilhete/conferir', { bilhete: m.bilhete }, nuvem(), '').catch(() => null);
        const eu = estado().perfilCache?.id;
        return d && (!eu || d.para === eu) ? { ok: true, amigo: d.de } : { ok: false };
      }
      case 'sair':
        gravar({ perfilToken: undefined, perfilCache: undefined });
        return { ok: true };
      case 'apagar':
        await chamar('DELETE', '/eu');
        gravar({ perfilToken: undefined, perfilCache: undefined });
        return { ok: true };
    }
    throw Object.assign(new Error('Ação inválida.'), { status: 400 });
  }

  /** Ao fechar o servidor: tira o "ao vivo" para os amigos nao verem uma sala que acabou. */
  const encerrar = () => {
    clearInterval(vigia);
    return aoVivo ? acao({ acao: 'fora' }).catch(() => {}) : Promise.resolve();
  };

  return { situacao, acao, encerrar };
}
