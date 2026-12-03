// Qualidade automatica (sempre ligada): 7 degraus, comeca no maximo e desce so o necessario.
// Desce depois de 2 amostras ruins seguidas, sobe depois de 5 boas. ADR-002: limitado por "bandwidth" NAO e
// amostra ruim quando a estimativa de banda cobre o teto do proprio degrau (o navegador reporta o teto como limite).

export const DEGRAUS = Object.freeze([
  { kbps: 40000, fps: 120, escala: 1 },
  { kbps: 25000, fps: 60, escala: 1 },
  { kbps: 16000, fps: 60, escala: 1 },
  { kbps: 10000, fps: 60, escala: 1.5 },
  { kbps: 6000, fps: 45, escala: 1.5 },
  { kbps: 3500, fps: 30, escala: 2 },
  { kbps: 1800, fps: 30, escala: 3 },
]);

export const DESCE_APOS = 2;
export const SOBE_APOS = 5;

/**
 * Uma amostra (a cada ~2 s) do getStats do envio: {limite: qualityLimitationReason, estimativaKbps:
 * availableOutgoingBitrate/1000, perda: fracao 0..1, rttMs}. capKbps = teto efetivo do degrau atual.
 */
export function amostraRuim({ limite, estimativaKbps, perda = 0, rttMs = 0 }, capKbps) {
  if (perda > 0.05 || rttMs > 400) return true;
  if (limite === 'bandwidth') return !(estimativaKbps >= capKbps * 0.85);
  return limite === 'cpu';
}

/** Estado por espectador: {degrau, ruins, boas}. `tetoKbps` = teto de envio por espectador (0 = sem teto). */
export function criarAdaptativo({ tetoKbps = 0 } = {}) {
  const st = { degrau: 0, ruins: 0, boas: 0, motivo: 'início', teto: tetoKbps };
  const cap = () => (st.teto > 0 ? Math.min(DEGRAUS[st.degrau].kbps, st.teto) : DEGRAUS[st.degrau].kbps);

  /** Retorna o degrau novo se mudou, senao null. */
  function amostra(a) {
    const ruim = amostraRuim(a, cap());
    if (ruim) {
      st.boas = 0;
      if (++st.ruins >= DESCE_APOS && st.degrau < DEGRAUS.length - 1) {
        st.degrau++;
        st.ruins = 0;
        st.motivo = a.limite === 'cpu' ? 'processador no limite' : a.perda > 0.05 ? 'perda de pacotes' : a.rttMs > 400 ? 'latência alta' : 'banda curta';
        return parametros();
      }
    } else {
      st.ruins = 0;
      if (++st.boas >= SOBE_APOS && st.degrau > 0) {
        st.degrau--;
        st.boas = 0;
        st.motivo = 'rede folgada';
        return parametros();
      }
    }
    return null;
  }

  /** Parametros para o RTCRtpSender (encodings[0]). */
  const parametros = () => ({ degrau: st.degrau, maxBitrate: cap() * 1000, maxFramerate: DEGRAUS[st.degrau].fps, scaleResolutionDownBy: DEGRAUS[st.degrau].escala, motivo: st.motivo });

  function definirTeto(kbps) {
    st.teto = kbps;
    return parametros();
  }

  return { amostra, parametros, definirTeto, estado: st };
}
