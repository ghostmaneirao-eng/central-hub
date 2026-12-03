// Ajustes no SDP da oferta: H.264 primeiro (o codificador da placa) e bitrate inicial/minimo para a
// transmissao comecar boa (ADR-002: piso 300 kbps, inicio em ate 8 Mbps).

/** Ordem dos codecs de video: H.264 (High, depois os outros perfis), VP9, AV1, VP8, resto. */
export function ordenarCodecs(codecs) {
  const peso = (c) => {
    const m = String(c.mimeType || '').toLowerCase();
    if (m === 'video/h264') return /profile-level-id=64/i.test(c.sdpFmtpLine || '') ? 0 : 1;
    return { 'video/vp9': 2, 'video/av1': 3, 'video/vp8': 4 }[m] ?? 5;
  };
  return [...codecs].sort((a, b) => peso(a) - peso(b));
}

/** Acrescenta x-google-start/min-bitrate nas linhas fmtp de video (uma vez so). */
export function ajustarSdp(sdp, { inicioKbps = 8000, minimoKbps = 300 } = {}) {
  let video = false;
  return sdp
    .split('\r\n')
    .map((l) => {
      if (l.startsWith('m=')) video = l.startsWith('m=video');
      if (video && l.startsWith('a=fmtp:') && !/x-google-start-bitrate/.test(l) && !/apt=/.test(l)) return `${l};x-google-start-bitrate=${inicioKbps};x-google-min-bitrate=${minimoKbps}`;
      return l;
    })
    .join('\r\n');
}
