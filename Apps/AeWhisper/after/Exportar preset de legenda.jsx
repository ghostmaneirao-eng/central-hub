// Exportar preset de legenda (Transcritor, fase 2, 2026-12-08)
// Selecione UMA camada de texto animada e rode (Arquivo > Scripts > Executar arquivo de script).
// Le: fonte, tamanho, cores, contorno, caixa alta (Source Text); keyframes de Opacidade, Escala, Posicao,
// Rotacao e do efeito Desfoque Gaussiano (com o easing virando cubic-bezier); Animadores de Texto
// (propriedades + seletor de intervalo animado -> atraso entre palavras/letras).
// Grava "Preset de legenda v1" em JSON e manda para o servidor (http://127.0.0.1:5000/presets).
// Expressoes e efeitos de terceiros nao viram preset: o script lista o que ignorou.
(function () {
  var SERVIDOR = "http://127.0.0.1:5000";
  var REF_ALTURA = 1920;
  var avisos = [];

  // ---------- JSON (ExtendScript antigo nao tem JSON nativo) ----------
  function json(v, ind) {
    ind = ind || "";
    var prox = ind + "  ", i, partes = [];
    if (v === null || v === undefined) return "null";
    if (typeof v === "number") return isFinite(v) ? String(Math.round(v * 10000) / 10000) : "null";
    if (typeof v === "boolean") return v ? "true" : "false";
    if (typeof v === "string") {
      return '"' + v.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/\t/g, "\\t") + '"';
    }
    if (v instanceof Array) {
      for (i = 0; i < v.length; i++) partes.push(json(v[i], prox));
      return "[" + partes.join(", ") + "]";
    }
    for (var k in v) if (v.hasOwnProperty(k)) partes.push(prox + json(k) + ": " + json(v[k], prox));
    return "{\n" + partes.join(",\n") + "\n" + ind + "}";
  }

  function hex(c) {
    function h(x) { var s = Math.round(Math.max(0, Math.min(1, x)) * 255).toString(16); return s.length < 2 ? "0" + s : s; }
    return "#" + (h(c[0]) + h(c[1]) + h(c[2])).toUpperCase();
  }

  // ---------- fonte: nome do After -> chave conhecida pelo motor ----------
  function chaveFonte(ps) {
    var n = String(ps || "").toLowerCase();
    if (n.indexOf("archivo") >= 0 && n.indexOf("black") >= 0) return "archivo-black";
    if (n.indexOf("montserrat") >= 0) {
      if (/black|extrabold|heavy/.test(n)) return "montserrat-800";
      if (/semibold/.test(n)) return "montserrat-600";
      return "montserrat-700";
    }
    avisos.push("Fonte \"" + ps + "\" nao e uma das fontes do motor; a medida usa a mais parecida (Montserrat 800).");
    return "montserrat-800";
  }

  // ---------- easing do After -> cubic-bezier ----------
  // x1 = influencia de saida; y1 = x1 * velocidade de saida / velocidade media (idem para a entrada).
  function bezierEntre(prop, k1, k2, dim) {
    var t1 = prop.keyTime(k1), t2 = prop.keyTime(k2), dt = t2 - t1;
    var v1 = valorDim(prop.keyValue(k1), dim), v2 = valorDim(prop.keyValue(k2), dim);
    var media = (v2 - v1) / dt;
    var saida = prop.keyOutTemporalEase(k1)[0], entrada = prop.keyInTemporalEase(k2)[0];
    var x1 = saida.influence / 100, x2 = 1 - entrada.influence / 100;
    if (prop.keyOutInterpolationType(k1) === KeyframeInterpolationType.LINEAR &&
        prop.keyInInterpolationType(k2) === KeyframeInterpolationType.LINEAR) return [0, 0, 1, 1];
    if (prop.keyOutInterpolationType(k1) === KeyframeInterpolationType.HOLD) { avisos.push("Keyframe em espera (hold) virou salto linear."); return [0, 0, 1, 1]; }
    var y1 = media === 0 ? 0 : x1 * saida.speed / media;
    var y2 = media === 0 ? 1 : 1 - (1 - x2) * entrada.speed / media;
    return [x1, y1, x2, y2];
  }

  function valorDim(v, dim) { return (v instanceof Array) ? v[dim || 0] : v; }

  // ---------- leitura de uma propriedade com keyframes ----------
  // devolve [{t (s, relativo), valor}] e as curvas entre eles
  function lerChaves(prop, nome, dim, conv) {
    if (!prop || prop.numKeys < 2) return null;
    if (prop.expressionEnabled) avisos.push(nome + ": expressao ignorada (so os keyframes entram).");
    var lista = [];
    for (var k = 1; k <= prop.numKeys; k++) {
      lista.push({ t: prop.keyTime(k), valor: conv(prop.keyValue(k)), ease: k < prop.numKeys ? bezierEntre(prop, k, k + 1, dim) : null });
    }
    return lista;
  }

  // ---------- comeco ----------
  var comp = app.project.activeItem;
  if (!(comp instanceof CompItem)) { alert("Abra uma composicao e selecione a camada de texto animada."); return; }
  if (comp.selectedLayers.length !== 1 || !(comp.selectedLayers[0] instanceof TextLayer)) {
    alert("Selecione UMA camada de texto (a que tem a animacao)."); return;
  }
  var camada = comp.selectedLayers[0];
  var escalaPx = REF_ALTURA / comp.height;   // px da comp -> px de referencia 1080x1920
  var doc = camada.property("ADBE Text Properties").property("ADBE Text Document").value;
  var tr = camada.property("ADBE Transform Group");

  var texto = {
    fonte: chaveFonte(doc.font),
    fonte_after: doc.font,
    tamanho: Math.round(doc.fontSize * escalaPx),
    cor: doc.applyFill ? hex(doc.fillColor) : "#FFFFFF",
    destaque: null,
    caixa_alta: !!doc.allCaps,
    contorno: doc.applyStroke ? { width: Math.round(doc.strokeWidth * escalaPx), color: hex(doc.strokeColor) } : null,
    sombra: null
  };
  var efeitos = camada.property("ADBE Effect Parade");
  for (var e = 1; e <= efeitos.numProperties; e++) {
    var ef = efeitos.property(e);
    if (ef.matchName === "ADBE Drop Shadow") {
      var dist = ef.property("ADBE Drop Shadow-0004").value * escalaPx, ang = (ef.property("ADBE Drop Shadow-0003").value - 90) * Math.PI / 180;
      texto.sombra = { x: Math.round(Math.cos(ang) * dist), y: Math.round(Math.sin(ang) * dist), blur: Math.round(ef.property("ADBE Drop Shadow-0005").value * escalaPx),
                       color: hex(ef.property("ADBE Drop Shadow-0001").value) };
    } else if (ef.matchName !== "ADBE Gaussian Blur 2") {
      avisos.push("Efeito \"" + ef.name + "\" ignorado (so Desfoque Gaussiano e Sombra Projetada entram).");
    }
  }

  // ---------- keyframes de transform (+ desfoque) ----------
  var canais = [];
  function canal(prop, nome, chave, dim, conv) {
    var c = lerChaves(prop, nome, dim, conv);
    if (c) canais.push({ chave: chave, lista: c });
  }
  canal(tr.property("ADBE Opacity"), "Opacidade", "opacidade", 0, function (v) { return v / 100; });
  canal(tr.property("ADBE Scale"), "Escala", "escala", 0, function (v) { return v[0] / 100; });
  canal(tr.property("ADBE Rotate Z"), "Rotacao", "rotacao", 0, function (v) { return v; });
  var pos = tr.property("ADBE Position");
  if (pos.dimensionsSeparated) {
    canal(tr.property("ADBE Position_0"), "Posicao X", "x", 0, function (v) { return v * escalaPx; });
    canal(tr.property("ADBE Position_1"), "Posicao Y", "y", 0, function (v) { return v * escalaPx; });
  } else {
    canal(pos, "Posicao", "x", 0, function (v) { return v[0] * escalaPx; });
    canal(pos, "Posicao", "y", 1, function (v) { return v[1] * escalaPx; });
  }
  var desfoque = efeitos.property("ADBE Gaussian Blur 2");
  if (desfoque) canal(desfoque.property("ADBE Gaussian Blur 2-0001"), "Desfoque", "desfoque", 0, function (v) { return v * escalaPx; });

  // posicao vira deslocamento em relacao ao valor final (o motor posiciona a palavra; o preset so move)
  for (var c = 0; c < canais.length; c++) {
    var ch = canais[c];
    if (ch.chave === "x" || ch.chave === "y") {
      var fim = ch.lista[ch.lista.length - 1].valor;
      for (var i = 0; i < ch.lista.length; i++) ch.lista[i].valor -= fim;
    }
  }

  // ---------- animadores de texto ----------
  var porUnidade = null;
  var animadores = camada.property("ADBE Text Properties").property("ADBE Text Animators");
  if (animadores && animadores.numProperties > 0) {
    var an = animadores.property(1);
    if (animadores.numProperties > 1) avisos.push("So o primeiro Animador de Texto entra (" + animadores.numProperties + " encontrados).");
    var props = an.property("ADBE Text Animator Properties");
    var de = {};
    var mapa = { "ADBE Text Opacity": ["opacidade", function (v) { return v / 100; }],
                 "ADBE Text Scale 3D": ["escala", function (v) { return v[0] / 100; }],
                 "ADBE Text Rotation": ["rotacao", function (v) { return v; }],
                 "ADBE Text Position 3D": ["xy", function (v) { return v; }],
                 "ADBE Text Blur": ["desfoque", function (v) { return (v instanceof Array ? v[0] : v) * escalaPx; }] };
    for (var p = 1; p <= props.numProperties; p++) {
      var pr = props.property(p), m = mapa[pr.matchName];
      if (!m) { avisos.push("Animador: \"" + pr.name + "\" ignorado."); continue; }
      var val = pr.numKeys ? pr.keyValue(1) : pr.value;
      if (m[0] === "xy") { de.x = val[0] * escalaPx; de.y = val[1] * escalaPx; }
      else de[m[0]] = m[1](val);
    }
    var sel = an.property("ADBE Text Selectors").property(1);
    if (sel) {
      var avanc = sel.property("ADBE Text Range Advanced");
      var base = avanc ? avanc.property("ADBE Text Range Units").value : 1;   // 1 caracteres, 2 sem espacos, 3 palavras, 4 linhas
      var unidade = base === 3 ? "palavra" : (base === 4 ? "linha" : "letra");
      var animada = null, nomes = ["ADBE Text Percent Start", "ADBE Text Percent End", "ADBE Text Percent Offset"];
      for (var s = 0; s < nomes.length; s++) { var q = sel.property(nomes[s]); if (q && q.numKeys >= 2) { animada = q; break; } }
      if (animada) {
        var varrida = animada.keyTime(animada.numKeys) - animada.keyTime(1);
        var txt = String(doc.text);
        var unidades = unidade === "palavra" ? txt.split(/\s+/).length : (unidade === "linha" ? txt.split(/\r|\n/).length : txt.replace(base === 2 ? /\s/g : /$^/, "").length);
        var passo = varrida / Math.max(1, unidades);
        // cada unidade leva ~3 passos para completar (seletor com rampa); aproximado e avisado
        porUnidade = { unidade: unidade, escalonar_ms: Math.round(passo * 1000), duracao_ms: Math.max(120, Math.round(passo * 3000)), de: de,
                       ease: bezierEntre(animada, 1, 2, 0) };
        avisos.push("Animador de texto convertido de forma aproximada: atraso entre " + unidade + "s = " + porUnidade.escalonar_ms + " ms.");
      } else {
        avisos.push("O seletor do Animador de Texto nao tem Inicio/Fim/Deslocamento animado: animador ignorado.");
      }
    }
  }

  // ---------- montar entrada ----------
  var entrada;
  if (porUnidade) {
    var chavesA = [{ t: 0 }, { t: 1, opacidade: 1, escala: 1, x: 0, y: 0, rotacao: 0, desfoque: 0 }];
    for (var kk in porUnidade.de) if (porUnidade.de.hasOwnProperty(kk)) chavesA[0][kk] = porUnidade.de[kk];
    if (chavesA[0].opacidade === undefined) chavesA[0].opacidade = 1;
    entrada = { tipo: "keyframes", duracao_ms: porUnidade.duracao_ms, ease: porUnidade.ease, origem: "50% 50%",
                por_letra: porUnidade.unidade === "letra", escalonar_ms: porUnidade.escalonar_ms, unidade: porUnidade.unidade, chaves: chavesA };
  } else if (canais.length) {
    // junta os tempos de todos os canais numa linha so (0..1)
    var t0 = 1e9, t1 = -1e9, tempos = {}, n, z;
    for (n = 0; n < canais.length; n++) for (z = 0; z < canais[n].lista.length; z++) {
      var tt = canais[n].lista[z].t; t0 = Math.min(t0, tt); t1 = Math.max(t1, tt); tempos[String(Math.round(tt * 1000))] = tt;
    }
    var dur = Math.max(0.001, t1 - t0), listaT = [];
    for (var kt in tempos) if (tempos.hasOwnProperty(kt)) listaT.push(tempos[kt]);
    listaT.sort(function (a, b) { return a - b; });
    var chaves = [], easeGeral = null;
    for (z = 0; z < listaT.length; z++) {
      var ponto = { t: (listaT[z] - t0) / dur };
      for (n = 0; n < canais.length; n++) {
        var L = canais[n].lista;
        for (var w = 0; w < L.length; w++) if (Math.abs(L[w].t - listaT[z]) < 0.0005) {
          ponto[canais[n].chave] = L[w].valor;
          if (!easeGeral && L[w].ease) easeGeral = L[w].ease;
        }
      }
      chaves.push(ponto);
    }
    entrada = { tipo: "keyframes", duracao_ms: Math.round(dur * 1000), ease: easeGeral || [0.25, 0.1, 0.25, 1], origem: "50% 50%", chaves: chaves };
    if (canais.length > 1) avisos.push("Varios canais animados: o motor usa uma curva so (a do primeiro trecho). Os valores de cada keyframe entram todos.");
  } else {
    alert("A camada nao tem keyframes nem Animador de Texto animado. Anime a entrada e rode de novo."); return;
  }

  var nome = prompt("Nome do preset:", camada.name);
  if (!nome) return;
  var preset = {
    formato: "Preset de legenda v1",
    nome: nome,
    origem: "After Effects " + app.version,
    texto: texto,
    layout: { modo: (entrada.unidade === "linha" || entrada.unidade === "letra") ? "linha" : "palavra", linhas: 2 },
    entrada: entrada,
    saida: { gatilho: "fim_da_tela", duracao_ms: 150, ease: [0.32, 0, 0.67, 0], de: { escala: 1, y: 0, opacidade: 1 }, para: { escala: 0.9, y: -10, opacidade: 0 } },
    avisos: avisos
  };

  // ---------- gravar e enviar ----------
  var pasta = Folder(Folder.myDocuments.fsName + "/Transcritor presets");
  if (!pasta.exists) pasta.create();
  var arq = File(pasta.fsName + "/" + nome.replace(/[\\\/:*?"<>|]/g, "_") + ".json");
  arq.encoding = "UTF-8";
  arq.open("w"); arq.write(json(preset)); arq.close();

  var enviado = false;
  try {
    var r = system.callSystem('curl -s -m 5 -X POST -H "Content-Type: application/json; charset=utf-8" -H "X-AEW-Client: after" --data-binary "@' + arq.fsName + '" ' + SERVIDOR + "/presets");
    enviado = /"id"/.test(r);
  } catch (eC) {}

  alert("Preset \"" + nome + "\" salvo em:\n" + arq.fsName + "\n\n" +
        (enviado ? "Enviado para o Transcritor." : "Servidor desligado: o arquivo fica na pasta; envie depois pelo Transcritor.") +
        (avisos.length ? "\n\nAvisos:\n- " + avisos.join("\n- ") : ""));
})();
