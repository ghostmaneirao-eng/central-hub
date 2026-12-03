// AeWhisper — ARQUIVO GERADO por tools/build.js a partir de src/painel/. Nao edite aqui: edite src/painel/ e rode "node tools/build.js".
if (typeof JSON !== "object") {
  JSON = {};
}

(function () {
  "use strict";

  var rx_one = /^[\],:{}\s]*$/;
  var rx_two = /\\(?:["\\\/bfnrt]|u[0-9a-fA-F]{4})/g;
  var rx_three =
    /"[^"\\\n\r]*"|true|false|null|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?/g;
  var rx_four = /(?:^|:|,)(?:\s*\[)+/g;
  var rx_escapable =
    /[\\"\u0000-\u001f\u007f-\u009f\u00ad\u0600-\u0604\u070f\u17b4\u17b5\u200c-\u200f\u2028-\u202f\u2060-\u206f\ufeff\ufff0-\uffff]/g;
  var rx_dangerous =
    /[\u0000\u00ad\u0600-\u0604\u070f\u17b4\u17b5\u200c-\u200f\u2028-\u202f\u2060-\u206f\ufeff\ufff0-\uffff]/g;

  function f(n) {
    return n < 10 ? "0" + n : n;
  }

  function this_value() {
    return this.valueOf();
  }

  if (typeof Date.prototype.toJSON !== "function") {
    Date.prototype.toJSON = function () {
      return isFinite(this.valueOf())
        ? this.getUTCFullYear() +
            "-" +
            f(this.getUTCMonth() + 1) +
            "-" +
            f(this.getUTCDate()) +
            "T" +
            f(this.getUTCHours()) +
            ":" +
            f(this.getUTCMinutes()) +
            ":" +
            f(this.getUTCSeconds()) +
            "Z"
        : null;
    };

    Boolean.prototype.toJSON = this_value;
    Number.prototype.toJSON = this_value;
    String.prototype.toJSON = this_value;
  }

  var gap;
  var indent;
  var meta;
  var rep;

  function quote(string) {
    rx_escapable.lastIndex = 0;
    return rx_escapable.test(string)
      ? '"' +
          string.replace(rx_escapable, function (a) {
            var c = meta[a];
            return typeof c === "string"
              ? c
              : "\\u" + ("0000" + a.charCodeAt(0).toString(16)).slice(-4);
          }) +
          '"'
      : '"' + string + '"';
  }

  function str(key, holder) {
    var i;
    var k;
    var v;
    var length;
    var mind = gap;
    var partial;
    var value = holder[key];

    if (
      value &&
      typeof value === "object" &&
      typeof value.toJSON === "function"
    ) {
      value = value.toJSON(key);
    }

    if (typeof rep === "function") {
      value = rep.call(holder, key, value);
    }

    switch (typeof value) {
      case "string":
        return quote(value);
      case "number":
        return isFinite(value) ? String(value) : "null";
      case "boolean":
      case "null":
        return String(value);
      case "object":
        if (!value) {
          return "null";
        }
        gap += indent;
        partial = [];
        if (Object.prototype.toString.apply(value) === "[object Array]") {
          length = value.length;
          for (i = 0; i < length; i += 1) {
            partial[i] = str(i, value) || "null";
          }
          v =
            partial.length === 0
              ? "[]"
              : gap
                ? "[\n" + gap + partial.join(",\n" + gap) + "\n" + mind + "]"
                : "[" + partial.join(",") + "]";
          gap = mind;
          return v;
        }
        if (rep && typeof rep === "object") {
          length = rep.length;
          for (i = 0; i < length; i += 1) {
            if (typeof rep[i] === "string") {
              k = rep[i];
              v = str(k, value);
              if (v) {
                partial.push(quote(k) + (gap ? ": " : ":") + v);
              }
            }
          }
        } else {
          for (k in value) {
            if (Object.prototype.hasOwnProperty.call(value, k)) {
              v = str(k, value);
              if (v) {
                partial.push(quote(k) + (gap ? ": " : ":") + v);
              }
            }
          }
        }
        v =
          partial.length === 0
            ? "{}"
            : gap
              ? "{\n" + gap + partial.join(",\n" + gap) + "\n" + mind + "}"
              : "{" + partial.join(",") + "}";
        gap = mind;
        return v;
    }
  }

  if (typeof JSON.stringify !== "function") {
    meta = {
      "\b": "\\b", "\t": "\\t", "\n": "\\n", "\f": "\\f", "\r": "\\r",
      '"': '\\"', "\\": "\\\\"
    };
    JSON.stringify = function (value, replacer, space) {
      var i; gap = ""; indent = "";
      if (typeof space === "number") {
        for (i = 0; i < space; i += 1) { indent += " "; }
      } else if (typeof space === "string") {
        indent = space;
      }
      rep = replacer;
      if (replacer && typeof replacer !== "function" &&
          (typeof replacer !== "object" || typeof replacer.length !== "number")) {
        throw new Error("JSON.stringify");
      }
      return str("", { "": value });
    };
  }

  if (typeof JSON.parse !== "function") {
    JSON.parse = function (text, reviver) {
      var j;
      function walk(holder, key) {
        var k, v, value = holder[key];
        if (value && typeof value === "object") {
          for (k in value) {
            if (Object.prototype.hasOwnProperty.call(value, k)) {
              v = walk(value, k);
              if (v !== undefined) { value[k] = v; }
              else { delete value[k]; }
            }
          }
        }
        return reviver.call(holder, key, value);
      }
      text = String(text);
      rx_dangerous.lastIndex = 0;
      if (rx_dangerous.test(text)) {
        text = text.replace(rx_dangerous, function (a) {
          return "\\u" + ("0000" + a.charCodeAt(0).toString(16)).slice(-4);
        });
      }
      if (rx_one.test(text.replace(rx_two, "@").replace(rx_three, "]").replace(rx_four, ""))) {
        j = eval("(" + text + ")");
        return typeof reviver === "function" ? walk({ "": j }, "") : j;
      }
      throw new SyntaxError("JSON.parse");
    };
  }
})();


(function createAndRunWhisperPanel(thisObj) {
  if (typeof String.prototype.trim !== "function") {
    String.prototype.trim = function () { return String(this).replace(/^\s+/, "").replace(/\s+$/, ""); };
  }

  // ── CONSTANTS ───────────────────────────────────────────────────────────────
  // Ao mexer no arquivo, suba este numero. O painel mostra a versao no titulo
  // e no rodape — e a forma de saber, olhando a tela, se o After Effects
  // recarregou o arquivo ou se ainda esta rodando a copia antiga da memoria
  // (o AE mantem script de painel carregado ate reiniciar).
  var SCRIPT_VERSION         = "6.2";
  var ENABLE_AUTO_UPDATE     = false; // DESATIVADO: o auto-update sobrescrevia este arquivo com a versao upstream
  var GITHUB_RAW_URL         = "";
  var WHISPER_SERVER_BASE    = "http://127.0.0.1:5000";
  // O After so TRANSCREVE e entrega: revisao e edicao da legenda ficam na Central.
  var AEW_SIMPLE = true;
  // O servidor so aceita POST/PUT/DELETE de quem se identifica (barra paginas de navegador).
  var AEW_HDR = ' -H "X-AEW-Client: after"';
  var WHISPER_API_URL        = WHISPER_SERVER_BASE + "/transcribe";
  var WHISPER_JOBS_URL       = WHISPER_SERVER_BASE + "/jobs";
  var REALIGN_API_URL        = WHISPER_SERVER_BASE + "/realign";
  var REALIGN_JOBS_URL       = WHISPER_SERVER_BASE + "/realign_jobs";
  var HEALTH_URL             = WHISPER_SERVER_BASE + "/health";
  // ~5 min de espera (400ms + N*700ms) antes de desistir do realinhamento.
  // Alinhar alguns blocos leva segundos; passar disso significa fila cheia ou
  // VRAM esgotada, e ai avisar e melhor que esperar calado.
  var REALIGN_MAX_TICKS      = 400;
  // Quantas transcricoes ficam ADIANTADAS no servidor enquanto o AE monta as
  // camadas da comp atual. 1 = comportamento serial de antes (transcreve,
  // monta, transcreve, monta...). 2-3 = a GPU ja esta trabalhando nas
  // proximas comps enquanto o AE monta a atual — e onde esta o ganho de
  // tempo total numa fila grande. Ajustavel na aba Geracao.
  var PIPELINE_AHEAD_DEFAULT = 2;
  var PIPELINE_POLL_MS       = 1500;  // intervalo entre consultas de status do job
  var TEMP_FOLDER_PATH       = Folder.temp ? Folder.temp.fsName : ($.os.indexOf("Windows") > -1 ? $.getenv("TEMP") : "/tmp");
  var SCRIPT_TEMP_SUBFOLDER  = "AETempWhisper";
  var TEMP_RESPONSE_FILENAME = "whisper_api_response.json";
  var PRECOMP_BASE_NAME      = "Legenda - ";
  var LEGENDAS_FOLDER_NAME   = "legendas";
  var DEFAULT_ZOOM_IN_PCT    = 116;
  var DEFAULT_ZOOM_OUT_PCT   = 87;
  var ZOOM_ANIM_FRAMES       = 4;
  var BATCH_SIZE             = 30;
  // "Antecipacao" das legendas: quantos frames ANTES do timestamp bruto do
  // Whisper cada camada aparece/some. Existe pra compensar a sensacao de
  // atraso perceptual (o cerebro espera ver a legenda um pouco antes de
  // ouvir a palavra) e pequenas imprecisoes do alinhamento. Era fixo em 3
  // frames no codigo; agora e configuravel (aba Utils) pra quem sentir a
  // legenda ainda atrasada poder aumentar sem precisar editar o script.
  var DEFAULT_LEAD_FRAMES    = 3;
  var DEFAULT_MIN_WORD_DUR   = 0.10;  // segundos: duracao minima legivel de uma legenda
  var DEFAULT_MAX_GAP_CLOSE  = 0.12;  // segundos: buraco ate esse tamanho e fechado (anti-piscada)
  // Quanto tempo a legenda ainda fica na tela DEPOIS da fala terminar. E o
  // teto que impede uma legenda de ficar parada durante um silencio inteiro
  // (ver blockOutFor). 0.7s da tempo de terminar de ler a ultima palavra sem
  // deixar texto morto na tela durante a pausa.
  var DEFAULT_TAIL_HOLD      = 0.7;
  var CHECKPOINT_FILENAME    = "aewhisper_checkpoint.json";
  var PRESETS_FILENAME       = "aewhisper_presets.json";
  // Pasta durável dos ajustes, dentro do %APPDATA% do usuario. Nao e
  // temporaria, nao depende de onde o projeto esta e sobrevive a resetar as
  // preferencias do After Effects. Ver a secao "ONDE OS SEUS AJUSTES MORAM".
  var APP_DATA_FOLDER        = "AeWhisper";
  var CONFIG_FILENAME        = "config.json";
  var RTL_LANGUAGES          = ["ar", "he", "fa", "ur", "yi", "syr", "dv"];
  var isRtlMode              = false;

  var MEASURE_LAYER_NAME     = "__AEW_MEASURE__";
  var LAYER_PREFIXES         = ["W_", "S_", "C_"];
  var IMPACT_SCALE           = 1.25;   // fator aplicado a palavras marcadas com *asterisco* no corretor
  var DEFAULT_WORD_GAP_MULT  = 1.0;    // multiplicador da largura do espaco real da fonte
  var DEFAULT_MIN_GAP_FACTOR = 0.16;   // gap minimo = fontSize * este fator (impede colisao)
  var DEFAULT_LINE_GAP_FACT  = 0.20;   // folga vertical extra entre linhas = maiorFonte * este fator
  var MEASURE_TIME_STEP      = 0.0007; // passo de tempo unico por medicao (contorna cache do sourceRectAtTime)
  var SENTINEL_CHAR          = "H";    // caractere-ancora usado para medir advance real
  var REF_GLYPHS             = "Hxgpq";// glifos de referencia para ascent/descent estaveis

  var GLOSSARY_FILENAME      = "AEWhisperGlossario.json";
  var GLOSSARY_MAX_TERMS     = 400;
  var AI_MIN_TERM_LEN        = 3;

  var DEFAULT_TEXT_FONT_POSTSCRIPT_NAME = "Poppins-SemiBold";
  var DEFAULT_TEXT_FONT_SIZE            = 60;
  var DEFAULT_TEXT_FILL_COLOR           = [1, 1, 1];
  // Amarelo: contrasta com o branco padrao e com fundo escuro de video.
  var DEFAULT_HIGHLIGHT_COLOR           = [1, 0.85, 0.1];

  // ════════════════════════════════════════════════════════════════════════════
  // ANIMATION MODES: cada modo define como as palavras entram/saem
  // ════════════════════════════════════════════════════════════════════════════
  var ANIMATION_MODES = {
    none:       { name: "Nenhuma (estático)", keyframeFn: null },
    karaoke:    { name: "Karaokê (destaque cor)", keyframeFn: "karaoke" },
    typewriter: { name: "Typewriter (letra por letra)", keyframeFn: "typewriter" },
    bounce:     { name: "Bounce (salto)", keyframeFn: "bounce" },
    slide:      { name: "Slide (desliza da esquerda)", keyframeFn: "slide" },
    pop:        { name: "Pop (aparição rápida)", keyframeFn: "pop" },
    fade:       { name: "Fade (desvanecer)", keyframeFn: "fade" }
  };


  // ════════════════════════════════════════════════════════════════════════════
  // COMPATIBILIDADE ExtendScript (ES3)
  // O motor de script do After Effects e ES3: nao tem Object.keys,
  // Array.prototype.map/forEach/filter/indexOf, Array.isArray etc. Esses
  // metodos existem no Node (onde os testes rodam), entao codigo que usa eles
  // passa nos testes e SO QUEBRA dentro do AE, em tempo de execucao.
  //
  // Optei por helpers explicitos em vez de polyfills nos prototipos nativos:
  // estender Array.prototype faz aparecer chave extra em qualquer 'for...in'
  // sobre array, e o ScriptUI e conhecido por reagir mal a prototipo nativo
  // remendado. Helper e chato de escrever, mas nao tem efeito colateral.
  // ════════════════════════════════════════════════════════════════════════════
  var objectKeys = function (obj) {
    var out = [], k;
    if (!obj) return out;
    for (k in obj) if (obj.hasOwnProperty(k)) out.push(k);
    return out;
  };

  // Indice de um valor num array (Array.prototype.indexOf e ES5).
  var arrayIndexOf = function (arr, value) {
    if (!arr) return -1;
    for (var i = 0; i < arr.length; i++) if (arr[i] === value) return i;
    return -1;
  };

  // Presets de cores para alta viralidade
  var COLOR_PRESETS = {
    "default":   { name: "Branco", fill: [1, 1, 1], stroke: [0, 0, 0] },
    highContrast: { name: "Alto Contraste (Branco+Preto)", fill: [1, 1, 1], stroke: [0, 0, 0] },
    neonYellow:  { name: "Amarelo Neon", fill: [1, 0.85, 0], stroke: [0.2, 0.2, 0.2] },
    neonPink:    { name: "Rosa Neon", fill: [1, 0, 0.5], stroke: [0.2, 0.2, 0.2] },
    neonGreen:   { name: "Verde Neon", fill: [0, 1, 0.5], stroke: [0, 0, 0] },
    neonBlue:    { name: "Azul Neon", fill: [0, 1, 1], stroke: [0, 0, 0] },
    viral:       { name: "Viral (Amarelo+Preto)", fill: [1, 0.9, 0], stroke: [0, 0, 0] }
  };
  var DEFAULT_TEXT_STROKE_COLOR         = [0, 0, 0];
  var DEFAULT_TEXT_STROKE_WIDTH         = 0;
  var DEFAULT_MAX_WORDS_PER_LINE        = 3;
  var DEFAULT_SAFE_AREA_PERCENT         = 90;
  var DEFAULT_MAX_LINES                 = 1;
  var DEFAULT_BATCH_FOLDER              = "";

  // ── UI REFS ─────────────────────────────────────────────────────────────────
  var win;
  var fontNameInput, fontSizeInput, strokeWidthInput;
  var fillColorControl, strokeColorControl;
  var maxWordsInput, maxLinesInput, forceRtlCheckbox;
  var smartWeightCheckbox, zoomRhythmCheckbox, zoomInInput, zoomOutInput;
  var highlightCheckbox, highlightColorControl;
  var animationModeDropdown, colorPresetDropdown;
  var progressGroup, progressLabel, progressBar, uiCancelBtn, uiResumeBtn;
  var autoFitCheckbox, safeAreaInput, subtitlePositionDropdown, batchPathInput;
  var leadFramesInput, minWordDurInput, maxGapInput, presetDropdown, tailHoldInput;
  var transcriptionLevelDropdown, languageInput;
  var wordGapInput, lineGapInput, minGapInput;
  var queueLabel, queueList, pipelineAheadInput;
  var platformDropdown;

  // ── SETTINGS ────────────────────────────────────────────────────────────────
  var SETTINGS_SECTION = "WhisperTranscriberPanel";
  var AUTO_FIT_KEY     = "AutoFitScreenWidth";
  var SAFE_AREA_KEY    = "SafeAreaPercent";
  var MAX_LINES_KEY    = "MaxLinesPerSubtitle";
  var MAX_WORDS_KEY    = "MaxWordsPerLine";
  var SUB_POSITION_KEY = "SubtitlePosition";
  var BATCH_FOLDER_KEY = "BatchAudioFolder";
  var FONT_KEY         = "TextFontPostScript";
  var FONT_SIZE_KEY    = "TextFontSize";
  var STROKE_W_KEY     = "TextStrokeWidth";
  var FILL_COLOR_KEY   = "TextFillColor";
  var HIGHLIGHT_ON_KEY = "HighlightEnabled";
  var HIGHLIGHT_COL_KEY = "HighlightColor";
  var ANIM_MODE_KEY    = "AnimationMode";
  var STROKE_COLOR_KEY = "TextStrokeColor";
  var WORD_GAP_KEY     = "WordGapMultiplier";
  var LINE_GAP_KEY     = "LineGapFactor";
  var MIN_GAP_KEY      = "MinGapFactor";
  var AI_VERIFY_KEY    = "AiVerifyAuto";
  var LEAD_FRAMES_KEY  = "LeadFrames";
  var MIN_WORD_DUR_KEY = "MinWordDuration";
  var MAX_GAP_KEY      = "MaxGapToClose";
  var TAIL_HOLD_KEY    = "TailHoldSeconds";
  var LAST_PRESET_KEY  = "LastPresetName";
  var REVIEW_FOLLOW_KEY = "ReviewFollowTime";

  // Toda chave de ajuste que o painel usa. Serve pra migracao das
  // preferencias antigas do AE pro config.json: sem uma lista explicita, a
  // migracao levaria "quase tudo" e o usuario descobriria semanas depois qual
  // ajuste ficou pra tras. Chave nova acrescentada ao painel entra aqui.
  // Estas chaves eram escritas como string solta no meio da UI, e a lista de
  // migracao tinha OUTRO nome pra cinco delas ("PipelineAhead" x
  // "Pipeline_Ahead", "ZoomIn" x "ZoomInPct", "Language" x "Language_Code",
  // "TranscriptionLevel" x "Transcription_Mode") -- alem de nao ter a chave da
  // API do Gemini. Com os nomes trocados, a migracao copiava chave que nao
  // existia e deixava pra tras justamente idioma, modo de transcricao, zoom e
  // a API key. O fallback pro app.settings escondia isso ate o dia em que o
  // usuario resetasse as preferencias do AE. Agora cada uma tem constante, e
  // o teste de cobertura le as strings literais tambem.
  var LAST_AUDIO_KEY         = "Last_Audio_Path";
  var PIPELINE_AHEAD_KEY     = "Pipeline_Ahead";
  var ZOOM_IN_KEY            = "ZoomInPct";
  var ZOOM_OUT_KEY           = "ZoomOutPct";
  var ZOOM_RHYTHM_KEY        = "ZoomRhythm";
  var LANGUAGE_KEY           = "Language_Code";
  var TRANSCRIPTION_MODE_KEY = "Transcription_Mode";
  var SMART_WEIGHT_KEY       = "SmartWeight";
  var FORCE_RTL_KEY          = "ForceRtl";
  var COLOR_PRESET_KEY       = "ColorPreset";
  var SERVER_MODE_KEY        = "ServerMode";      // auto | keep | manual
  var SERVER_DIR_KEY         = "ServerDir";       // pasta "server" do AeWhisper
  var AI_PROVIDER_KEY        = "AiProvider";      // gemini | groq | openrouter | openai | ollama | lmstudio | custom
  var AI_BASE_URL_KEY        = "AiBaseUrl";
  var AI_MODEL_KEY           = "AiModel";
  var AI_KEY_KEY             = "AiApiKey";        // chave dos provedores que NAO sao o Gemini
  var SERVER_DIR_FILENAME    = "server_dir.txt";  // gravado pelos .bat, ao lado do config.json
  // v6: aba Animacao e layout do painel
  var MOTION_COMBO_KEY       = "MotionCombo";
  var MOTION_AUTO_KEY        = "MotionAutoOnGenerate";
  var MOTION_FAVS_KEY        = "MotionFavorites";
  var MOTION_TARGET_KEY      = "MotionTarget";
  var MOTION_CAT_KEY         = "MotionCategory";
  var UI_PAGE_KEY            = "UiPage";
  var UI_TSECTION_KEY        = "UiTSection";
  var BOX_KEY                = "BoxStyle";
  var PLATFORM_KEY           = "SafePlatform";
  var CORR_TEACH_KEY         = "CorrTeachServer";

  var SETTING_KEYS = [
    AUTO_FIT_KEY, SAFE_AREA_KEY, MAX_LINES_KEY, MAX_WORDS_KEY, SUB_POSITION_KEY,
    BATCH_FOLDER_KEY, FONT_KEY, FONT_SIZE_KEY, STROKE_W_KEY, FILL_COLOR_KEY,
    HIGHLIGHT_ON_KEY, HIGHLIGHT_COL_KEY,
    STROKE_COLOR_KEY, WORD_GAP_KEY, LINE_GAP_KEY, MIN_GAP_KEY, AI_VERIFY_KEY,
    LEAD_FRAMES_KEY, MIN_WORD_DUR_KEY, MAX_GAP_KEY, TAIL_HOLD_KEY,
    LAST_PRESET_KEY, REVIEW_FOLLOW_KEY,
    LAST_AUDIO_KEY, PIPELINE_AHEAD_KEY, ZOOM_IN_KEY, ZOOM_OUT_KEY, ZOOM_RHYTHM_KEY,
    LANGUAGE_KEY, TRANSCRIPTION_MODE_KEY, SMART_WEIGHT_KEY, FORCE_RTL_KEY,
    COLOR_PRESET_KEY,
    SERVER_MODE_KEY, SERVER_DIR_KEY,
    AI_PROVIDER_KEY, AI_BASE_URL_KEY, AI_MODEL_KEY, AI_KEY_KEY,
    MOTION_COMBO_KEY, MOTION_AUTO_KEY, MOTION_FAVS_KEY, MOTION_TARGET_KEY, MOTION_CAT_KEY,
    UI_PAGE_KEY, UI_TSECTION_KEY, BOX_KEY, PLATFORM_KEY, CORR_TEACH_KEY
  ];

  // ════════════════════════════════════════════════════════════════════════════
  // ONDE OS SEUS AJUSTES MORAM
  //
  // O PROBLEMA QUE ISTO RESOLVE
  // ───────────────────────────
  // Antes havia dois lugares, e os dois perdiam:
  //
  //   PRESETS -> %TEMP%\AETempWhisper\aewhisper_presets.json
  //     %TEMP% e, por definicao, a pasta que o sistema pode esvaziar quando
  //     quiser: Limpeza de Disco, qualquer faxineiro de temporarios, um
  //     .bat de "liberar espaco". Guardar ali um arquivo que o usuario
  //     montou a mao, preset por preset, era garantir que ele sumisse sem
  //     aviso -- e foi o que aconteceu.
  //
  //   AJUSTES SOLTOS -> app.settings (preferencias do After Effects)
  //     Sobrevivem a atualizar o script, mas morrem com um reset de
  //     preferencias do AE (que e a PRIMEIRA coisa que todo tutorial manda
  //     fazer quando o AE da problema), nao viajam entre versoes do AE, nao
  //     aparecem em lugar nenhum e nao da pra fazer backup.
  //
  // COMO FICOU
  // ──────────
  // Um arquivo so, em %APPDATA%\AeWhisper\config.json, com os ajustes E os
  // presets dentro. Escolhido porque:
  //   - nao e temporario: nada do sistema limpa %APPDATA%;
  //   - nao depende de onde o projeto esta -- voce pode mover a pasta
  //     Aewhisper pra Recursos (ou pra qualquer lugar) e os ajustes seguem;
  //   - nao depende do AE: reinstalar o AE ou resetar as preferencias nao
  //     encosta nele;
  //   - e um arquivo visivel, que da pra copiar pra outra maquina.
  //
  // A migracao acontece sozinha na primeira execucao: o que estava nas
  // preferencias do AE e no arquivo de presets do %TEMP% e lido e gravado no
  // lugar novo. Nada a fazer.
  // ════════════════════════════════════════════════════════════════════════════
  var CONFIG_SCHEMA_VERSION = 1;
  var configStore = null;          // cache em memoria; disco so no que muda

  var configAvisou = { tempFolder: false, falhaGravar: false, danificado: false };

  // A preferencia "Permitir que scripts gravem arquivos e acessem a rede" vem
  // DESLIGADA num After recem-instalado. Sem ela nada grava: nem a config,
  // nem o servidor. Devolve true/false, ou null se nao deu pra saber.
  var scriptsCanWriteFiles = function () {
    try {
      var tipo = (typeof PREFType !== "undefined") ? PREFType.PREF_Type_MACHINE_INDEPENDENT : undefined;
      var v = app.preferences.getPrefAsLong("Main Pref Section v2", "Pref_SCRIPTING_FILE_NETWORK_SECURITY", tipo);
      return v === 1;
    } catch (e) { return null; }
  };
  var AVISO_PERMISSAO_SCRIPTS =
    "No After Effects:\n" +
    "  Edit > Preferences > Scripting & Expressions\n" +
    "  (Mac: After Effects > Settings > Scripting & Expressions)\n" +
    "marque \"Allow Scripts to Write Files and Access Network\"\n" +
    "(\"Permitir que scripts gravem arquivos e acessem a rede\"), clique OK e reabra o painel.";

  var avisouPermissao = false;
  // Chamado quando o painel abre. Se a permissao esta desligada, diz o que
  // fazer ANTES de qualquer erro de gravacao aparecer. Devolve true se avisou.
  var avisarSePermissaoDesligada = function () {
    if (avisouPermissao || scriptsCanWriteFiles() !== false) return false;
    avisouPermissao = true;
    try {
      alert("AeWhisper: falta uma permissao no After Effects.\n\n" +
            "Sem ela o painel nao consegue salvar as configuracoes nem ligar o servidor de transcricao.\n\n" +
            AVISO_PERMISSAO_SCRIPTS);
    } catch (e) {}
    return true;
  };

  var getConfigFolder = function () {
    var pasta = null;
    try {
      pasta = new Folder(Folder.userData.fsName + "/" + APP_DATA_FOLDER);
      if (!pasta.exists) pasta.create();
      if (pasta.exists) return pasta;
    } catch (e) {}
    // Ultimo recurso: a pasta temporaria. Pior lugar possivel (e exatamente
    // o problema que esta secao conserta), mas melhor que nao salvar nada --
    // e so acontece se o %APPDATA% estiver inacessivel.
    //
    // E AVISA. Sem o aviso o caso realista (perfil de rede que ainda nao
    // montou quando o AE abriu) ficava invisivel: o painel gravava tudo no
    // %TEMP%, na sessao seguinte o %APPDATA% estava de volta, nao achava nada
    // e o usuario via "perdi meus ajustes" sem nenhuma explicacao.
    try {
      pasta = new Folder(TEMP_FOLDER_PATH + "/" + SCRIPT_TEMP_SUBFOLDER);
      if (!pasta.exists) pasta.create();
      if (!configAvisou.tempFolder) {
        configAvisou.tempFolder = true;
        try {
          alert("AeWhisper: nao consegui acessar a pasta de configuracao em\n" +
                Folder.userData.fsName + "\\" + APP_DATA_FOLDER + "\n\n" +
                "Os ajustes desta sessao vao pra pasta temporaria e podem se perder.\n" +
                "Se voce usa perfil de rede, feche e abra o painel depois que o Windows terminar de entrar.");
        } catch (eAl) {}
      }
      return pasta;
    } catch (e2) { return null; }
  };

  var getConfigFile = function () {
    var pasta = getConfigFolder();
    return pasta ? new File(pasta.fsName + "/" + CONFIG_FILENAME) : null;
  };

  // Le TODAS as chaves conhecidas das preferencias antigas do AE. Usado uma
  // vez, na migracao. A lista vive em SETTING_KEYS pra nao haver chance de
  // migrar "quase tudo" e o usuario descobrir depois qual ficou pra tras.
  var migrateFromAeSettings = function () {
    var out = {}, i, k, v;
    for (i = 0; i < SETTING_KEYS.length; i++) {
      k = SETTING_KEYS[i];
      try {
        if (app.settings.haveSetting(SETTINGS_SECTION, k)) {
          v = app.settings.getSetting(SETTINGS_SECTION, k);
          if (v !== null && typeof v !== "undefined") out[k] = String(v);
        }
      } catch (e) {}
    }
    return out;
  };

  var migrateOldPresetFile = function () {
    try {
      var antigo = new File(TEMP_FOLDER_PATH + "/" + SCRIPT_TEMP_SUBFOLDER + "/" + PRESETS_FILENAME);
      if (!antigo.exists) return {};
      antigo.open("r"); antigo.encoding = "UTF-8";
      var txt = antigo.read(); antigo.close();
      var o = JSON.parse(txt);
      return (o && typeof o === "object") ? o : {};
    } catch (e) { return {}; }
  };

  // Le um arquivo de config e devolve { ok: true, dados: obj } ou
  // { ok: false, existia: bool }. A diferenca entre "nao existe" e "existe e
  // nao deu pra ler" e a coisa mais importante deste arquivo inteiro: ver as
  // duas como "primeira execucao" era o que fazia o painel MIGRAR e GRAVAR
  // por cima de um config bom (antivirus com o arquivo em uso, OneDrive
  // sincronizando, gravacao interrompida) -- e os presets iam todos.
  var lerArquivoConfig = function (f) {
    if (!f) return { ok: false, existia: false };
    var existia = false;
    try { existia = !!f.exists; } catch (eEx) { existia = false; }
    if (!existia) return { ok: false, existia: false };
    try {
      if (!f.open("r")) return { ok: false, existia: true };
      f.encoding = "UTF-8";
      var txt = f.read(); f.close();
      if (!txt || txt === "") return { ok: false, existia: true };
      var o = JSON.parse(txt);
      if (!o || typeof o !== "object" || !o.settings) return { ok: false, existia: true };
      return { ok: true, dados: o };
    } catch (e) {
      try { f.close(); } catch (e2) {}
      return { ok: false, existia: true };
    }
  };

  var adotarConfig = function (lido) {
    configStore = {
      version:    typeof lido.version === "number" ? lido.version : CONFIG_SCHEMA_VERSION,
      settings:   lido.settings || {},
      presets:    lido.presets  || {},
      lastPreset: lido.lastPreset || "",
      migrated:   lido.migrated === true,
      // Trocas que o servidor ainda nao recebeu (ele estava desligado) e
      // regras de termos do usuario. Ficam no mesmo arquivo duravel.
      pendingLearn: (lido.pendingLearn && typeof lido.pendingLearn.length === "number") ? lido.pendingLearn : [],
      rules:        (lido.rules && typeof lido.rules.length === "number") ? lido.rules : []
    };
    return configStore;
  };

  var loadConfigStore = function () {
    if (configStore) return configStore;

    var f = getConfigFile();
    var r = lerArquivoConfig(f);
    if (r.ok) return adotarConfig(r.dados);

    // O arquivo bom pode estar no .bak (gravacao anterior interrompida entre
    // os dois renames) ou no .tmp (interrompida antes deles).
    var socorro = null, caminho;
    if (f) {
      var tentativas = [".bak", ".tmp"];
      for (var t = 0; t < tentativas.length; t++) {
        caminho = f.fsName + tentativas[t];
        var alt = lerArquivoConfig(new File(caminho));
        if (alt.ok) { socorro = alt.dados; break; }
      }
    }
    if (socorro) return adotarConfig(socorro);

    // Existia e nao deu pra ler nem recuperar: GUARDA o arquivo em vez de
    // gravar por cima, avisa, e segue com os padroes so na memoria. Nao
    // remigra -- remigrar aqui devolveria presets e ajustes de meses atras
    // por cima dos de agora.
    if (r.existia) {
      var salvo = "";
      try {
        var destino = CONFIG_FILENAME + ".danificado";
        try { var velho = new File(f.fsName + ".danificado"); if (velho.exists) velho.remove(); } catch (eV) {}
        if (f.rename(destino)) salvo = destino;
      } catch (eRen) {}
      if (!configAvisou.danificado) {
        configAvisou.danificado = true;
        try {
          alert("AeWhisper: o arquivo de configuracao existe mas nao deu pra ler.\n\n" +
                (salvo !== "" ? "Guardei a copia como " + salvo + " (nao apaguei nada).\n" : "") +
                "O painel abriu com os ajustes padrao. Se voce tinha presets salvos, me chame antes de refaze-los.");
        } catch (eAl2) {}
      }
      configStore = { version: CONFIG_SCHEMA_VERSION, settings: {}, presets: {}, lastPreset: "", migrated: true, pendingLearn: [], rules: [] };
      return configStore;
    }

    // Primeira execucao de verdade (nao havia arquivo): puxa o que existia
    // nos dois lugares antigos. Preferencias do AE e presets do %TEMP%.
    configStore = {
      version: CONFIG_SCHEMA_VERSION,
      settings: migrateFromAeSettings(),
      presets: migrateOldPresetFile(),
      lastPreset: "",
      migrated: true,
      pendingLearn: [],
      rules: []
    };
    try { configStore.lastPreset = configStore.settings[LAST_PRESET_KEY] || ""; } catch (e) {}
    saveConfigStore();
    return configStore;
  };

  // GRAVACAO: temporario -> CONFERE lendo de volta -> vira o arquivo bom.
  //
  // A versao anterior apagava o arquivo bom e so depois renomeava o
  // temporario. Dois jeitos de perder tudo: (1) tmp.write() falha no meio
  // (disco cheio, cota de perfil) e o truncado virava o arquivo oficial;
  // (2) o remove() falhava (arquivo em uso por sincronizador), o rename
  // falhava junto e a funcao devolvia false em silencio -- o usuario seguia
  // mexendo nos ajustes a sessao inteira e tudo voltava ao reabrir.
  //
  // Agora: o temporario e RELIDO e reparseado antes de valer, o arquivo bom
  // so sai de cena como .bak (que o load sabe recuperar), e a falha e dita.
  var saveConfigStore = function () {
    if (!configStore) return false;
    var f = getConfigFile();
    if (!f) return false;

    var tmpPath = f.fsName + ".tmp";
    var bakPath = f.fsName + ".bak";
    var tmp = new File(tmpPath);
    var falhar = function (motivo) {
      try { if (tmp.exists) tmp.remove(); } catch (e) {}
      if (!configAvisou.falhaGravar) {
        configAvisou.falhaGravar = true;
        var semPermissao = scriptsCanWriteFiles() === false;
        try {
          alert("AeWhisper: nao consegui salvar as configuracoes (" + motivo + ").\n\n" +
                (semPermissao
                  ? "CAUSA PROVAVEL: o After esta com a permissao de scripts gravarem arquivos DESLIGADA.\n" + AVISO_PERMISSAO_SCRIPTS + "\n\n"
                  : "") +
                "O que voce mudar nesta sessao nao vai voltar na proxima.\n" +
                "Arquivo: " + f.fsName);
        } catch (eAl) {}
      }
      return false;
    };

    var texto;
    try { texto = JSON.stringify(configStore); } catch (eJ) { return falhar("erro ao montar o JSON"); }

    try {
      if (!tmp.open("w")) return falhar("sem permissao de escrita na pasta");
      tmp.encoding = "UTF-8";
      var escreveu = tmp.write(texto);
      tmp.close();
      if (!escreveu) return falhar("a escrita falhou, talvez disco cheio");
    } catch (eW) { try { tmp.close(); } catch (e) {} return falhar("erro ao escrever: " + (eW && eW.message ? eW.message : eW)); }

    // Confere o temporario ANTES de deixar o arquivo bom de lado.
    var conf = lerArquivoConfig(new File(tmpPath));
    if (!conf.ok) return falhar("o arquivo gravado nao passou na conferencia");

    var tinhaBom = false;
    try { tinhaBom = !!f.exists; } catch (e) {}
    if (tinhaBom) {
      try { var bakVelho = new File(bakPath); if (bakVelho.exists) bakVelho.remove(); } catch (eB) {}
      try { if (!f.rename(CONFIG_FILENAME + ".bak")) return falhar("o arquivo atual esta em uso"); }
      catch (eR) { return falhar("o arquivo atual esta em uso"); }
    }

    var ok = false;
    try { ok = tmp.rename(CONFIG_FILENAME); } catch (eR2) { ok = false; }
    if (!ok) {
      // Devolve o bom pro lugar: melhor a config de antes que nenhuma.
      try { new File(bakPath).rename(CONFIG_FILENAME); } catch (eVolta) {}
      return falhar("nao deu pra concluir a troca do arquivo");
    }
    try { var bak = new File(bakPath); if (bak.exists) bak.remove(); } catch (eB2) {}
    return true;
  };

  var getSetting = function (key) {
    var store = loadConfigStore();
    var v = store.settings[key];
    if (v !== null && typeof v !== "undefined") return String(v);
    // Config novo e chave que nunca passou pela migracao (ex: setting criada
    // por uma versao mais nova do script): ainda olha as preferencias do AE.
    try {
      if (app.settings.haveSetting(SETTINGS_SECTION, key)) {
        return String(app.settings.getSetting(SETTINGS_SECTION, key));
      }
    } catch (e) {}
    return null;
  };

  var saveSetting = function (key, value) {
    var store = loadConfigStore();
    var novo = String(value);
    if (store.settings[key] === novo) return;   // nada mudou: nao toca no disco
    store.settings[key] = novo;
    saveConfigStore();
  };

  var parseRgbSetting = function (raw, fallback) {
    if (!raw) return fallback;
    var parts = String(raw).split(",");
    if (parts.length !== 3) return fallback;
    var r = parseFloat(parts[0]), g = parseFloat(parts[1]), b = parseFloat(parts[2]);
    if (isNaN(r) || isNaN(g) || isNaN(b)) return fallback;
    return [r, g, b];
  };

  // ── GETTERS ─────────────────────────────────────────────────────────────────
  var getSafeAreaFraction = function () {
    var pct = safeAreaInput ? parseFloat(safeAreaInput.text) : DEFAULT_SAFE_AREA_PERCENT;
    if (isNaN(pct) || pct <= 0) pct = DEFAULT_SAFE_AREA_PERCENT;
    if (pct > 100) pct = 100;
    if (pct < 20) pct = 20;
    return pct / 100;
  };
  var isAutoFitEnabled = function () { return autoFitCheckbox ? autoFitCheckbox.value : true; };
  var getMaxLines = function () { var n = maxLinesInput ? parseInt(maxLinesInput.text, 10) : DEFAULT_MAX_LINES; return (isNaN(n) || n < 0) ? DEFAULT_MAX_LINES : n; };
  var getMaxWords = function () { var n = maxWordsInput ? parseInt(maxWordsInput.text, 10) : DEFAULT_MAX_WORDS_PER_LINE; return (isNaN(n) || n < 0) ? DEFAULT_MAX_WORDS_PER_LINE : n; };
  var getWordGapMult = function () { var n = wordGapInput ? parseFloat(wordGapInput.text) : DEFAULT_WORD_GAP_MULT; return (isNaN(n) || n < 0) ? DEFAULT_WORD_GAP_MULT : n; };
  var getLineGapFactor = function () { var n = lineGapInput ? parseFloat(lineGapInput.text) : DEFAULT_LINE_GAP_FACT; return (isNaN(n) || n < 0) ? DEFAULT_LINE_GAP_FACT : n; };
  var getMinGapFactor  = function () { var n = minGapInput ? parseFloat(minGapInput.text) : DEFAULT_MIN_GAP_FACTOR; return (isNaN(n) || n < 0) ? DEFAULT_MIN_GAP_FACTOR : n; };
  var getZoomIn = function () {
    var n = parseFloat(zoomInInput ? zoomInInput.text : DEFAULT_ZOOM_IN_PCT);
    return (isNaN(n) || n <= 0) ? DEFAULT_ZOOM_IN_PCT : n;
  };
  var getZoomOut = function () {
    var n = parseFloat(zoomOutInput ? zoomOutInput.text : DEFAULT_ZOOM_OUT_PCT);
    return (isNaN(n) || n <= 0) ? DEFAULT_ZOOM_OUT_PCT : n;
  };
  // Duracao minima de uma legenda na tela (segundos). Abaixo disso a palavra
  // "pisca" e fica ilegivel. O refino estica ate esse valor sem nunca invadir
  // o inicio da proxima.
  var getMinWordDur = function () {
    var n = minWordDurInput ? parseFloat(minWordDurInput.text) : DEFAULT_MIN_WORD_DUR;
    if (isNaN(n) || n < 0) n = DEFAULT_MIN_WORD_DUR;
    if (n > 1.5) n = 1.5;
    return n;
  };
  // Buraco maximo (segundos) entre duas legendas que vale a pena fechar. Acima
  // disso e silencio de verdade e deve continuar existindo.
  var getMaxGapToClose = function () {
    var n = maxGapInput ? parseFloat(maxGapInput.text) : DEFAULT_MAX_GAP_CLOSE;
    if (isNaN(n) || n < 0) n = DEFAULT_MAX_GAP_CLOSE;
    if (n > 1.0) n = 1.0;
    return n;
  };
  // Quantos frames de "antecipacao" (ver comentario de DEFAULT_LEAD_FRAMES).
  // Aceita 0 (sem antecipacao, usa o timestamp bruto do Whisper) ate 15
  // frames (mais que isso normalmente fica visivelmente fora de sincronia
  // na outra direcao).
  var getLeadFrames = function () {
    var n = leadFramesInput ? parseInt(leadFramesInput.text, 10) : DEFAULT_LEAD_FRAMES;
    if (isNaN(n) || n < 0) n = DEFAULT_LEAD_FRAMES;
    if (n > 15) n = 15;
    return n;
  };
  // Teto de permanencia da legenda apos a fala (ver DEFAULT_TAIL_HOLD).
  var getTailHold = function () {
    var n = tailHoldInput ? parseFloat(tailHoldInput.text) : DEFAULT_TAIL_HOLD;
    if (isNaN(n) || n < 0) n = DEFAULT_TAIL_HOLD;
    if (n > 5) n = 5;
    return n;
  };
  var getFontName = function () { return (fontNameInput && fontNameInput.text.trim() !== "") ? fontNameInput.text.trim() : DEFAULT_TEXT_FONT_POSTSCRIPT_NAME; };
  var getFontSize = function () { var n = parseFloat(fontSizeInput ? fontSizeInput.text : DEFAULT_TEXT_FONT_SIZE); return (isNaN(n) || n <= 0) ? DEFAULT_TEXT_FONT_SIZE : n; };
  var getStrokeWidth = function () { var n = parseFloat(strokeWidthInput ? strokeWidthInput.text : DEFAULT_TEXT_STROKE_WIDTH); return (isNaN(n) || n < 0) ? DEFAULT_TEXT_STROKE_WIDTH : n; };
  var isBottomPosition = function () { return !subtitlePositionDropdown || !subtitlePositionDropdown.selection || subtitlePositionDropdown.selection.index === 0; };
  var getPlatform = function () {
    if (platformDropdown && platformDropdown.selection) return PLATFORMS[platformDropdown.selection.index].id;
    return getSetting(PLATFORM_KEY) || "free";
  };
  // Retangulo seguro da comp. 's' (settings de um trabalho) tem prioridade
  // sobre a UI: um trabalho em andamento nao muda se voce mexer no painel.
  var getSafeRect = function (comp, s) {
    return safeRectFor(comp.width, comp.height,
      s && s.platform ? s.platform : getPlatform(),
      s && s.safeAreaFrac ? s.safeAreaFrac : getSafeAreaFraction());
  };
  var getSubtitleCenter = function (comp, s) {
    var r = getSafeRect(comp, s), cx = (r.left + r.right) / 2;
    if (isBottomPosition()) return [cx, r.bottom - comp.height * 0.04];
    return [cx, (r.top + r.bottom) / 2];
  };

  var indexOfArray = function (arr, item) { for (var i = 0; i < arr.length; i++) if (arr[i] === item) return i; return -1; };

  // ════════════════════════════════════════════════════════════════════════════
  // MOTOR DE MEDICAO DE TEXTO
  //
  // Problema original: sourceRectAtTime() e cacheado por (camada, tempo). Ao
  // trocar o Source Text e medir sempre no tempo 0, o AE devolvia o retangulo
  // ANTIGO -> todas as palavras eram medidas com a mesma largura, e por isso
  // ficavam coladas / sobrepostas.
  //
  // Solucao: cada medicao acontece num tempo unico, ha cache proprio por
  // (texto|tamanho) e uma deteccao de "valor repetido suspeito" que forca o
  // refresh da camada e remede.
  //
  // Alem disso mede-se o ADVANCE real (largura tipografica, com side bearings)
  // e a largura real do espaco da fonte, e nao apenas a caixa de tinta.
  // ════════════════════════════════════════════════════════════════════════════
  var createMeasurer = function (comp, styleDoc) {
    var layer = null, prop = null, doc = null;
    try {
      layer = comp.layers.addText("H");
      layer.name = MEASURE_LAYER_NAME;
      layer.enabled = false;
      try { layer.shy = true; } catch (e) {}
      prop = layer.property("Source Text");
      doc  = prop.value;
      if (styleDoc) {
        try { doc.font = styleDoc.font; } catch (e) {}
        try { doc.fontSize = styleDoc.fontSize; } catch (e) {}
        try { doc.tracking = styleDoc.tracking; } catch (e) {}
        try { doc.leading = styleDoc.leading; } catch (e) {}
        try { doc.applyStroke = false; } catch (e) {}
      }
      try { doc.justification = ParagraphJustification.CENTER_JUSTIFY; } catch (e) {}
    } catch (e) { layer = null; }

    var fd       = (comp && comp.frameDuration > 0) ? comp.frameDuration : 1 / 30;
    var timeSpan = (comp && comp.duration > 1) ? (comp.duration - fd) : 1;
    var tick     = 0;
    var cache    = {};
    var lastW    = -12345;
    var lastKey  = "";

    var estimate = function (txt, size) {
      var w = size * 0.55 * Math.max(1, txt.length);
      return { width: w, height: size * 1.2, left: -w / 2, top: -size * 0.78 };
    };

    var readRect = function (txt, size) {
      doc.text = (txt === "" ? " " : txt);
      doc.fontSize = size;
      prop.setValue(doc);
      tick++;
      var t = (tick * MEASURE_TIME_STEP) % timeSpan;
      var r = layer.sourceRectAtTime(t, false);
      return r;
    };

    var rawInk = function (txt, size) {
      txt = String(txt);
      size = Math.max(1, size);
      var key = size.toFixed(3) + "|" + txt;
      if (cache[key]) return cache[key];
      var res = null;
      if (layer) {
        try {
          var r = readRect(txt, size);
          // Deteccao de cache velho: mesma largura exata para chave diferente
          if (r && lastKey !== "" && lastKey !== key && r.width === lastW && txt.trim() !== "") {
            try { var was = layer.selected; layer.selected = true; layer.selected = false; layer.selected = was; } catch (e2) {}
            r = readRect(txt, size);
          }
          if (r && r.width >= 0) {
            res = { width: r.width, height: r.height, left: r.left, top: r.top };
            lastW = r.width; lastKey = key;
          }
        } catch (e) { res = null; }
      }
      if (!res || (res.width <= 0 && txt.trim() !== "")) res = estimate(txt, size);
      cache[key] = res;
      return res;
    };

    var baseWidth = function (size) { return rawInk(SENTINEL_CHAR + SENTINEL_CHAR, size).width; };

    // Largura de avanco real (inclui side bearings) - impede que letras se toquem
    var advance = function (txt, size) {
      txt = String(txt);
      if (txt === "") return 0;
      var full = rawInk(SENTINEL_CHAR + txt + SENTINEL_CHAR, size).width;
      var a = full - baseWidth(size);
      var ink = rawInk(txt, size).width;
      if (!(a > 0) || a < ink) a = ink;
      return a;
    };

    // Largura real do caractere de espaco na fonte/tamanho atual
    var spaceWidth = function (size) {
      var w = rawInk(SENTINEL_CHAR + " " + SENTINEL_CHAR, size).width - baseWidth(size);
      if (!(w > 0)) w = size * 0.28;
      return w;
    };

    // ── MEDICAO EXATA (camada descartavel) ───────────────────────────────────
    // Uma camada RECEM-CRIADA nunca sofre do cache de sourceRectAtTime, porque
    // o cache e por camada. Usada para as metricas criticas (espaco da fonte e
    // ascent/descent), que sao poucas: uma vez por tamanho de fonte.
    var exactCache = {};
    var exact = function (txt, size) {
      var key = "E" + size.toFixed(3) + "|" + txt;
      if (exactCache[key]) return exactCache[key];
      var res = null, tmp = null;
      try {
        tmp = comp.layers.addText(txt === "" ? " " : txt);
        tmp.enabled = false;
        try { tmp.shy = true; } catch (e) {}
        var pr = tmp.property("Source Text");
        var dd = pr.value;
        if (doc) { try { dd.font = doc.font; } catch (e) {} }
        dd.text = (txt === "" ? " " : txt);
        dd.fontSize = size;
        try { dd.applyStroke = false; } catch (e) {}
        try { dd.justification = ParagraphJustification.CENTER_JUSTIFY; } catch (e) {}
        pr.setValue(dd);
        var r = tmp.sourceRectAtTime(0, false);
        if (r && r.width >= 0) res = { width: r.width, height: r.height, left: r.left, top: r.top };
      } catch (e) { res = null; }
      finally { try { if (tmp) tmp.remove(); } catch (e) {} }
      if (!res) res = estimate(txt, size);
      exactCache[key] = res;
      return res;
    };

    // Largura real do caractere de espaco (exata, uma medicao por tamanho)
    var spaceWidthExact = function (size) {
      var w = exact(SENTINEL_CHAR + " " + SENTINEL_CHAR, size).width - exact(SENTINEL_CHAR + SENTINEL_CHAR, size).width;
      if (!(w > 0)) w = size * 0.28;
      return w;
    };

    // Caixa de referencia (ascent/descent estaveis, independentes das letras)
    var refBox = function (size) { return exact(REF_GLYPHS, size); };

    // Largura de uma linha inteira (usa a propria fonte, respeitando kerning)
    var textWidth = function (txt, size) { return rawInk(txt, size).width; };

    return {
      ok: layer !== null,
      ink: rawInk,
      exact: exact,
      advance: advance,
      spaceWidth: spaceWidthExact,
      spaceWidthFast: spaceWidth,
      refBox: refBox,
      textWidth: textWidth,
      doc: function () { return doc; },
      dispose: function () { try { if (layer) layer.remove(); } catch (e) {} layer = null; }
    };
  };

  // ════════════════════════════════════════════════════════════════════════════
  // MEDICAO DAS CAMADAS REAIS
  //
  // Esta e a fonte de verdade do espacamento. O cache do sourceRectAtTime e por
  // CAMADA - entao medir cada camada de palavra na propria camada e imune ao
  // bug que fazia todas as palavras receberem a largura da palavra anterior
  // (era esse o "lag de 1" que colava "e comum pensar" em "écomumpensar").
  // ════════════════════════════════════════════════════════════════════════════
  var measureLayerBox = function (lyr, t) {
    var r = null;
    try { r = lyr.sourceRectAtTime(t, false); } catch (e) { r = null; }
    if (!r || !(r.width > 0)) {
      try {
        var was = lyr.selected;
        lyr.selected = true; lyr.selected = false; lyr.selected = was;
        r = lyr.sourceRectAtTime(t + 0.0013, false);
      } catch (e) { r = null; }
    }
    if (!r || !(r.width > 0)) return null;
    return { width: r.width, height: r.height, left: r.left, top: r.top };
  };

  var measureTimeFor = function (lyr, fd) {
    var t = lyr.inPoint + (fd > 0 ? fd * 0.5 : 0.01);
    if (t >= lyr.outPoint) t = lyr.inPoint + (lyr.outPoint - lyr.inPoint) * 0.5;
    if (!(t >= 0)) t = 0;
    return t;
  };

  // Preenche items[i].ink / .adv com a medida REAL da camada correspondente
  var attachRealMetrics = function (items, meas, fd, strokePad) {
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (!it.layer) continue;
      var box = measureLayerBox(it.layer, measureTimeFor(it.layer, fd));
      if (!box) continue;
      it.ink = box;
      it.adv = box.width + (strokePad || 0) * 2;
      it.ref = meas.refBox(it.size);
    }
    return items;
  };

  // ════════════════════════════════════════════════════════════════════════════
  // MOTOR DE LAYOUT
  //
  // Recebe uma lista de palavras (texto + tamanho de fonte) e devolve a posicao
  // exata de cada uma, ciente do espacamento em TODAS as direcoes:
  //   - horizontal: advance real + largura de espaco real + gap minimo + stroke
  //   - vertical:   ascent/descent reais por linha + folga configuravel
  // Nada se sobrepoe e nada vaza da area de seguranca.
  // ════════════════════════════════════════════════════════════════════════════

  // items: [{ text: String, size: Number, ... }]
  // opts:  { maxWidth, maxWords, maxLines, rtl, centerX, centerY, gapMult,
  //          minGapFactor, lineGapFactor, strokePad, shrinkToFit,
  //          safeTop, safeBottom }
  var computeLayout = function (items, meas, opts) {
    var i, j;
    if (!items || items.length === 0) return { rows: [], placements: [], height: 0 };

    opts = opts || {};
    var maxWidth      = opts.maxWidth      || 0;
    var maxWords      = opts.maxWords      || 0;
    var rtl           = !!opts.rtl;
    var centerX       = typeof opts.centerX === "number" ? opts.centerX : 0;
    var centerY       = typeof opts.centerY === "number" ? opts.centerY : 0;
    var gapMult       = typeof opts.gapMult === "number" ? opts.gapMult : DEFAULT_WORD_GAP_MULT;
    var minGapFactor  = typeof opts.minGapFactor === "number" ? opts.minGapFactor : DEFAULT_MIN_GAP_FACTOR;
    var lineGapFactor = typeof opts.lineGapFactor === "number" ? opts.lineGapFactor : DEFAULT_LINE_GAP_FACT;
    var strokePad     = typeof opts.strokePad === "number" ? opts.strokePad : 0;
    var shrinkToFit   = opts.shrinkToFit !== false;

    // ── 1) metricas por palavra ───────────────────────────────────────────────
    // Se o item ja traz .ink/.adv (medidos na CAMADA REAL), usa-os: e a medida
    // exata do que esta na tela. Senao, cai no medidor por template.
    var metrics = [];
    for (i = 0; i < items.length; i++) {
      var it = items[i];
      var txt = String(it.text === undefined ? "" : it.text);
      var size = it.size > 0 ? it.size : DEFAULT_TEXT_FONT_SIZE;
      var pad = strokePad;
      var ink, adv, ref;
      if (it.ink && it.ink.width > 0 && it.ref) {
        ink = it.ink;
        ref = it.ref;
        adv = (it.adv > 0 ? it.adv : ink.width + pad * 2);
      } else {
        ink = meas.ink(txt, size);
        ref = meas.refBox(size);
        adv = Math.max(meas.advance(txt, size), ink.width) + pad * 2;
      }
      metrics.push({ item: it, text: txt, size: size, ink: ink, ref: ref, adv: adv, pad: pad });
    }

    // gap entre a palavra i e i+1
    var gapAt = function (a, b) {
      var s = Math.max(metrics[a].size, metrics[b].size);
      var g = meas.spaceWidth(s) * gapMult;
      var minG = s * minGapFactor;
      if (g < minG) g = minG;
      return g + metrics[a].pad + metrics[b].pad;
    };

    // ── 2) quebra gulosa em linhas (largura real + limite de palavras) ─────────
    var rows = [], cur = [], curW = 0;
    for (i = 0; i < metrics.length; i++) {
      if (cur.length === 0) { cur.push(i); curW = metrics[i].adv; continue; }
      var g = gapAt(cur[cur.length - 1], i);
      var proj = curW + g + metrics[i].adv;
      var tooMany = maxWords > 0 && cur.length + 1 > maxWords;
      var tooWide = maxWidth > 0 && proj > maxWidth;
      if (tooMany || tooWide) { rows.push(cur); cur = [i]; curW = metrics[i].adv; }
      else { cur.push(i); curW = proj; }
    }
    if (cur.length > 0) rows.push(cur);

    // ── 3) encolher palavra isolada que ainda estoura ─────────────────────────
    if (shrinkToFit && maxWidth > 0) {
      for (i = 0; i < rows.length; i++) {
        if (rows[i].length !== 1) continue;
        var m = metrics[rows[i][0]];
        if (m.adv <= maxWidth || m.adv <= 0) continue;
        var f = maxWidth / m.adv;
        var ns = Math.max(6, m.size * f);
        if (m.item.ink && m.item.ink.width > 0) {
          // metricas vieram da camada real: escala proporcionalmente
          m.ink = { width: m.ink.width * f, height: m.ink.height * f, left: m.ink.left * f, top: m.ink.top * f };
          m.adv = m.adv * f;
        } else {
          m.ink = meas.ink(m.text, ns);
          m.adv = Math.max(meas.advance(m.text, ns), m.ink.width) + m.pad * 2;
        }
        m.size = ns;
        m.ref = meas.refBox(ns);
      }
    }

    // ── 4) metricas verticais por linha ───────────────────────────────────────
    var rowInfo = [];
    for (i = 0; i < rows.length; i++) {
      var asc = 0, desc = 0, maxSize = 0, total = 0;
      for (j = 0; j < rows[i].length; j++) {
        var mm = metrics[rows[i][j]];
        var a = -mm.ref.top;                       // acima da baseline
        var d = mm.ref.top + mm.ref.height;        // abaixo da baseline
        var inkA = -mm.ink.top;
        var inkD = mm.ink.top + mm.ink.height;
        if (inkA > a) a = inkA;                    // acentos altos nao vazam
        if (inkD > d) d = inkD;                    // descidas longas nao vazam
        if (a > asc) asc = a;
        if (d > desc) desc = d;
        if (mm.size > maxSize) maxSize = mm.size;
        total += mm.adv;
        if (j < rows[i].length - 1) total += gapAt(rows[i][j], rows[i][j + 1]);
      }
      rowInfo.push({ asc: asc, desc: desc, maxSize: maxSize, width: total });
    }

    // ── 5) empilhamento vertical sem colisao ──────────────────────────────────
    var lineGaps = [], blockH = 0;
    for (i = 0; i < rowInfo.length; i++) {
      blockH += rowInfo[i].asc + rowInfo[i].desc;
      if (i < rowInfo.length - 1) {
        var lg = Math.max(rowInfo[i].maxSize, rowInfo[i + 1].maxSize) * lineGapFactor;
        lineGaps.push(lg);
        blockH += lg;
      }
    }

    var topY = centerY - blockH / 2;
    if (typeof opts.safeTop === "number" && topY < opts.safeTop) topY = opts.safeTop;
    if (typeof opts.safeBottom === "number" && topY + blockH > opts.safeBottom) {
      topY = Math.max(typeof opts.safeTop === "number" ? opts.safeTop : topY, opts.safeBottom - blockH);
    }

    // ── 6) posicionamento final ───────────────────────────────────────────────
    var placements = [], cursorY = topY;
    for (i = 0; i < rows.length; i++) {
      var info = rowInfo[i];
      var baselineY = cursorY + info.asc;
      var startX = rtl ? (centerX + info.width / 2) : (centerX - info.width / 2);
      var cx = startX;
      for (j = 0; j < rows[i].length; j++) {
        var mt = metrics[rows[i][j]];
        var wCenter = rtl ? (cx - mt.adv / 2) : (cx + mt.adv / 2);
        // Ancora: X no centro da tinta (centraliza), Y na referencia (baselines alinhadas)
        var anchorX = mt.ink.left + mt.ink.width / 2;
        var anchorY = mt.ref.top + mt.ref.height / 2;
        placements.push({
          item: mt.item, text: mt.text, size: mt.size,
          row: i, col: j,
          x: wCenter, y: baselineY + anchorY,
          baselineY: baselineY,
          anchor: [anchorX, anchorY],
          ink: mt.ink, ref: mt.ref, adv: mt.adv,
          left:   wCenter - mt.ink.width / 2,
          right:  wCenter + mt.ink.width / 2,
          top:    baselineY + mt.ink.top,
          bottom: baselineY + mt.ink.top + mt.ink.height
        });
        if (j < rows[i].length - 1) {
          var gg = mt.adv + gapAt(rows[i][j], rows[i][j + 1]);
          cx += rtl ? -gg : gg;
        }
      }
      cursorY += info.asc + info.desc + (i < lineGaps.length ? lineGaps[i] : 0);
    }

    return { rows: rows, rowInfo: rowInfo, placements: placements, height: blockH, top: topY };
  };

  // Aplica um layout calculado nas camadas reais.
  // styleProp (opcional): propriedade "Source Text" do template. Quando passada,
  // o estilo COMPLETO (fonte, cor, stroke) e reaplicado - o que garante que a
  // fonte usada na medicao e exatamente a fonte aplicada na camada.
  // Remove os keyframes de animacao de uma camada.
  //
  // POR QUE ISTO PRECISA EXISTIR
  // ────────────────────────────
  // O corretor REAPROVEITA camadas: a camada de uma palavra apagada passa a
  // ser outra palavra, e quando faltam camadas ele DUPLICA uma existente. A
  // copia vem com TUDO da original — inclusive os keyframes de Escala e
  // Opacidade que os modos de animacao (bounce, pop, fade, typewriter)
  // deixaram, gravados nos TEMPOS DA PALAVRA ANTIGA.
  //
  // O resultado e uma camada que ignora o valor que o layout acabou de
  // escrever, porque propriedade com keyframe nao obedece setValue: a palavra
  // aparece fora do lugar, no tamanho errado, ou invisivel (opacidade 0 no
  // proprio in-point). Era uma das causas de "varias camadas em locais
  // errados" depois de corrigir uma legenda.
  //
  // A Posicao ja era limpa dentro do applyPlacements; Escala e Opacidade nao
  // eram, e sao justamente as que os modos de animacao mais usam.
  var clearLayerAnimation = function (lyr) {
    if (!lyr) return;
    var nomes = ["Position", "Scale", "Opacity", "Rotation", "Anchor Point"];
    for (var i = 0; i < nomes.length; i++) {
      try {
        var pr = lyr.property("Transform").property(nomes[i]);
        if (pr && pr.numKeys > 0) { while (pr.numKeys > 0) pr.removeKey(1); }
      } catch (e) {}
    }
  };

  // Refaz a animacao de entrada de um grupo depois de uma correcao.
  //
  // Limpar os keyframes herdados (clearLayerAnimation) conserta a palavra que
  // aparecia no lugar/tamanho errado, mas sozinho isso deixaria a frase
  // corrigida SEM animacao enquanto o resto do video continua animado — trocar
  // um defeito visivel por outro. Aqui os keyframes voltam, agora com o tempo
  // NOVO de cada palavra.
  var reapplyGroupAnimation = function (arr, s, fd) {
    if (!s || !s.animationMode || s.animationMode === "none") return;
    for (var i = 0; i < arr.length; i++) {
      var lyr = arr[i].layer;
      if (!lyr) continue;
      try {
        applyAnimationKeyframes(lyr, lyr.inPoint, lyr.outPoint, s.animationMode, fd);
      } catch (e) {}
    }
  };

  var applyPlacements = function (placements, styleProp, s) {
    for (var i = 0; i < placements.length; i++) {
      var p = placements[i], lyr = p.item.layer;
      if (!lyr) continue;
      try {
        var prop = lyr.property("Source Text");
        if (styleProp) {
          // O VISUAL DA PALAVRA TEM QUE SER REPOSTO AQUI TAMBEM.
          //
          // Este passo roda DEPOIS de o layoutGroup ja ter pintado cada
          // palavra (destaque, negrito, italico). Escrever aqui o documento
          // cru do template — que nao tem destaque nenhum — apagava tudo de
          // volta, e o destaque sumia exatamente quando a legenda era
          // reajustada ou corrigida. Passando a palavra, a pintura e a mesma
          // nos dois pontos.
          var sd = styleProp.value;
          sd.text = p.text;
          if (s) applyWordVisualToDoc(sd, p.item.word, s, p.size);
          else sd.fontSize = p.size;
          prop.setValue(sd);
        } else {
          var d = prop.value;
          if (d.text !== p.text || Math.abs(d.fontSize - p.size) > 0.01) {
            d.text = p.text;
            d.fontSize = p.size;
            prop.setValue(d);
          }
        }
      } catch (e) {}
      try { lyr.property("Transform").property("Anchor Point").setValue([p.anchor[0], p.anchor[1]]); } catch (e) {}
      try {
        var pp = lyr.property("Transform").property("Position");
        if (pp.numKeys > 0) { while (pp.numKeys > 0) pp.removeKey(1); }
        if (pp.dimensionsSeparated) pp.setValue([p.x, p.y, pp.value[2] || 0]);
        else pp.setValue([p.x, p.y]);
      } catch (e) {}
    }
  };

  // ════════════════════════════════════════════════════════════════════════════
  // VARREDURA ANTI-COLISAO (rede de seguranca)
  //
  // Depois de posicionar, remede as camadas REAIS na tela e garante o gap
  // minimo entre vizinhas. Se algo ainda estiver encostando (fonte exotica,
  // ligaduras, stroke grosso), empurra e recentraliza a linha.
  // Devolve quantas colisoes foram corrigidas.
  // ════════════════════════════════════════════════════════════════════════════
  // atTime: instante em que a caixa deve ser medida. Importante porque as
  // palavras em cascata tem keyframes HOLD de Position — elas MUDAM de lugar
  // conforme o bloco cresce. Ler .value devolve um valor unico que nao vale
  // durante a janela visivel da camada, e comparar caixas assim gerava
  // sobreposicao FANTASMA (camadas acusadas de colidir em posicoes que elas
  // nunca ocuparam ao mesmo tempo). Com keyframes e obrigatorio valueAtTime.
  var realBoxOf = function (lyr, fd, atTime) {
    var t = (typeof atTime === "number" && atTime >= 0) ? atTime : measureTimeFor(lyr, fd);
    var box = measureLayerBox(lyr, t);
    if (!box) return null;
    var pos, anc;
    try {
      var pProp = lyr.property("Transform").property("Position");
      var aProp = lyr.property("Transform").property("Anchor Point");
      pos = pProp.numKeys > 0 ? pProp.valueAtTime(t, false) : pProp.value;
      anc = aProp.numKeys > 0 ? aProp.valueAtTime(t, false) : aProp.value;
    } catch (e) { return null; }
    return {
      left:   pos[0] + box.left - anc[0],
      right:  pos[0] + box.left - anc[0] + box.width,
      top:    pos[1] + box.top - anc[1],
      bottom: pos[1] + box.top - anc[1] + box.height,
      width:  box.width,
      height: box.height,
      pos: pos
    };
  };

  // ════════════════════════════════════════════════════════════════════════════
  // VERIFICADOR DE TIMING E SOBREPOSICAO
  //
  // Roda por cima das camadas de legenda JA GERADAS numa comp (nao durante a
  // geracao) e reporta dois tipos de problema:
  //
  //   1) DESSINCRONIA: o inPoint/outPoint REAL da camada nao bate com o
  //      timing que foi gravado no .comment dela no momento da geracao. Isso
  //      acontece se alguem editou a camada manualmente depois (arrastou no
  //      timeline), ou aponta um bug de verdade no pipeline de timing.
  //
  //   2) SOBREPOSICAO: duas camadas de legenda ficam visiveis ao mesmo tempo
  //      E ocupam a MESMA area da tela -- uma literalmente cobre/sobrescreve
  //      a outra visualmente. O motor de layout (enforceRowSpacing etc.)
  //      existe justamente pra nunca deixar isso acontecer; se acontecer, e
  //      sinal de bug (ou edicao manual que desalinhou as coisas).
  //
  // auditSubtitleLayers() recebe uma LISTA JA COLETADA de camadas (nao itera
  // a comp.numLayers/comp.layer(i) diretamente) de proposito: fica pura e
  // facil de testar fora do After Effects. Quem chama de dentro do AE faz a
  // coleta (via isSubtitleLayer) e passa a lista pronta.
  // ════════════════════════════════════════════════════════════════════════════
  var TIMING_TOLERANCE_SEC = 0.01; // ~ meio frame em 60fps, folga pra erro de ponto flutuante

  // ════════════════════════════════════════════════════════════════════════════
  // REFINO DE TIMING DA FALA
  //
  // Roda como ETAPA da geracao, sobre os timestamps crus que o Whisper devolve
  // e ANTES de montar qualquer camada. Corrige, em ordem:
  //
  //   1) Itens invalidos (sem start, ou end <= start) — recebem uma duracao
  //      minima em vez de serem descartados silenciosamente.
  //   2) Ordem: o alinhamento pode devolver uma palavra com start menor que o
  //      end da anterior (sobreposicao temporal). Como as camadas de uma mesma
  //      frase aparecem juntas na tela, isso fazia duas palavras "brigarem"
  //      pelo mesmo instante. Aqui a anterior e encurtada pra ceder o lugar.
  //   3) Micro-buracos: um silencio de 1-2 frames entre duas palavras vira
  //      piscada na tela. Se o buraco for menor que maxGapToClose, a palavra
  //      anterior estica ate encostar na proxima.
  //   4) Duracao minima legivel: palavra curta demais (ex: 0.04s de "e") fica
  //      ilegivel. Estica ate minDur, mas NUNCA invade o start da proxima —
  //      legibilidade nao pode custar sincronia.
  //
  // Recebe/devolve uma lista simples de {start, end} (mais o que vier junto,
  // preservado), entao serve tanto pra palavras quanto pra frases, e e
  // testavel sem o After Effects.
  // ════════════════════════════════════════════════════════════════════════════
  var refineSpeechTiming = function (items, opts) {
    if (!items || items.length === 0) return { items: items || [], adjusted: 0 };
    opts = opts || {};
    var minDur         = typeof opts.minDur === "number" ? opts.minDur : 0.10;
    var maxGapToClose  = typeof opts.maxGapToClose === "number" ? opts.maxGapToClose : 0.12;
    var adjusted = 0;

    var out = [], i;
    for (i = 0; i < items.length; i++) {
      var it = items[i];
      var s = parseFloat(it.start), e = parseFloat(it.end);
      if (isNaN(s)) continue;              // sem inicio nao da pra posicionar no tempo
      if (isNaN(e) || e <= s) { e = s + minDur; adjusted++; }
      out.push({ src: it, start: s, end: e });
    }
    if (out.length === 0) return { items: [], adjusted: adjusted };

    out.sort(function (a, b) { return a.start - b.start; });

    for (i = 0; i < out.length - 1; i++) {
      var cur = out[i], nxt = out[i + 1];

      // (2) sobreposicao temporal: encurta a atual ate o inicio da proxima
      if (cur.end > nxt.start) {
        cur.end = Math.max(cur.start + 0.01, nxt.start);
        adjusted++;
      }

      // (3) micro-buraco: estica a atual ate encostar na proxima
      var gap = nxt.start - cur.end;
      if (gap > 0 && gap <= maxGapToClose) {
        cur.end = nxt.start;
        adjusted++;
      }

      // (4) duracao minima, sem invadir a proxima
      if (cur.end - cur.start < minDur) {
        var wanted = cur.start + minDur;
        var capped = Math.min(wanted, nxt.start);
        if (capped > cur.end) { cur.end = capped; adjusted++; }
      }
    }

    // Ultimo item: nao tem "proxima" pra respeitar, so a duracao minima.
    var last = out[out.length - 1];
    if (last.end - last.start < minDur) { last.end = last.start + minDur; adjusted++; }

    var result = [];
    for (i = 0; i < out.length; i++) {
      var o = out[i], copy = {}, k;
      for (k in o.src) if (o.src.hasOwnProperty(k)) copy[k] = o.src[k];
      copy.start = o.start;
      copy.end   = o.end;
      result.push(copy);
    }
    return { items: result, adjusted: adjusted };
  };

  // Quando o BLOCO da frase i sai de cena: no inicio da proxima frase (assim
  // nao fica buraco entre uma legenda e outra) ou, na ultima, no fim dela
  // mesma. Todas as palavras da frase compartilham esse outPoint — e o que
  // faz o bloco existir em vez de uma palavra por vez.
  var blockOutFor = function (segments, i, off, tailHold) {
    off = off || 0;
    if (!segments || i < 0 || i >= segments.length) return 0;

    var segEnd = parseFloat(segments[i].end);
    var fimFala = isNaN(segEnd) ? 0 : Math.max(0, segEnd - off);

    // ── TETO DE PERMANENCIA (o bug da "legenda parada numa palavra so") ─────
    //
    // Antes, o bloco saia de cena exatamente quando a proxima FRASE comecava,
    // sem limite nenhum. Isso e certo quando as frases se emendam, e virava
    // defeito grave assim que havia silencio: numa pausa de 15s (respiro,
    // trilha, corte), a ultima legenda ficava 15 SEGUNDOS parada na tela. Se
    // essa frase tivesse uma palavra so, era uma palavra sozinha parada 15s —
    // exatamente o sintoma relatado.
    //
    // O mesmo acontecia quando o alinhamento perdia o tempo de algumas
    // palavras: elas eram descartadas, e a palavra anterior esticava por cima
    // do buraco inteiro.
    //
    // Agora a legenda segura um pouco DEPOIS da fala (pra dar tempo de ler o
    // fim da frase) e sai. Silencio de verdade fica com a tela limpa, que e o
    // que um silencio deve ter.
    var teto = (typeof tailHold === "number" && tailHold >= 0) ? tailHold : DEFAULT_TAIL_HOLD;
    var limite = fimFala + teto;

    if (i + 1 < segments.length) {
      var nextStart = parseFloat(segments[i + 1].start);
      if (!isNaN(nextStart)) {
        var proxima = Math.max(0, nextStart - off);
        // Emendou? vai ate a proxima (sem buraco). Tem silencio? sai antes.
        return proxima <= limite ? proxima : limite;
      }
    }
    return limite;
  };

  // Aplica o refino nos segmentos que vieram do servidor: nos words[] de cada
  // segmento (timing por palavra) e tambem na lista de segmentos em si
  // (timing por frase). Muta e devolve o proprio array, alem do total de
  // ajustes, que vira log da fila.
  var refineSegmentsTiming = function (segments, opts) {
    var total = 0;
    if (!segments || segments.length === 0) return { segments: segments || [], adjusted: 0 };
    for (var i = 0; i < segments.length; i++) {
      var seg = segments[i];
      if (seg && seg.words && seg.words.length > 0) {
        var rw = refineSpeechTiming(seg.words, opts);
        seg.words = rw.items;
        total += rw.adjusted;
      }
    }
    var rs = refineSpeechTiming(segments, opts);
    total += rs.adjusted;
    return { segments: rs.items, adjusted: total };
  };

  var auditSubtitleLayers = function (layers, fd) {
    var report = { checked: 0, desyncs: [], overlaps: [] };
    if (!layers || layers.length === 0) return report;
    fd = fd > 0 ? fd : (1 / 30);

    var items = [];
    for (var k = 0; k < layers.length; k++) {
      var lyr = layers[k];
      if (!lyr) continue;
      var meta = null;
      try { meta = readWordMeta(lyr); } catch (e) { meta = null; }
      var entry = { layer: lyr, name: lyr.name, inP: lyr.inPoint, outP: lyr.outPoint, meta: meta };
      items.push(entry);
      report.checked++;

      if (meta) {
        var expS = meta.s, expE = (typeof meta.e === "number") ? meta.e : null;
        var badIn  = Math.abs(entry.inP - expS) > TIMING_TOLERANCE_SEC;
        var badOut = expE !== null && Math.abs(entry.outP - expE) > TIMING_TOLERANCE_SEC;
        if (badIn || badOut) {
          report.desyncs.push({
            name: entry.name, layer: lyr,
            expectedIn: expS, expectedOut: expE,
            actualIn: entry.inP, actualOut: entry.outP
          });
        }
      }
    }

    // Sobreposicao: varredura em linha (sweep-line). Ordenar por inPoint
    // permite parar assim que o proximo item comeca depois do outPoint do
    // atual -- nenhum item posterior (todos com inPoint ainda maior) pode
    // coexistir com ele. Isso evita comparar TODOS os pares (O(n^2) puro)
    // quando so uma vizinhanca pequena costuma se sobrepor de verdade.
    items.sort(function (a, b) { return a.inP - b.inP; });
    for (var a = 0; a < items.length; a++) {
      for (var b = a + 1; b < items.length; b++) {
        if (items[b].inP >= items[a].outP) break;
        var overlapStart = Math.max(items[a].inP, items[b].inP);
        var overlapEnd = Math.min(items[a].outP, items[b].outP);
        if (overlapEnd - overlapStart < fd * 0.5) continue; // sobreposicao insignificante (< meio frame)

        // Mede as DUAS caixas no MESMO instante, dentro da janela em que
        // ambas estao no ar. Medir cada uma no seu proprio inPoint compararia
        // posicoes de momentos diferentes — com keyframes de Position isso
        // acusa colisao onde nao existe.
        var tProbe = overlapStart + Math.min(fd * 0.5, (overlapEnd - overlapStart) * 0.5);
        var boxA = realBoxOf(items[a].layer, fd, tProbe);
        var boxB = realBoxOf(items[b].layer, fd, tProbe);
        if (!boxA || !boxB) continue;
        var pad = 0.5; // px de folga, evita falso positivo por arredondamento
        var intersects = boxA.left < boxB.right - pad && boxA.right > boxB.left + pad &&
                          boxA.top  < boxB.bottom - pad && boxA.bottom > boxB.top + pad;
        if (intersects) {
          // As DUAS camadas vao no relatorio: a correcao e espacial, entao
          // ela precisa do par inteiro pra empurrar um pro lado do outro
          // (nao existe mais "encurtar a de tras").
          // Grupo (frase) de cada camada e se estao na MESMA linha. Empurrar
          // no eixo X so faz sentido entre palavras da mesma linha da mesma
          // frase; entre frases diferentes, colisao e sintoma de timing, e
          // arrastar de lado so jogaria texto pra fora da area segura.
          var gA = items[a].meta && typeof items[a].meta.g !== "undefined" ? items[a].meta.g : null;
          var gB = items[b].meta && typeof items[b].meta.g !== "undefined" ? items[b].meta.g : null;
          var hA = boxA.bottom - boxA.top, hB = boxB.bottom - boxB.top;
          var tolY = Math.max(6, Math.max(hA, hB) * 0.5);
          report.overlaps.push({
            nameA: items[a].name, nameB: items[b].name,
            layerA: items[a].layer, layerB: items[b].layer,
            groupA: gA, groupB: gB,
            sameGroup: gA !== null && gA === gB,
            sameRow: Math.abs((boxA.top + boxA.bottom) / 2 - (boxB.top + boxB.bottom) / 2) <= tolY,
            overlapStart: overlapStart, overlapEnd: overlapEnd,
            atTime: tProbe
          });
        }
      }
    }
    return report;
  };

  // Corrige as dessincronias: restaura inPoint/outPoint da camada a partir do
  // que foi gravado no .comment na geracao.
  var fixTimingDesyncs = function (report, compDuration) {
    var fixed = 0;
    if (!report || !report.desyncs) return fixed;
    for (var i = 0; i < report.desyncs.length; i++) {
      var d = report.desyncs[i];
      if (!d.layer || typeof d.expectedIn !== "number") continue;
      var outVal = (typeof d.expectedOut === "number") ? d.expectedOut : (d.expectedIn + 0.04);
      setLayerTiming(d.layer, d.expectedIn, outVal, compDuration);
      fixed++;
    }
    return fixed;
  };

  // Agrupa os pares sobrepostos em CLUSTERES (A-B e B-C viram {A,B,C}), pra
  // separar todo mundo de uma vez em vez de resolver par a par e reintroduzir
  // colisao no passo seguinte. Uniao simples por varredura: basta juntar o
  // cluster de A com o de B a cada par.
  var clusterOverlaps = function (overlaps) {
    var clusters = [], i, j;
    for (i = 0; i < overlaps.length; i++) {
      var o = overlaps[i];
      if (!o.layerA || !o.layerB) continue;
      var ca = -1, cb = -1;
      for (j = 0; j < clusters.length; j++) {
        if (indexOfLayer(clusters[j], o.layerA) > -1) ca = j;
        if (indexOfLayer(clusters[j], o.layerB) > -1) cb = j;
      }
      if (ca === -1 && cb === -1) clusters.push([o.layerA, o.layerB]);
      else if (ca > -1 && cb === -1) clusters[ca].push(o.layerB);
      else if (cb > -1 && ca === -1) clusters[cb].push(o.layerA);
      else if (ca !== cb) {
        clusters[ca] = clusters[ca].concat(clusters[cb]);
        clusters.splice(cb, 1);
      }
    }
    return clusters;
  };

  var indexOfLayer = function (arr, lyr) {
    for (var i = 0; i < arr.length; i++) if (arr[i] === lyr) return i;
    return -1;
  };

  // Resolve colisao no ESPACO, nunca no TEMPO.
  //
  // A versao anterior encurtava a camada que comecava antes ate o inicio da
  // outra. Isso destruia o comportamento de BLOCO: as palavras de uma mesma
  // frase existem juntas de proposito (a frase vai se formando na tela), e
  // encurtar cada uma no nascimento da seguinte fazia a palavra anterior
  // simplesmente APAGAR — sobrava uma palavra por vez, nunca o bloco. Duracao
  // e conteudo definido pela FALA; quem resolve colisao visual e o
  // espacamento, entao aqui so empurramos no eixo X e recentralizamos,
  // reusando o mesmo motor de espacamento do layout (enforceRowSpacing).
  var fixOverlapsBySpacing = function (comp, report, opts) {
    var result = { fixed: 0, unresolved: 0 };
    if (!report || !report.overlaps || report.overlaps.length === 0) return result;
    // So espaca colisao entre palavras da MESMA frase e da MESMA linha.
    // Duas frases diferentes colidindo e problema de TEMPO (uma devia ter
    // saido antes da outra entrar) — empurrar de lado nao conserta e ainda
    // arrasta o texto pra fora da margem de seguranca. Esses casos viram log.
    var spaceable = [], i;
    for (i = 0; i < report.overlaps.length; i++) {
      var ov = report.overlaps[i];
      if (ov.sameGroup && ov.sameRow) spaceable.push(ov);
      else result.unresolved++;
    }
    if (spaceable.length === 0) return result;

    var clusters = clusterOverlaps(spaceable);
    if (clusters.length === 0) {
      result.unresolved += spaceable.length;
      return result;
    }
    var fd = comp.frameDuration > 0 ? comp.frameDuration : 1 / 30;
    for (var c = 0; c < clusters.length; c++) {
      // Ordena da esquerda pra direita: enforceRowSpacing assume a ordem
      // visual da linha pra saber quem empurra quem.
      var row = clusters[c];
      row.sort(function (x, y) {
        var bx = realBoxOf(x, fd), by = realBoxOf(y, fd);
        if (!bx || !by) return 0;
        return bx.left - by.left;
      });
      try { result.fixed += enforceRowSpacing(comp, [row], opts); }
      catch (e) { result.unresolved++; }
    }
    return result;
  };

  // Orquestra a ETAPA AUTOMATICA que roda ao fim da montagem de cada comp:
  // audita, corrige o que da pra corrigir sozinho e devolve um resumo em
  // texto pro log da fila. Sem popup, sem pergunta (escolha do usuario).
  var autoFixCompTiming = function (comp, settings) {
    try {
      var fd = comp.frameDuration > 0 ? comp.frameDuration : 1 / 30;
      var layers = [];
      for (var i = 1; i <= comp.numLayers; i++) {
        var l = comp.layer(i);
        if (isSubtitleLayer(l)) layers.push(l);
      }
      if (layers.length === 0) return null;

      var report = auditSubtitleLayers(layers, fd);
      if (report.desyncs.length === 0 && report.overlaps.length === 0) return null;

      // Dessincronia = a camada saiu do lugar no TEMPO em relacao ao que foi
      // gravado na geracao; restaurar e seguro (nao muda o desenho da cena).
      var nDesync = fixTimingDesyncs(report, comp.duration);

      // Colisao visual = resolvida no ESPACO. Nunca encurtamos camada: a
      // duracao pertence a fala, e cortar quebraria o bloco da frase.
      var s = settings || settingsFromUI();
      var ov = fixOverlapsBySpacing(comp, report, layoutOptsFor(comp, s));

      var parts = [];
      if (nDesync > 0)       parts.push(nDesync + " timing(s) restaurado(s)");
      if (ov.fixed > 0)      parts.push(ov.fixed + " espacamento(s) corrigido(s)");
      if (ov.unresolved > 0) parts.push(ov.unresolved + " sobreposicao(oes) exigem revisao manual");
      return parts.length > 0 ? parts.join(", ") : null;
    } catch (e) { return null; }
  };

  var shiftLayerX = function (lyr, dx) {
    if (!dx) return;
    try {
      var pp = lyr.property("Transform").property("Position");
      var v = pp.value;
      if (pp.numKeys > 0) {
        for (var k = 1; k <= pp.numKeys; k++) {
          var kv = pp.keyValue(k);
          kv[0] += dx;
          pp.setValueAtKey(k, kv);
        }
      } else if (pp.dimensionsSeparated) {
        pp.setValue([v[0] + dx, v[1], v[2] || 0]);
      } else {
        pp.setValue([v[0] + dx, v[1]]);
      }
    } catch (e) {}
  };

  // rowsOfLayers: [[layer, layer, ...], ...] ja na ordem de leitura
  var enforceRowSpacing = function (comp, rowsOfLayers, opts) {
    var fd = comp.frameDuration > 0 ? comp.frameDuration : 1 / 30;
    var rtl = !!opts.rtl;
    var centerX = typeof opts.centerX === "number" ? opts.centerX : comp.width / 2;
    var maxWidth = opts.maxWidth || 0;
    var fixed = 0, r, i;

    for (r = 0; r < rowsOfLayers.length; r++) {
      var row = rowsOfLayers[r];
      if (!row || row.length === 0) continue;

      var boxes = [], gaps = [];
      for (i = 0; i < row.length; i++) {
        var b = realBoxOf(row[i], fd);
        if (!b) { boxes = null; break; }
        boxes.push(b);
      }
      if (!boxes) continue;

      for (i = 0; i < row.length - 1; i++) {
        var s1 = 0, s2 = 0;
        try { s1 = row[i].property("Source Text").value.fontSize; } catch (e) {}
        try { s2 = row[i + 1].property("Source Text").value.fontSize; } catch (e) {}
        var sz = Math.max(s1, s2, 1);
        var g = (opts.spaceWidthFn ? opts.spaceWidthFn(sz) : sz * 0.28) * (opts.gapMult || 1);
        var minG = sz * (opts.minGapFactor || DEFAULT_MIN_GAP_FACTOR);
        if (g < minG) g = minG;
        gaps.push(g + (opts.strokePad || 0) * 2);
      }

      // 1) empurra o que estiver colidindo
      var shifts = [];
      for (i = 0; i < row.length; i++) shifts.push(0);
      if (!rtl) {
        for (i = 1; i < row.length; i++) {
          var prevRight = boxes[i - 1].right + shifts[i - 1];
          var need = prevRight + gaps[i - 1] - (boxes[i].left + shifts[i]);
          if (need > 0.5) { for (var j = i; j < row.length; j++) shifts[j] += need; fixed++; }
        }
      } else {
        for (i = 1; i < row.length; i++) {
          var prevLeft = boxes[i - 1].left + shifts[i - 1];
          var need2 = (boxes[i].right + shifts[i]) - (prevLeft - gaps[i - 1]);
          if (need2 > 0.5) { for (var j2 = i; j2 < row.length; j2++) shifts[j2] -= need2; fixed++; }
        }
      }

      // 2) recentraliza a linha inteira
      var minL = 1e9, maxR = -1e9;
      for (i = 0; i < row.length; i++) {
        var L = boxes[i].left + shifts[i], R = boxes[i].right + shifts[i];
        if (L < minL) minL = L;
        if (R > maxR) maxR = R;
      }
      var delta = centerX - (minL + maxR) / 2;

      // 3) se ainda vaza da area segura, encosta na borda em vez de estourar.
      //    So faz sentido quando a linha CABE: se ela e mais larga que a area
      //    (fonte grande demais), o melhor e deixar centralizada, com o
      //    transbordo simetrico dos dois lados.
      if (maxWidth > 0 && (maxR - minL) <= maxWidth) {
        var half = maxWidth / 2;
        if ((maxR + delta) > centerX + half) delta = centerX + half - maxR;
        if ((minL + delta) < centerX - half) delta = centerX - half - minL;
      }

      for (i = 0; i < row.length; i++) shiftLayerX(row[i], shifts[i] + delta);
    }
    return fixed;
  };

  // ════════════════════════════════════════════════════════════════════════════
  // TIMING SEGURO
  // No AE, definir inPoint acima do outPoint atual (ou vice-versa) falha ou
  // embaralha os tempos. Sempre abrimos a camada primeiro e so depois apertamos.
  // ════════════════════════════════════════════════════════════════════════════
  var setLayerTiming = function (lyr, inP, outP, compDuration) {
    if (!lyr) return;
    if (!(inP >= 0)) inP = 0;
    if (!(outP > inP)) outP = inP + 0.04;
    try {
      var maxT = compDuration > 0 ? compDuration : Math.max(outP, lyr.outPoint) + 1;
      if (outP > maxT) outP = maxT;
      if (inP >= maxT) inP = Math.max(0, maxT - 0.04);
      // 1) abre a camada ao maximo para nunca cruzar in/out
      try { lyr.inPoint = 0; } catch (e) {}
      try { lyr.outPoint = maxT; } catch (e) {}
      // 2) agora aperta na ordem correta
      lyr.inPoint = inP;
      lyr.outPoint = outP;
    } catch (e) {}
  };

  // ════════════════════════════════════════════════════════════════════════════
  // DETECCAO DE LINHAS EM CAMADAS JA EXISTENTES
  //
  // BUG CORRIGIDO: agrupar apenas por Y juntava blocos de tempo DIFERENTES que
  // ocupam a mesma altura na tela. A ferramenta entao tratava 9 palavras de 3
  // blocos como uma unica linha e as espalhava horizontalmente - por isso as
  // palavras saiam da tela, ficavam com espacos enormes e se sobrepunham.
  //
  // Definicao correta de "linha": palavras que COEXISTEM no tempo E estao na
  // mesma altura. Primeiro agrupamos por sobreposicao temporal (cluster), so
  // depois por Y dentro do cluster.
  // ════════════════════════════════════════════════════════════════════════════
  var detectClusters = function (words, rtl) {
    var i, c, q;
    var ws = [];
    for (i = 0; i < words.length; i++) {
      var w = words[i], lyr = w.layer;
      if (!lyr) continue;
      var pos, size = DEFAULT_TEXT_FONT_SIZE, txt = "";
      try { pos = lyr.property("Transform").property("Position").value; } catch (e) { continue; }
      try { size = lyr.property("Source Text").value.fontSize; } catch (e) {}
      try { txt = normalizeSpaces(lyr.property("Source Text").value.text); } catch (e) {}
      var st = (typeof w.start === "number") ? w.start : lyr.inPoint;
      var en = (typeof w.end === "number") ? w.end : lyr.outPoint;
      if (!(en > st)) en = st + 0.04;
      ws.push({ layer: lyr, text: txt, start: st, end: en, x: pos[0], y: pos[1], size: size, word: w });
    }
    if (ws.length === 0) return [];

    ws.sort(function (a, b) { return a.start === b.start ? a.x - b.x : a.start - b.start; });

    // 1) clusters por sobreposicao temporal
    var clusters = [], cur = null;
    for (i = 0; i < ws.length; i++) {
      if (!cur || ws[i].start >= cur.maxEnd - 0.004) {
        cur = { maxEnd: ws[i].end, items: [ws[i]] };
        clusters.push(cur);
      } else {
        cur.items.push(ws[i]);
        if (ws[i].end > cur.maxEnd) cur.maxEnd = ws[i].end;
      }
    }

    // 2) dentro de cada cluster, separa por altura (varredura com tolerancia,
    //    nao arredondamento - Smart Weight faz o Y variar alguns px na mesma linha)
    var out = [];
    for (c = 0; c < clusters.length; c++) {
      var items = clusters[c].items.slice(0);
      var maxSize = 0;
      for (i = 0; i < items.length; i++) if (items[i].size > maxSize) maxSize = items[i].size;
      var tol = Math.max(6, maxSize * 0.5);
      items.sort(function (a, b) { return a.y - b.y; });
      var rows = [], row = [items[0]];
      for (i = 1; i < items.length; i++) {
        if (items[i].y - row[row.length - 1].y > tol) { rows.push(row); row = [items[i]]; }
        else row.push(items[i]);
      }
      rows.push(row);
      for (q = 0; q < rows.length; q++) {
        rows[q].sort(function (a, b) { return rtl ? (b.x - a.x) : (a.x - b.x); });
      }
      out.push({ rows: rows, start: clusters[c].items[0].start, end: clusters[c].maxEnd });
    }
    return out;
  };

  // ── TEXT UTILITIES ───────────────────────────────────────────────────────────
  var normalizeSpaces = function (t) { return String(t === undefined || t === null ? "" : t).replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim(); };

  var splitWords = function (t) {
    var n = normalizeSpaces(t);
    if (n === "") return [];
    return n.split(" ");
  };

  var wrapTextToScreen = function (text, maxWidth, measureFn, maxWordsCap, maxLines) {
    if (!text) return "";
    var norm = normalizeSpaces(text);
    if (norm === "") return "";
    var words = norm.split(" "), lines = [], line = "", lw = 0;
    for (var i = 0; i < words.length; i++) {
      var w = words[i]; if (w === "") continue;
      var cand = line === "" ? w : line + " " + w;
      var hasWCap = maxWordsCap && maxWordsCap > 0;
      var atLCap  = !hasWCap && maxLines && maxLines > 0 && lines.length >= maxLines - 1;
      var tooWide = maxWidth > 0 && measureFn && measureFn(cand) > maxWidth;
      var tooMany = hasWCap && lw + 1 > maxWordsCap;
      if (line !== "" && !atLCap && (tooWide || tooMany)) { lines.push(line); line = w; lw = 1; }
      else { line = cand; lw++; }
    }
    if (line !== "") lines.push(line);
    return lines.join("\r");
  };

  var refreshTextLayerState = function (layer) {
    try { if (!layer || !(layer instanceof TextLayer)) return; var was = layer.selected; layer.selected = false; layer.selected = true; layer.selected = was; } catch (e) {}
  };

  // "*palavra*" -> destaque ; "|" -> quebra de linha forcada
  // lineIdx: em que LINHA do texto de correcao o token estava. A caixa de
  // correcao mostra uma frase por linha, entao a linha JA diz a que frase o
  // token pertence. Antes o \n era tratado como espaco comum e essa informacao
  // era jogada fora — o realinhamento entao tinha que adivinhar o grupo pelo
  // vizinho da esquerda, e uma palavra digitada no INICIO de uma frase (ex:
  // "Segundo, misturar acidos...") caia no fim da frase ANTERIOR.
  var parseCorrectedTokens = function (line) {
    var s = String(line), tokens = [], buf = "", impact = false, pendingBreak = false, inStar = false;
    var lineIdx = 0;
    var flush = function () {
      var t = buf.trim();
      buf = "";
      if (t === "") return;
      tokens.push({ text: t, impact: impact, breakBefore: pendingBreak, lineIdx: lineIdx });
      pendingBreak = false;
    };
    for (var k = 0; k < s.length; k++) {
      var ch = s.charAt(k);
      if (ch === "*") { flush(); inStar = !inStar; impact = inStar; continue; }
      if (ch === "|") { flush(); pendingBreak = true; continue; }
      if (ch === "\n") { flush(); lineIdx++; continue; }
      if (ch === " " || ch === "\t" || ch === "\r") { flush(); continue; }
      buf += ch;
    }
    flush();
    return tokens;
  };

  // ── CODIGO REMOVIDO NA v5.1 (corretor de comp inteira) ────────────────────
  //
  // applyCorrection, groupsTouchedByCorrection, correctionSegmentsFor e
  // buildCorrectionText existiam para o corretor de texto corrido, que saiu na
  // v5.0. Ficaram orfas: nada no painel as chamava mais, so a exportacao de
  // testes -- ou seja, 195 linhas que existiam apenas para serem testadas.
  // planSentenceBlocks e parseImpactLine estavam mortas desde antes.
  //
  // O que sobreviveu e o que as duas correcoes compartilhavam de verdade:
  // planCorrection (o alinhamento LCS) e applyBlockEdit (aplicacao por bloco).

  // ── PESO FALADO DE UMA PALAVRA ──────────────────────────────────────────────
  // Quanto tempo uma palavra ocupa na fala, em unidades relativas.
  //
  // Dividir a janela IGUALMENTE entre as palavras inseridas dava resultado
  // obviamente errado: "a" e "composicao" recebiam a mesma duracao, e na tela
  // isso aparece como o artigo parado tempo demais e a palavra longa passando
  // rapido demais pra ler.
  //
  // Contar SILABAS aproxima muito melhor a duracao real da fala do que contar
  // caracteres. A regra usada e a de grupo vocalico: cada bloco de vogais
  // seguidas vale uma silaba ("composicao" -> com-po-si-cao = 4). Nao e um
  // separador silabico correto do portugues (ditongo/hiato exigiriam bem mais
  // regra), mas o que importa aqui e a PROPORCAO entre palavras vizinhas, e
  // pra isso a aproximacao ja resolve.
  var WORD_MIN_WEIGHT = 0.6;   // palavra atona curta ("a", "e") ainda ocupa tempo
  var spokenWeight = function (text) {
    var t = String(text || "").toLowerCase().replace(/[^0-9a-zà-ÿ]/gi, "");
    if (t === "") return WORD_MIN_WEIGHT;
    // Numero falado por extenso ocupa muito mais tempo do que os digitos
    // sugerem ("2024" = "dois mil e vinte e quatro"): ~1.2 silabas por digito.
    var digits = t.replace(/[^0-9]/g, "").length;
    var grupos = t.replace(/[0-9]/g, "").match(/[aeiouàáâãäèéêëìíîïòóôõöùúûü]+/g);
    var silabas = (grupos ? grupos.length : 0) + digits * 1.2;
    // Palavra so de consoantes (sigla: "PDF") — cada letra e lida separada.
    if (silabas === 0) silabas = t.length;
    return Math.max(WORD_MIN_WEIGHT, silabas);
  };

  // Distribui [spanStart, spanEnd] entre os itens, proporcional ao peso falado.
  var distributeByWeight = function (items, spanStart, spanEnd) {
    var i, pesos = [], total = 0;
    for (i = 0; i < items.length; i++) {
      var w = spokenWeight(items[i].text);
      pesos.push(w);
      total += w;
    }
    if (!(total > 0)) total = items.length || 1;
    var out = [], cursor = spanStart, dur = spanEnd - spanStart;
    for (i = 0; i < items.length; i++) {
      var fim = (i === items.length - 1) ? spanEnd : cursor + dur * (pesos[i] / total);
      out.push({ start: cursor, end: fim });
      cursor = fim;
    }
    return out;
  };

  // ── ALINHAMENTO DE TOKENS (LCS) ─────────────────────────────────────────────
  // Usado pelo corretor (texto antigo x texto corrigido) e pelo modo hibrido
  // (palavras da frase x palavras com timing). Devolve pares [idxA, idxB], com
  // -1 onde nao houve correspondencia.
  var normalizeToken = function (t) {
    return String(t).toLowerCase().replace(/[^0-9a-zà-ÿ]/gi, "");
  };

  var alignTokens = function (a, b) {
    var n = a.length, m = b.length, i, j;
    var na = [], nb = [];
    for (i = 0; i < n; i++) na.push(normalizeToken(a[i]));
    for (j = 0; j < m; j++) nb.push(normalizeToken(b[j]));

    // matriz LCS (limite de seguranca para nao travar o AE)
    if (n * m > 400000) {
      var simple = [];
      var lim = Math.min(n, m);
      for (i = 0; i < lim; i++) simple.push([i, i]);
      for (i = lim; i < n; i++) simple.push([i, -1]);
      for (j = lim; j < m; j++) simple.push([-1, j]);
      return simple;
    }

    var dp = [];
    for (i = 0; i <= n; i++) { dp[i] = []; for (j = 0; j <= m; j++) dp[i][j] = 0; }
    for (i = 1; i <= n; i++) {
      for (j = 1; j <= m; j++) {
        if (na[i - 1] !== "" && na[i - 1] === nb[j - 1]) dp[i][j] = dp[i - 1][j - 1] + 1;
        else dp[i][j] = dp[i - 1][j] >= dp[i][j - 1] ? dp[i - 1][j] : dp[i][j - 1];
      }
    }
    var out = [];
    i = n; j = m;
    while (i > 0 && j > 0) {
      if (na[i - 1] !== "" && na[i - 1] === nb[j - 1]) { out.push([i - 1, j - 1]); i--; j--; }
      else if (dp[i - 1][j] >= dp[i][j - 1]) { out.push([i - 1, -1]); i--; }
      else { out.push([-1, j - 1]); j--; }
    }
    while (i > 0) { out.push([i - 1, -1]); i--; }
    while (j > 0) { out.push([-1, j - 1]); j--; }
    out.reverse();
    return out;
  };

  // ── SMART WEIGHT ────────────────────────────────────────────────────────────
  var STOP_WORDS = (function () {
    var sw = {}, list = ["a","o","as","os","um","uma","uns","umas","de","da","do","das","dos","em","na","no","nas","nos","por","para","com","sem","sob","sobre","entre","até","após","ante","e","ou","mas","se","que","porque","como","quando","onde","enquanto","eu","tu","ele","ela","nós","vós","eles","elas","me","te","se","nos","lhe","lhes","mim","ti","meu","minha","meus","minhas","seu","sua","seus","suas","nosso","nossa","nossos","nossas","este","esta","estes","estas","esse","essa","esses","essas","aquele","aquela","aqueles","aquelas","isso","isto","aquilo","já","ainda","também","não","nem","mais","menos","muito","pouco","tão","bem","mal","assim","então","logo","porém","todavia","contudo","é","são","foi","era","eram","ser","estar","ter","haver","há","ao","à","pelo","pela","pelos","pelas","num","numa","nuns","numas","the","a","an","in","on","at","of","to","for","by","from","with","into","onto","upon","about","above","below","under","over","through","and","or","but","so","yet","nor","if","as","than","though","although","i","you","he","she","we","they","it","me","him","her","us","them","my","your","his","its","our","their","this","that","these","those","is","are","was","were","be","been","being","have","has","had","do","does","did","will","would","could","should","may","might","shall","can","must","ought","not","no","nor","never","just","also","very","too","quite","rather","then","when","where","how","what","who","which","why","there","here"];
    for (var i = 0; i < list.length; i++) sw[list[i]] = true;
    return sw;
  }());

  var analyzeWordImportance = function (words) {
    var scores = [];
    for (var i = 0; i < words.length; i++) {
      var raw = String(words[i]).replace(/[^a-zA-ZÀ-ɏ]/g, "").toLowerCase();
      if (raw === "") { scores.push(1.0); continue; }
      if (STOP_WORDS[raw]) scores.push(0.87);
      else if (raw.length >= 6) scores.push(1.13);
      else if (raw.length >= 4) scores.push(1.0);
      else scores.push(0.93);
    }
    return scores;
  };

  // Palavra "de destaque" = ponto principal da frase. A regra e deliberadamente
  // conservadora: melhor destacar de menos do que pintar a frase inteira, que
  // anularia o efeito de destaque.
  //   - numero/percentual/valor SEMPRE destaca (dado concreto e o que prende)
  //   - palavra funcional (artigo, preposicao, pronome...) NUNCA destaca
  //   - resto: so a partir de 5 letras, que na pratica separa a palavra de
  //     conteudo ("emagreceu", "gordurinha") das curtas de ligacao
  var isHighlightWord = function (text) {
    var t = String(text === undefined || text === null ? "" : text);
    if (/[0-9]/.test(t)) return true;                       // "30%", "2x", "R$50"
    var raw = t.replace(/[^a-zA-ZÀ-ɏ]/g, "").toLowerCase();
    if (raw === "") return false;
    if (STOP_WORDS[raw]) return false;
    return raw.length >= 5;
  };

  // Destacar por regra fixa pinta palavra demais: em "eu amo cachorro quente
  // com queijo quente" quatro de sete passariam no filtro, e destaque que
  // acende quase tudo deixa de ser destaque. Entao a elegibilidade
  // (isHighlightWord) so diz quem PODE acender; aqui escolhemos os PONTOS
  // PRINCIPAIS da frase: os melhores pontuados, limitados a uma fracao do
  // total. Numero/valor pontua acima de tudo (dado concreto e o que prende a
  // atencao), depois palavra mais longa, que na pratica e a mais especifica.
  var HIGHLIGHT_MAX_FRAC = 1 / 3;
  // ════════════════════════════════════════════════════════════════════════════
  // ANIMACAO KEYFRAME: aplica diferentes estilos de entrada
  // ════════════════════════════════════════════════════════════════════════════
  var applyAnimationKeyframes = function (lyr, inTime, outTime, mode, fd) {
    if (!lyr || !mode || mode === "none") return;
    fd = fd > 0 ? fd : (1 / 30);
    var animDur = fd * 3; // duracao da animacao: 3 frames

    try {
      var posLayer = lyr.property("Transform").property("Position");
      var opacLayer = lyr.property("Transform").property("Opacity");
      var scalLayer = lyr.property("Transform").property("Scale");

      // Pega a posicao inicial do layer (que foi posicionada pelo layout)
      var initPos = null;
      try { initPos = posLayer.value; } catch (e) {}
      var initOpac = 100, initScale = [100, 100];

      if (!initPos) return; // sem position, nao anima

      // Keyframes: entrada (inTime) -> visible (inTime + animDur) -> saida (outTime)
      // cada modo tem uma animacao diferente de entrada
      switch (mode) {
        case "karaoke":
          // Cor já muda na palavra, opacity só aparece
          opacLayer.setValueAtTime(inTime, 0);
          opacLayer.setValueAtTime(inTime + animDur, 100);
          opacLayer.setValueAtTime(outTime, 100);
          break;

        case "typewriter":
          // Entra do lado esquerdo, desliza pro lugar
          var startX = initPos[0] - 50;
          posLayer.setValueAtTime(inTime, [startX, initPos[1]]);
          posLayer.setValueAtTime(inTime + animDur, initPos);
          posLayer.setValueAtTime(outTime, initPos);
          opacLayer.setValueAtTime(inTime, 0);
          opacLayer.setValueAtTime(inTime + animDur * 0.5, 100);
          break;

        case "bounce":
          // Scale: 0.7 -> 1.1 -> 1.0 (bounce)
          scalLayer.setValueAtTime(inTime, [70, 70]);
          scalLayer.setValueAtTime(inTime + animDur * 0.6, [110, 110]);
          scalLayer.setValueAtTime(inTime + animDur, [100, 100]);
          opacLayer.setValueAtTime(inTime, 100);
          break;

        case "slide":
          // Desliza da esquerda
          posLayer.setValueAtTime(inTime, [initPos[0] - 100, initPos[1]]);
          posLayer.setValueAtTime(inTime + animDur, initPos);
          posLayer.setValueAtTime(outTime, initPos);
          break;

        case "pop":
          // Aparece rápido com scale pop
          scalLayer.setValueAtTime(inTime, [30, 30]);
          scalLayer.setValueAtTime(inTime + animDur * 0.5, [100, 100]);
          opacLayer.setValueAtTime(inTime, 0);
          opacLayer.setValueAtTime(inTime + animDur * 0.4, 100);
          break;

        case "fade":
          // Simplesmente fada in
          opacLayer.setValueAtTime(inTime, 0);
          opacLayer.setValueAtTime(inTime + animDur, 100);
          opacLayer.setValueAtTime(outTime, 100);
          break;
      }
    } catch (e) {}
  };

  var pickHighlightFlags = function (texts, maxFrac) {
    var flags = [], cand = [], i;
    for (i = 0; i < texts.length; i++) flags.push(false);
    if (texts.length === 0) return flags;
    var frac = typeof maxFrac === "number" ? maxFrac : HIGHLIGHT_MAX_FRAC;

    for (i = 0; i < texts.length; i++) {
      if (!isHighlightWord(texts[i])) continue;
      var t = String(texts[i]);
      var raw = t.replace(/[^a-zA-ZÀ-ɏ]/g, "");
      cand.push({ idx: i, score: (/[0-9]/.test(t) ? 100 : 0) + raw.length });
    }
    if (cand.length === 0) return flags;

    // Teto: no minimo 1 (senao frase curta nunca destacaria nada), e nunca
    // mais que 'frac' das palavras da frase.
    var limit = Math.max(1, Math.floor(texts.length * frac));
    if (limit > cand.length) limit = cand.length;

    // Maior score primeiro; empate resolve pela ordem da frase, pra o
    // resultado ser estavel (nao depender da ordem de iteracao).
    cand.sort(function (a, b) { return b.score === a.score ? a.idx - b.idx : b.score - a.score; });
    for (i = 0; i < limit; i++) flags[cand[i].idx] = true;
    return flags;
  };

  // ── ESTILO / TEMPLATE ────────────────────────────────────────────────────────
  var applyStyleToDoc = function (td, s) {
    try { td.font = s.font; } catch (e) {}
    try { td.fontSize = s.fontSize; } catch (e) {}
    try { td.fillColor = s.fillColor; } catch (e) {}
    try { td.justification = ParagraphJustification.CENTER_JUSTIFY; } catch (e) {}
    try {
      if (typeof FontCapsOption !== "undefined") td.fontCapsOption = FontCapsOption.FONT_NORMAL_CAPS;
      else if (typeof td.allCaps !== "undefined") td.allCaps = false;
    } catch (e) {}
    try {
      if (s.strokeWidth > 0) { td.applyStroke = true; td.strokeColor = s.strokeColor; td.strokeWidth = s.strokeWidth; td.strokeOverFill = false; }
      else { td.applyStroke = false; }
    } catch (e) {}
    return td;
  };

  var createStyleTemplate = function (comp, s) {
    var layer = comp.layers.addText("TEMPLATE_BATCH");
    layer.enabled = false;
    try { layer.shy = true; } catch (e) {}
    var prop = layer.property("Source Text");
    var doc  = applyStyleToDoc(prop.value, s);
    prop.setValue(doc);
    return { layer: layer, prop: prop, doc: doc, dispose: function () { try { layer.remove(); } catch (e) {} } };
  };

  var settingsFromUI = function () {
    return {
      font: getFontName(),
      fontSize: getFontSize(),
      fillColor: fillColorControl && fillColorControl.get ? fillColorControl.get() : DEFAULT_TEXT_FILL_COLOR,
      strokeColor: strokeColorControl && strokeColorControl.get ? strokeColorControl.get() : DEFAULT_TEXT_STROKE_COLOR,
      strokeWidth: getStrokeWidth(),
      maxWords: getMaxWords(),
      maxLines: getMaxLines(),
      autoFit: isAutoFitEnabled(),
      safeAreaFrac: getSafeAreaFraction(),
      platform: getPlatform(),
      rtl: forceRtlCheckbox ? forceRtlCheckbox.value : isRtlMode,
      smartWeight: smartWeightCheckbox ? smartWeightCheckbox.value : false,
      highlightOn: highlightCheckbox ? !!highlightCheckbox.value : false,
      highlightColor: highlightColorControl && highlightColorControl.get
        ? highlightColorControl.get() : DEFAULT_HIGHLIGHT_COLOR,
      // v6: a transcricao NAO anima mais. Animar e na aba Animacao (motion
      // por expressao). O modo antigo fica sempre "none".
      animationMode: "none",
      // A lista mostra o NOME ("Amarelo Neon"), mas quem consome
      // (applyWordVisualToDoc) procura pela CHAVE ("neonYellow"). Ler .text
      // fazia o preset de cor nunca ser aplicado. Indice -> chave.
      colorPreset: (colorPresetDropdown && colorPresetDropdown.selection)
        ? (objectKeys(COLOR_PRESETS)[colorPresetDropdown.selection.index] || "default") : "default",
      gapMult: getWordGapMult(),
      lineGapFactor: getLineGapFactor(),
      minGapFactor: getMinGapFactor(),
      zoomRhythm: zoomRhythmCheckbox ? zoomRhythmCheckbox.value : false,
      leadFrames: getLeadFrames(),
      minWordDur: getMinWordDur(),
      maxGapToClose: getMaxGapToClose(),
      tailHold: getTailHold()
    };
  };

  var layoutOptsFor = function (comp, s) {
    var center = getSubtitleCenter(comp, s);
    var rect = getSafeRect(comp, s);
    return {
      maxWidth: s.autoFit ? rect.right - rect.left : 0,
      maxWords: s.maxWords,
      maxLines: s.maxLines,
      rtl: !!s.rtl,
      centerX: center[0],
      centerY: center[1],
      gapMult: typeof s.gapMult === "number" ? s.gapMult : DEFAULT_WORD_GAP_MULT,
      lineGapFactor: typeof s.lineGapFactor === "number" ? s.lineGapFactor : DEFAULT_LINE_GAP_FACT,
      minGapFactor: typeof s.minGapFactor === "number" ? s.minGapFactor : DEFAULT_MIN_GAP_FACTOR,
      strokePad: (s.strokeWidth || 0) * 0.5,
      verifySpacing: true,
      shrinkToFit: true,
      safeTop: rect.top,
      safeBottom: rect.bottom
    };
  };

  // ── META DAS PALAVRAS (guardada no comment da camada) ────────────────────────
  //
  // Alem do tempo (s/e/g/rs/re), a meta guarda agora o ESTILO da palavra:
  //   hl  destaque (cor de realce) — true/false
  //   es  peso tipografico vindo da prosodia: "bold" | "italic" | "bold_italic"
  //   em  intensidade da enfase (0..1)
  //   sc  multiplicador de tamanho da enfase
  //   im  palavra marcada com *asterisco* no corretor
  //
  // POR QUE O ESTILO MORA AQUI, E NAO SO NA CAMADA
  // ──────────────────────────────────────────────
  // Esta e a correcao do bug "ao ajustar as palavras, o destaque some".
  //
  // Antes, o estilo existia unicamente como um efeito colateral da camada: a
  // cor estava no Source Text e mais nada sabia dela. Isso quebrava nos dois
  // sentidos, e os dois aconteciam na mesma correcao:
  //
  //   - camada REAPROVEITADA: o corretor reaproveita a camada de uma palavra
  //     removida pra uma palavra nova. A camada chegava com a cor da palavra
  //     ANTIGA -- destaque aceso numa palavra que nao devia ter, ou apagado
  //     numa que devia.
  //   - camada RE-ESTILIZADA: o layout reaplica o documento do template por
  //     cima pra ajustar tamanho/quebra, e o template nao tem destaque nenhum
  //     -- entao a cor era simplesmente sobrescrita e sumia.
  //
  // Havia um remendo (ler a cor da camada antes e repor depois), mas ele
  // preservava a cor ERRADA no primeiro caso e nao cobria negrito/italico.
  //
  // Guardando o estilo como DADO da palavra, ele deixa de ser algo que se
  // perde: a cada layout a camada e repintada a partir do dado, entao o
  // resultado e sempre o mesmo, nao importa quantas correcoes aconteceram
  // nem qual camada foi parar em qual palavra.
  var writeWordMeta = function (layer, meta) {
    try { layer.comment = JSON.stringify(meta); } catch (e) {}
  };
  var readWordMeta = function (layer) {
    try {
      var c = layer.comment;
      if (!c || c.charAt(0) !== "{") return null;
      var o = JSON.parse(c);
      return (o && typeof o.s === "number") ? o : null;
    } catch (e) { return null; }
  };

  // Copia os campos de estilo de um objeto-palavra pra meta (e vice-versa),
  // num lugar so — assim nao ha como um caminho gravar 'hl' e outro esquecer.
  // Grava E APAGA. Escrever so quando o valor e verdadeiro parece inofensivo,
  // mas a meta as vezes e MESCLADA (o realinhamento le a meta existente e
  // escreve por cima) — nesse caso um 'hl' antigo nunca sairia, e uma palavra
  // que perdeu o destaque voltaria destacada na proxima leitura.
  var styleIntoMeta = function (meta, word) {
    if (!word) return meta;
    if (word.highlight) meta.hl = 1; else delete meta.hl;
    if (word.highlightManual) meta.hm = 1; else delete meta.hm;
    if (word.impact) meta.im = 1; else delete meta.im;
    // TEMPO ESTIMADO, nao medido no audio. Antes isso existia so em memoria,
    // durante a correcao, e sumia ao reabrir o painel -- ou seja, a informacao
    // mais acionavel da revisao ("este tempo e um chute, vale medir") era a
    // unica que nao sobrevivia. Agora fica na camada.
    if (word.estimated) meta.et = 1; else delete meta.et;
    if (word.emphasisStyle) meta.es = word.emphasisStyle; else delete meta.es;
    if (typeof word.emphasis === "number" && word.emphasis > 0) meta.em = Math.round(word.emphasis * 100) / 100;
    else delete meta.em;
    if (typeof word.emphasisScale === "number" && word.emphasisScale !== 1) meta.sc = word.emphasisScale;
    else delete meta.sc;
    return meta;
  };

  var styleFromMeta = function (word, meta) {
    if (!word || !meta) return word;
    word.highlight       = !!meta.hl;
    word.highlightManual = !!meta.hm;
    word.impact          = !!meta.im;
    word.estimated       = !!meta.et;
    word.emphasisStyle   = meta.es || "";
    word.emphasis        = typeof meta.em === "number" ? meta.em : 0;
    word.emphasisScale   = typeof meta.sc === "number" ? meta.sc : 1;
    // COMPS FEITAS ANTES DA v4.9 nao tem NENHUM campo de estilo na meta —
    // porque naquela versao o estilo so existia na aparencia da camada.
    // Tratar essa ausencia como "sem destaque" apagaria, de uma vez e sem
    // aviso, todo destaque de todo projeto antigo no primeiro "Reajustar
    // Layout". Marcamos como DESCONHECIDO e descobrimos pela cor da propria
    // camada (ver migrateLegacyStyle) antes de repintar qualquer coisa.
    // 'et' entra no teste porque so existe a partir da v5.1: se a meta tem
    // 'et', ela foi escrita por uma versao que JA grava estilo, entao a
    // ausencia de destaque e informacao, nao desconhecimento.
    word.styleUnknown = !(meta.hl || meta.hm || meta.es || meta.em || meta.sc || meta.et);
    return word;
  };

  var COLOR_EPS = 0.02;
  var colorsClose = function (a, b) {
    if (!a || !b || a.length < 3 || b.length < 3) return false;
    for (var i = 0; i < 3; i++) if (Math.abs(a[i] - b[i]) > COLOR_EPS) return false;
    return true;
  };

  // Descobre o estilo de uma camada antiga a partir do que esta na tela e
  // grava isso como dado, uma unica vez. Depois disso a camada participa do
  // modelo novo normalmente.
  var migrateLegacyStyle = function (word, s) {
    if (!word || !word.styleUnknown) return word;
    word.styleUnknown = false;
    if (!word.layer || !s) return word;
    var cor = null;
    try { cor = word.layer.property("Source Text").value.fillColor; } catch (e) { cor = null; }
    if (cor && s.highlightColor && colorsClose(cor, s.highlightColor)) {
      word.highlight = true;
      // Marcado como manual porque nao da pra saber se aquela palavra seria
      // escolhida pela regra atual — e apagar um destaque que ja existia no
      // projeto do usuario e pior do que manter um a mais.
      word.highlightManual = true;
    }
    return word;
  };

  // ── PESO TIPOGRAFICO (negrito / italico) ────────────────────────────────────
  //
  // O servidor analisa a PROSODIA de cada palavra (volume, alongamento,
  // altura) e devolve o peso: "bold" pra quem foi dito com forca, "italic" pra
  // entonacao que sobe sem gritar, "bold_italic" pro pico da frase. Aqui esse
  // peso vira tipografia de verdade.
  //
  // Dois caminhos, nessa ordem:
  //   1. FONTE REAL da mesma familia (Poppins-SemiBold -> Poppins-Bold). E o
  //      certo: o desenhista da fonte desenhou aquele peso.
  //   2. faux bold/italic do proprio AE, quando a familia nao tem o estilo
  //      instalado. O AE engorda/inclina o desenho na marra — nao e bonito
  //      como a fonte real, mas e infinitamente melhor que ignorar a enfase.
  var fontStyleCache = {};

  var findStyledFont = function (basePs, wantBold, wantItalic) {
    if (!basePs || (!wantBold && !wantItalic)) return null;
    var chave = basePs + "|" + (wantBold ? "b" : "") + (wantItalic ? "i" : "");
    if (typeof fontStyleCache[chave] !== "undefined") return fontStyleCache[chave];
    fontStyleCache[chave] = null;

    var lista = null;
    try { if (typeof getInstalledFonts === "function") lista = getInstalledFonts(false); } catch (e) { lista = null; }
    if (!lista || lista.length === 0) return null;

    // Familia da fonte base. Se ela nao estiver na lista (nome digitado a
    // mao, fonte de outro sistema), tenta o prefixo antes do hifen — que e a
    // convencao de nome PostScript ("Poppins-SemiBold" -> "Poppins").
    var familia = "", i;
    for (i = 0; i < lista.length; i++) {
      if (lista[i].ps === basePs) { familia = lista[i].family; break; }
    }
    if (familia === "") {
      var traco = basePs.lastIndexOf("-");
      familia = traco > 0 ? basePs.substring(0, traco) : basePs;
    }

    var alvoBold = /bold|black|heavy|extrabold|semibold/i;
    var alvoItal = /italic|oblique/i;
    var melhor = null, melhorNota = -1;
    for (i = 0; i < lista.length; i++) {
      var f = lista[i];
      if (f.family.toLowerCase() !== familia.toLowerCase()) continue;
      var estilo = String(f.style || "");
      var temBold = alvoBold.test(estilo) || alvoBold.test(f.ps);
      var temItal = alvoItal.test(estilo) || alvoItal.test(f.ps);
      if (wantBold && !temBold) continue;
      if (wantItalic && !temItal) continue;
      // Entre varios candidatos, prefere o mais "puro" (Bold Italic ganha de
      // Extra Bold Italic Condensed): nome de estilo mais curto = mais direto.
      var nota = 100 - estilo.length;
      if (!wantBold && temBold) nota -= 50;      // nao queriamos negrito
      if (!wantItalic && temItal) nota -= 50;
      if (nota > melhorNota) { melhor = f.ps; melhorNota = nota; }
    }
    fontStyleCache[chave] = melhor;
    return melhor;
  };

  // Aplica no documento de texto TODO o visual de uma palavra: cor de
  // destaque, peso tipografico e tamanho. Ponto unico — quem cria camada e
  // quem refaz layout chamam o MESMO codigo, entao nao ha como um caminho
  // pintar o destaque e o outro esquecer.
  var applyWordVisualToDoc = function (td, word, s, size) {
    var cor = s.fillColor;
    if (s.colorPreset && s.colorPreset !== "default" && COLOR_PRESETS[s.colorPreset]) {
      cor = COLOR_PRESETS[s.colorPreset].fill;
    }
    if (word && word.highlight) cor = s.highlightColor;
    try { td.fillColor = cor; } catch (e) {}

    var es = (word && word.emphasisStyle) || "";
    var querBold = (es === "bold" || es === "bold_italic");
    var querItal = (es === "italic" || es === "bold_italic");

    // Sempre repoe o estado dos DOIS, inclusive pra "desligado". O documento
    // do template e reaproveitado palavra a palavra, entao deixar de zerar
    // faria a primeira palavra em negrito contaminar todas as seguintes.
    var psFinal = s.font;
    if (querBold || querItal) {
      var real = findStyledFont(s.font, querBold, querItal);
      if (real) psFinal = real;
    }
    try { td.font = psFinal; } catch (e) {}
    try { td.fauxBold = (querBold && psFinal === s.font); } catch (e) {}
    try { td.fauxItalic = (querItal && psFinal === s.font); } catch (e) {}

    if (typeof size === "number" && size > 0) {
      try { td.fontSize = size; } catch (e) {}
    }
    return td;
  };

  // Tamanho final de uma palavra: base x importancia (smart weight) x impacto
  // (*asterisco*) x enfase medida no audio. Uma conta so, usada por todos os
  // caminhos — antes cada um multiplicava os seus fatores e eles divergiam.
  var wordFontSize = function (word, s, importanceMult) {
    var tam = s.fontSize * (typeof importanceMult === "number" ? importanceMult : 1);
    if (word && word.impact) tam *= IMPACT_SCALE;
    if (word && typeof word.emphasisScale === "number" && word.emphasisScale > 0) {
      tam *= word.emphasisScale;
    }
    return tam;
  };

  // Le os campos de estilo que o SERVIDOR mandou junto da palavra
  // (emphasis_style / emphasis / emphasis_scale) para o formato usado aqui.
  var readServerStyle = function (word, raw) {
    if (!raw) return word;
    if (raw.emphasis_style) word.emphasisStyle = String(raw.emphasis_style);
    if (typeof raw.emphasis === "number") word.emphasis = raw.emphasis;
    if (typeof raw.emphasis_scale === "number") word.emphasisScale = raw.emphasis_scale;
    return word;
  };

  var parseLayerKey = function (name) {
    var m = String(name).match(/^([WSC])_(\d+)_(\d+)$/);
    if (!m) return null;
    return { kind: m[1], seg: parseInt(m[2], 10), idx: parseInt(m[3], 10) };
  };

  var isSubtitleLayer = function (l) {
    if (!(l instanceof TextLayer)) return false;
    var n = String(l.name);
    if (n.indexOf("TEMPLATE") > -1 || n.indexOf("__AEW") > -1 || n.indexOf("GUIDE_") === 0) return false;
    return indexOfArray(LAYER_PREFIXES, n.substring(0, 2)) > -1;
  };

  // ════════════════════════════════════════════════════════════════════════════
  // ONDE ESTA A LEGENDA
  // A legenda quase nunca fica solta na comp do video: ela mora numa pre-comp
  // ("Legendas", "LEGENDA", "subtitles"...). Antes era obrigatorio ABRIR essa
  // pre-comp pra qualquer ferramenta enxergar as camadas de texto. Agora, se a
  // comp aberta nao tem legenda propria mas contem uma pre-comp de legenda,
  // trabalhamos direto nela.
  // ════════════════════════════════════════════════════════════════════════════
  var SUBTITLE_COMP_RE = /legenda|legendas|subtitle|subtitles|caption|captions/i;

  var compHasSubtitleLayers = function (comp) {
    if (!comp || !comp.numLayers) return false;
    for (var i = 1; i <= comp.numLayers; i++) {
      var lyr = null;
      try { lyr = comp.layer(i); } catch (e) { continue; }
      if (!lyr) continue;
      var nm = "";
      try { nm = String(lyr.name); } catch (e) {}
      // As camadas geradas pelo painel sao W_/C_/S_ (palavra, cascata, frase).
      if (/^[WCS]_\d+/.test(nm)) return true;
    }
    return false;
  };

  // Devolve a comp onde a legenda realmente esta. Ordem de preferencia:
  //   1) a propria comp aberta, se ja tem camadas de legenda;
  //   2) uma pre-comp filha com camadas de legenda (nome ajuda a escolher,
  //      mas o que vale mesmo e ter as camadas);
  //   3) a comp aberta, sem mudar nada.
  var resolveSubtitleComp = function (comp) {
    if (!comp) return comp;
    if (compHasSubtitleLayers(comp)) return comp;

    var byName = null, byContent = null;
    for (var i = 1; i <= comp.numLayers; i++) {
      var lyr = null, src = null;
      try { lyr = comp.layer(i); src = lyr ? lyr.source : null; } catch (e) { continue; }
      if (!src || !(src instanceof CompItem)) continue;
      if (!compHasSubtitleLayers(src)) continue;
      var nm = "";
      try { nm = String(src.name); } catch (e) {}
      if (SUBTITLE_COMP_RE.test(nm)) { byName = src; break; }
      if (!byContent) byContent = src;
    }
    return byName || byContent || comp;
  };

  // Agrupa as camadas de legenda em "frases" (grupos)
  var collectSubtitleGroups = function (comp, onlySelected) {
    var raw = [], i;
    var src = [];
    if (onlySelected && comp.selectedLayers.length > 0) src = comp.selectedLayers;
    else { for (i = 1; i <= comp.numLayers; i++) src.push(comp.layer(i)); }

    for (i = 0; i < src.length; i++) if (isSubtitleLayer(src[i])) raw.push(src[i]);
    if (raw.length === 0) {
      for (i = 0; i < src.length; i++) {
        var l = src[i];
        if (l instanceof TextLayer && String(l.name).indexOf("TEMPLATE") === -1 && String(l.name).indexOf("__AEW") === -1) raw.push(l);
      }
    }
    if (raw.length === 0) return [];

    raw.sort(function (a, b) { return a.inPoint === b.inPoint ? a.index - b.index : a.inPoint - b.inPoint; });

    var allKeyed = true;
    for (i = 0; i < raw.length; i++) if (!parseLayerKey(raw[i].name)) { allKeyed = false; break; }

    var buckets = [], map = {}, order = [];
    for (i = 0; i < raw.length; i++) {
      var lyr = raw[i], meta = readWordMeta(lyr), key = parseLayerKey(lyr.name);
      var segId;
      if (allKeyed) segId = key.seg;
      else if (meta && typeof meta.g === "number") segId = meta.g;
      else segId = -1;
      var word = {
        layer: lyr,
        text: normalizeSpaces(lyr.property("Source Text").value.text),
        start: meta ? meta.s : lyr.inPoint,
        end:   meta ? meta.e : lyr.outPoint,
        idx:   key ? key.idx : i,
        // Tempos BRUTOS do Whisper (antes da antecipacao). O reencaixe da
        // janela de revisao usa isso pra saber onde a fala realmente esta no
        // audio, em vez de so onde a camada esta na timeline.
        rawStart: meta && typeof meta.rs === "number" ? meta.rs : null,
        rawEnd:   meta && typeof meta.re === "number" ? meta.re : null
      };
      // Estilo vem da meta, nao da aparencia da camada: e o que faz o destaque
      // sobreviver a uma correcao (ver o comentario grande em writeWordMeta).
      styleFromMeta(word, meta || {});
      if (segId === -1) { order.push({ seg: -1, word: word }); continue; }
      if (!map["k" + segId]) { map["k" + segId] = { seg: segId, words: [] }; buckets.push(map["k" + segId]); }
      map["k" + segId].words.push(word);
    }

    // Fallback: sem chaves nos nomes, agrupa por lacuna temporal
    // Camadas sem id de frase (nome fora do padrao, ou comment apagado na
    // coluna Comment da timeline, que e editavel) sao agrupadas pela PAUSA.
    //
    // Antes isto rodava so quando NENHUMA camada tinha id ("buckets.length ===
    // 0"); havendo pelo menos uma identificada, as outras eram descartadas em
    // silencio -- desapareciam da janela de revisao e de todo reajuste de
    // layout, mas continuavam aparecendo no video. O usuario via uma legenda
    // que nenhuma ferramenta do painel conseguia tocar.
    if (order.length > 0) {
      var cur = null, lastEnd = -999, segCounter = 0;
      // Comeca depois do maior id ja usado, pra nao colidir com os existentes.
      for (i = 0; i < buckets.length; i++) if (buckets[i].seg >= segCounter) segCounter = buckets[i].seg + 1;
      for (i = 0; i < order.length; i++) {
        var w = order[i].word;
        if (!cur || (w.start - lastEnd) > 0.45) { cur = { seg: segCounter++, words: [] }; buckets.push(cur); }
        cur.words.push(w);
        lastEnd = w.end;
      }
    }

    for (i = 0; i < buckets.length; i++) {
      buckets[i].words.sort(function (a, b) { return a.start === b.start ? a.idx - b.idx : a.start - b.start; });
    }
    buckets.sort(function (a, b) {
      var as = a.words.length ? a.words[0].start : 0, bs = b.words.length ? b.words[0].start : 0;
      return as - bs;
    });
    return buckets;
  };

  // ════════════════════════════════════════════════════════════════════════════
  // RE-LAYOUT DE UM GRUPO (usado ao gerar, ao corrigir e ao reajustar)
  // ════════════════════════════════════════════════════════════════════════════
  // Copia rasa das opcoes com o tailOut anexado (nao muta o objeto
  // compartilhado do lote, que e reusado por todas as frases).
  var layoutOptsWithTail = function (opts, tailOut) {
    var o = {}, k;
    for (k in opts) if (opts.hasOwnProperty(k)) o[k] = opts[k];
    o.tailOut = tailOut;
    return o;
  };

  var layoutGroup = function (comp, words, meas, s, styleProp, opts) {
    if (!words || words.length === 0) return null;
    var i, j;
    var texts = [];
    for (i = 0; i < words.length; i++) texts.push(words[i].text);
    var scales = s.smartWeight ? analyzeWordImportance(texts) : null;

    var items = [];
    for (i = 0; i < words.length; i++) {
      items.push({
        layer: words[i].layer,
        text: words[i].text,
        size: wordFontSize(words[i], s, scales ? scales[i] : 1),
        word: words[i]
      });
    }

    var baseOpts = opts || layoutOptsFor(comp, s);
    var fd = comp.frameDuration > 0 ? comp.frameDuration : 1 / 30;

    // 0) aplica texto/tamanho ANTES de medir, para medir o que realmente vai
    //    aparecer na tela
    if (styleProp) {
      // O visual e REPINTADO a partir do dado da palavra, nao herdado do que
      // a camada por acaso tinha antes.
      //
      // Antes daqui, este bloco lia a cor da propria camada e repunha depois
      // ("preserva a cor que a camada ja tem"). Isso parecia resolver, mas so
      // funcionava enquanto cada camada continuasse sendo a mesma palavra --
      // e o corretor REAPROVEITA a camada de uma palavra apagada pra uma
      // palavra nova. Nesse caso "preservar a cor da camada" preservava a cor
      // de OUTRA palavra: destaque aceso no lugar errado, apagado no certo. E
      // negrito/italico nao eram preservados de jeito nenhum.
      //
      // Lendo do dado, o resultado independe da historia da camada: a mesma
      // palavra tem sempre o mesmo visual, na 1a montagem e na decima correcao.
      var sd0 = styleProp.value;
      for (i = 0; i < items.length; i++) {
        if (!items[i].layer) continue;
        try {
          // Camada de comp antiga (sem estilo na meta): descobre o estilo pela
          // cor que ela ja tem ANTES de sobrescrever — senao o destaque seria
          // apagado justamente pela operacao que deveria preserva-lo.
          migrateLegacyStyle(items[i].word, s);
          sd0.text = items[i].text;
          applyWordVisualToDoc(sd0, items[i].word, s, items[i].size);
          items[i].layer.property("Source Text").setValue(sd0);
        } catch (e) {}
      }
    }

    // 0.1) MEDICAO REAL: cada camada e medida nela mesma (imune ao cache do
    //      sourceRectAtTime que colava as palavras)
    attachRealMetrics(items, meas, fd, baseOpts.strokePad || 0);

    // 1) descobre a quebra em linhas
    var probe = computeLayout(items, meas, baseOpts);
    if (!probe.rows.length) return null;

    // 2) agrupa as linhas em BLOCOS de maxLines. Blocos nao coexistem no tempo,
    //    entao cada bloco e centralizado sozinho (nao empilhado com os outros).
    var maxLines = s.maxLines > 0 ? s.maxLines : probe.rows.length;
    var blocks = [];
    for (i = 0; i < probe.rows.length; i += maxLines) {
      var blockItems = [];
      for (j = i; j < Math.min(i + maxLines, probe.rows.length); j++) {
        for (var k = 0; k < probe.rows[j].length; k++) blockItems.push(items[probe.rows[j][k]]);
      }
      if (blockItems.length > 0) blocks.push(blockItems);
    }

    // 3) posiciona e cronometra cada bloco
    for (var b = 0; b < blocks.length; b++) {
      var arr = blocks[b];
      var lo = computeLayout(arr, meas, baseOpts);
      applyPlacements(lo.placements, styleProp, s);

      // 3.1) varredura anti-colisao no que ficou de fato na tela
      if (baseOpts.verifySpacing !== false) {
        var rowsL = [], rowIdx = -1, curRow = null;
        for (j = 0; j < lo.placements.length; j++) {
          if (lo.placements[j].row !== rowIdx) { rowIdx = lo.placements[j].row; curRow = []; rowsL.push(curRow); }
          if (lo.placements[j].item.layer) curRow.push(lo.placements[j].item.layer);
        }
        try {
          enforceRowSpacing(comp, rowsL, {
            rtl: baseOpts.rtl, centerX: baseOpts.centerX, maxWidth: baseOpts.maxWidth,
            gapMult: baseOpts.gapMult, minGapFactor: baseOpts.minGapFactor,
            strokePad: baseOpts.strokePad,
            spaceWidthFn: function (sz) { return meas.spaceWidth(sz); }
          });
        } catch (e) {}
      }

      var bIn = 1e9, bOut = 0;
      for (j = 0; j < arr.length; j++) {
        var r = arr[j].word;
        if (r.start < bIn) bIn = r.start;
        if (r.end > bOut) bOut = r.end;
      }
      // Todas as palavras do bloco compartilham bOut — e isso que faz o
      // bloco ACUMULAR (cada palavra entra no seu tempo, todas saem juntas).
      // No ULTIMO bloco da frase, esticamos ate tailOut pra nao ficar buraco
      // ate a proxima frase. Nos blocos anteriores NAO: eles precisam sair
      // quando o proximo entra, senao dois blocos ficam na tela ao mesmo
      // tempo, cada um centralizado sozinho, um por cima do outro.
      if (b === blocks.length - 1 && typeof baseOpts.tailOut === "number" && baseOpts.tailOut > bOut) {
        bOut = baseOpts.tailOut;
      }
      for (j = 0; j < arr.length; j++) {
        var lyr = arr[j].layer;
        if (!lyr) continue;
        var inP = Math.max(0, arr[j].word.start);
        var outP = bOut > inP ? bOut : inP + Math.max(0.5, fd * 4);
        setLayerTiming(lyr, inP, outP, comp.duration);
      }
    }
    return probe;
  };

  // Re-layout completo de uma comp inteira (botao "Reajustar Layout")
  var relayoutComp = function (comp, onlySelected) {
    var groups = collectSubtitleGroups(comp, onlySelected);
    if (groups.length === 0) { alert("Nenhuma camada de legenda encontrada nesta composicao."); return 0; }
    var s = settingsFromUI();
    app.beginUndoGroup("Whisper: Reajustar Layout");
    var tpl = null, meas = null;
    try {
      tpl  = createStyleTemplate(comp, s);
      meas = createMeasurer(comp, tpl.doc);
      var opts = layoutOptsFor(comp, s);
      for (var g = 0; g < groups.length; g++) {
        // Preserva o tamanho relativo ja existente? Nao: reaplica as regras atuais.
        layoutGroup(comp, groups[g].words, meas, s, tpl.prop, opts);
      }
    } catch (e) { alert("Erro no reajuste: " + e.toString()); }
    finally {
      try { if (meas) meas.dispose(); } catch (e) {}
      try { if (tpl) tpl.dispose(); } catch (e) {}
      app.endUndoGroup();
    }
    return groups.length;
  };

  // ════════════════════════════════════════════════════════════════════════════
  // VARREDURA DE ESPACAMENTO em legendas ja existentes
  // Nao recalcula o layout: apenas remede o que esta na tela e conserta o que
  // estiver encostando/sobrepondo, recentralizando cada linha.
  // ════════════════════════════════════════════════════════════════════════════
  var sweepSpacing = function (comp, onlySelected) {
    var groups = collectSubtitleGroups(comp, onlySelected);
    if (groups.length === 0) { alert("Nenhuma camada de legenda encontrada nesta composicao."); return -1; }
    var s = settingsFromUI();
    var fixed = 0;
    app.beginUndoGroup("Whisper: Varredura de Espacamento");
    var tpl = null, meas = null;
    try {
      tpl  = createStyleTemplate(comp, s);
      meas = createMeasurer(comp, tpl.doc);
      var opts = layoutOptsFor(comp, s);
      for (var g = 0; g < groups.length; g++) {
        var clusters = detectClusters(groups[g].words, s.rtl);
        for (var c = 0; c < clusters.length; c++) {
          var rowsL = [], r, i;
          for (r = 0; r < clusters[c].rows.length; r++) {
            var lyrs = [];
            for (i = 0; i < clusters[c].rows[r].length; i++) lyrs.push(clusters[c].rows[r][i].layer);
            rowsL.push(lyrs);
          }
          fixed += enforceRowSpacing(comp, rowsL, {
            rtl: s.rtl, centerX: comp.width / 2, maxWidth: opts.maxWidth,
            gapMult: opts.gapMult, minGapFactor: opts.minGapFactor, strokePad: opts.strokePad,
            spaceWidthFn: function (sz2) { return meas.spaceWidth(sz2); }
          });
        }
      }
    } catch (e) { alert("Erro na varredura: " + e.toString()); }
    finally {
      try { if (meas) meas.dispose(); } catch (e) {}
      try { if (tpl) tpl.dispose(); } catch (e) {}
      app.endUndoGroup();
    }
    return fixed;
  };

  // ════════════════════════════════════════════════════════════════════════════
  // AJUSTE DE ESPACAMENTO (NAO-DESTRUTIVO)
  //
  // Recalcula APENAS as posicoes, usando a medicao real de cada camada e os
  // valores de gap da aba Ajuste Fino. NAO toca em:
  //   - inPoint / outPoint  (o timing fica intacto)
  //   - texto, fonte, tamanho, cor
  //   - a composicao das linhas (quem esta junto continua junto)
  // E a ferramenta certa para "so acertar o espacamento" sem refazer nada.
  // ════════════════════════════════════════════════════════════════════════════
  var adjustSpacingOnly = function (comp, onlySelected) {
    var groups = collectSubtitleGroups(comp, onlySelected);
    if (groups.length === 0) { alert("Nenhuma camada de legenda encontrada nesta composicao."); return -1; }
    var s = settingsFromUI();
    var touched = 0;

    app.beginUndoGroup("Whisper: Ajustar Espacamento");
    var tpl = null, meas = null;
    try {
      tpl  = createStyleTemplate(comp, s);
      meas = createMeasurer(comp, tpl.doc);
      var fd = comp.frameDuration > 0 ? comp.frameDuration : 1 / 30;
      var strokePad = (s.strokeWidth || 0) * 0.5;
      var safeR = getSafeRect(comp, s);
      var maxWidth = s.autoFit ? safeR.right - safeR.left : 0;
      var marginY = safeR.top;
      var centerX = getSubtitleCenter(comp, s)[0];
      var centerY = getSubtitleCenter(comp, s)[1];

      for (var g = 0; g < groups.length; g++) {
        var clusters = detectClusters(groups[g].words, s.rtl);

        for (var c = 0; c < clusters.length; c++) {
          var rows = clusters[c].rows, r, i;

          // ── mede cada palavra na PROPRIA camada ──────────────────────────
          var rowData = [];
          for (r = 0; r < rows.length; r++) {
            var entries = [], rowAsc = 0, rowDesc = 0, rowMaxSize = 0, total = 0, okRow = true;
            for (i = 0; i < rows[r].length; i++) {
              var it = rows[r][i];
              var box = measureLayerBox(it.layer, measureTimeFor(it.layer, fd));
              if (!box) { okRow = false; break; }
              var ref = meas.refBox(it.size);
              var asc = Math.max(-ref.top, -box.top);
              var dsc = Math.max(ref.top + ref.height, box.top + box.height);
              if (asc > rowAsc) rowAsc = asc;
              if (dsc > rowDesc) rowDesc = dsc;
              if (it.size > rowMaxSize) rowMaxSize = it.size;
              entries.push({ layer: it.layer, size: it.size, ink: box, ref: ref, adv: box.width + strokePad * 2 });
            }
            if (!okRow || entries.length === 0) continue;
            for (i = 0; i < entries.length; i++) {
              total += entries[i].adv;
              if (i < entries.length - 1) {
                var sz = Math.max(entries[i].size, entries[i + 1].size);
                var gp = meas.spaceWidth(sz) * s.gapMult;
                var mg = sz * s.minGapFactor;
                if (gp < mg) gp = mg;
                gp += strokePad * 2;
                entries[i].gapAfter = gp;
                total += gp;
              } else { entries[i].gapAfter = 0; }
            }
            rowData.push({ entries: entries, asc: rowAsc, desc: rowDesc, maxSize: rowMaxSize, width: total });
          }
          if (rowData.length === 0) continue;

          // ── empilhamento vertical do cluster ──────────────────────────────
          var blockH = 0, lineGaps = [];
          for (r = 0; r < rowData.length; r++) {
            blockH += rowData[r].asc + rowData[r].desc;
            if (r < rowData.length - 1) {
              var lg = Math.max(rowData[r].maxSize, rowData[r + 1].maxSize) * s.lineGapFactor;
              lineGaps.push(lg);
              blockH += lg;
            }
          }
          var topY = centerY - blockH / 2;
          if (topY < marginY) topY = marginY;
          if (topY + blockH > comp.height - marginY) topY = Math.max(marginY, comp.height - marginY - blockH);

          // ── posiciona ─────────────────────────────────────────────────────
          var cursorY = topY;
          for (r = 0; r < rowData.length; r++) {
            var rd = rowData[r];
            var baselineY = cursorY + rd.asc;
            var startX = s.rtl ? (centerX + rd.width / 2) : (centerX - rd.width / 2);
            // se a linha e mais larga que a area segura, mantem centralizada
            var cx = startX;
            for (i = 0; i < rd.entries.length; i++) {
              var e2 = rd.entries[i];
              var wCenter = s.rtl ? (cx - e2.adv / 2) : (cx + e2.adv / 2);
              var anchorX = e2.ink.left + e2.ink.width / 2;
              var anchorY = e2.ref.top + e2.ref.height / 2;
              try { e2.layer.property("Transform").property("Anchor Point").setValue([anchorX, anchorY]); } catch (ex) {}
              try {
                var pp = e2.layer.property("Transform").property("Position");
                while (pp.numKeys > 0) pp.removeKey(1);
                if (pp.dimensionsSeparated) pp.setValue([wCenter, baselineY + anchorY, pp.value[2] || 0]);
                else pp.setValue([wCenter, baselineY + anchorY]);
                touched++;
              } catch (ex) {}
              var step = e2.adv + (e2.gapAfter || 0);
              cx += s.rtl ? -step : step;
            }
            cursorY += rd.asc + rd.desc + (r < lineGaps.length ? lineGaps[r] : 0);
          }
        }
      }
    } catch (e) { alert("Erro no ajuste de espacamento: " + e.toString()); }
    finally {
      try { if (meas) meas.dispose(); } catch (e) {}
      try { if (tpl) tpl.dispose(); } catch (e) {}
      app.endUndoGroup();
    }
    return touched;
  };

  // ── COMBINE / ARRANGE ───────────────────────────────────────────────────────
  var arrangeWordsSideBySide = function () {
    var comp = app.project.activeItem;
    if (!(comp instanceof CompItem)) { alert("Abra uma composicao."); return; }
    var tl = [], i;
    for (i = 0; i < comp.selectedLayers.length; i++) if (comp.selectedLayers[i] instanceof TextLayer) tl.push(comp.selectedLayers[i]);
    if (tl.length < 1) { alert("Selecione as camadas de texto."); return; }
    tl.sort(function (a, b) { return a.inPoint - b.inPoint; });

    var s = settingsFromUI();
    // usa o tamanho de fonte real de cada camada como base
    app.beginUndoGroup("Arrange Words");
    var meas = null;
    try {
      var baseDoc = tl[0].property("Source Text").value;
      meas = createMeasurer(comp, baseDoc);
      var latOut = 0;
      for (i = 0; i < tl.length; i++) if (tl[i].outPoint > latOut) latOut = tl[i].outPoint;
      var items = [];
      for (i = 0; i < tl.length; i++) {
        var txt = normalizeSpaces(tl[i].property("Source Text").value.text);
        if (txt === "") continue;
        items.push({ layer: tl[i], text: txt, size: tl[i].property("Source Text").value.fontSize });
      }
      var opts = layoutOptsFor(comp, s);
      opts.centerY = tl[0].property("Transform").property("Position").value[1];
      var lo = computeLayout(items, meas, opts);
      applyPlacements(lo.placements);
      for (i = 0; i < items.length; i++) { try { items[i].layer.outPoint = latOut; } catch (e) {} }
    } catch (e) { alert("Erro: " + e.toString()); }
    finally { try { if (meas) meas.dispose(); } catch (e) {} app.endUndoGroup(); }
  };

  var combineSelectedTextLayers = function () {
    var comp = app.project.activeItem;
    if (!(comp instanceof CompItem)) return;
    var tl = [], i;
    for (i = 0; i < comp.selectedLayers.length; i++) if (comp.selectedLayers[i] instanceof TextLayer) tl.push(comp.selectedLayers[i]);
    if (tl.length < 2) { alert("Selecione ao menos 2 camadas de texto."); return; }
    tl.sort(function (a, b) { return a.inPoint - b.inPoint; });

    app.beginUndoGroup("Combine Text");
    var meas = null;
    try {
      var target = tl[0], others = tl.slice(1), all = "";
      for (i = 0; i < tl.length; i++) { var t = normalizeSpaces(tl[i].property("Source Text").value.text); if (t !== "") all += (all === "" ? "" : " ") + t; }
      var s = settingsFromUI();
      var baseDoc = target.property("Source Text").value;
      var size = baseDoc.fontSize;
      meas = createMeasurer(comp, baseDoc);
      var afR = getSafeRect(comp, s), afW = s.autoFit ? afR.right - afR.left : 0;
      var mFn = function (tx) { return meas.textWidth(tx, size); };
      var combined = wrapTextToScreen(all, afW, mFn, s.maxWords, 0);
      target.name = "Combined Text";
      target.outPoint = tl[tl.length - 1].outPoint;
      var doc = target.property("Source Text").value;
      doc.text = combined;
      target.property("Source Text").setValue(doc);
      refreshTextLayerState(target);
      var box = meas.ink(combined.split("\r")[0], size);
      var ref = meas.refBox(size);
      try { target.property("Transform").property("Anchor Point").setValue([box.left + box.width / 2, ref.top + ref.height / 2]); } catch (e) {}
      var c = getSubtitleCenter(comp, s);
      target.property("Transform").property("Position").setValue([c[0], c[1]]);
      for (var k = others.length - 1; k >= 0; k--) others[k].remove();
    } catch (e) { alert("Erro: " + e.toString()); }
    finally { try { if (meas) meas.dispose(); } catch (e) {} app.endUndoGroup(); }
  };

  var combineGroupsByEndTime = function () {
    var comp = app.project.activeItem;
    if (!(comp instanceof CompItem)) return;
    var tl = [], i;
    for (i = 0; i < comp.selectedLayers.length; i++) if (comp.selectedLayers[i] instanceof TextLayer) tl.push(comp.selectedLayers[i]);
    if (tl.length < 2) { alert("Selecione as camadas."); return; }
    tl.sort(function (a, b) { return a.inPoint - b.inPoint; });

    app.beginUndoGroup("Combine Groups");
    var meas = null;
    try {
      var s = settingsFromUI();
      meas = createMeasurer(comp, tl[0].property("Source Text").value);
      var groups = [], g;
      for (i = 0; i < tl.length; i++) {
        var found = false;
        for (g = 0; g < groups.length; g++) if (Math.abs(groups[g].t - tl[i].outPoint) < 0.01) { groups[g].l.push(tl[i]); found = true; break; }
        if (!found) groups.push({ t: tl[i].outPoint, l: [tl[i]] });
      }
      for (g = 0; g < groups.length; g++) {
        if (groups[g].l.length < 2) continue;
        var gl = groups[g].l;
        gl.sort(function (a, b) { return a.inPoint - b.inPoint; });
        var target = gl[0], words = [];
        for (var k = 0; k < gl.length; k++) {
          var ws = splitWords(gl[k].property("Source Text").value.text);
          for (var w = 0; w < ws.length; w++) words.push(ws[w]);
        }
        if (words.length === 0) continue;
        var size = target.property("Source Text").value.fontSize;
        var afR = getSafeRect(comp, s), afW = s.autoFit ? afR.right - afR.left : 0;
        var gFn = function (tx) { return meas.textWidth(tx, size); };
        var combined = wrapTextToScreen(words.join(" "), afW, gFn, s.maxWords, 0);
        target.name = "S_Combined";
        var doc = target.property("Source Text").value;
        doc.text = combined;
        target.property("Source Text").setValue(doc);
        refreshTextLayerState(target);
        var box = meas.ink(combined.split("\r")[0], size), ref = meas.refBox(size);
        try { target.property("Transform").property("Anchor Point").setValue([box.left + box.width / 2, ref.top + ref.height / 2]); } catch (e) {}
        var c = getSubtitleCenter(comp, s);
        target.property("Transform").property("Position").setValue([c[0], c[1]]);
        for (var d = gl.length - 1; d >= 1; d--) gl[d].remove();
      }
    } catch (e) { alert("Erro: " + e.toString()); }
    finally { try { if (meas) meas.dispose(); } catch (e) {} app.endUndoGroup(); }
  };

  var createSafeAreaGuides = function () {
    app.beginUndoGroup("Create Guides");
    try {
      var comp = app.project.activeItem; if (!(comp instanceof CompItem)) return;
      var sr = getSafeRect(comp, null);
      var addLine = function (name, w, h, x, y, color) {
        var s = comp.layers.addSolid(color, name, Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), comp.pixelAspect);
        s.property("Transform").property("Position").setValue([x, y]);
        try { s.guideLayer = true; s.locked = true; s.moveToBeginning(); } catch (e) {}
      };
      addLine("GUIDE_Left",     2, comp.height, sr.left, comp.height / 2, [1, 0.85, 0.2]);
      addLine("GUIDE_Right",    2, comp.height, sr.right, comp.height / 2, [1, 0.85, 0.2]);
      addLine("GUIDE_Top",      comp.width, 2, comp.width / 2, sr.top, [1, 0.85, 0.2]);
      addLine("GUIDE_Bottom",   comp.width, 2, comp.width / 2, sr.bottom, [1, 0.85, 0.2]);
      addLine("GUIDE_Subtitle", comp.width, 2, comp.width / 2, getSubtitleCenter(comp)[1], [0.2, 0.8, 1]);
    } finally { app.endUndoGroup(); }
  };

  // ── AUDIO MATCHING ───────────────────────────────────────────────────────────
  var levenshtein = function (a, b) {
    a = String(a); b = String(b);
    if (a.length === 0) return b.length;
    if (b.length === 0) return a.length;
    var prev = [], cur = [], i, k;
    for (k = 0; k <= b.length; k++) prev[k] = k;
    for (i = 1; i <= a.length; i++) {
      cur[0] = i;
      for (k = 1; k <= b.length; k++) {
        var cost = a.charAt(i - 1) === b.charAt(k - 1) ? 0 : 1;
        cur[k] = Math.min(cur[k - 1] + 1, prev[k] + 1, prev[k - 1] + cost);
      }
      for (var p = 0; p <= b.length; p++) prev[p] = cur[p];
    }
    return prev[b.length];
  };

  var nameSimilarity = function (a, b) { var mx = Math.max(a.length, b.length); return mx === 0 ? 0 : 1 - levenshtein(a.toLowerCase(), b.toLowerCase()) / mx; };
  var audioBaseName  = function (f) { var n = f.displayName ? f.displayName : f.name; try { n = decodeURI(n); } catch (e) {} var dot = n.lastIndexOf("."); return dot > 0 ? n.substring(0, dot) : n; };
  var listAudioFiles = function (fp) {
    if (!fp) return [];
    var folder = new Folder(fp);
    if (!folder.exists) return [];
    return folder.getFiles(function (f) { return f instanceof File && /\.(wav|mp3|m4a|ogg|flac|aac|opus)$/i.test(f.name); }) || [];
  };

  var bestAudioMatch = function (compName, audioFiles) {
    var best = null, bestScore = -1, bestIdx = -1;
    for (var i = 0; i < audioFiles.length; i++) {
      var s = nameSimilarity(compName, audioBaseName(audioFiles[i]));
      if (s > bestScore) { bestScore = s; best = audioFiles[i]; bestIdx = i; }
    }
    return { file: best, score: bestScore, index: bestIdx };
  };

  // position/total: quando varias comps sao enfileiradas de uma vez e mais de
  // uma precisa de confirmacao manual do audio, essas caixas apareciam uma
  // atras da outra SEM nenhum aviso previo - se a janela perdia o foco (comum
  // com o AE em 2o monitor, ou o painel do AeWhisper na frente), parecia que
  // o painel tinha travado, quando na verdade estava so esperando um clique
  // numa caixa escondida. Titulo com "(2 de 5)" deixa claro que e uma
  // sequencia esperada, e dlg.active=true forca a janela pra frente.
  var pickAudioFromList = function (compName, audioFiles, suggestedIndex, position, total) {
    var title = "Selecionar audio" + (total > 1 ? "  (" + position + " de " + total + ")" : "");
    var dlg = new Window("dialog", title), result = { file: null, cancelAll: false };
    dlg.orientation = "column";
    dlg.add("statictext", undefined, "Comp: " + compName);
    var list = dlg.add("dropdownlist", undefined, []);
    list.preferredSize = [380, 24];
    for (var i = 0; i < audioFiles.length; i++) list.add("item", audioBaseName(audioFiles[i]));
    if (audioFiles.length > 0) list.selection = suggestedIndex >= 0 ? suggestedIndex : 0;
    var btns = dlg.add("group"); btns.alignment = ["right", "bottom"];
    btns.add("button", undefined, "Confirmar").onClick = function () { if (list.selection) result.file = audioFiles[list.selection.index]; dlg.close(); };
    btns.add("button", undefined, "Pular").onClick = function () { dlg.close(); };
    if (total > 1) {
      btns.add("button", undefined, "Cancelar restantes").onClick = function () { result.cancelAll = true; dlg.close(); };
    }
    dlg.center();
    try { dlg.active = true; } catch (e) {}
    dlg.show();
    result.file = result.file || null;
    return result;
  };

  // ── VISUALIZADOR DE PROGRESSO (spinner + tempo decorrido) ───────────────────
  // O painel so atualizava o texto do progresso a cada ciclo de poll (1.5s) e,
  // em varios momentos (upload de audio, casamento de audios, fila cheia
  // esperando o 1o job), nao mudava NADA na tela por um bom tempo -- dava a
  // impressao de travado mesmo estando vivo. Esse spinner (gira a cada vez
  // que o texto e atualizado) e o cronometro deixam claro, de relance, que o
  // painel continua respondendo mesmo quando o resto do texto se repete.
  // Log da fila: as etapas automaticas (refino de timing, correcao de
  // sobreposicao) reportam aqui em vez de abrir popup. Fica visivel na lista
  // da fila quando ela termina, entao o usuario sabe o que foi ajustado sem
  // precisar clicar em nada durante o processo.
  var logQueueEvent = function (msg) {
    try {
      if (!$.global.aeWhisperLog) $.global.aeWhisperLog = [];
      $.global.aeWhisperLog.push(String(msg));
      if ($.global.aeWhisperLog.length > 200) $.global.aeWhisperLog.shift();
    } catch (e) {}
  };

  var SPINNER_FRAMES = ["|", "/", "-", "\\"];
  var spinnerFrame = function () {
    $.global.aeWhisperSpinnerIdx = (($.global.aeWhisperSpinnerIdx || 0) + 1) % SPINNER_FRAMES.length;
    return SPINNER_FRAMES[$.global.aeWhisperSpinnerIdx];
  };
  var elapsedLabel = function () {
    if (!$.global.aeWhisperQueueStartTime) return "";
    var secs = Math.floor((new Date().getTime() - $.global.aeWhisperQueueStartTime) / 1000);
    var m = Math.floor(secs / 60), s = secs % 60;
    return "  [" + m + ":" + (s < 10 ? "0" : "") + s + "]";
  };

  // ── QUEUE ────────────────────────────────────────────────────────────────────
  $.global.aeWhisperQueue    = [];
  $.global.isProcessingQueue = false;

  $.global.aeWhisperDone   = $.global.aeWhisperDone   || [];
  $.global.aeWhisperFailed = $.global.aeWhisperFailed || [];

  // Jobs ja submetidos ao servidor e ainda nao consumidos pelo AE.
  // Cada item: { jobId, targetComp, compName, audioFile, level, safeCopy }
  $.global.aeWhisperInFlight = $.global.aeWhisperInFlight || [];

  var pipelineAhead = function () {
    if (AEW_SIMPLE) return 50;   // com revisao na Central, envia todas as comps de uma vez
    var n = PIPELINE_AHEAD_DEFAULT;
    try {
      if (pipelineAheadInput) {
        var v = parseInt(pipelineAheadInput.text, 10);
        if (!isNaN(v) && v >= 1 && v <= 8) n = v;
      }
    } catch (e) {}
    return n;
  };

  // Submete ao servidor as proximas comps da fila, ate encher o pipeline.
  // E o que faz a GPU trabalhar adiantado enquanto o AE monta as camadas.
  $.global.aeWhisperFillPipeline = function () {
    try {
      var ahead = pipelineAhead();
      if (ahead <= 1) return;   // modo serial: nada a adiantar
      var guard = 0;
      while ($.global.aeWhisperInFlight.length < ahead
             && $.global.aeWhisperQueue.length > 0 && guard++ < 8) {
        var item = $.global.aeWhisperQueue.shift();
        try {
          if (progressLabel) progressLabel.text = spinnerFrame() + "  Enviando ao servidor: " + compNameSafe(item.targetComp) + "..." + elapsedLabel();
          setProgressVisible(true);
          if (win) win.update();
        } catch (e) {}
        var sub = null;
        try { sub = submitJobForQueueItem(item); } catch (e) { sub = null; }
        if (sub) {
          $.global.aeWhisperInFlight.push(sub);
        } else {
          // Servidor sem suporte a /jobs: devolve pra fila e desiste de
          // adiantar (o caminho sincrono de sempre continua funcionando).
          $.global.aeWhisperQueue.unshift(item);
          $.global.aeWhisperPipelineOff = true;
          break;
        }
      }
      refreshQueueUI();
    } catch (e) {}
  };

  $.global.processNextInQueue = function () {
    // Antes de qualquer coisa, mantem a GPU ocupada com as proximas comps.
    if (!$.global.aeWhisperPipelineOff) {
      try { $.global.aeWhisperFillPipeline(); } catch (e) {}
    }

    if ($.global.aeWhisperInFlight.length === 0 && $.global.aeWhisperQueue.length === 0) {
      $.global.isProcessingQueue = false;
      $.global.aeWhisperQueueStartTime = null;
      setProgressVisible(false);
      refreshQueueUI();
      var d = ($.global.aeWhisperDone || []).length, f = ($.global.aeWhisperFailed || []).length;
      var msg = "Fila concluida.\n\n" + d + " legenda(s) gerada(s) e salva(s).";
      if (f > 0) msg += "\n" + f + " falhou(aram): " + $.global.aeWhisperFailed.join(", ");
      // Resumo do que as etapas automaticas ajustaram, num alert so no fim —
      // em vez de interromper a fila com um popup por comp.
      var lg = $.global.aeWhisperLog || [];
      if (lg.length > 0) {
        msg += "\n\nAjustes automaticos:";
        for (var li = 0; li < lg.length && li < 15; li++) msg += "\n  • " + lg[li];
        if (lg.length > 15) msg += "\n  ... e mais " + (lg.length - 15) + ".";
      }
      $.global.aeWhisperLog = [];
      // Fila acabou: devolve o servidor. No modo Automatico, se foi o painel
      // quem ligou, ele desliga aqui e libera a VRAM pro After Effects.
      var desligou = false;
      try { desligou = releaseQueueServer(); } catch (eSrv) {}
      if (desligou) msg += "\n\nServidor desligado (VRAM liberada).";
      alert(msg);
      return;
    }
    if (!$.global.aeWhisperQueueStartTime) $.global.aeWhisperQueueStartTime = new Date().getTime();
    $.global.isProcessingQueue = true;

    // Caminho PIPELINE: ja existe job rodando no servidor -> espera o
    // primeiro ficar pronto (sem congelar o AE: e um poll agendado).
    if ($.global.aeWhisperInFlight.length > 0) {
      $.global.aeWhisperAwaitJob();
      return;
    }

    // Caminho SERIAL (pipeline desligado ou servidor antigo): como antes.
    var next = $.global.aeWhisperQueue.shift();
    var nm = "";
    try { nm = next.targetComp.name; } catch (e) { nm = "(comp removida)"; }
    try {
      if (progressLabel) progressLabel.text = spinnerFrame() + "  Iniciando: " + nm + "..." + elapsedLabel();
      setProgressVisible(true);
      refreshQueueUI();
    } catch (e) {}
    try { runTranscriptionProcess(next.audioFile, next.targetComp); }
    catch (e) {
      $.global.aeWhisperFailed.push(nm);
      $.global.processNextInQueue();
    }
  };

  // Consulta os jobs enviados ao servidor. O primeiro que estiver PRONTO vira camadas
  // (na ordem em que a Central aprovar a revisao; a ordem das camadas DENTRO de cada
  // comp nao muda). Se nenhum esta pronto, reagenda a si mesmo — e por isso que o
  // AE NAO congela: entre um poll e outro a interface fica completamente livre.
  var AWAIT_POLL_MAX = 8;   // no maximo N consultas por rodada (cada uma e um curl)
  $.global.aeWhisperAwaitJob = function () {
    try {
      var list = $.global.aeWhisperInFlight;
      if (!list || list.length === 0) { $.global.processNextInQueue(); return; }

      var tempFolder = new Folder(TEMP_FOLDER_PATH + "/" + SCRIPT_TEMP_SUBFOLDER);
      var n = list.length, quantos = Math.min(n, AWAIT_POLL_MAX);
      var off = ($.global.aeWhisperPollOffset || 0) % n;
      var ready = -1, st = null, emRevisao = 0, rodando = 0, k, idx, s1;
      for (k = 0; k < quantos; k++) {
        idx = (off + k) % n;
        s1 = pollTranscriptionJob(list[idx].jobId, tempFolder);
        if (s1.status === "done" || s1.status === "error" || s1.status === "cancelled") { ready = idx; st = s1; break; }
        list[idx].stage = (s1.status === "review") ? "review" : "run";
        if (s1.status === "review") emRevisao++; else rodando++;
      }
      $.global.aeWhisperPollOffset = off + quantos;

      if (ready < 0) {
        try {
          if (progressLabel) {
            progressLabel.text = spinnerFrame() + (emRevisao > 0 && rodando === 0
              ? "  Aguardando sua revisao na Central: " + emRevisao + " comp(s)"
              : "  Transcrevendo: " + list[off % n].compName + (n > 1 ? "  (+" + (n - 1) + " na fila)" : "")) + elapsedLabel();
          }
          setProgressVisible(true);
          if (progressBar) {
            var totalQ = ($.global.aeWhisperDone || []).length + list.length + $.global.aeWhisperQueue.length;
            var doneQ = ($.global.aeWhisperDone || []).length;
            progressBar.maxvalue = totalQ > 0 ? totalQ : 1;
            progressBar.value = Math.min(doneQ, totalQ);
          }
        } catch (e) {}
        if (!$.global.aeWhisperPipelineOff) { try { $.global.aeWhisperFillPipeline(); } catch (e) {} }
        app.scheduleTask("$.global.aeWhisperAwaitJob()", PIPELINE_POLL_MS, false);
        return;
      }

      // Terminou (ok, erro ou cancelado na Central): tira da lista e limpa a copia temporaria.
      var head = list.splice(ready, 1)[0];
      try { if (head.safeCopy && head.safeCopy.exists) head.safeCopy.remove(); } catch (e) {}

      if (st.status !== "done" || !st.result) {
        $.global.aeWhisperFailed.push(head.compName + (st.status === "cancelled" ? " (cancelado na Central)" : (st.error ? " (" + st.error + ")" : "")));
        $.global.processNextInQueue();
        return;
      }

      // Resultado revisado em maos: monta as camadas.
      buildFromTranscriptionResult(st.result, head);
    } catch (e) {
      try { $.global.aeWhisperInFlight.shift(); } catch (e2) {}
      $.global.processNextInQueue();
    }
  };

  // ════════════════════════════════════════════════════════════════════════════
  // EXECUCAO DE COMANDO SEM JANELA PISCANDO
  //
  // O problema: system.callSystem('cmd.exe /c ...') faz o Windows criar uma
  // JANELA DE CONSOLE de verdade. Como o painel consulta o status da fila em
  // loop (varias vezes por segundo enquanto transcreve), isso vira uma
  // sucessao de janelinhas pretas abrindo e fechando por cima de tudo --
  // roubando o foco e atrapalhando quem esta trabalhando no AE.
  //
  // A solucao: nao chamar cmd.exe direto. O wscript.exe pertence ao
  // subsistema GRAFICO do Windows, entao ele mesmo nunca abre console; e o
  // .Run(cmd, 0, True) do WScript.Shell roda o comando com janela OCULTA (o
  // 0) e espera terminar (o True), preservando o comportamento bloqueante
  // que o resto do codigo ja assume.
  //
  // O comando vai por ARQUIVO (.bat), nao por argumento de linha de comando:
  // os comandos aqui tem aspas, @ e caminhos com espaco, e passar isso por
  // argumento exigiria escapar duas vezes (uma pro shell, outra pro VBS) --
  // fonte classica de bug silencioso. Em arquivo, o texto vai literal.
  // ════════════════════════════════════════════════════════════════════════════
  var hiddenRunnerVbs = null;   // criado uma vez por sessao, reaproveitado

  var getHiddenRunner = function (tempFolder) {
    if (hiddenRunnerVbs && hiddenRunnerVbs.exists) return hiddenRunnerVbs;
    try {
      var vbs = new File(tempFolder.fsName + "/aew_run_hidden.vbs");
      vbs.open("w");
      vbs.encoding = "UTF-8";
      // WScript.Arguments(0) = caminho do .bat a executar.
      // 0 = janela oculta; True = espera terminar.
      vbs.write(
        'Set sh = CreateObject("WScript.Shell")\r\n' +
        'sh.Run """" & WScript.Arguments(0) & """", 0, True\r\n'
      );
      vbs.close();
      hiddenRunnerVbs = vbs;
      return vbs;
    } catch (e) { return null; }
  };

  var hiddenCmdCounter = 0;

  // Substitui system.callSystem('cmd.exe /c ...') em todo o painel.
  // Se qualquer etapa do caminho oculto falhar (sem permissao de escrita,
  // wscript bloqueado por politica de grupo, etc.), cai no cmd.exe visivel:
  // e melhor uma janela piscando do que a transcricao nao acontecer.
  var runCommandHidden = function (cmd, tempFolder) {
    if ($.os.indexOf("Windows") === -1) { system.callSystem(cmd); return; }

    var folder = tempFolder;
    if (!folder) {
      try {
        folder = new Folder(TEMP_FOLDER_PATH + "/" + SCRIPT_TEMP_SUBFOLDER);
        if (!folder.exists) folder.create();
      } catch (e) { folder = null; }
    }

    var vbs = folder ? getHiddenRunner(folder) : null;
    if (!vbs) { system.callSystem('cmd.exe /c "' + cmd + '"'); return; }

    var bat = null;
    try {
      hiddenCmdCounter++;
      bat = new File(folder.fsName + "/aew_cmd_" + hiddenCmdCounter + ".bat");
      bat.open("w");
      bat.encoding = "UTF-8";
      // chcp 65001 = a saida do curl pode ter acento; sem isso o .bat
      // interpreta em codepage antiga e corrompe caminho com acento.
      bat.write("@echo off\r\nchcp 65001>nul\r\n" + cmd + "\r\n");
      bat.close();

      system.callSystem('wscript.exe //nologo "' + vbs.fsName + '" "' + bat.fsName + '"');
    } catch (e) {
      try { system.callSystem('cmd.exe /c "' + cmd + '"'); } catch (e2) {}
    } finally {
      try { if (bat && bat.exists) bat.remove(); } catch (e3) {}
    }
  };

  // ── API CALL ─────────────────────────────────────────────────────────────────
  var audioCopyCounter = 0;
  var makeApiCall = function (audioFile, transcriptionLevel, scriptTempFolder, geminiApiKey, languageCode, glossaryJson) {
    var responseFile = new File(scriptTempFolder.fsName + "/" + transcriptionLevel + "_" + TEMP_RESPONSE_FILENAME);
    if (responseFile.exists) responseFile.remove();
    var ext = audioFile.name.lastIndexOf(".") > -1 ? audioFile.name.substring(audioFile.name.lastIndexOf(".")) : ".mp3";
    if (ext.length > 6) ext = ".mp3";
    audioCopyCounter++;
    var safe = new File(scriptTempFolder.fsName + "/aew_" + audioCopyCounter + ext);
    var copied = false, data = null, glossFile = null;
    try {
      try { if (safe.exists) safe.remove(); } catch (e) {}
      try { copied = audioFile.copy(safe.fsName); } catch (e) { copied = false; }
      if (copied && (!safe.exists || safe.length === 0)) copied = false;
      var src = copied ? safe : audioFile;
      var audioPath = src.fsName.replace(/\\/g, "/");
      var respPath  = responseFile.fsName.replace(/\\/g, "/");

      // A chave do Gemini NAO vai mais junto: a divisao de legenda virou
      // 100% local no servidor. A chave continua sendo usada, mas so pela
      // verificacao por IA que roda aqui dentro do painel.
      var cmd = 'curl -s -S --max-time 3600' + AEW_HDR + ' -X POST -F "audio=@' + audioPath + '" -F "transcription_level=' + transcriptionLevel + '"';
      if (languageCode && languageCode.trim() !== "") cmd += ' -F "language=' + languageCode.trim() + '"';
      if (glossaryJson && glossaryJson !== "" && glossaryJson !== "[]") {
        glossFile = new File(scriptTempFolder.fsName + "/glossary_" + audioCopyCounter + ".json");
        try {
          glossFile.open("w"); glossFile.encoding = "UTF-8"; glossFile.write(glossaryJson); glossFile.close();
          cmd += ' -F "glossary=<' + glossFile.fsName.replace(/\\/g, "/") + '"';
        } catch (eGloss) {}
      }
      cmd += ' "' + WHISPER_API_URL + '" -o "' + respPath + '"';

      try {
        runCommandHidden(cmd, scriptTempFolder);
      } catch (e) { throw new Error("Erro ao chamar curl: " + e.toString()); }

      if (!responseFile.exists || responseFile.length === 0)
        throw new Error(
          "Servidor WhisperX nao respondeu.\n" +
          "Verifique se o servidor esta rodando em: " + WHISPER_API_URL + "\n\n" +
          "Comando executado:\n" + cmd
        );
      responseFile.open("r");
      responseFile.encoding = "UTF-8";
      var txt = responseFile.read();
      responseFile.close();
      if (txt.charAt(0) === "<") throw new Error("Resposta HTML (servidor com erro).");
      data = JSON.parse(txt);
      // Servidor respondeu com {"error": ...} (ex.: cliente nao autorizado):
      // antes isso passava como "transcricao vazia" e a fila terminava com
      // "0 geradas" sem dizer o motivo.
      if (data && data.error && !data.segments) throw new Error("Servidor recusou: " + data.error);
    } finally {
      try { if (copied && safe.exists) safe.remove(); } catch (e) {}
      try { if (glossFile && glossFile.exists) glossFile.remove(); } catch (e) {}
    }
    return data;
  };

  // ════════════════════════════════════════════════════════════════════════════
  // FILA ASSINCRONA (pipeline) — submete transcricoes ADIANTADAS ao servidor
  //
  // Antes: makeApiCall() ficava esperando a transcricao inteira terminar, e
  // como o system.callSystem do ExtendScript e bloqueante, o AE congelava por
  // minutos. Pior: enquanto o AE montava as camadas de uma comp, a GPU ficava
  // ociosa; enquanto a GPU transcrevia, o AE ficava ocioso.
  //
  // Agora: POST /jobs devolve um job_id NA HORA (so o tempo do upload), e o
  // status e buscado depois com GET /jobs/<id> (resposta instantanea). As duas
  // chamadas bloqueiam por segundos, nao por minutos. Isso permite submeter
  // varias comps de uma vez: enquanto o AE monta as camadas da comp 1, o
  // servidor ja esta transcrevendo a 2, a 3...
  //
  // O numero de transcricoes adiantadas e configuravel (PIPELINE_AHEAD).
  // ════════════════════════════════════════════════════════════════════════════
  var curlBase = function () {
    return 'curl -s -S --max-time 3600' + AEW_HDR;
  };

  var runCurlToFile = function (cmd, outFile) {
    try {
      runCommandHidden(cmd, outFile && outFile.parent ? outFile.parent : null);
    } catch (e) { throw new Error("Erro ao chamar curl: " + e.toString()); }
    if (!outFile.exists || outFile.length === 0) return null;
    outFile.open("r"); outFile.encoding = "UTF-8";
    var txt = outFile.read();
    outFile.close();
    if (txt.charAt(0) === "<") throw new Error("Resposta HTML (servidor com erro).");
    try { return JSON.parse(txt); } catch (e) { throw new Error("Resposta invalida do servidor: " + txt.substring(0, 200)); }
  };

  // Submete o audio e devolve { jobId: "...", safeCopy: File|null } sem esperar
  // a transcricao. Retorna null se o servidor nao suportar /jobs (versao antiga)
  // — nesse caso quem chama cai para o caminho sincrono de antes.
  var submitTranscriptionJob = function (audioFile, transcriptionLevel, scriptTempFolder, geminiApiKey, languageCode, glossaryJson, compName) {
    var respFile = new File(scriptTempFolder.fsName + "/submit_" + (audioCopyCounter + 1) + ".json");
    try { if (respFile.exists) respFile.remove(); } catch (e) {}

    var ext = audioFile.name.lastIndexOf(".") > -1 ? audioFile.name.substring(audioFile.name.lastIndexOf(".")) : ".mp3";
    if (ext.length > 6) ext = ".mp3";
    audioCopyCounter++;
    var safe = new File(scriptTempFolder.fsName + "/aew_" + audioCopyCounter + ext);
    var copied = false, glossFile = null;
    try { if (safe.exists) safe.remove(); } catch (e) {}
    try { copied = audioFile.copy(safe.fsName); } catch (e) { copied = false; }
    if (copied && (!safe.exists || safe.length === 0)) copied = false;
    var src = copied ? safe : audioFile;

    var cmd = curlBase() + ' -X POST -F "audio=@' + src.fsName.replace(/\\/g, "/") + '"'
            + ' -F "transcription_level=' + transcriptionLevel + '"';
    var compFile = null;
    if (AEW_SIMPLE) {
      cmd += ' -F "review=1"';
      // O nome vai por ARQUIVO UTF-8 (acento/aspas no nome nao passam pela linha de comando).
      if (compName && String(compName) !== "") {
        compFile = new File(scriptTempFolder.fsName + "/comp_" + audioCopyCounter + ".txt");
        try {
          compFile.open("w"); compFile.encoding = "UTF-8"; compFile.write(String(compName)); compFile.close();
          cmd += ' -F "comp_name=<' + compFile.fsName.replace(/\\/g, "/") + '"';
        } catch (eComp) { compFile = null; }
      }
    }
    if (languageCode && languageCode.trim() !== "") cmd += ' -F "language=' + languageCode.trim() + '"';
    if (glossaryJson && glossaryJson !== "" && glossaryJson !== "[]") {
      glossFile = new File(scriptTempFolder.fsName + "/glossary_" + audioCopyCounter + ".json");
      try {
        glossFile.open("w"); glossFile.encoding = "UTF-8"; glossFile.write(glossaryJson); glossFile.close();
        cmd += ' -F "glossary=<' + glossFile.fsName.replace(/\\/g, "/") + '"';
      } catch (eGloss) {}
    }
    cmd += ' "' + WHISPER_JOBS_URL + '" -o "' + respFile.fsName.replace(/\\/g, "/") + '"';

    var data = null;
    try { data = runCurlToFile(cmd, respFile); }
    catch (e) { data = null; }
    finally {
      try { if (respFile.exists) respFile.remove(); } catch (e) {}
      try { if (glossFile && glossFile.exists) glossFile.remove(); } catch (e) {}
      try { if (compFile && compFile.exists) compFile.remove(); } catch (e) {}
    }

    if (!data || !data.job_id) {
      // Servidor antigo (sem /jobs) ou falha no envio: limpa a copia e avisa
      // quem chamou pra usar o caminho sincrono.
      try { if (copied && safe.exists) safe.remove(); } catch (e) {}
      return null;
    }
    return { jobId: data.job_id, safeCopy: copied ? safe : null };
  };

  // Cancela no servidor os jobs ja submetidos e ainda nao consumidos, e limpa
  // as copias temporarias de audio. Jobs que ja comecaram terminam sozinhos
  // (o servidor nao interrompe transcricao no meio), so nao serao usados.
  var cancelInFlightJobs = function () {
    try {
      var list = $.global.aeWhisperInFlight || [];
      var tempFolder = new Folder(TEMP_FOLDER_PATH + "/" + SCRIPT_TEMP_SUBFOLDER);
      for (var i = 0; i < list.length; i++) {
        try {
          var respFile = new File(tempFolder.fsName + "/cancel_" + i + ".json");
          var cmd = curlBase() + ' -X DELETE "' + WHISPER_JOBS_URL + '/' + list[i].jobId + '"'
                  + ' -o "' + respFile.fsName.replace(/\\/g, "/") + '"';
          runCommandHidden(cmd, tempFolder);
          try { if (respFile.exists) respFile.remove(); } catch (e) {}
        } catch (e) {}
        try { if (list[i].safeCopy && list[i].safeCopy.exists) list[i].safeCopy.remove(); } catch (e) {}
      }
    } catch (e) {}
    $.global.aeWhisperInFlight = [];
  };

  // Consulta o status. Devolve { status: "queued"|"running"|"done"|"error",
  // result: {...}|null, error: "..."|null }. Chamada rapida (nao espera nada).
  var pollTranscriptionJob = function (jobId, scriptTempFolder) {
    var respFile = new File(scriptTempFolder.fsName + "/poll_" + TEMP_RESPONSE_FILENAME);
    try { if (respFile.exists) respFile.remove(); } catch (e) {}
    var cmd = curlBase() + ' "' + WHISPER_JOBS_URL + '/' + jobId + '"'
            + ' -o "' + respFile.fsName.replace(/\\/g, "/") + '"';
    var data = null;
    try { data = runCurlToFile(cmd, respFile); }
    catch (e) { return { status: "error", result: null, error: e.toString() }; }
    finally { try { if (respFile.exists) respFile.remove(); } catch (e) {} }

    if (!data) return { status: "error", result: null, error: "Servidor nao respondeu ao consultar o job." };
    return {
      stage:  data.review_status || null,
      status: data.status || "error",
      result: data.result || null,
      error:  data.error  || null
    };
  };

  // Avisa o servidor que o resultado revisado ja virou camadas (a Central mostra "enviado").
  var markJobDelivered = function (jobId) {
    try {
      var tempFolder = new Folder(TEMP_FOLDER_PATH + "/" + SCRIPT_TEMP_SUBFOLDER);
      var respFile = new File(tempFolder.fsName + "/deliv_" + TEMP_RESPONSE_FILENAME);
      runCommandHidden(curlBase() + ' -X POST "' + WHISPER_JOBS_URL + '/' + jobId + '/delivered" -o "' + respFile.fsName.replace(/\\/g, "/") + '"', tempFolder);
      try { if (respFile.exists) respFile.remove(); } catch (e) {}
    } catch (e) {}
  };

  // ════════════════════════════════════════════════════════════════════════════
  // VERIFICACAO POR IA (legado) - GLOSSARIO PERSISTENTE
  //
  // Nao e um modelo "treinado": e uma lista de termos do seu nicho que cresce a
  // cada correcao aceita e e reenviada como contexto em toda chamada seguinte.
  // Isso e o suficiente pra IA parar de confundir termos tecnicos/nomes do seu
  // conteudo com palavras genericas parecidas foneticamente.
  // ════════════════════════════════════════════════════════════════════════════
  // O glossario fica na MESMA pasta durável dos ajustes, pra tudo que e seu
  // viver num lugar so e dar pra copiar de uma vez pra outra maquina.
  //
  // A versao anterior gravava solto na raiz do %APPDATA%. Quem ja tinha
  // glossario acumulado nao pode perder: se o arquivo novo ainda nao existe
  // mas o antigo existe, a leitura cai no antigo e o proximo save grava no
  // lugar novo. Migracao sem pedir nada e sem risco de comecar do zero.
  var getGlossaryFile = function () {
    var pasta = getConfigFolder();
    if (pasta) return new File(pasta.fsName + "/" + GLOSSARY_FILENAME);
    try { return new File(Folder.userData.fsName + "/" + GLOSSARY_FILENAME); }
    catch (e) { return new File(TEMP_FOLDER_PATH + "/" + SCRIPT_TEMP_SUBFOLDER + "/" + GLOSSARY_FILENAME); }
  };

  var getLegacyGlossaryFile = function () {
    try { return new File(Folder.userData.fsName + "/" + GLOSSARY_FILENAME); }
    catch (e) { return null; }
  };
  var loadGlossaryFile = function () {
    var ler = function (f) {
      try {
        if (!f || !f.exists) return null;
        f.open("r"); f.encoding = "UTF-8"; var t = f.read(); f.close();
        var arr = JSON.parse(t);
        return (arr && arr.length) ? arr : null;
      } catch (e) { return null; }
    };
    // Lugar novo primeiro; se ainda nao existe, o antigo. E o que faz a
    // mudanca de pasta nao custar nenhum termo acumulado.
    var atual = ler(getGlossaryFile());
    if (atual) return atual;
    var antigo = ler(getLegacyGlossaryFile());
    return antigo || [];
  };
  // O glossario e a unica coisa aqui que o usuario nao pode refazer: ele e
  // construido ao longo de meses, uma correcao aceita por vez. Era gravado
  // DIRETO no arquivo final -- uma falha no meio (AE fechado, disco cheio,
  // pasta sincronizando) deixava um JSON truncado, loadGlossaryFile nao
  // conseguia ler, caia no arquivo antigo (que nem existe pra quem comecou
  // depois da mudanca de pasta), devolvia lista vazia, e a correcao seguinte
  // gravava um glossario de 1 termo em cima. Tudo perdido, sem uma linha de
  // aviso. Agora: temporario -> confere lendo de volta -> vira o arquivo bom.
  var glossarioAvisou = { falha: false };
  var saveGlossaryFile = function (arr) {
    var f = getGlossaryFile();
    if (!f) return false;
    try { new Folder(f.parent.fsName).create(); } catch (e2) {}

    var tmp = new File(f.fsName + ".tmp");
    var falhar = function (motivo) {
      try { if (tmp.exists) tmp.remove(); } catch (e) {}
      if (!glossarioAvisou.falha) {
        glossarioAvisou.falha = true;
        try {
          alert("AeWhisper: nao consegui salvar o glossario (" + motivo + ").\n\n" +
                "Os termos aprendidos nesta sessao nao vao voltar na proxima.\n" +
                "Arquivo: " + f.fsName);
        } catch (eAl) {}
      }
      return false;
    };

    var texto;
    try { texto = JSON.stringify(arr); } catch (eJ) { return falhar("erro ao montar o JSON"); }
    try {
      if (!tmp.open("w")) return falhar("sem permissao de escrita na pasta");
      tmp.encoding = "UTF-8";
      var escreveu = tmp.write(texto);
      tmp.close();
      if (!escreveu) return falhar("a escrita falhou, talvez disco cheio");
    } catch (eW) { try { tmp.close(); } catch (e) {} return falhar("erro ao escrever"); }

    try {
      var conf = new File(f.fsName + ".tmp");
      if (!conf.open("r")) return falhar("o arquivo gravado nao passou na conferencia");
      conf.encoding = "UTF-8";
      var devolta = conf.read(); conf.close();
      var arr2 = JSON.parse(devolta);
      if (!arr2 || typeof arr2.length !== "number") return falhar("o arquivo gravado nao passou na conferencia");
    } catch (eC) { return falhar("o arquivo gravado nao passou na conferencia"); }

    var bakPath = f.fsName + ".bak";
    var tinha = false;
    try { tinha = !!f.exists; } catch (e) {}
    if (tinha) {
      try { var bv = new File(bakPath); if (bv.exists) bv.remove(); } catch (eB) {}
      try { if (!f.rename(f.name + ".bak")) return falhar("o arquivo atual esta em uso"); }
      catch (eR) { return falhar("o arquivo atual esta em uso"); }
    }
    var okRen = false;
    try { okRen = tmp.rename(f.name); } catch (eR2) { okRen = false; }
    if (!okRen) {
      try { new File(bakPath).rename(f.name); } catch (eVolta) {}
      return falhar("nao deu pra concluir a troca do arquivo");
    }
    try { var bk = new File(bakPath); if (bk.exists) bk.remove(); } catch (eB2) {}
    return true;
  };

  // Funde termos novos com os existentes, mais recentes primeiro, sem duplicar
  // (case-insensitive) e com teto de tamanho.
  var mergeGlossary = function (existing, newTerms, cap) {
    existing = existing || []; newTerms = newTerms || [];
    cap = cap > 0 ? cap : GLOSSARY_MAX_TERMS;
    var seen = {}, out = [], combined = newTerms.concat(existing), i;
    for (i = 0; i < combined.length; i++) {
      var t = String(combined[i]).replace(/^\s+|\s+$/g, "");
      if (t.length < AI_MIN_TERM_LEN) continue;
      var k = t.toLowerCase();
      if (seen[k]) continue;
      seen[k] = true;
      out.push(t);
      if (out.length >= cap) break;
    }
    return out;
  };

  var addTermsToGlossary = function (terms) {
    if (!terms || terms.length === 0) return loadGlossaryFile();
    var merged = mergeGlossary(loadGlossaryFile(), terms, GLOSSARY_MAX_TERMS);
    saveGlossaryFile(merged);
    return merged;
  };

  // Compara original x corrigido e extrai palavras novas/diferentes que valem
  // a pena guardar no glossario (ignora stop words e trocas triviais).
  var extractGlossaryCandidates = function (original, corrected) {
    var a = splitWords(original), b = splitWords(corrected), out = [];
    var pairs = alignTokens(a, b);
    for (var i = 0; i < pairs.length; i++) {
      var ai = pairs[i][0], bi = pairs[i][1];
      if (bi < 0) continue;
      if (ai < 0 || normalizeToken(a[ai]) !== normalizeToken(b[bi])) {
        var w = String(b[bi]).replace(/[^0-9A-Za-zÀ-ÿ\-]/g, "");
        if (w.length >= AI_MIN_TERM_LEN && !STOP_WORDS[w.toLowerCase()]) out.push(w);
      }
    }
    return out;
  };

  var groupWordsToText = function (words) {
    var parts = [];
    for (var i = 0; i < words.length; i++) if (words[i].text !== "") parts.push(words[i].text);
    return normalizeSpaces(parts.join(" "));
  };

  // ── VERIFICACAO POR IA: UM LOTE DE FRASES POR CHAMADA ──────────────────────
  //
  // Antes era uma requisicao por frase. Dois precos, os dois altos: num video
  // de 3 minutos sao ~80 requisicoes (a cota gratuita do Gemini acaba no meio
  // do video e o resto fica sem verificar), e cada frase ia SOZINHA -- sem as
  // vizinhas, o modelo nao tem como perceber que "agende" devia ser "agente",
  // porque e exatamente a frase ao lado que diz do que se esta falando.
  // Mandando em lote, as duas coisas se resolvem de uma vez.
  var VERIFY_BATCH_SIZE = 12;


  var buildVerifyPrompt = function (sentences, contextName, glossaryTerms) {
    var gloss = (glossaryTerms && glossaryTerms.length > 0) ? glossaryTerms.slice(0, 60).join(", ") : "(nenhum ainda)";
    var lista = "", i;
    for (i = 0; i < sentences.length; i++) lista += (i + 1) + ". " + sentences[i] + "\n";
    return "Voce revisa transcricoes automaticas de video (Whisper) e corrige APENAS erros claros de reconhecimento de fala.\n" +
      "Contexto do video (nome do arquivo/projeto): " + contextName + "\n" +
      "Vocabulario conhecido deste criador (nomes, termos tecnicos, marcas - use como referencia prioritaria quando uma palavra soar parecida foneticamente com um destes termos): " + gloss + "\n\n" +
      "Frases transcritas automaticamente, NA ORDEM EM QUE SAO FALADAS. Elas sao do mesmo video, " +
      "entao use as frases vizinhas como contexto para decidir se uma palavra faz sentido:\n" + lista + "\n" +
      "Regras:\n" +
      "1. Corrija SOMENTE palavras que claramente nao fazem sentido no contexto, ou que provavelmente sao erro de reconhecimento de fala (ex: um termo do vocabulario mal ouvido).\n" +
      "2. NAO reescreva por estilo, NAO mude a ordem das palavras, NAO adicione nem remova informacao que nao esteja implicita no erro de transcricao.\n" +
      "3. Se a frase ja estiver correta, devolva o mesmo texto e changed=false.\n" +
      "4. Devolva UM item por frase recebida, com 'n' igual ao numero dela na lista acima. Nao junte nem divida frases.\n" +
      "5. Em 'terms', liste apenas termos tecnicos/nomes proprios novos que aparecam corretos e que valha a pena lembrar para o futuro.\n" +
      "Responda em JSON.";
  };

  // Le o JSON devolvido pela IA. Casa cada frase pelo numero "n" (nao pela ordem):
  // um item fora de ordem aplicaria a correcao de uma frase em outra.
  var parseVerifyResponse = function (rawText, total) {
    if (!rawText) return null;
    var t = String(rawText).replace(/^\s+|\s+$/g, "");
    t = t.replace(/^```json\s*/i, "").replace(/^```\s*/, "").replace(/```\s*$/, "");
    var obj;
    try { obj = JSON.parse(t); } catch (e) { return null; }
    if (!obj) return null;
    var quantas = (typeof total === "number" && total > 0) ? total : 0;
    var itens = obj.frases;
    if (!itens || typeof itens.length !== "number") return null;
    if (quantas === 0) quantas = itens.length;
    var frases = [], k;
    for (k = 0; k < quantas; k++) frases.push(null);
    for (k = 0; k < itens.length; k++) {
      var it = itens[k];
      if (!it || typeof it.corrected !== "string") continue;
      var pos = parseInt(it.n, 10) - 1;
      if (isNaN(pos)) pos = k;
      if (pos < 0 || pos >= quantas) continue;
      frases[pos] = { corrected: it.corrected, changed: !!it.changed };
    }
    return { frases: frases, terms: (obj.terms && obj.terms.length) ? obj.terms : [] };
  };

  // ── PROVEDORES DE IA (legado; a revisao agora e do Claude, no servidor) ─────────────────────────────────────────
  //
  // So a "Verificacao com IA" usa um LLM (a divisao de legendas e 100% local).
  // O Gemini continua sendo o padrao, mas a cota gratuita dele ja foi cortada
  // mais de uma vez e os prompts do plano gratuito podem ser usados pelo Google
  // pra treino — ruim pra video de cliente. Quase todo o resto fala o mesmo
  // dialeto (OpenAI "/chat/completions"), entao UM codigo cobre Groq,
  // OpenRouter, OpenAI e modelos LOCAIS (Ollama, LM Studio), estes ultimos
  // sem rede, sem chave e sem enviar o texto pra ninguem.
  // Os nomes de modelo abaixo sao so o ponto de partida: mudam com o tempo e o
  // campo "Modelo" e editavel.
  var AI_PROVIDERS = [
    { id: "groq",       label: "Groq (gratis, rapido)",           base: "https://api.groq.com/openai/v1",    model: "llama-3.3-70b-versatile",           needsKey: true,
      note: "Chave gratis em console.groq.com. Rapido; cota diaria generosa no plano gratuito." },
    { id: "openrouter", label: "OpenRouter (varios modelos)",     base: "https://openrouter.ai/api/v1",      model: "meta-llama/llama-3.3-70b-instruct:free", needsKey: true,
      note: "Uma chave, centenas de modelos (alguns gratis). Confira o nome do modelo em openrouter.ai/models." },
    { id: "openai",     label: "OpenAI (pago)",                   base: "https://api.openai.com/v1",         model: "gpt-4o-mini",                       needsKey: true,
      note: "Pago por uso; centavos por video." },
    { id: "ollama",     label: "Ollama (local, sem internet)",    base: "http://localhost:11434/v1",         model: "qwen2.5:7b",                        needsKey: false,
      note: "Roda no seu PC. Instale o Ollama e rode: ollama pull qwen2.5:7b. Nada sai do computador." },
    { id: "lmstudio",   label: "LM Studio (local)",               base: "http://localhost:1234/v1",          model: "",                                  needsKey: false,
      note: "Roda no seu PC. Carregue um modelo no LM Studio e ligue o servidor local." },
    { id: "custom",     label: "Outro (compativel com OpenAI)",   base: "",                                  model: "",                                  needsKey: false,
      note: "Qualquer servico que aceite POST /chat/completions." }
  ];

  var findAiProvider = function (id) {
    for (var i = 0; i < AI_PROVIDERS.length; i++) if (AI_PROVIDERS[i].id === id) return AI_PROVIDERS[i];
    return AI_PROVIDERS[0];
  };

  var trimStr = function (t) { return String(t === undefined || t === null ? "" : t).replace(/^\s+|\s+$/g, ""); };

  // Uma chave POR provedor, num so campo salvo (JSON {"groq":"...",...}). Antes
  // era uma chave so: trocar de Groq pra OpenRouter mandava a chave do Groq no
  // cabecalho Authorization do outro servico.
  var readAiKeys = function () {
    try { var o = JSON.parse(getSetting(AI_KEY_KEY) || "{}"); return (o && typeof o === "object" && !o.length) ? o : {}; }
    catch (e) { return {}; }
  };
  var getAiKeyFor = function (id) { var o = readAiKeys(); return trimStr(o[id]); };
  var setAiKeyFor = function (id, valor) {
    var o = readAiKeys();
    if (trimStr(valor) === "") delete o[id]; else o[id] = trimStr(valor);
    saveSetting(AI_KEY_KEY, JSON.stringify(o));
  };

  // Configuracao efetiva: o que esta salvo, com o padrao do provedor por baixo.
  var aiProviderConfig = function () {
    var id = trimStr(getSetting(AI_PROVIDER_KEY));
    var prov = findAiProvider(id);
    var base = trimStr(getSetting(AI_BASE_URL_KEY)), model = trimStr(getSetting(AI_MODEL_KEY));
    var key = getAiKeyFor(prov.id);
    return {
      id: prov.id, label: prov.label, needsKey: prov.needsKey,
      base: (base !== "" ? base : prov.base).replace(/\/+$/, ""),
      model: model !== "" ? model : prov.model,
      key: key
    };
  };

  // Pronto pra usar? (pura)
  var aiIsReady = function (cfg) {
    if (!cfg) return false;
    if (trimStr(cfg.base) === "") return false;
    if (cfg.needsKey && trimStr(cfg.key) === "") return false;
    return true;
  };

  var OPENAI_JSON_HINT =
    "\n\nResponda SOMENTE com um objeto JSON valido (sem texto antes ou depois, sem ```), exatamente neste formato:\n" +
    "{\"frases\":[{\"n\":1,\"corrected\":\"texto da frase 1\",\"changed\":false}],\"terms\":[]}";

  // Corpo do POST /chat/completions (puro).
  var buildOpenAiVerifyPayload = function (model, prompt, jsonMode) {
    var p = {
      messages: [
        { role: "system", content: "Voce e um revisor de legendas em portugues. Responda apenas JSON." },
        { role: "user", content: prompt + OPENAI_JSON_HINT }
      ],
      temperature: 0.1
    };
    if (trimStr(model) !== "") p.model = trimStr(model);
    if (jsonMode) p.response_format = { type: "json_object" };
    return p;
  };

  // Resposta do /chat/completions -> { text } | { error } (pura)
  var parseOpenAiHttpEnvelope = function (rawBody) {
    try {
      var env = JSON.parse(rawBody);
      if (env.error) {
        var m = typeof env.error === "string" ? env.error : (env.error.message || env.error.code || "Erro da API");
        return { error: String(m) };
      }
      var ch = env.choices && env.choices[0];
      var text = ch && ch.message && typeof ch.message.content === "string" ? ch.message.content : null;
      if (!text || trimStr(text) === "") return { error: "Resposta vazia do modelo." };
      return { text: text };
    } catch (e) { return { error: "Resposta invalida do servico de IA." }; }
  };

  // Erros que se repetem em todo lote: nao vale insistir (pura).
  var isFatalAiError = function (msg) {
    var m = String(msg).toLowerCase();
    // Frases inteiras: um simples "rate" casava "generate", "accurate"... e um
    // erro recuperavel (ex.: "Failed to generate JSON") abortava a verificacao.
    var frases = ["quota", "rate limit", "rate_limit", "too many requests", "resource_exhausted", "exhausted",
                  "api key", "api_key", "apikey", "permission", "unauthenticated", "unauthorized",
                  "invalid_api", "incorrect api", "insufficient", "billing"];
    for (var i = 0; i < frases.length; i++) if (m.indexOf(frases[i]) > -1) return true;
    return /(^|[^0-9])(401|402|403|429)([^0-9]|$)/.test(m);
  };

  // Modelos "que pensam" (qwen3, deepseek-r1 locais) devolvem <think>...</think>
  // e/ou texto em volta do JSON. Fica so o objeto.
  var cleanLlmJson = function (t) {
    t = String(t === undefined || t === null ? "" : t).replace(/<think>[\s\S]*?<\/think>/gi, "");
    var a = t.indexOf("{"), b = t.lastIndexOf("}");
    return (a > -1 && b > a) ? t.substring(a, b + 1) : t;
  };

  // O comando passa por um .bat: % " ^ & | < > quebram a linha (ou injetam
  // outro comando). Chave e endereco normais nunca tem esses caracteres.
  var isSafeForBat = function (t) { return !/[%"^&|<>\r\n]/.test(String(t)); };

  var openAiReqCounter = 0;
  var callOpenAiVerify = function (sentences, contextName, glossaryTerms, cfg, tempFolder) {
    if (!aiIsReady(cfg)) return { erro: "a IA escolhida nao esta configurada (falta chave ou endereco)", fatal: true };
    if (!sentences || !sentences.length) return { erro: "nada pra verificar", fatal: false };
    openAiReqCounter++;
    var reqFile  = new File(tempFolder.fsName + "/ai_req_"  + openAiReqCounter + ".json");
    var respFile = new File(tempFolder.fsName + "/ai_resp_" + openAiReqCounter + ".json");
    var prompt = buildVerifyPrompt(sentences, contextName, glossaryTerms);
    var url = cfg.base + "/chat/completions";
    var local = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(cfg.base);
    if (!isSafeForBat(cfg.key) || !isSafeForBat(cfg.base))
      return { erro: "a chave ou o endereco tem um caractere que o painel nao consegue enviar com seguranca (% \" ^ & | < >). Confira se copiou certo.", fatal: true };
    var result = null, tentativa, body, env;
    try {
      // 1a tentativa com response_format=json_object; se o servidor nao
      // aceitar (alguns modelos locais), repete sem ele.
      for (tentativa = 0; tentativa < 2; tentativa++) {
        reqFile.open("w"); reqFile.encoding = "UTF-8";
        reqFile.write(JSON.stringify(buildOpenAiVerifyPayload(cfg.model, prompt, tentativa === 0)));
        reqFile.close();
        if (respFile.exists) respFile.remove();
        var cmd = 'curl -s -S --max-time ' + (local ? 240 : 120) + ' -X POST -H "Content-Type: application/json"';
        if (trimStr(cfg.key) !== "") cmd += ' -H "Authorization: Bearer ' + trimStr(cfg.key) + '"';
        cmd += ' --data-binary "@' + reqFile.fsName.replace(/\\/g, "/") + '" "' + url + '"' +
               ' -o "' + respFile.fsName.replace(/\\/g, "/") + '"';
        try { runCommandHidden(cmd, tempFolder); }
        catch (e) { return { erro: "nao consegui chamar a internet daqui", fatal: false }; }
        if (!respFile.exists || respFile.length === 0)
          return { erro: local ? "o servidor local de IA nao respondeu (" + cfg.label + " esta aberto?)"
                               : "o servico de IA nao respondeu (sem internet, ou a chamada estourou o tempo)", fatal: local };
        respFile.open("r"); respFile.encoding = "UTF-8"; body = respFile.read(); respFile.close();
        env = parseOpenAiHttpEnvelope(body);
        if (env.error && tentativa === 0 && String(env.error).toLowerCase().indexOf("response_format") > -1) continue;
        break;
      }
      if (env.error) return { erro: String(env.error), fatal: isFatalAiError(env.error) };
      result = parseVerifyResponse(cleanLlmJson(env.text), sentences.length);
      if (!result) result = { erro: "nao entendi a resposta da IA (pode ter vindo cortada ou fora do formato)", fatal: false };
    } catch (e2) { result = { erro: "erro ao falar com a IA: " + e2.toString(), fatal: false }; }
    finally {
      try { if (reqFile.exists) reqFile.remove(); } catch (e3) {}
      try { if (respFile.exists) respFile.remove(); } catch (e4) {}
    }
    return result;
  };

  // Ponto unico: escolhe o provedor.
  var callAiVerify = function (sentences, contextName, glossaryTerms, cfg, tempFolder) {
    return callOpenAiVerify(sentences, contextName, glossaryTerms, cfg, tempFolder);
  };

  // Botao "Testar": uma frase de mentira, pra ver se chave/endereco/modelo respondem.
  var testAiProvider = function () {
    var cfg = aiProviderConfig();
    if (!aiIsReady(cfg)) {
      alert("Falta preencher " + (cfg.needsKey ? "a chave" : "o endereco") +
            " de " + cfg.label + ".");
      return;
    }
    var temp = new Folder(TEMP_FOLDER_PATH + "/" + SCRIPT_TEMP_SUBFOLDER);
    try { if (!temp.exists) temp.create(); } catch (e) {}
    var r = callAiVerify(["Eu vou no mercado comprar paes"], "teste", [], cfg, temp);
    if (r && r.erro) alert("A IA respondeu com erro:\n\n" + r.erro);
    else alert("Funcionou: " + cfg.label + (cfg.model ? " (" + cfg.model + ")" : "") + " respondeu direitinho.");
  };

  // ── HYBRID COMBINER ──────────────────────────────────────────────────────────
  // Casa o texto (limpo/corrigido pelo Gemini) da transcricao por frase com os
  // timings palavra-a-palavra. Antes era por indice, o que desalinhava tudo
  // quando o Gemini juntava ou separava palavras. Agora e por LCS.
  var combineSeparateTextLayers = function (wordData, sentenceData) {
    if (!sentenceData || !sentenceData.segments || !wordData || !wordData.segments)
      throw new Error("Dados invalidos para modo Sentence + Word Timing");

    var wt = [], i, j;
    for (i = 0; i < wordData.segments.length; i++) {
      var seg = wordData.segments[i];
      if (seg.words) for (j = 0; j < seg.words.length; j++) wt.push(seg.words[j]);
    }
    wt.sort(function (a, b) { return parseFloat(a.start) - parseFloat(b.start); });

    var combined = [];
    for (i = 0; i < sentenceData.segments.length; i++) {
      var ss = sentenceData.segments[i];
      var sw = splitWords(ss.text);
      if (sw.length === 0) continue;
      var sStart = parseFloat(ss.start), sEnd = parseFloat(ss.end);
      if (isNaN(sStart) || isNaN(sEnd) || sEnd <= sStart) continue;

      var inSeg = [];
      for (var w = 0; w < wt.length; w++) {
        var a = parseFloat(wt[w].start), b = parseFloat(wt[w].end);
        if (isNaN(a) || isNaN(b)) continue;
        var mid = (a + b) / 2;
        if (mid >= sStart - 0.05 && mid <= sEnd + 0.05) inSeg.push(wt[w]);
      }

      var hyb = { start: sStart, end: sEnd, text: ss.text, words: [] };
      var timedTexts = [];
      for (j = 0; j < inSeg.length; j++) timedTexts.push(String(inSeg[j].word || ""));

      var pairs = alignTokens(timedTexts, sw);
      var lastEnd = sStart, out = [];
      for (var p = 0; p < pairs.length; p++) {
        var ai = pairs[p][0], bi = pairs[p][1];
        if (bi < 0) continue; // palavra do timing que sumiu no texto corrigido
        if (ai >= 0) {
          var st = parseFloat(inSeg[ai].start), en = parseFloat(inSeg[ai].end);
          if (isNaN(st)) st = lastEnd;
          if (isNaN(en) || en <= st) en = st + 0.12;
          out.push({ word: sw[bi], start: st, end: en, _fixed: true });
          lastEnd = en;
        } else {
          out.push({ word: sw[bi], start: null, end: null, _fixed: false });
        }
      }
      // Interpola os tempos das palavras nao casadas
      for (j = 0; j < out.length; j++) {
        if (out[j]._fixed) continue;
        var prevEnd = sStart, nextStart = sEnd, k;
        for (k = j - 1; k >= 0; k--) if (out[k]._fixed) { prevEnd = out[k].end; break; }
        for (k = j + 1; k < out.length; k++) if (out[k]._fixed) { nextStart = out[k].start; break; }
        var runStart = j, runEnd = j;
        while (runEnd + 1 < out.length && !out[runEnd + 1]._fixed) runEnd++;
        var n = runEnd - runStart + 1;
        var span = Math.max(nextStart - prevEnd, 0.08 * n);
        for (k = 0; k < n; k++) {
          out[runStart + k].start = prevEnd + (span * k) / n;
          out[runStart + k].end   = prevEnd + (span * (k + 1)) / n;
          out[runStart + k]._fixed = true;
        }
        j = runEnd;
      }
      for (j = 0; j < out.length; j++) hyb.words.push({ word: out[j].word, start: out[j].start, end: out[j].end });
      if (hyb.words.length > 0) combined.push(hyb);
    }
    if (combined.length === 0) throw new Error("Nao foi possivel casar frases com timings.");
    return combined;
  };

  // ── CHECKPOINT ────────────────────────────────────────────────────────────────
  var getCheckpointFile = function () { return new File(TEMP_FOLDER_PATH + "/" + SCRIPT_TEMP_SUBFOLDER + "/" + CHECKPOINT_FILENAME); };
  var saveCheckpoint = function (data) {
    try {
      new Folder(TEMP_FOLDER_PATH + "/" + SCRIPT_TEMP_SUBFOLDER).create();
      var f = getCheckpointFile();
      f.open("w"); f.encoding = "UTF-8"; f.write(JSON.stringify(data)); f.close();
    } catch (e) {}
  };
  var loadCheckpoint  = function () { try { var f = getCheckpointFile(); if (!f.exists) return null; f.open("r"); f.encoding = "UTF-8"; var t = f.read(); f.close(); return JSON.parse(t); } catch (e) { return null; } };
  var clearCheckpoint = function () { try { var f = getCheckpointFile(); if (f.exists) f.remove(); } catch (e) {} };
  var hasCheckpoint   = function () { try { return getCheckpointFile().exists; } catch (e) { return false; } };

  // ── PROGRESS ─────────────────────────────────────────────────────────────────
  // Mostrar/esconder o progresso muda a altura do conteudo, entao a medida
  // guardada para a rolagem precisa ser refeita.
  var setProgressVisible = function (v) {
    try {
      if (progressGroup) progressGroup.visible = v;
      if (win) {
        win.layout.layout(true);
        if ($.global.aeWhisperInvalidateScroll) $.global.aeWhisperInvalidateScroll();
        win.update();
      }
    } catch (e) {}
  };
  var updateProgressUI = function (done, total) {
    try {
      if (progressLabel) progressLabel.text = "Processando: " + done + " / " + total;
      if (progressBar) { progressBar.maxvalue = total > 0 ? total : 1; progressBar.value = Math.min(done, total); }
      if (win) win.update();
    } catch (e) {}
  };

  // ── ZOOM RHYTHM ──────────────────────────────────────────────────────────────
  var getZoomTargetForGroup = function (idx, total, zIn, zOut) {
    if (idx === 0 || idx === total - 1) return 100;
    return (idx - 1) % 2 === 0 ? zIn : zOut;
  };

  var applyZoomRhythm = function (comp, zoomInVal, zoomOutVal) {
    var all = [], pi;
    for (pi = 1; pi <= comp.numLayers; pi++) if (isSubtitleLayer(comp.layer(pi))) all.push(comp.layer(pi));
    if (all.length === 0) return;
    all.sort(function (a, b) { return a.inPoint - b.inPoint; });
    var groups = [];
    for (var i = 0; i < all.length; i++) {
      var ll = all[i], placed = false;
      for (var g = 0; g < groups.length; g++) {
        if (Math.abs(groups[g].out - ll.outPoint) < 0.02) { groups[g].layers.push(ll); if (ll.inPoint < groups[g].inp) groups[g].inp = ll.inPoint; placed = true; break; }
      }
      if (!placed) groups.push({ out: ll.outPoint, inp: ll.inPoint, layers: [ll] });
    }
    groups.sort(function (a, b) { return a.inp - b.inp; });
    var fd = comp.frameDuration > 0 ? comp.frameDuration : 1 / 30;
    var animDur = ZOOM_ANIM_FRAMES * fd, prevScale = 100;
    for (var gi = 0; gi < groups.length; gi++) {
      var grp = groups[gi], target = getZoomTargetForGroup(gi, groups.length, zoomInVal, zoomOutVal);
      for (var li = 0; li < grp.layers.length; li++) {
        var sp = grp.layers[li].property("Transform").property("Scale");
        while (sp.numKeys > 0) sp.removeKey(1);
        sp.setValueAtTime(grp.inp, [prevScale, prevScale]);
        var k2t = grp.inp + animDur > grp.out - fd ? grp.inp + fd : grp.inp + animDur;
        sp.setValueAtTime(k2t, [target, target]);
      }
      prevScale = target;
    }
  };

  // ════════════════════════════════════════════════════════════════════════════
  // FILA DE GERACAO + AUTO-SAVE
  // ════════════════════════════════════════════════════════════════════════════
  var saveProjectNow = function (label) {
    try {
      if (app.project.file) { app.project.save(); return true; }
      // Projeto nunca salvo: pergunta o local UMA vez, depois salva sozinho
      if (!$.global.aeWhisperAskedSave) {
        $.global.aeWhisperAskedSave = true;
        var f = File.saveDialog("Salve o projeto uma vez para a fila poder auto-salvar", "After Effects:*.aep");
        if (f) { app.project.save(f); return true; }
      }
    } catch (e) {}
    return false;
  };

  var compNameSafe = function (c) { try { return c.name; } catch (e) { return "(comp removida)"; } };

  var refreshQueueUI = function () {
    try {
      var q = $.global.aeWhisperQueue || [];
      var done = $.global.aeWhisperDone || [];
      var inflight = $.global.aeWhisperInFlight || [];
      var cur = $.global.aeWhisperJob ? $.global.aeWhisperJob.compName : null;
      var ahead = inflight.length > 0 ? ("   |   " + inflight.length + " transcrevendo") : "";
      var hasSomething = !!(cur || q.length > 0 || inflight.length > 0 || done.length > 0);
      if (queueLabel) {
        if (cur) queueLabel.text = "Fila: gerando \"" + cur + "\"" + ahead + "   |   " + q.length + " na espera   |   " + done.length + " prontas";
        else if (q.length > 0 || inflight.length > 0) queueLabel.text = "Fila:" + (ahead || " ") + "   " + q.length + " na espera   |   " + done.length + " prontas";
        else queueLabel.text = done.length > 0 ? ("Fila concluida - " + done.length + " legenda(s) gerada(s)") : "Fila vazia";
      }
      if (queueList) {
        queueList.removeAll();
        var i;
        for (i = 0; i < done.length; i++) queueList.add("item", "\u2713  " + done[i]);
        if (cur) queueList.add("item", "\u25B6  " + cur + "  (montando camadas...)");
        // Jobs ja no servidor: transcrevendo adiantado enquanto o AE monta.
        for (i = 0; i < inflight.length; i++) {
          if (cur && inflight[i].compName === cur) continue;
          queueList.add("item", "\u21BB  " + inflight[i].compName + "  (" + (inflight[i].stage === "review" ? "aguardando revisao na Central" : "transcrevendo no servidor") + ")");
        }
        for (i = 0; i < q.length; i++) queueList.add("item", "\u00B7  " + compNameSafe(q[i].targetComp));
      }
      // So relayouta quando a visibilidade REALMENTE muda de estado \u2014 isto e
      // chamado a cada ciclo de poll durante o processamento, e refazer o
      // layout toda hora causaria flicker.
      var wasVisible = queueLabel ? queueLabel.visible : false;
      if (wasVisible !== hasSomething) {
        if (queueLabel) queueLabel.visible = hasSomething;
        if (queueList) queueList.visible = hasSomething;
        try { if (win) { win.layout.layout(true); if ($.global.aeWhisperInvalidateScroll) $.global.aeWhisperInvalidateScroll(); } } catch (e2) {}
      }
      if (win) win.update();
    } catch (e) {}
  };

  // ── FINALIZE ─────────────────────────────────────────────────────────────────
  var finalizeTranscription = function (comp, job) {
    try {
      var s = job && job.settings;
      if (s && s.zoomRhythm) {
        app.beginUndoGroup("Whisper: Zoom");
        try { applyZoomRhythm(comp, s.zoomInVal, s.zoomOutVal); } catch (e) {}
        app.endUndoGroup();
      }
      var idx = [], pi;
      for (pi = 1; pi <= comp.numLayers; pi++) if (isSubtitleLayer(comp.layer(pi))) idx.push(comp.layer(pi).index);
      var pcName = PRECOMP_BASE_NAME + comp.name, pc = null;
      if (idx.length > 0) {
        app.beginUndoGroup("Whisper: Precompose");
        try { pc = comp.layers.precompose(idx, pcName, true); } catch (e) {}
        app.endUndoGroup();
      }
      // Animacao automatica ao gerar: DESLIGADA por padrao (a transcricao so
      // cria as camadas). Liga na aba Animacao > Zoom e automatico. Roda DEPOIS
      // de pre-compor, ja dentro da pre-comp de legenda.
      if (getSetting(MOTION_AUTO_KEY) === "true" && pc) {
        var comboAuto = loadMotionCombo();
        if (!motionComboIsEmpty(comboAuto)) {
          var camadasAuto = [];
          for (pi = 1; pi <= pc.numLayers; pi++) if (isSubtitleLayer(pc.layer(pi))) camadasAuto.push(pc.layer(pi));
          app.beginUndoGroup("AeWhisper: Animar");
          try { applyMotionToLayers(camadasAuto, comboAuto, pc.frameDuration); } catch (eM) {}
          app.endUndoGroup();
        }
      }
      try {
        var folder = null, i;
        for (i = 1; i <= app.project.numItems; i++) if (app.project.item(i) instanceof FolderItem && app.project.item(i).name === LEGENDAS_FOLDER_NAME) { folder = app.project.item(i); break; }
        if (!folder) folder = app.project.items.addFolder(LEGENDAS_FOLDER_NAME);
        for (i = 1; i <= app.project.numItems; i++) if (app.project.item(i) instanceof CompItem && app.project.item(i).name === pcName) { app.project.item(i).parentFolder = folder; break; }
      } catch (e) {}
      clearCheckpoint();
      $.global.aeWhisperJob = null;
      if (uiResumeBtn) try { uiResumeBtn.visible = false; } catch (e) {}

      // ── SALVA O PROJETO a cada legenda concluida (pedido do usuario) ──────
      saveProjectNow(comp.name);
      if ($.global.aeWhisperDone) $.global.aeWhisperDone.push(comp.name);

      if ($.global.aeWhisperQueue && $.global.aeWhisperQueue.length > 0) {
        refreshQueueUI();
        app.scheduleTask("$.global.processNextInQueue()", 800, false);
      } else {
        setProgressVisible(false);
        refreshQueueUI();
        if ($.global.isProcessingQueue) $.global.processNextInQueue();
      }
    } catch (e) { if (typeof $.global.processNextInQueue === "function") $.global.processNextInQueue(); }
  };

  // Le da UI os parametros de transcricao. Compartilhado pelo caminho serial
  // e pelo pipeline (que precisa dos mesmos valores na hora de SUBMETER).
  var currentTranscribeParams = function () {
    var modeIndex = transcriptionLevelDropdown && transcriptionLevelDropdown.selection
      ? transcriptionLevelDropdown.selection.index : 0;
    var isCascadeMode = modeIndex === 2;
    var isSeparate    = modeIndex === 1;
    var glossaryJson  = "";
    try {
      var g = loadGlossaryFile() || [];
      // Os termos das suas regras tambem entram no glossario: o Whisper passa a
      // ouvir "Persona" ja sabendo como se escreve (ajuda o decoder e a
      // correcao por semelhanca do servidor), e a regra fecha o que sobrar.
      var gr = getRules(), gi2, gt, tem = {}, gz;
      for (gz = 0; gz < g.length; gz++) tem[String(g[gz])] = true;
      g = g.slice(0);
      for (gi2 = 0; gi2 < gr.length; gi2++) {
        gt = gr[gi2].term;
        // Termo curto no glossario deixa a correcao por semelhanca do servidor
        // reescrever palavras comuns parecidas ("Caso" -> "casa").
        if (gt.length < 5 && gt.indexOf(" ") === -1) continue;
        if (!tem[gt]) { tem[gt] = true; g.push(gt); }
      }
      if (g.length > 0) glossaryJson = JSON.stringify(g);
    } catch (e) {}
    // Modo unico do After: uma passada "hybrid" (palavra + frase) e a Central revisa.
    if (AEW_SIMPLE) { isCascadeMode = false; isSeparate = true; }
    return {
      isCascadeMode: isCascadeMode,
      isSeparate:    isSeparate,
      apiLevel:      isCascadeMode ? "word" : "sentence",
      // No pipeline o modo "separate" usa SEMPRE hybrid (uma passada so).
      jobLevel:      isSeparate ? "hybrid" : (isCascadeMode ? "word" : "sentence"),
      geminiKey:     "",
      langCode:      languageInput ? languageInput.text : "",
      glossaryJson:  glossaryJson
    };
  };

  // Submete um item da fila ao servidor sem esperar. Devolve o handle do job
  // (ou null se o servidor nao suportar /jobs).
  var submitJobForQueueItem = function (item) {
    var tempFolder = new Folder(TEMP_FOLDER_PATH + "/" + SCRIPT_TEMP_SUBFOLDER);
    if (!tempFolder.exists && !tempFolder.create()) return null;
    var P = currentTranscribeParams();
    var nm = "";
    try { nm = item.targetComp.name; } catch (e) { nm = "(comp removida)"; }

    var sub = submitTranscriptionJob(item.audioFile, P.jobLevel, tempFolder,
                                     P.geminiKey, P.langCode, P.glossaryJson, nm);
    if (!sub) return null;
    return {
      jobId:      sub.jobId,
      safeCopy:   sub.safeCopy,
      targetComp: item.targetComp,
      compName:   nm,
      audioFile:  item.audioFile,
      params:     P
    };
  };

  // ════════════════════════════════════════════════════════════════════════════
  // ETAPA COMUM: dados transcritos -> job de montagem
  //
  // Antes este bloco existia DUPLICADO em buildFromTranscriptionResult (caminho
  // pipeline) e em runTranscriptionProcess (caminho serial), com pequenas
  // divergencias acidentais entre as duas copias — ex: uma tratava
  // frameDuration<=0 chamando processNextInQueue e a outra so dava return,
  // travando a fila. Agora e UMA funcao so, entao qualquer refino de timing
  // (ou correcao futura) vale automaticamente pros dois caminhos.
  // ════════════════════════════════════════════════════════════════════════════
  var startBuildJob = function (comp, transcriptionData, sentenceData, isSeparate, isCascadeMode, fullText) {
    if (forceRtlCheckbox) isRtlMode = forceRtlCheckbox.value;
    var lang = transcriptionData ? transcriptionData.language : null;
    if (!isRtlMode && lang && indexOfArray(RTL_LANGUAGES, lang) > -1) {
      isRtlMode = true;
      if (forceRtlCheckbox) forceRtlCheckbox.value = true;
    }

    var processedSegments;
    if (isSeparate && sentenceData) {
      try { processedSegments = combineSeparateTextLayers(transcriptionData, sentenceData); }
      catch (e) { processedSegments = transcriptionData.segments; isSeparate = false; }
    } else { processedSegments = transcriptionData ? transcriptionData.segments : null; }

    if (!processedSegments || processedSegments.length === 0) {
      if (fullText) {
        app.beginUndoGroup("Whisper: Full Text");
        try {
          var fl = comp.layers.addText(fullText);
          fl.name = "Full Transcription"; fl.inPoint = 0; fl.outPoint = comp.duration || 10;
        } catch (e) {}
        app.endUndoGroup();
      }
      $.global.processNextInQueue();
      return false;
    }
    if (comp.frameDuration <= 0) { $.global.processNextInQueue(); return false; }

    var jobSettings = settingsFromUI();
    jobSettings.rtl        = isRtlMode;
    jobSettings.zoomInVal  = getZoomIn();
    jobSettings.zoomOutVal = getZoomOut();

    // ── REGRAS DE TERMOS (etapa automatica) ─────────────────────────────────
    // "Persona" sempre assim, nunca "persona" nem "Per sona". Roda antes do
    // refino de tempo pra palavras que viraram uma so ja entrarem com o
    // inicio da primeira e o fim da ultima.
    try {
      var trocasRegra = applyRulesToSegments(processedSegments, getRules());
      if (trocasRegra.length > 0) {
        logQueueEvent(comp.name + ": " + trocasRegra.length + " termo(s) corrigido(s) pelas suas regras (" +
                      trocasRegra[0].de + " → " + trocasRegra[0].para + (trocasRegra.length > 1 ? ", ..." : "") + ").");
      }
    } catch (eRegra) {}

    // ── REFINO DE TIMING (etapa automatica) ─────────────────────────────────
    // Roda antes de qualquer camada existir: conserta sobreposicao temporal,
    // fecha micro-buracos e garante duracao minima legivel. Ver
    // refineSpeechTiming() para o detalhe de cada correcao.
    try {
      var fdComp = comp.frameDuration > 0 ? comp.frameDuration : 1 / 30;
      var ref = refineSegmentsTiming(processedSegments, {
        minDur:        Math.max(jobSettings.minWordDur || 0, fdComp * 2),
        maxGapToClose: jobSettings.maxGapToClose
      });
      processedSegments = ref.segments;
      if (ref.adjusted > 0) logQueueEvent(comp.name + ": refino de timing ajustou " + ref.adjusted + " item(ns).");
    } catch (eRef) {}

    saveCheckpoint({ compName: comp.name, segments: processedSegments, nextSeg: 0, isSeparateMode: isSeparate, isCascadeMode: isCascadeMode, settings: jobSettings });
    $.global.aeWhisperJob = { compName: comp.name, segments: processedSegments, nextSeg: 0, isSeparateMode: isSeparate, isCascadeMode: isCascadeMode, settings: jobSettings, cancelled: false };

    setProgressVisible(true);
    updateProgressUI(0, processedSegments.length);
    if (uiResumeBtn) try { uiResumeBtn.visible = false; } catch (e) {}
    if (typeof app.scheduleTask === "function") app.scheduleTask("$.global.aeWhisperProcessBatch()", 30, false);
    else $.global.aeWhisperProcessBatch();
    return true;
  };

  // Guarda as palavras que as DUAS passadas da transcricao disputaram e o
  // audio nao conseguiu desempatar. Ficam em $.global porque a revisao
  // acontece depois, noutra chamada — e e exatamente onde elas sao uteis: a
  // janela de revisao marca esses blocos com ⚠ e oferece a alternativa a um
  // clique, em vez de deixar voce reler a legenda inteira procurando o erro.
  var rememberDisputes = function (result, compName) {
    try {
      var lista = (result && result.disputed_words) || [];
      var pendentes = [];
      for (var i = 0; i < lista.length; i++) {
        if (lista[i] && lista[i].needs_review) pendentes.push(lista[i]);
      }
      // GUARDADAS POR COMPOSICAO. Uma unica variavel global era sobrescrita a
      // cada item da fila: com 3 comps, abrir a revisao da primeira mostrava
      // os avisos e as alternativas da TERCEIRA — e o botao "usar a
      // alternativa" ofereceria trocar por uma palavra de outro video.
      if (!$.global.aeWhisperDisputes) $.global.aeWhisperDisputes = {};
      $.global.aeWhisperDisputes["c:" + String(compName || "")] = pendentes;
      if (result && result.dual_pass && result.dual_pass.ran) {
        var trocadas = result.dual_pass.changed || 0;
        logQueueEvent("dois fatores: " + trocadas + " palavra(s) corrigida(s) pelo audio, " +
                      pendentes.length + " pra revisar.");
      }
    } catch (e) {}
  };

  // Recupera as disputas da comp que esta sendo revisada.
  //
  // Aceita casamento parcial porque a legenda vira uma PRE-COMP depois de
  // gerada ("Legendas - <comp>"), entao o nome de quem revisa nao e
  // literalmente o mesmo de quem transcreveu.
  //
  // MAS o casamento por "um contem o outro" era frouxo demais e devolvia as
  // disputas do VIDEO ERRADO: revisar "Reel 2" encontrava a chave de "Reel"
  // (porque "Reel 2".indexOf("Reel") > -1) e o painel mostrava ⚠ nos blocos
  // errados, oferecendo trocar por uma palavra de outro video -- exatamente o
  // problema que guardar por composicao tinha ido consertar. Agora o nome so
  // casa com a borda da pre-comp, e entre varios candidatos ganha o mais
  // especifico (o mais longo), nunca "o primeiro que o for..in devolveu".
  var disputesForComp = function (nome) {
    var mapa = $.global.aeWhisperDisputes;
    if (!mapa) return [];
    var alvo = String(nome || ""), k, chaveNome;
    if (mapa["c:" + alvo]) return mapa["c:" + alvo];

    var casa = function (a, b) {
      // b e o nucleo de a?
      //
      // Aceita so quando o que sobra e SEPARADOR de pre-comp -- "Legendas -
      // Reel" casa com "Reel" porque sobra "... - ". Nao aceita sufixo solto:
      // "Reel 2" deixaria sobrar " 2", e " 2" nao e separador, e OUTRO VIDEO.
      // Era por falta dessa distincao que as disputas vazavam entre comps.
      if (a === b) return true;
      var pos = a.indexOf(b);
      if (pos < 0) return false;
      var antes = a.substring(0, pos), depois = a.substring(pos + b.length);
      if (antes !== "" && !/[\-\/|:]\s*$/.test(antes)) return false;
      if (depois !== "" && !/^\s*[\-\/|:]/.test(depois)) return false;
      return true;
    };

    var melhor = null, melhorLen = -1;
    for (k in mapa) {
      if (!mapa.hasOwnProperty(k)) continue;
      chaveNome = k.substring(2);
      if (chaveNome === "") continue;
      if (!(casa(alvo, chaveNome) || casa(chaveNome, alvo))) continue;
      if (chaveNome.length > melhorLen) { melhorLen = chaveNome.length; melhor = mapa[k]; }
    }
    return melhor ? melhor : [];
  };

  // Recebe o JSON ja pronto do servidor e monta as camadas (caminho pipeline).
  var buildFromTranscriptionResult = function (result, head) {
    try {
      var comp = head.targetComp;
      markJobDelivered(head.jobId);
      if (!(comp instanceof CompItem)) { $.global.processNextInQueue(); return; }
      rememberDisputes(result, head.compName || comp.name);
      var P = head.params || currentTranscribeParams();
      var transcriptionData = { language: result.language, segments: result.segments };
      var sentenceData = result.sentence_segments
        ? { language: result.language, segments: result.sentence_segments } : null;
      startBuildJob(comp, transcriptionData, sentenceData, P.isSeparate, P.isCascadeMode, result.full_text);
    } catch (e) {
      try { $.global.aeWhisperFailed.push(head && head.compName ? head.compName : "(erro)"); } catch (e2) {}
      $.global.processNextInQueue();
    }
  };

  // ── TRANSCRIPTION PROCESS ────────────────────────────────────────────────────
  var runTranscriptionProcess = function (selectedAudioFile, targetComp) {
    if (!selectedAudioFile || !selectedAudioFile.exists) { alert("Arquivo de audio invalido."); return; }
    // Guarda o audio usado: o realinhamento forcado (apos uma correcao manual)
    // precisa do MESMO audio pra medir onde cai cada palavra nova. Sem isso o
    // usuario teria que reencontrar o arquivo toda vez.
    try { saveSetting(LAST_AUDIO_KEY, selectedAudioFile.fsName); } catch (eSv) {}
    try {
      var comp = targetComp || app.project.activeItem;
      if (!(comp instanceof CompItem)) { alert("Selecione uma composicao primeiro."); return; }

      var scriptTempFolder = new Folder(TEMP_FOLDER_PATH + "/" + SCRIPT_TEMP_SUBFOLDER);
      if (!scriptTempFolder.exists && !scriptTempFolder.create()) { alert("Nao foi possivel criar pasta temp."); return; }

      var P             = currentTranscribeParams();
      var isCascadeMode = P.isCascadeMode;
      var isSeparate    = P.isSeparate;
      var apiLevel      = P.apiLevel;
      var geminiKey     = P.geminiKey;
      var langCode      = P.langCode;

      var transcriptionData, sentenceData;
      try {
        if (isSeparate) {
          // Uma unica chamada "hybrid": o servidor faz UMA passada de
          // transcricao/alinhamento e devolve palavra + frase juntos.
          // Servidores antigos (.exe original) nao conhecem "hybrid" -> nesse
          // caso cai automaticamente para as 2 chamadas de antes.
          var hybridGlossary = "";
          try { var gTerms = loadGlossaryFile(); if (gTerms && gTerms.length > 0) hybridGlossary = JSON.stringify(gTerms); } catch (eg) {}
          var hybridData = null;
          try { hybridData = makeApiCall(selectedAudioFile, "hybrid", scriptTempFolder, geminiKey, langCode, hybridGlossary); }
          catch (eHybrid) { hybridData = null; }
          if (hybridData && hybridData.sentence_segments) {
            // As disputas sao lidas do resultado BRUTO do servidor. Este ramo
            // reconstroi transcriptionData com so dois campos, entao ler
            // depois (do objeto reconstruido) devolvia sempre vazio —
            // e o modo hibrido e justamente o caminho padrao, ou seja, o aviso
            // de disputa nunca aparecia pra quase ninguem.
            rememberDisputes(hybridData, comp.name);
            transcriptionData = { language: hybridData.language, segments: hybridData.segments };
            sentenceData      = { language: hybridData.language, segments: hybridData.sentence_segments };
          } else {
            transcriptionData = makeApiCall(selectedAudioFile, "word",     scriptTempFolder, "",        langCode);
            sentenceData      = makeApiCall(selectedAudioFile, "sentence", scriptTempFolder, geminiKey, langCode);
          }
        } else {
          transcriptionData = makeApiCall(selectedAudioFile, apiLevel, scriptTempFolder, apiLevel === "sentence" ? geminiKey : "", langCode);
        }
      } catch (e_api) {
        try { $.global.aeWhisperFailed.push(comp.name); } catch (eF) {}
        alert(e_api.toString());
        if (typeof $.global.processNextInQueue === "function") $.global.processNextInQueue();
        return;
      }

      try { new File(scriptTempFolder.fsName + "/word_"     + TEMP_RESPONSE_FILENAME).remove(); } catch (e) {}
      try { new File(scriptTempFolder.fsName + "/sentence_" + TEMP_RESPONSE_FILENAME).remove(); } catch (e) {}

      rememberDisputes(transcriptionData, comp.name);

      startBuildJob(comp, transcriptionData, sentenceData, isSeparate, isCascadeMode,
                    transcriptionData ? transcriptionData.full_text : null);
    } catch (e) {
      alert("Erro critico: " + e.toString());
      if (typeof $.global.processNextInQueue === "function") $.global.processNextInQueue();
    }
  };

  // ════════════════════════════════════════════════════════════════════════════
  // FILA: enfileira as comps selecionadas e processa UMA DE CADA VEZ.
  // O casamento comp <-> audio acontece agora, de uma vez, para que a fila rode
  // depois sem interromper com dialogos.
  // ════════════════════════════════════════════════════════════════════════════
  var enqueueSelectedComps = function () {
    var targets = [], i, q;
    for (i = 0; i < app.project.selection.length; i++) if (app.project.selection[i] instanceof CompItem) targets.push(app.project.selection[i]);
    if (targets.length === 0 && app.project.activeItem instanceof CompItem) targets.push(app.project.activeItem);
    if (targets.length === 0) { alert("Selecione as composicoes no painel Project (pode selecionar varias)."); return 0; }

    var folderPath = batchPathInput && batchPathInput.text !== "" ? batchPathInput.text : DEFAULT_BATCH_FOLDER;
    var audioFiles = listAudioFiles(folderPath);
    if (audioFiles.length === 0) {
      if (targets.length > 1) {
        alert("Para gerar em lote, aponte a pasta com os audios na aba Geracao.\n" +
              "Cada comp e casada com o audio de nome mais parecido.");
        return 0;
      }
      var single = File.openDialog("Selecionar audio", "Audio:*.wav;*.mp3;*.m4a;*.ogg;*.flac;*.aac;*.opus");
      if (!single) return 0;
      audioFiles = [single];
    }

    // 1a passada: so calcula os scores, sem abrir nenhuma caixa ainda. Isso
    // permite avisar o usuario ANTES de qualquer dialogo quantas comps vao
    // precisar de confirmacao manual do audio — sem esse aviso, selecionar
    // varias comps com nomes que nao batem bem com os arquivos podia abrir
    // varias caixas em sequencia sem contexto nenhum, e se uma delas perdia
    // o foco (comum com o AE atras do painel), parecia que tudo tinha
    // travado quando na verdade so estava esperando um clique invisivel.
    var matches = [], manualCount = 0;
    for (i = 0; i < targets.length; i++) {
      var m = bestAudioMatch(targets[i].name, audioFiles);
      matches.push(m);
      if (!(m.file && m.score >= 0.6)) manualCount++;
    }
    if (manualCount > 0) {
      alert(manualCount + " de " + targets.length + " composicao(oes) nao tem um audio com nome parecido o suficiente.\n" +
            "Uma caixa vai aparecer para cada uma, pedindo pra escolher o audio manualmente\n" +
            "(ou pular). Se a caixa nao aparecer na frente, procure na barra de tarefas.");
    }

    var added = 0, skipped = [], manualSeen = 0, cancelledRest = false;
    try { if (progressLabel) progressLabel.text = "Casando audios com as composicoes..."; setProgressVisible(true); if (win) win.update(); } catch (e) {}
    for (i = 0; i < targets.length && !cancelledRest; i++) {
      var dup = false;
      for (q = 0; q < $.global.aeWhisperQueue.length; q++) if ($.global.aeWhisperQueue[q].targetComp === targets[i]) { dup = true; break; }
      if (dup) continue;
      if ($.global.aeWhisperJob && $.global.aeWhisperJob.compName === targets[i].name) continue;

      try { if (progressLabel) { progressLabel.text = "Casando audio (" + (i + 1) + "/" + targets.length + "): " + compNameSafe(targets[i]); if (win) win.update(); } } catch (e) {}

      var match = matches[i];
      var audio;
      if (match.file && match.score >= 0.6) {
        audio = match.file;
      } else {
        manualSeen++;
        var picked = pickAudioFromList(targets[i].name, audioFiles, match.index, manualSeen, manualCount);
        audio = picked.file;
        if (picked.cancelAll) cancelledRest = true;
      }
      if (audio) { $.global.aeWhisperQueue.push({ audioFile: audio, targetComp: targets[i] }); added++; }
      else skipped.push(targets[i].name);
    }
    try { if (added === 0) setProgressVisible(false); } catch (e) {}
    if (skipped.length > 0) alert("Sem audio correspondente (pulados):\n" + skipped.join(", "));

    refreshQueueUI();
    return added;
  };

  // ── GENERATE (entry point) ───────────────────────────────────────────────────
  //
  // Decide o que fazer ao apertar "Gerar Legenda". Separado da UI (nao chama
  // alert/enqueue direto) pra poder ser testado fora do After Effects.
  //
  // O painel NAO checa o servidor antes de gerar, de proposito. A propria
  // requisicao ja e a checagem de verdade, e ela ja tem mensagem de erro
  // clara quando o servidor nao responde. Uma pre-checagem aqui so cria um
  // jeito NOVO da geracao ser bloqueada por engano — foi exatamente o que
  // aconteceu: o servidor estava rodando e o painel se recusava a gerar.
  // O indicador de status continua existindo, mas e so informativo.
  //
  //   "enqueueOnly" — ja existe fila/job rodando: so adiciona as comps
  //                   selecionadas no fim da fila.
  //   "generate"    — caminho normal: enfileira e comeca.
  var decideGenerateAction = function (busy) {
    return busy ? "enqueueOnly" : "generate";
  };

  // ── O SERVIDOR ESTA DE PE? ──────────────────────────────────────────────────
  //
  // Antes o painel descobria que o servidor estava desligado da pior forma
  // possivel: depois de escolher as comps, casar os audios, renderizar o audio
  // e chamar o curl -- ai aparecia um erro tecnico de conexao, e todo esse
  // trabalho tinha sido em vao. Uma pergunta de 50ms no inicio troca isso por
  // uma frase que diz o que fazer.
  var fetchServerHealth = function () {
    var tempFolder = new Folder(TEMP_FOLDER_PATH + "/" + SCRIPT_TEMP_SUBFOLDER);
    try { if (!tempFolder.exists) tempFolder.create(); } catch (e) { return null; }
    var respFile = new File(tempFolder.fsName + "/aew_health.json");
    try { if (respFile.exists) respFile.remove(); } catch (e) {}
    // --max-time curto de proposito: e um servidor local. Se ele nao responde
    // em 4s, ele nao esta pronto, e esperar mais so congela o AE.
    var cmd = 'curl -s -S --max-time 4 "' + HEALTH_URL + '"'
            + ' -o "' + respFile.fsName.replace(/\\/g, "/") + '"';
    var data = null;
    try { data = runCurlToFile(cmd, respFile); }
    catch (e) { data = null; }
    finally { try { if (respFile.exists) respFile.remove(); } catch (e2) {} }
    return data;
  };

  // Texto curto do estado do servidor, pro rotulo do painel.
  var serverStatusText = function (saude, modo) {
    if (!saude) return modo === "auto" ? "desligado (liga ao gerar)" : "DESLIGADO";
    if (saude.model_loaded === false) return "ligando (carregando o modelo)...";
    var partes = [];
    if (saude.model_size) {
      // AVISA QUANDO O MODELO FOI REBAIXADO.
      // O servidor troca por um modelo menor sozinho quando falta VRAM. Isso
      // e a maior diferenca de qualidade que existe aqui, e antes acontecia
      // em silencio: a legenda saia pior e nada no painel dizia por que.
      partes.push(String(saude.model_size) + (saude.model_size_auto_adjusted ? " (rebaixado!)" : ""));
    }
    if (saude.device) partes.push(String(saude.device).toUpperCase());
    if (typeof saude.vram_free_gb === "number") partes.push(saude.vram_free_gb.toFixed(1) + "GB livres");
    return "pronto" + (partes.length ? " · " + partes.join(" · ") : "");
  };

  // ════════════════════════════════════════════════════════════════════════════
  // CICLO DE VIDA DO SERVIDOR — "Gerar legenda" liga, o fim da fila desliga
  //
  // Antes: abrir o INICIAR SERVIDOR.bat na mao, esperar "SERVIDOR PRONTO",
  // lembrar de fechar depois. Esquecer aberto = o modelo ocupando ~4GB de VRAM
  // enquanto voce renderiza no After Effects (foi a causa de boa parte dos
  // "VRAM livre critica" dos logs).
  //
  // Tres modos (aba Geracao):
  //   auto   — liga ao gerar, desliga quando a fila acaba   (padrao)
  //   keep   — liga se precisar e deixa ligado
  //   manual — o painel nunca liga nem desliga nada (comportamento antigo)
  //
  // REGRA DE OURO: so desliga o que ELE ligou. Servidor que voce abriu na mao
  // pode estar atendendo outra coisa; o painel nao tem o direito de derruba-lo.
  //
  // E por causa do "painel pode morrer no meio" (AE travou, foi fechado), o
  // servidor ligado por aqui nasce com um vigia de ociosidade: sem job e sem
  // requisicao por SERVER_IDLE_MINUTES, ele se encerra sozinho.
  // ════════════════════════════════════════════════════════════════════════════
  var SERVER_BOOT_TIMEOUT_S = 300;
  var SERVER_IDLE_MINUTES   = 20;
  var SERVER_CONSOLE_FILE   = "aew_server_console.txt";
  var SERVER_EXIT_FILE      = "aew_server_exit.txt";

  var normalizeServerMode = function (m) {
    return (m === "keep" || m === "manual" || m === "auto") ? m : "auto";
  };

  var getServerMode = function () {
    // O lancador oculto (wscript) e coisa do Windows.
    if ($.os.indexOf("Windows") === -1) return "manual";
    return normalizeServerMode(getSetting(SERVER_MODE_KEY));
  };

  // Estado em $.global: sobrevive a fechar e reabrir o painel na mesma sessao
  // do AE (o servidor continua la, e o painel novo precisa saber que o
  // ligou).
  var serverState = function () {
    if (!$.global.aeWhisperServer) $.global.aeWhisperServer = { owned: false, leases: 0, boot: null, orphan: null, stopPending: false };
    return $.global.aeWhisperServer;
  };

  var serverIsReady = function (h) { return !!(h && h.model_loaded !== false); };

  // Decisao pura: o que fazer dado o modo e o que o /health respondeu.
  //   use    — ja esta de pe e pronto
  //   wait   — esta de pe mas ainda carregando o modelo
  //   manual — esta desligado e o modo e manual: nao mexer
  //   start  — esta desligado: ligar
  var planServerAccess = function (mode, health) {
    if (serverIsReady(health)) return "use";
    if (health && health.model_loaded === false) return "wait";
    if (mode === "manual") return "manual";
    return "start";
  };

  // So desliga no modo auto, so o que o painel ligou, e so quando ninguem
  // mais esta usando (fila, medicao no audio...).
  var shouldStopServer = function (mode, owned, leases) {
    return mode === "auto" && !!owned && leases <= 0;
  };

  // A pasta e valida se tem o servidor E o Python do ambiente dele.
  var isServerDirValid = function (dir) {
    try {
      if (!dir) return false;
      var f = (typeof dir === "string") ? new Folder(dir) : dir;
      if (!f.exists) return false;
      return new File(f.fsName + "/whisperAPI.py").exists &&
             new File(f.fsName + "/.venv/Scripts/python.exe").exists;
    } catch (e) { return false; }
  };

  var serverDirProblem = function (f) {
    try {
      if (!f || !f.exists) return "Essa pasta nao existe.";
      if (!new File(f.fsName + "/whisperAPI.py").exists)
        return "Nao achei o whisperAPI.py nessa pasta.\nEscolha a pasta \"server\" do AeWhisper.";
    } catch (e) {}
    return "Achei o whisperAPI.py, mas nao o ambiente do Python (.venv).\n\n" +
           "Rode o INSTALAR.bat que fica nessa pasta uma vez (ele instala as dependencias).";
  };

  var readFirstLine = function (file) {
    try {
      if (!file || !file.exists) return "";
      file.open("r"); file.encoding = "UTF-8";
      var t = file.read(); file.close();
      return String(t || "").split(/\r?\n/)[0].replace(/^\s+|\s+$/g, "");
    } catch (e) { return ""; }
  };

  // Onde fica o servidor? NUNCA assume um caminho fixo: a pasta do projeto ja
  // mudou de lugar e vai mudar de novo. Em ordem:
  //   1. o que voce escolheu (config.json)
  //   2. o que o INICIAR SERVIDOR.bat / INSTALAR.bat gravaram (server_dir.txt)
  //   3. ao lado do .jsx, se ele estiver rodando de dentro da pasta do projeto
  // Se nada servir, devolve null e quem chama pergunta uma vez.
  var findServerDir = function () {
    var cands = [], i;
    var salvo = getSetting(SERVER_DIR_KEY);
    if (salvo) cands.push(salvo);
    try {
      var pasta = getConfigFolder();
      if (pasta) {
        var reg = readFirstLine(new File(pasta.fsName + "/" + SERVER_DIR_FILENAME));
        if (reg) cands.push(reg);
      }
    } catch (e1) {}
    try {
      if ($.fileName) {
        var aqui = new File($.fileName).parent;
        if (aqui) {
          cands.push(aqui.fsName + "/server");
          if (aqui.parent) cands.push(aqui.parent.fsName + "/server");
        }
      }
    } catch (e2) {}
    for (i = 0; i < cands.length; i++) {
      if (isServerDirValid(cands[i])) return new Folder(cands[i]);
    }
    return null;
  };

  var askServerDir = function () {
    var f = null;
    try {
      f = Folder.selectDialog("O AeWhisper precisa saber onde esta o servidor. " +
                              "Escolha a pasta \"server\" (a que tem o whisperAPI.py).");
    } catch (e) { f = null; }
    if (!f) return null;
    if (!isServerDirValid(f)) { alert(serverDirProblem(f)); return null; }
    saveSetting(SERVER_DIR_KEY, f.fsName);
    return f;
  };

  // Texto do .bat que sobe o servidor. Pura (testavel).
  //  - chama o python.exe do .venv DIRETO, como o start_server.bat: o
  //    activate.bat guarda o caminho absoluto de onde o venv nasceu e quebra
  //    quando a pasta muda de lugar.
  //  - a saida vai pra um arquivo (janela oculta nao tem onde mostrar o erro);
  //  - o codigo de saida vai pra outro: e como o painel descobre que o
  //    processo MORREU, em vez de esperar 5 minutos por um servidor que nao
  //    vem.
  var buildServerLaunchBat = function (serverDirFs, idleMinutes, consolePath, exitPath) {
    var bs = function (t) { return String(t).replace(/\//g, "\\"); };
    var out = "@echo off\r\nchcp 65001>nul\r\n";
    out += 'cd /d "' + bs(serverDirFs) + '"\r\n';
    out += "set PYTHONUNBUFFERED=1\r\nset PYTHONUTF8=1\r\n";
    // Sempre marca o processo como "do painel": e assim que o servidor responde
    // /health managed=true e o painel sabe que pode desliga-lo. Um servidor
    // aberto na mao nunca tem esta marca.
    out += "set AEW_LAUNCHED_BY_PANEL=1\r\n";
    if (idleMinutes > 0) out += "set AEW_IDLE_SHUTDOWN_MIN=" + idleMinutes + "\r\n";
    out += '".venv\\Scripts\\python.exe" whisperAPI.py > "' + bs(consolePath) + '" 2>&1\r\n';
    out += 'echo %errorlevel% > "' + bs(exitPath) + '"\r\n';
    return out;
  };

  var bgRunnerVbs = null;
  var getBackgroundRunner = function (tempFolder) {
    if (bgRunnerVbs && bgRunnerVbs.exists) return bgRunnerVbs;
    try {
      var vbs = new File(tempFolder.fsName + "/aew_run_bg.vbs");
      vbs.open("w"); vbs.encoding = "UTF-8";
      // Igual ao runner oculto, mas com False: NAO espera terminar.
      vbs.write('Set sh = CreateObject("WScript.Shell")\r\n' +
                'sh.Run """" & WScript.Arguments(0) & """", 0, False\r\n');
      vbs.close();
      bgRunnerVbs = vbs;
      return vbs;
    } catch (e) { return null; }
  };

  var launchServerHidden = function (dir, idleMinutes) {
    var tempFolder = new Folder(TEMP_FOLDER_PATH + "/" + SCRIPT_TEMP_SUBFOLDER);
    try { if (!tempFolder.exists) tempFolder.create(); } catch (e) {}
    var consoleFile = new File(tempFolder.fsName + "/" + SERVER_CONSOLE_FILE);
    var exitFile    = new File(tempFolder.fsName + "/" + SERVER_EXIT_FILE);
    try { if (exitFile.exists) exitFile.remove(); } catch (e1) {}
    try { if (consoleFile.exists) consoleFile.remove(); } catch (e2) {}
    var vbs = getBackgroundRunner(tempFolder);
    if (!vbs) return { ok: false, error: "Nao consegui preparar o lancador do servidor (sem permissao na pasta temporaria?)." };
    try {
      var bat = new File(tempFolder.fsName + "/aew_server_launch.bat");
      bat.open("w"); bat.encoding = "UTF-8";
      bat.write(buildServerLaunchBat(dir.fsName, idleMinutes, consoleFile.fsName, exitFile.fsName));
      bat.close();
      system.callSystem('wscript.exe //nologo "' + vbs.fsName + '" "' + bat.fsName + '"');
    } catch (e3) { return { ok: false, error: "Nao consegui iniciar o servidor: " + e3.toString() }; }
    return { ok: true, console: consoleFile, exit: exitFile };
  };

  var tailOfFile = function (file, maxLines) {
    try {
      if (!file || !file.exists) return "";
      file.open("r"); file.encoding = "UTF-8";
      var t = String(file.read() || ""); file.close();
      var linhas = t.split(/\r?\n/), saida = [], i;
      for (i = 0; i < linhas.length; i++) if (linhas[i].replace(/\s+/g, "") !== "") saida.push(linhas[i]);
      return saida.slice(Math.max(0, saida.length - maxLines)).join("\n");
    } catch (e) { return ""; }
  };

  var bootFailureMessage = function (b, morreu) {
    var cabeca = morreu ? "O servidor abriu e fechou logo em seguida."
                        : "O servidor nao ficou pronto em " + SERVER_BOOT_TIMEOUT_S + " segundos.";
    var cauda = tailOfFile(b ? b.console : null, 12);
    return cabeca + "\n\n" +
           (cauda !== "" ? "Ultimas linhas dele:\n" + cauda + "\n\n" : "") +
           "Pra ver o erro completo, abra o INICIAR SERVIDOR.bat (a janela mostra tudo).";
  };

  var MANUAL_SERVER_MESSAGE =
    "O servidor de transcricao nao esta respondendo em:\n" + WHISPER_SERVER_BASE + "\n\n" +
    "Voce deixou o servidor em modo Manual. Abra o \"INICIAR SERVIDOR.bat\", espere a\n" +
    "mensagem \"SERVIDOR PRONTO\" e gere de novo — ou troque o modo na aba Geracao\n" +
    "pra \"Automatico\" e o painel liga sozinho.";

  // Termina a espera pelo servidor e avisa quem pediu.
  var finishBoot = function (ok, msg) {
    var st = serverState(), b = st.boot;
    st.boot = null;
    if (!b) return;
    if (ok) st.leases += b.cbs.length;
    // Falhou/cancelou com o processo ainda de pe (o modelo carrega ANTES da
    // porta abrir, entao um /shutdown agora seria recusado): vira "orfao" e o
    // vigia abaixo o derruba assim que ele responder — senao ficaria
    // segurando a VRAM ate o auto-desligamento.
    else if (b.launched && !(b.exit && b.exit.exists)) becomeOrphan(b);
    try { setProgressVisible(false); } catch (e1) {}
    for (var i = 0; i < b.cbs.length; i++) { try { b.cbs[i](ok, msg); } catch (e2) {} }
  };

  var becomeOrphan = function (b) {
    var st = serverState();
    st.orphan = { t0: b.t0, console: b.console, exit: b.exit };
    app.scheduleTask("$.global.aeWhisperServerReapStep()", 1500, false);
  };

  $.global.aeWhisperServerReapStep = function () {
    var st = $.global.aeWhisperServer;
    if (!st || !st.orphan) return;
    var o = st.orphan;
    var h = fetchServerHealth();
    if (serverIsReady(h)) {
      st.orphan = null;
      var parou = false;
      try { parou = stopServerNow(); } catch (e) {}
      if (!parou) st.stopPending = true;
      return;
    }
    var segundos = Math.floor((new Date().getTime() - o.t0) / 1000);
    var morreu = false;
    try { morreu = !!(o.exit && o.exit.exists); } catch (e2) {}
    if (morreu || segundos > SERVER_BOOT_TIMEOUT_S + 120) { st.orphan = null; return; }
    app.scheduleTask("$.global.aeWhisperServerReapStep()", 2000, false);
  };

  $.global.aeWhisperServerBootStep = function () {
    var st = $.global.aeWhisperServer;
    if (!st || !st.boot) return;
    var b = st.boot;
    if (b.cancelled) { finishBoot(false, null); return; }

    var segundos = Math.floor((new Date().getTime() - b.t0) / 1000);
    var h = fetchServerHealth();
    if (serverIsReady(h)) {
      st.owned = !!b.launched || !!h.managed;
      finishBoot(true, null);
      return;
    }
    // O processo que a gente lancou ja terminou? Entao nao adianta esperar.
    try {
      if (b.launched && b.exit && b.exit.exists) { finishBoot(false, bootFailureMessage(b, true)); return; }
    } catch (e) {}
    if (segundos > SERVER_BOOT_TIMEOUT_S) { finishBoot(false, bootFailureMessage(b, false)); return; }

    try {
      if (progressLabel) progressLabel.text = spinnerFrame() + "  Ligando o servidor... " + segundos +
                         "s (carregando o modelo na GPU)";
      setProgressVisible(true);
    } catch (e2) {}
    app.scheduleTask("$.global.aeWhisperServerBootStep()", 1500, false);
  };

  // Pede o servidor. Chama onReady(true) quando estiver pronto — ja contando
  // um "uso" que precisa ser devolvido com releaseServer() — ou
  // onReady(false, motivo). Pode chamar onReady na hora (ja estava de pe) ou
  // minutos depois (precisou ligar). Devolve o proprio onReady, que serve de
  // "senha" pra cancelAcquire().
  var acquireServer = function (onReady) {
    var st = serverState();
    var mode = getServerMode();
    var h = fetchServerHealth();

    // Acabou de mandar desligar e o servidor ainda esta terminando um job
    // (o /shutdown espera ate 2 min): usar agora e morrer no meio da fila.
    if (st.stopPending) {
      if (h) { onReady(false, "O servidor anterior ainda esta terminando um trabalho e vai desligar.\n\nEspere alguns segundos e gere de novo."); return onReady; }
      st.stopPending = false;
      $.sleep(1000);                       // deixa o processo antigo sumir de vez
    }

    var plan = planServerAccess(mode, h);

    if (plan === "use") {
      st.leases++;
      // So e "nosso" o servidor que SE DIZ ligado pelo painel (/health
      // managed). Nada de lembrar de uma vez anterior: o usuario pode ter
      // fechado aquele e aberto outro na mao.
      if (!st.boot) st.owned = !!(h && h.managed);
      onReady(true, null);
      return onReady;
    }
    if (plan === "manual") { onReady(false, MANUAL_SERVER_MESSAGE); return onReady; }

    if (!st.boot) {
      var info = { cbs: [], t0: new Date().getTime(), launched: false, console: null, exit: null, cancelled: false };
      if (plan === "start") {
        st.owned = false;
        if (st.orphan) {
          // Um processo que a gente lancou e "cancelou" ainda esta carregando:
          // reaproveita em vez de lancar um segundo (duas copias = o dobro de VRAM).
          info.launched = true; info.console = st.orphan.console; info.exit = st.orphan.exit; info.t0 = st.orphan.t0;
          st.orphan = null;
        } else {
          var dir = findServerDir();
          if (!dir) dir = askServerDir();
          if (!dir) {
            onReady(false, "Nao achei a pasta do servidor, entao nao consigo liga-lo sozinho.\n\n" +
                           "Escolha a pasta \"server\" quando o painel pedir, ou abra o INICIAR SERVIDOR.bat na mao.");
            return onReady;
          }
          var lr = launchServerHidden(dir, mode === "auto" ? SERVER_IDLE_MINUTES : 0);
          if (!lr.ok) { onReady(false, lr.error); return onReady; }
          info.launched = true; info.console = lr.console; info.exit = lr.exit;
        }
      }
      st.boot = info;
      app.scheduleTask("$.global.aeWhisperServerBootStep()", 1200, false);
    }
    st.boot.cbs.push(onReady);
    return onReady;
  };

  // Desiste de UM pedido que ainda espera o servidor ligar (nao chama o
  // callback dele). Se era o unico, cancela a subida.
  var cancelAcquire = function (ticket) {
    var st = serverState();
    if (!st.boot || !ticket) return;
    var novos = [], i;
    for (i = 0; i < st.boot.cbs.length; i++) if (st.boot.cbs[i] !== ticket) novos.push(st.boot.cbs[i]);
    st.boot.cbs = novos;
    if (novos.length === 0) finishBoot(false, null);
  };

  // Desliga agora (sem olhar quem ligou). Espera sumir, ate ~6s. Devolve true
  // se o servidor realmente saiu do ar.
  var stopServerNow = function () {
    var tempFolder = new Folder(TEMP_FOLDER_PATH + "/" + SCRIPT_TEMP_SUBFOLDER);
    try { if (!tempFolder.exists) tempFolder.create(); } catch (e) {}
    try {
      var cmd = 'curl -s -S --max-time 10' + AEW_HDR + ' -X POST "' + WHISPER_SERVER_BASE + '/shutdown"';
      runCommandHidden(cmd, tempFolder);
    } catch (e1) { return false; }
    for (var i = 0; i < 12; i++) {
      $.sleep(500);
      if (!fetchServerHealth()) return true;
    }
    return false;
  };

  // Devolve um "uso". Se foi o ultimo e o painel e quem ligou, desliga.
  // Devolve true se mandou desligar.
  var releaseServer = function () {
    var st = serverState();
    if (st.leases > 0) st.leases--;
    if (!shouldStopServer(getServerMode(), st.owned, st.leases)) return false;
    st.owned = false;
    var parou = false;
    try { parou = stopServerNow(); } catch (e) {}
    // Ainda de pe (terminando um job, ate ~2 min): ninguem pode adota-lo agora.
    if (!parou) st.stopPending = true;
    return true;
  };

  // A fila segura UM uso do servidor do comeco ao fim.
  var releaseQueueServer = function () {
    if (!$.global.aeWhisperQueueLease) return false;
    $.global.aeWhisperQueueLease = false;
    return releaseServer();
  };

  // Cancela TODA espera por servidor (botao Cancelar): avisa quem esperava e
  // derruba o processo que ficou carregando.
  var cancelServerBoot = function () {
    var st = serverState();
    if (st.boot) { st.boot.cancelled = true; finishBoot(false, null); }
  };

  var startQueueNow = function () {
    $.global.aeWhisperDone   = [];
    $.global.aeWhisperFailed = [];
    // Defesa: se a fila ja segurava um uso, este pedido extra nao pode virar
    // um uso fantasma que impediria o desligamento.
    if ($.global.aeWhisperQueueLease) { var st0 = serverState(); if (st0.leases > 1) st0.leases--; }
    $.global.aeWhisperQueueLease = true;
    try { flushPendingLearning(); } catch (e) {}
    $.global.processNextInQueue();
  };

  var generateSubtitles = function () {
    // "Gerando" tambem vale enquanto o servidor ainda liga: um segundo clique
    // nessa janela so enfileira, nao inicia uma segunda geracao.
    var busy = !!($.global.isProcessingQueue || $.global.aeWhisperGenerating ||
                  ($.global.aeWhisperJob && !$.global.aeWhisperJob.cancelled));

    if (decideGenerateAction(busy) === "enqueueOnly") {
      // Ja ha trabalho rodando, logo o servidor ja esta de pe (e a fila ja
      // segura o uso dele): so enfileira.
      var n = enqueueSelectedComps();
      if (n > 0) alert(n + " composicao(oes) adicionada(s) a fila.\nSerao processadas assim que a atual terminar.");
      return;
    }

    $.global.aeWhisperGenerating = true;
    var fim = function () { $.global.aeWhisperGenerating = false; };

    // 1) Pede o servidor ANTES de qualquer dialogo. Se precisar ligar, o
    //    processo sobe em segundo plano enquanto voce confirma os audios — a
    //    espera de carregar o modelo (a parte lenta) acontece em paralelo.
    var gate = { ready: null, msg: null, waiting: false };
    var seguir = function () {
      fim();
      if (gate.ready === true) { startQueueNow(); return; }
      $.global.aeWhisperQueue = [];
      refreshQueueUI();
      if (gate.msg) alert(gate.msg);
    };
    var ticket = acquireServer(function (ok, msg) {
      gate.ready = ok; gate.msg = msg;
      if (gate.waiting) seguir();
    });
    // Falhou na hora (modo manual, pasta nao achada): nem abre os dialogos.
    if (gate.ready === false) { fim(); if (gate.msg) alert(gate.msg); return; }

    // 2) Casa os audios (pode abrir dialogos).
    var added = 0;
    try { added = enqueueSelectedComps(); }
    catch (eEnq) { added = 0; }
    if (added === 0) {
      fim();
      if (gate.ready === true) releaseServer();
      else cancelAcquire(ticket);
      return;
    }

    // 3) Servidor pronto: segue. Ainda ligando: o BootStep chama quando acabar.
    if (gate.ready === null) {
      gate.waiting = true;
      try {
        if (progressLabel) progressLabel.text = "Ligando o servidor...";
        setProgressVisible(true);
      } catch (e) {}
      return;
    }
    seguir();
  };

  // ════════════════════════════════════════════════════════════════════════════
  // BATCH PROCESSOR (nao bloqueante)
  // ════════════════════════════════════════════════════════════════════════════
  $.global.aeWhisperProcessBatch = function () {
    var job = $.global.aeWhisperJob;
    if (!job || job.cancelled) { setProgressVisible(false); $.global.aeWhisperJob = null; return; }
    var comp = null, pi;
    for (pi = 1; pi <= app.project.numItems; pi++) if (app.project.item(pi) instanceof CompItem && app.project.item(pi).name === job.compName) { comp = app.project.item(pi); break; }
    if (!comp) { clearCheckpoint(); setProgressVisible(false); $.global.aeWhisperJob = null; return; }

    var s = job.settings, bEnd = Math.min(job.nextSeg + BATCH_SIZE, job.segments.length);
    var fd = comp.frameDuration > 0 ? comp.frameDuration : 1 / 30;
    var off = (typeof s.leadFrames === "number" ? s.leadFrames : DEFAULT_LEAD_FRAMES) * fd;
    var safeRJ = getSafeRect(comp, s), safeW = safeRJ.right - safeRJ.left;

    app.beginUndoGroup("Whisper Lote " + job.nextSeg + "-" + (bEnd - 1));
    var tpl = null, meas = null;
    try {
      tpl  = createStyleTemplate(comp, s);
      meas = createMeasurer(comp, tpl.doc);
      var layoutOpts = layoutOptsFor(comp, s);
      var subCenter  = getSubtitleCenter(comp, s);

      // OTIMIZACAO: antes cada camada custava DOIS trabalhos de texto —
      // addText(txt) ja escrevia o texto, e o setValue logo em seguida
      // reescrevia o documento inteiro por cima — mais uma leitura de
      // tpl.prop.value (ida e volta ao AE) por palavra. Agora o documento
      // do template e lido UMA vez por lote e so mutado a cada palavra, e a
      // camada nasce vazia (addText() sem argumento), com o texto definitivo
      // vindo num unico setValue. Em comps com centenas de palavras isso
      // elimina centenas de operacoes redundantes.
      var tplDoc = tpl.prop.value;
      // Destaque: a palavra-chave nasce ja com a cor escolhida. Como o
      // documento do template e reusado a cada palavra, a cor precisa ser
      // reposta TODA vez (inclusive de volta pra padrao), senao a primeira
      // palavra destacada contaminaria todas as seguintes.
      // Color Preset: applica o preset selecionado (se houver)
      // 'word' carrega o visual da palavra (destaque, peso da prosodia). Passar
      // o objeto inteiro, em vez de so um booleano de destaque, e o que permite
      // o negrito/italico vindos do servidor chegarem na camada — e o que faz
      // este caminho usar exatamente o MESMO codigo de pintura que o corretor.
      var makeWordLayer = function (txt, size, word) {
        var lyr = comp.layers.addText();
        tplDoc.text = txt;
        applyWordVisualToDoc(tplDoc, word, s, size);
        lyr.property("Source Text").setValue(tplDoc);
        return lyr;
      };
      // Flags calculadas por FRASE (nao por palavra isolada): o destaque so
      // faz sentido em relacao as outras palavras da mesma frase.
      var highlightFlagsFor = function (texts) {
        if (!s.highlightOn) {
          var none = [];
          for (var z = 0; z < texts.length; z++) none.push(false);
          return none;
        }
        return pickHighlightFlags(texts);
      };

      for (var i = job.nextSeg; i < bEnd; i++) {
        var seg = job.segments[i];

        // ── WORD CASCADE ──────────────────────────────────────────────────────
        if (job.isCascadeMode) {
          if (!seg.words || seg.words.length === 0) continue;
          var sEnd = parseFloat(seg.end) - off;
          var maxGrp = s.maxWords > 0 ? s.maxWords : 8;
          var wtxts = [], sj;
          for (sj = 0; sj < seg.words.length; sj++) wtxts.push(seg.words[sj].word || "");
          var scales = s.smartWeight ? analyzeWordImportance(wtxts) : null;
          var hlFlags = highlightFlagsFor(wtxts);
          var wIdx = 0;

          while (wIdx < seg.words.length) {
            var gEnd = Math.min(wIdx + maxGrp, seg.words.length), grp = [], gj;
            for (gj = wIdx; gj < gEnd; gj++) {
              var wd = seg.words[gj];
              var wt = (wd && typeof wd.word !== "undefined") ? String(wd.word) : "";
              wt = wt.replace(/^\s+|\s+$/g, "");
              if (wt === "") continue;
              if (wt.slice(-1) === ".") wt = wt.slice(0, -1);
              var wS = parseFloat(wd.start);
              if (wt === "" || isNaN(wS)) continue;
              var adjS = Math.max(0, wS - off);
              // Descritor visual da palavra: destaque (regra de texto) + peso
              // tipografico (prosodia medida pelo servidor no audio).
              var wVis = readServerStyle({ highlight: hlFlags[gj] }, wd);
              var wSize = wordFontSize(wVis, s, scales ? scales[gj] : 1);
              var wl = makeWordLayer(wt, wSize, wVis);
              wl.name = "C_" + i + "_" + gj;
              setLayerTiming(wl, adjS, comp.duration, comp.duration);
              // mede a CAMADA REAL (imune ao cache do sourceRectAtTime)
              var cbox = measureLayerBox(wl, measureTimeFor(wl, fd)) || meas.ink(wt, wSize);
              grp.push({
                layer: wl, text: wt, size: wSize, adjS: adjS, rawS: wS,
                adv: cbox.width + (s.strokeWidth || 0),
                ink: cbox, ref: meas.refBox(wSize), vis: wVis
              });
            }
            if (grp.length === 0) { wIdx = gEnd; continue; }

            // Mesmo teto de permanencia do modo bloco (ver blockOutFor): o
            // grupo some pouco depois da ultima palavra falada, em vez de
            // esperar a proxima. Sem isto, uma pausa no meio da frase deixava
            // o grupo parado na tela o silencio inteiro.
            var fimFalaGrp = grp[grp.length - 1].adjS;
            for (var fg = 0; fg < grp.length; fg++) {
              var eFg = parseFloat(seg.words[wIdx + fg] ? seg.words[wIdx + fg].end : NaN);
              if (!isNaN(eFg) && (eFg - off) > fimFalaGrp) fimFalaGrp = eFg - off;
            }
            // Checkpoint gravado por versao anterior nao tem tailHold: sem esta
            // guarda a conta viraria NaN e o teto sumiria sem avisar.
            var tetoTail = (typeof s.tailHold === "number") ? s.tailHold : DEFAULT_TAIL_HOLD;
            var tetoGrp = fimFalaGrp + tetoTail;
            var grpOut = gEnd < seg.words.length ? Math.max(0, parseFloat(seg.words[gEnd].start) - off) : sEnd;
            if (!isNaN(grpOut) && grpOut > tetoGrp) grpOut = tetoGrp;
            if (!grpOut || grpOut <= grp[0].adjS) grpOut = grp[0].adjS + Math.max(0.5, fd * 5);

            // gap real entre palavras + baseline comum
            var gaps = [], gi, maxSize = 0, asc = 0, desc = 0;
            for (gi = 0; gi < grp.length; gi++) {
              if (grp[gi].size > maxSize) maxSize = grp[gi].size;
              var a1 = Math.max(-grp[gi].ref.top, -grp[gi].ink.top);
              var d1 = Math.max(grp[gi].ref.top + grp[gi].ref.height, grp[gi].ink.top + grp[gi].ink.height);
              if (a1 > asc) asc = a1;
              if (d1 > desc) desc = d1;
            }
            for (gi = 0; gi < grp.length - 1; gi++) {
              var gs = Math.max(grp[gi].size, grp[gi + 1].size);
              gaps.push(Math.max(meas.spaceWidth(gs) * s.gapMult, gs * DEFAULT_MIN_GAP_FACTOR) + (s.strokeWidth || 0));
            }
            var baselineY = subCenter[1] - (asc + desc) / 2 + asc;

            for (gi = 0; gi < grp.length; gi++) {
              var it = grp[gi];
              var finalOut = Math.max(grpOut, it.adjS + fd);
              setLayerTiming(it.layer, it.adjS, finalOut, comp.duration);
              // Grava a meta SO AGORA que o outPoint final e conhecido (era
              // gravada antes, sempre com 'e: sEnd' = fim da FRASE inteira,
              // que so batia com o outPoint de verdade no ULTIMO grupo de
              // palavras da frase -- pra qualquer grupo anterior, a camada
              // saia bem antes de sEnd (no inicio do PROXIMO grupo), entao a
              // meta ficava desatualizada em relacao ao outPoint real. Guarda
              // tambem os timestamps BRUTOS do Whisper (rs/re, antes da
              // antecipacao) pra o verificador de timing poder comparar.
              writeWordMeta(it.layer, styleIntoMeta(
                { s: it.adjS, e: finalOut, g: i, rs: it.rawS, re: parseFloat(seg.end) }, it.vis));
              var anchorX = it.ink.left + it.ink.width / 2;
              var anchorY = it.ref.top + it.ref.height / 2;
              try { it.layer.property("Transform").property("Anchor Point").setValue([anchorX, anchorY]); } catch (e) {}
              var pp = it.layer.property("Transform").property("Position");
              while (pp.numKeys > 0) pp.removeKey(1);
              // keyframes HOLD: as palavras "pulam" para a nova posicao, nao deslizam
              for (var step = gi; step < grp.length; step++) {
                var total = 0, q;
                for (q = 0; q <= step; q++) { total += grp[q].adv; if (q < step) total += gaps[q]; }
                var left = subCenter[0] - total / 2;
                var before = 0;
                for (q = 0; q < gi; q++) { before += grp[q].adv + gaps[q]; }
                var px = left + before + it.adv / 2;
                var kt = Math.max(it.adjS, grp[step].adjS);
                pp.setValueAtTime(kt, [px, baselineY + anchorY]);
              }
              try {
                for (var kk = 1; kk <= pp.numKeys; kk++) pp.setInterpolationTypeAtKey(kk, KeyframeInterpolationType.HOLD, KeyframeInterpolationType.HOLD);
              } catch (e) {}
            }
            wIdx = gEnd;
          }

        // ── SENTENCE ──────────────────────────────────────────────────────────
        } else if (!job.isSeparateMode) {
          var stxt = normalizeSpaces(seg.text), ss2 = parseFloat(seg.start), se2 = parseFloat(seg.end);
          if (stxt === "" || isNaN(ss2) || isNaN(se2) || se2 <= ss2) continue;
          var mFn = function (tx) { return meas.textWidth(tx, s.fontSize); };
          var wrapped = wrapTextToScreen(stxt, s.autoFit ? safeW : 0, mFn, s.maxWords, 0) || stxt;
          var sLines = wrapped.split("\r");
          var blkMax = s.maxLines > 0 ? s.maxLines : sLines.length, blocks = [], bl;
          for (bl = 0; bl < sLines.length; bl += blkMax) blocks.push(sLines.slice(bl, bl + blkMax).join("\r"));
          var wc = [], totW = 0, bt;
          for (bt = 0; bt < blocks.length; bt++) { var n2 = Math.max(1, splitWords(blocks[bt]).length); wc.push(n2); totW += n2; }
          if (totW < 1) totW = 1;
          var spanS = Math.max(0, ss2 - off), spanD = Math.max(se2 - off - spanS, fd), cumW = 0;
          var refB = meas.refBox(s.fontSize);
          for (var bx = 0; bx < blocks.length; bx++) {
            var bIn = spanS + (cumW / totW) * spanD;
            cumW += wc[bx];
            var bOut = spanS + (cumW / totW) * spanD;
            if (bOut <= bIn) bOut = bIn + Math.max(0.5, fd);
            var tlay = makeWordLayer(blocks[bx], s.fontSize);
            tlay.name = "S_" + i + "_" + bx;
            setLayerTiming(tlay, bIn, bOut, comp.duration);
            // rs/re aqui sao os limites BRUTOS da FRASE inteira (nao deste
            // bloco especifico) -- o bloco e uma fracao proporcional da
            // frase, entao nao ha um "raw" 1:1 pra cada bloco, mas o range
            // da frase ja ajuda o verificador de timing a contextualizar.
            writeWordMeta(tlay, { s: bIn, e: bOut, g: i, rs: ss2, re: se2 });
            var firstLine = blocks[bx].split("\r")[0];
            var inkB = measureLayerBox(tlay, measureTimeFor(tlay, fd)) || meas.ink(firstLine, s.fontSize);
            var nLines = blocks[bx].split("\r").length;
            var blockH = nLines * (refB.height) + (nLines - 1) * (s.fontSize * s.lineGapFactor);
            try { tlay.property("Transform").property("Anchor Point").setValue([inkB.left + inkB.width / 2, refB.top + refB.height / 2]); } catch (e) {}
            var cy = subCenter[1] - (blockH - refB.height) / 2 + refB.top + refB.height / 2;
            tlay.property("Transform").property("Position").setValue([subCenter[0], cy]);
          }

        // ── SENTENCE + WORD TIMING ────────────────────────────────────────────
        } else {
          if (!seg.words || seg.words.length === 0) continue;

          // BLOCO: a frase inteira e um bloquinho. Cada palavra ENTRA no seu
          // proprio tempo (a fala vai "preenchendo" a frase) mas nenhuma sai
          // antes das outras — todas saem juntas quando a PROXIMA FRASE
          // comeca. E o visual de legenda dinamica de reels.
          //
          // Antes cada palavra terminava no inicio da palavra seguinte, entao
          // so uma ficava na tela por vez: a anterior era apagada exatamente
          // quando a proxima nascia, e o bloco nunca se formava.
          // Ate quando a frase inteira deve permanecer na tela (inicio da
          // proxima frase). Isso NAO vira o 'end' de cada palavra: quem
          // acumula as palavras num bloco e o proprio layoutGroup, que ja da
          // a TODAS as palavras do bloco o mesmo outPoint (o maior end do
          // bloco). Sobrescrever o end de cada palavra aqui fazia os blocos
          // de uma frase longa (quebrada em varios blocos de maxLines)
          // terminarem todos juntos — e como cada bloco e centralizado
          // sozinho, assumindo que blocos NAO coexistem, eles apareciam
          // empilhados um por cima do outro, com o texto embaralhado e
          // estourando a margem. So o ULTIMO bloco e esticado, via tailOut.
          var tailOut = blockOutFor(job.segments, i, off, s.tailHold) || comp.duration;

          var words = [], j;
          for (j = 0; j < seg.words.length; j++) {
            var wd2 = seg.words[j];
            var wt2 = (wd2 && typeof wd2.word !== "undefined") ? String(wd2.word) : "";
            wt2 = wt2.replace(/^\s+|\s+$/g, "");
            if (wt2 === "") continue;
            if (wt2.slice(-1) === ".") wt2 = wt2.slice(0, -1);
            var wS2 = parseFloat(wd2.start), wE2 = parseFloat(wd2.end);
            if (isNaN(wS2)) continue;
            if (isNaN(wE2) || wE2 <= wS2) wE2 = wS2 + 0.12;
            var adjS2 = Math.max(0, wS2 - off), detOut = Math.max(adjS2 + fd, wE2 - off);
            // O fim de cada palavra segue a fala; o acumulo dentro do bloco
            // e o layoutGroup que faz.
            if (j < seg.words.length - 1 && typeof seg.words[j + 1].start !== "undefined") {
              var nxt = parseFloat(seg.words[j + 1].start) - off;
              // Encosta na proxima palavra SO se ela vier logo. Quando o
              // alinhamento perde o tempo de algumas palavras, elas sao
              // descartadas e a proxima valida pode estar segundos adiante —
              // esticar ate la fazia esta palavra sozinha cobrir o buraco
              // inteiro, e e o layoutGroup que depois usa o MAIOR fim do bloco
              // como saida de todas. Uma palavra perdida virava um bloco
              // congelado.
              var tetoW = (typeof s.tailHold === "number") ? s.tailHold : DEFAULT_TAIL_HOLD;
              if (!isNaN(nxt) && nxt > adjS2 && nxt <= detOut + tetoW) detOut = nxt;
            }
            words.push(readServerStyle(
              { text: wt2, start: adjS2, end: detOut, layer: null, idx: j,
                rawStart: wS2, rawEnd: wE2 }, wd2));
          }
          if (words.length === 0) continue;

          // cria as camadas (o tamanho final e definido pelo layoutGroup)
          var texts2 = [];
          for (j = 0; j < words.length; j++) texts2.push(words[j].text);
          var sc2 = s.smartWeight ? analyzeWordImportance(texts2) : null;
          var hl2 = highlightFlagsFor(texts2);
          for (j = 0; j < words.length; j++) {
            words[j].highlight = hl2[j];
            var size2 = wordFontSize(words[j], s, sc2 ? sc2[j] : 1);
            var wl2 = makeWordLayer(words[j].text, size2, words[j]);
            wl2.name = "W_" + i + "_" + words[j].idx;
            var finalOut2 = Math.max(words[j].end, words[j].start + fd);
            setLayerTiming(wl2, words[j].start, finalOut2, comp.duration);
            // Aplica animacao de entrada
            if (s.animationMode && s.animationMode !== "none") {
              applyAnimationKeyframes(wl2, words[j].start, finalOut2, s.animationMode, fd);
            }
            words[j].layer = wl2;
          }
          // tailOut: so o ULTIMO bloco desta frase segura ate a proxima frase
          // comecar (sem buraco entre legendas). Os blocos anteriores
          // continuam saindo quando o proximo entra — eles nao podem
          // coexistir, senao ficam desenhados um por cima do outro.
          layoutGroup(comp, words, meas, s, null, layoutOptsWithTail(layoutOpts, tailOut));

          // A META SO DEPOIS DO LAYOUT. layoutGroup da a todas as palavras do
          // bloco o mesmo outPoint (e o que acumula o bloco na tela), entao
          // gravar a meta antes registrava o fim INDIVIDUAL de cada palavra —
          // que nao e o outPoint real. A auditoria via isso como
          // "dessincronizado" e o corretor RESTAURAVA o valor da meta,
          // desfazendo o acumulo: cada palavra voltava a sumir no nascimento
          // da seguinte. A meta tem que refletir o que ficou de verdade.
          for (j = 0; j < words.length; j++) {
            var lw = words[j].layer;
            if (!lw) continue;
            writeWordMeta(lw, styleIntoMeta({ s: lw.inPoint, e: lw.outPoint, g: i,
                                              rs: words[j].rawStart, re: words[j].rawEnd }, words[j]));
          }
        }
      }

      try { if (meas) meas.dispose(); meas = null; } catch (e) {}
      try { if (tpl) tpl.dispose(); tpl = null; } catch (e) {}

      job.nextSeg = bEnd;
      saveCheckpoint({ compName: job.compName, segments: job.segments, nextSeg: bEnd, isSeparateMode: job.isSeparateMode, isCascadeMode: job.isCascadeMode, settings: job.settings });
      app.endUndoGroup();
      updateProgressUI(bEnd, job.segments.length);
      if (bEnd < job.segments.length) {
        app.scheduleTask("$.global.aeWhisperProcessBatch()", 30, false);
      } else {
        // ── ETAPA AUTOMATICA: auditoria de timing/sobreposicao ──────────────
        // Todas as camadas desta comp ja existem, entao da pra medir de
        // verdade quem cobre quem na tela. Corrige sozinho e so registra no
        // log da fila (sem popup).
        try {
          app.beginUndoGroup("Whisper: Ajuste de timing");
          var fixSummary = autoFixCompTiming(comp, s);
          app.endUndoGroup();
          if (fixSummary) logQueueEvent(job.compName + ": " + fixSummary + ".");
        } catch (eFix) {}

        // ── VERIFICACAO POR IA: roda automaticamente se ligada e com chave ──
        var aiOn  = !AEW_SIMPLE && getSetting(AI_VERIFY_KEY) !== "false";   // a revisao agora e do Claude, no servidor
        var aiCfg = aiProviderConfig();
        if (aiOn && aiIsReady(aiCfg)) {
          runAiVerification(comp, aiCfg, function () { finalizeTranscription(comp, job); });
        } else {
          finalizeTranscription(comp, job);
        }
      }

    } catch (e) {
      try { if (meas) meas.dispose(); } catch (ex) {}
      try { if (tpl) tpl.dispose(); } catch (ex) {}
      try { app.endUndoGroup(); } catch (ex) {}
      alert("Erro no lote " + job.nextSeg + ":\n" + e.toString() + "\nProgresso salvo.");
    }
  };


  // Constantes de ritmo de fala. ~5.5 silabas por segundo e a media de fala
  // corrida em portugues; 0.18s/silaba deixa a legenda um pouco mais folgada
  // que a fala real, que e o que se quer pra leitura.
  var SEC_PER_SYLLABLE = 0.18;
  var MIN_INSERT_SECONDS = 0.20;   // nenhuma palavra some em menos que isso
  var MAX_PUSH_SECONDS = 3.0;      // limite do quanto a timeline pode deslocar

  // ── EMPURRAO COM ABSORCAO ───────────────────────────────────────────────────
  // Depois de inserir palavras onde nao havia silencio, a sequencia pode ficar
  // com sobreposicao (palavra comecando antes da anterior terminar). Duas
  // camadas de texto no mesmo instante e exatamente o texto embolado na tela.
  //
  // A estrategia: empurrar as palavras seguintes pra frente o minimo necessario
  // e ir DEVOLVENDO o empurrao a cada silencio encontrado, ate zerar. Assim o
  // deslocamento fica contido num trecho curto em vez de arrastar a legenda
  // inteira do video pra frente -- se houver 0.5s de pausa logo adiante, ela
  // absorve tudo e da ali pra frente nada mudou.
  //
  // O limite MAX_PUSH_SECONDS existe pro caso patologico (usuario cola um
  // paragrafo inteiro num trecho sem nenhuma pausa): a partir dali as palavras
  // sao comprimidas ate o minimo legivel em vez de deslocar o video todo.
  var resolveOverlaps = function (result) {
    var i, empurrao = 0, ajustadas = 0;
    for (i = 1; i < result.length; i++) {
      var anterior = result[i - 1], atual = result[i];

      if (empurrao > 0) {
        // Silencio entre a palavra anterior e esta: usa pra absorver o atraso.
        var folga = atual.start - anterior.end;
        if (folga > 0) {
          var absorve = Math.min(folga, empurrao);
          empurrao -= absorve;
        }
        if (empurrao > 0) {
          atual.start += empurrao;
          atual.end += empurrao;
          atual.shifted = true;
          ajustadas++;
        }
      }

      // Ainda sobrepoe? Empurra esta palavra e passa a dever o deslocamento.
      if (atual.start < anterior.end) {
        var falta = anterior.end - atual.start;
        if (empurrao + falta > MAX_PUSH_SECONDS) {
          // Teto atingido: comprime esta palavra ate o minimo legivel em vez
          // de continuar deslocando o resto do video.
          atual.start = anterior.end;
          if (atual.end < atual.start + MIN_INSERT_SECONDS) {
            atual.end = atual.start + MIN_INSERT_SECONDS;
          }
          atual.compressed = true;
        } else {
          atual.start += falta;
          atual.end += falta;
          empurrao += falta;
          atual.shifted = true;
        }
        ajustadas++;
      }
    }
    return ajustadas;
  };

  // Logica pura de realinhamento (testavel fora do AE):
  // recebe as palavras antigas (com tempos e camadas) e os tokens corrigidos,
  // devolve a nova sequencia com tempos herdados/redistribuidos.
  var planCorrection = function (oldWords, newTokens, opts) {
    var i, k;
    var oldTexts = [], newTexts = [];
    for (i = 0; i < oldWords.length; i++) oldTexts.push(oldWords[i].text);
    for (i = 0; i < newTokens.length; i++) newTexts.push(newTokens[i].text);

    // Mapa LINHA -> GRUPO. A caixa de correcao escreve uma frase por linha,
    // entao a linha em que o usuario digitou e a resposta definitiva sobre a
    // qual frase o texto pertence. Ele so vale se a contagem bater: no modo
    // "texto corrido" varias frases dividem a mesma linha e ai nao da pra usar.
    var lineToGroup = null;
    if (!opts || opts.useLines !== false) {
      var maxLine = -1, seenLines = {}, nLines = 0;
      for (i = 0; i < newTokens.length; i++) {
        var li = newTokens[i].lineIdx;
        if (typeof li !== "number") { maxLine = -1; break; }
        if (!seenLines[li]) { seenLines[li] = true; nLines++; }
        if (li > maxLine) maxLine = li;
      }
      var groupsSeen = {}, nGroups = 0;
      for (i = 0; i < oldWords.length; i++) {
        var gi = oldWords[i].groupIdx;
        if (!groupsSeen["g" + gi]) { groupsSeen["g" + gi] = true; nGroups++; }
      }
      // So confia nas linhas quando elas descrevem a mesma quantidade de
      // frases que existe hoje (usuario editou o texto, nao a estrutura).
      if (maxLine >= 0 && nLines === nGroups) {
        lineToGroup = {};
        var orderedGroups = [];
        for (i = 0; i < oldWords.length; i++) {
          var g2 = oldWords[i].groupIdx;
          var already = false;
          for (k = 0; k < orderedGroups.length; k++) if (orderedGroups[k] === g2) { already = true; break; }
          if (!already) orderedGroups.push(g2);
        }
        var orderedLines = [];
        for (i = 0; i < newTokens.length; i++) {
          var l2 = newTokens[i].lineIdx, has = false;
          for (k = 0; k < orderedLines.length; k++) if (orderedLines[k] === l2) { has = true; break; }
          if (!has) orderedLines.push(l2);
        }
        for (i = 0; i < orderedLines.length && i < orderedGroups.length; i++) {
          lineToGroup[orderedLines[i]] = orderedGroups[i];
        }
      }
    }
    var groupOfToken = function (tok, fallback) {
      if (lineToGroup && tok && typeof tok.lineIdx === "number" &&
          typeof lineToGroup[tok.lineIdx] !== "undefined") {
        return lineToGroup[tok.lineIdx];
      }
      return fallback;
    };

    var pairs = alignTokens(oldTexts, newTexts);
    var result = [], freeLayers = [], p = 0;

    while (p < pairs.length) {
      if (pairs[p][0] >= 0 && pairs[p][1] >= 0) {
        var ow = oldWords[pairs[p][0]], nt = newTokens[pairs[p][1]];
        // Mesmo numa palavra reaproveitada, quem manda no grupo e a linha em
        // que ela esta agora: o usuario pode ter movido a palavra de frase.
        // O ESTILO tambem vem junto: e a mesma palavra, entao continua com o
        // mesmo destaque e o mesmo peso que tinha antes da correcao.
        result.push({ text: nt.text, impact: nt.impact, layer: ow.layer, start: ow.start, end: ow.end,
                      groupIdx: groupOfToken(nt, ow.groupIdx), reused: true,
                      // 'estimated' tambem vem junto: sem isso, editar uma
                      // palavra do bloco limpava o marcador ~ das OUTRAS, que
                      // continuam com tempo estimado -- e a janela de revisao
                      // parava de oferecer medir no audio justamente nelas.
                      estimated: ow.estimated,
                      highlight: ow.highlight, highlightManual: ow.highlightManual,
                      styleUnknown: ow.styleUnknown,
                      emphasisStyle: ow.emphasisStyle,
                      emphasis: ow.emphasis, emphasisScale: ow.emphasisScale,
                      // Tempo BRUTO do Whisper (antes da antecipacao). Sem
                      // carregar isso adiante, ele se perdia na primeira
                      // correcao e a meta era regravada com 'undefined' —
                      // entao o casamento das disputas por tempo de audio
                      // (que depende dele) nunca funcionava depois de editar.
                      rawStart: ow.rawStart, rawEnd: ow.rawEnd });
        p++;
        continue;
      }
      var dels = [], ins = [];
      while (p < pairs.length && !(pairs[p][0] >= 0 && pairs[p][1] >= 0)) {
        if (pairs[p][0] >= 0) dels.push(oldWords[pairs[p][0]]);
        else ins.push(newTokens[pairs[p][1]]);
        p++;
      }
      var nextOld = -1;
      for (var q = p; q < pairs.length; q++) if (pairs[q][0] >= 0) { nextOld = pairs[q][0]; break; }
      var prevRes = result.length > 0 ? result[result.length - 1] : null;
      var spanStart, spanEnd, grpIdx;
      if (dels.length > 0) {
        // substituicao: as palavras novas herdam a janela de tempo das removidas
        spanStart = dels[0].start;
        spanEnd   = dels[dels.length - 1].end;
        grpIdx    = dels[0].groupIdx;
      } else {
        // INSERCAO PURA. Se o usuario digitou uma palavra que nao existia, e
        // porque o Whisper NAO OUVIU algo que vem ANTES da proxima palavra.
        // Entao o tempo tem que sair do silencio que antecede essa proxima
        // palavra — nunca esticar a frase ANTERIOR pra frente, que era o que
        // acontecia (spanStart = prevRes.end) e fazia "Segundo," aparecer
        // colado no fim da frase de cima.
        // Tempo necessario pra essas palavras serem LEGIVEIS, proporcional ao
        // que elas custam pra falar (nao 0.15s fixo por palavra: "a" e
        // "composicao" nao ocupam o mesmo tempo).
        var need = 0;
        for (k = 0; k < ins.length; k++) need += spokenWeight(ins[k].text) * SEC_PER_SYLLABLE;
        if (need < MIN_INSERT_SECONDS) need = MIN_INSERT_SECONDS;

        var floor = prevRes ? prevRes.end : 0;
        if (nextOld >= 0) {
          spanEnd = oldWords[nextOld].start;
          spanStart = Math.max(floor, spanEnd - need);
          // FALA EMENDADA: nao existe silencio nenhum antes da proxima palavra.
          //
          // O codigo antigo resolvia isso com Math.max(0, spanEnd - 0.04*n),
          // que tem DOIS problemas: ignora o floor (a palavra inserida comeca
          // ANTES da anterior terminar -> as duas aparecem juntas na tela, que
          // e a sobreposicao vista na comp), e espreme cada palavra em 40ms,
          // rapido demais pra qualquer um ler.
          //
          // Agora: ancora no floor, garante a duracao legivel, e marca o
          // quanto isso invade a proxima palavra. Quem empurra o resto da
          // timeline pra absorver a invasao e o passo depois do laco.
          if (!(spanEnd > spanStart)) {
            spanStart = floor;
            spanEnd = spanStart + need;
          }
        } else {
          spanStart = floor;
          spanEnd = spanStart + need;
        }
        // Grupo: a linha digitada manda. Sem ela, o inserido pertence a frase
        // da PROXIMA palavra (ele foi digitado ANTES dela), nao a anterior.
        var fallbackGrp = nextOld >= 0 ? oldWords[nextOld].groupIdx
                                       : (prevRes ? prevRes.groupIdx : 0);
        grpIdx = groupOfToken(ins[0], fallbackGrp);
      }
      if (!(spanEnd > spanStart)) spanEnd = spanStart + 0.12 * Math.max(1, ins.length);
      // Reparte a janela proporcional ao tempo de fala de cada palavra.
      var fatias = distributeByWeight(ins, spanStart, spanEnd);

      // ── HERANCA DE ESTILO NUMA SUBSTITUICAO ─────────────────────────────
      // O alinhamento LCS so casa palavras IDENTICAS. Entao trocar "agente"
      // por "agende" nao aparece como "a mesma palavra escrita diferente":
      // aparece como uma remocao seguida de uma insercao. A palavra nova
      // nascia sem estilo nenhum -- e era exatamente por isso que corrigir
      // uma palavra APAGAVA o destaque dela, que e a queixa que originou esta
      // mudanca.
      //
      // Quando saem N palavras e entram N no mesmo lugar, a correspondencia
      // 1:1 e obvia e o estilo vem junto. Quando as contagens diferem, nao ha
      // correspondencia confiavel: herdar mesmo assim espalharia o negrito de
      // uma palavra por varias, entao o estilo e recalculado depois (o
      // destaque volta pela regra da frase, e a enfase volta se o usuario
      // pedir a medicao no audio).
      var herdaEstilo = (dels.length === ins.length && dels.length > 0);

      for (k = 0; k < ins.length; k++) {
        var novo = {
          text: ins[k].text, impact: ins[k].impact, layer: null,
          start: fatias[k].start,
          end:   fatias[k].end,
          groupIdx: groupOfToken(ins[k], grpIdx), reused: false,
          // Marca que este tempo foi ESTIMADO, nao veio do audio. E o que
          // permite ao painel oferecer o realinhamento forcado depois e ao
          // usuario saber em que confiar.
          estimated: true
        };
        if (herdaEstilo) {
          novo.highlight       = dels[k].highlight;
          novo.highlightManual = dels[k].highlightManual;
          novo.styleUnknown    = dels[k].styleUnknown;
          novo.emphasisStyle   = dels[k].emphasisStyle;
          novo.emphasis        = dels[k].emphasis;
          novo.emphasisScale   = dels[k].emphasisScale;
          novo.styleInherited  = true;
          // A palavra e outra, mas ocupa o MESMO trecho de audio — entao o
          // tempo bruto continua valendo como ancora pra casar disputas.
          novo.rawStart = dels[k].rawStart;
          novo.rawEnd   = dels[k].rawEnd;
        }
        result.push(novo);
      }
      for (k = 0; k < dels.length; k++) if (dels[k].layer) freeLayers.push(dels[k].layer);
    }

    // ── O FIM DE CADA PALAVRA ANTES DE CHECAR SOBREPOSICAO ────────────────────
    //
    // Numa legenda em bloco as palavras ACUMULAM: o layout da a TODAS o mesmo
    // outPoint, e a meta registra esse outPoint compartilhado em 'e'. Entao a
    // palavra que volta de collectSubtitleGroups tem end = fim do BLOCO, nao o
    // fim dela.
    //
    // Sem esta linha, resolveOverlaps olhava "start da palavra 2 < end da
    // palavra 1" e isso era VERDADE PARA TODO PAR DO BLOCO, por construcao.
    // Resultado medido: um bloco em 10.00/10.25/10.50/10.80/11.10/11.40 com
    // out em 12.10, numa correcao que nao mudava NENHUMA palavra, saia com as
    // palavras entrando em 10.00, 12.10, 13.95, 14.15, 14.35, 14.55 — a frase
    // inteira arrastada 2.6s pra frente, em cima das duas legendas seguintes,
    // e as palavras presas uma na outra no minimo legivel. Era isto que
    // produzia as "camadas em locais errados" e o "fica parado numa palavra
    // so" depois de corrigir.
    //
    // O intervalo real de uma palavra no bloco e [start, start da proxima). O
    // ULTIMO fica como esta: e ele que carrega o out do bloco, e layoutGroup
    // (e groupSpan, e blockWindow) recalcula o out como max(end).
    for (i = 0; i < result.length - 1; i++) {
      if (result[i].end > result[i + 1].start) result[i].end = result[i + 1].start;
    }

    resolveOverlaps(result);

    // reaproveita as camadas das palavras removidas nas palavras novas
    var poolIdx = 0;
    for (i = 0; i < result.length; i++) {
      if (result[i].layer) continue;
      if (poolIdx < freeLayers.length) result[i].layer = freeLayers[poolIdx++];
    }
    return { result: result, freeLayers: freeLayers, poolIdx: poolIdx };
  };


  // Recalcula o destaque de uma frase que mudou.
  //
  // O destaque nao e propriedade da palavra sozinha, e da palavra DENTRO da
  // frase: "os pontos principais desta frase", limitados a uma fracao do
  // total. Se a frase ganhou ou perdeu palavras, a escolha antiga deixou de
  // valer — mas uma marcacao feita a mao pelo usuario continua valendo, senao
  // o recalculo desfaria justamente a decisao mais deliberada que existe ali.
  var refreshGroupHighlights = function (arr, s, recompute) {
    var i;
    // Migra o que for de comp antiga antes de qualquer decisao — senao o
    // recalculo partiria de "ninguem tem destaque", que e falso.
    for (i = 0; i < arr.length; i++) migrateLegacyStyle(arr[i], s);

    // RECALCULAR SO QUANDO A FRASE MUDOU DE TAMANHO.
    //
    // Numa substituicao pura ("agente" -> "agende") a frase continua com as
    // mesmas palavras nas mesmas posicoes, e o destaque que a palavra ja tinha
    // e a melhor resposta que existe — inclusive porque foi ele que o
    // planCorrection acabou de herdar com cuidado. Recalcular ali jogaria essa
    // heranca fora e devolveria a decisao pra regra de texto, que e mais burra
    // que o estado atual. Quando a frase ganha ou perde palavra a historia
    // muda: "os pontos principais desta frase" passou a ser outra pergunta.
    if (!recompute) return;

    if (!s.highlightOn) {
      for (i = 0; i < arr.length; i++) if (!arr[i].highlightManual) arr[i].highlight = false;
      return;
    }
    var texts = [];
    for (i = 0; i < arr.length; i++) texts.push(arr[i].text);
    var flags = pickHighlightFlags(texts);
    for (i = 0; i < arr.length; i++) {
      if (!arr[i].highlightManual) arr[i].highlight = flags[i];
    }
  };

  // Identidade estavel de uma camada, pra casar "antes" com "depois" sem
  // depender do nome (que e reescrito no meio do processo).
  var LAYER_KEY_SEQ = { n: 0 };
  var layerKeyOf = function (lyr) {
    if (!lyr) return "null";
    try {
      if (typeof lyr.__aewKey === "undefined") lyr.__aewKey = "L" + (++LAYER_KEY_SEQ.n);
      return lyr.__aewKey;
    } catch (e) { return "L?" + (++LAYER_KEY_SEQ.n); }
  };



  var lastCorrectionStats = null;

  // ════════════════════════════════════════════════════════════════════════════
  // REALINHAMENTO FORCADO — tempo REAL pras palavras que o Whisper nao ouviu
  //
  // Depois de uma correcao manual, as palavras digitadas pelo usuario tem tempo
  // ESTIMADO: o painel so pode distribuir a janela disponivel proporcional ao
  // tamanho falado de cada palavra. Serve pra uma palavra; numa frase inteira
  // a legenda descola da voz visivelmente.
  //
  // Mas a fala ESTA no audio — o Whisper so falhou em reconhecer. Mandando o
  // texto ja corrigido de volta com o audio, o servidor faz ALINHAMENTO
  // FORCADO: nao precisa adivinhar o texto (ja sabe qual e), so descobrir onde
  // cada palavra cai. Isso e bem mais confiavel que transcrever, e o resultado
  // sao timestamps medidos, nao estimados.
  // ════════════════════════════════════════════════════════════════════════════
  var findAudioForRealign = function () {
    var salvo = getSetting(LAST_AUDIO_KEY);
    if (salvo) {
      var f = new File(salvo);
      if (f.exists) return f;
    }
    return File.openDialog("Selecione o audio ORIGINAL desta legenda (para medir os tempos)");
  };

  // A partir de quantas palavras estimadas vale a pena oferecer o
  // realinhamento. Uma ou duas palavras a estimativa resolve bem; frase
  // inteira e onde ela descola da voz.
  var REALIGN_SUGGEST_MIN_WORDS = 3;

  // Aplica na comp os tempos medidos que o servidor devolveu.
  //
  // O casamento e feito por TEXTO, na ordem, e nao por posicao: o alinhador
  // pode devolver os segmentos reagrupados, entao confiar no indice quebraria.
  // Palavra que o alinhador nao conseguiu localizar no audio (start nulo) e
  // DEIXADA como esta -- manter a estimativa e melhor que aplicar um tempo
  // pior por cima.
  // Aplica os tempos medidos no audio.
  //
  // 'janelas' e a lista de trechos que foram MANDADOS pra medir (os mesmos
  // segsMedir). Sem ela, esta funcao varria a comp INTEIRA procurando a
  // palavra por texto, do inicio: num video de 60 frases, editar a frase 30
  // ("bom dia pessoal") fazia o "bom" da FRASE 1 casar com a primeira medida
  // e receber um start de 50s -- uma palavra do comeco do video saltava pro
  // meio, em cima da frase que estava sendo revisada, enquanto a frase de
  // verdade continuava com tempo estimado. O painel ainda dizia "N palavra(s)
  // com tempo REAL medido no audio".
  var applyRealignedTimes = function (comp, dados, s, janelas) {
    var medidas = [], i, k;
    var segs = (dados && dados.segments) || [];
    for (i = 0; i < segs.length; i++) {
      var ws = segs[i].words || [];
      for (k = 0; k < ws.length; k++) {
        if (ws[k] && typeof ws[k].start === "number" && typeof ws[k].end === "number") {
          medidas.push({
            key: normalizeToken(ws[k].word || ws[k].text || ""),
            start: ws[k].start,
            end: ws[k].end,
            // O servidor tambem reanalisa a prosodia no realinhamento. Sem
            // trazer isso de volta, uma palavra reencaixada voltaria SEM peso
            // — o destaque sumiria justamente na operacao feita pra melhorar
            // a legenda.
            raw: ws[k]
          });
        }
      }
    }
    if (medidas.length === 0) return 0;

    var dentroDeJanela = function (t) {
      if (!janelas || janelas.length === 0) return true;   // sem lista: nao filtra
      for (var q = 0; q < janelas.length; q++) {
        if (t >= janelas[q].start - 0.001 && t <= janelas[q].end + 0.001) return true;
      }
      return false;
    };

    var grupos = collectSubtitleGroups(comp, false);
    var atuais = [], gDe = {};
    for (i = 0; i < grupos.length; i++) {
      for (k = 0; k < grupos[i].words.length; k++) {
        var wd = grupos[i].words[k];
        if (!dentroDeJanela(wd.start)) continue;
        gDe["g" + i] = grupos[i];
        wd.__gi = i;
        atuais.push(wd);
      }
    }
    if (atuais.length === 0) return 0;
    atuais.sort(function (a, b) { return a.start - b.start; });

    // Casa as duas listas por texto, em ordem, tolerando palavra que o
    // alinhador nao achou (avanca so na lista das medidas).
    var aplicadas = 0, mi = 0, tocados = {};
    for (i = 0; i < atuais.length && mi < medidas.length; i++) {
      var alvo = normalizeToken(atuais[i].text);
      var achou = -1;
      for (k = mi; k < medidas.length && k < mi + 4; k++) {
        if (medidas[k].key === alvo) { achou = k; break; }
      }
      if (achou < 0) continue;
      atuais[i].start = medidas[achou].start;
      atuais[i].end = medidas[achou].end;
      // Enfase medida agora no audio: substitui a que existia (ou preenche a
      // que faltava, no caso de uma palavra que o usuario acabou de digitar).
      readServerStyle(atuais[i], medidas[achou].raw);
      atuais[i].estimated = false;        // agora e tempo medido, nao estimativa
      tocados["g" + atuais[i].__gi] = true;
      mi = achou + 1;
      aplicadas++;
    }
    if (aplicadas === 0) return 0;

    // ── O BLOCO E FECHADO DE NOVO, GRUPO POR GRUPO ────────────────────────
    //
    // Antes daqui, cada palavra media recebia o seu proprio outPoint direto
    // (layer.outPoint = ...). Duas coisas quebravam: (1) a legenda em bloco
    // ACUMULA, todas as palavras saem juntas — com outPoint individual, a
    // frase medida voltava a mostrar uma palavra por vez, sozinha na tela;
    // (2) atribuir in/out na mao cruza os dois quando o novo start fica
    // depois do outPoint atual, o AE recusa, o catch engolia e a meta ficava
    // descrevendo um tempo que a camada nao tinha (a auditoria "consertava"
    // isso depois, num momento aleatorio). Por isso: fim do bloco = max(end)
    // das palavras dele, e a escrita passa por setLayerTiming.
    var dur = comp.duration > 0 ? comp.duration : 0;
    for (var gk in tocados) {
      if (!tocados.hasOwnProperty(gk)) continue;
      var grp = gDe[gk];
      if (!grp) continue;
      var fimBloco = null, w2;
      for (i = 0; i < grp.words.length; i++) {
        w2 = grp.words[i];
        if (fimBloco === null || w2.end > fimBloco) fimBloco = w2.end;
      }
      if (fimBloco === null) continue;
      for (i = 0; i < grp.words.length; i++) {
        w2 = grp.words[i];
        if (!w2.layer) continue;
        var meta = readWordMeta(w2.layer) || {};
        meta.s = w2.start;
        meta.e = fimBloco;
        // styleIntoMeta so ESCREVE o que existe, entao a cor de destaque que
        // ja estava na meta continua la — o realinhamento acrescenta peso, nao
        // apaga o que havia.
        writeWordMeta(w2.layer, styleIntoMeta(meta, w2));
        setLayerTiming(w2.layer, w2.start, fimBloco, dur);
      }
    }
    return aplicadas;
  };

  // ── REALINHAMENTO SEM CONGELAR O AFTER EFFECTS ──────────────────────────────
  //
  // O QUE ESTAVA ERRADO
  // ───────────────────
  // A versao anterior mandava o audio pro /realign e ficava esperando a
  // resposta. Como o ExtendScript so chama processo externo de forma
  // BLOQUEANTE, o After Effects inteiro congelava durante a espera — e a
  // espera nao era o alinhamento (uns segundos): era a FILA. Se houvesse um
  // video sendo transcrito, o realinhamento so comecava depois dele, e com
  // '--max-time 3600' no curl o pior caso era uma hora de AE travado, sem
  // barra de progresso e sem como cancelar. Era o "trava e nao da certo".
  //
  // COMO FICOU
  // ──────────
  // O envio agora devolve um job_id na hora (so o tempo do upload) e o painel
  // pergunta o status de vez em quando, via app.scheduleTask — o mesmo padrao
  // que a fila de transcricao ja usava. Entre uma pergunta e outra o AE
  // respira, a barra de progresso anda e da pra desistir.
  var submitRealignJob = function (segments, tempFolder) {
    var audioFile = findAudioForRealign();
    if (!audioFile || !audioFile.exists) return null;

    var segFile = new File(tempFolder.fsName + "/realign_segments.json");
    try {
      segFile.open("w"); segFile.encoding = "UTF-8";
      segFile.write(JSON.stringify(segments));
      segFile.close();
    } catch (e) { alert("Nao foi possivel preparar o realinhamento:\n" + e.toString()); return null; }

    var respFile = new File(tempFolder.fsName + "/realign_submit.json");
    try { if (respFile.exists) respFile.remove(); } catch (e) {}

    var langCode = "";
    try { langCode = String(languageInput.text || "").replace(/^\s+|\s+$/g, ""); } catch (e) {}

    var cmd = curlBase() + ' -X POST' +
              ' -F "audio=@' + audioFile.fsName.replace(/\\/g, "/") + '"' +
              ' -F "segments=<' + segFile.fsName.replace(/\\/g, "/") + '"';
    if (langCode !== "") cmd += ' -F "language=' + langCode + '"';
    cmd += ' "' + REALIGN_JOBS_URL + '" -o "' + respFile.fsName.replace(/\\/g, "/") + '"';

    var data = null;
    try { data = runCurlToFile(cmd, respFile); }
    catch (e) { data = null; }
    finally {
      try { if (respFile.exists) respFile.remove(); } catch (e) {}
      try { if (segFile.exists) segFile.remove(); } catch (e) {}
    }
    if (!data || !data.job_id) return null;
    return data.job_id;
  };

  // Comeca um realinhamento e chama onDone(dados|null, msgErro) quando acabar.
  // Nunca bloqueia: cada tick faz UMA consulta rapida e devolve o controle
  // pro After Effects.
  var realignWithAudioAsync = function (comp, segments, s, onDone) {
    if (!segments || segments.length === 0) { if (onDone) onDone(null, null); return; }

    var tempFolder = new Folder(TEMP_FOLDER_PATH + "/" + SCRIPT_TEMP_SUBFOLDER);
    if (!tempFolder.exists && !tempFolder.create()) {
      if (onDone) onDone(null, "Nao foi possivel criar a pasta temporaria.");
      return;
    }

    // UMA MEDICAO POR VEZ.
    //
    // O global era sobrescrito sem olhar. Como o painel continua usavel
    // durante a medicao (e esse e o objetivo), dava pra pedir uma segunda:
    // a primeira perdia o onDone -- as medidas dela eram descartadas sem
    // nenhum aviso -- e as duas cadeias de scheduleTask passavam a contar
    // ticks no MESMO job, entao o teto de espera chegava na metade do tempo e
    // a segunda era abandonada com "demorou demais" com o servidor
    // funcionando perfeitamente.
    if ($.global.aeWhisperRealign) {
      if (onDone) onDone(null, "Ja tem uma medicao no audio em andamento.\n\n" +
                               "Espere ela terminar (ou clique em Cancelar) e peca de novo.");
      return;
    }

    var jobId = submitRealignJob(segments, tempFolder);
    if (!jobId) {
      if (onDone) onDone(null,
        "Nao consegui enviar o realinhamento.\n\n" +
        "Confira se o servidor esta ligado em: " + WHISPER_SERVER_BASE);
      return;
    }

    $.global.aeWhisperRealign = {
      comp: comp, jobId: jobId, settings: s, tempFolder: tempFolder,
      onDone: onDone, ticks: 0, cancelled: false
    };
    setProgressVisible(true);
    if (progressLabel) progressLabel.text = "Medindo no audio... (da pra continuar usando o AE)";
    if (progressBar) { progressBar.maxvalue = REALIGN_MAX_TICKS; progressBar.value = 0; }
    app.scheduleTask("$.global.aeWhisperRealignStep()", 400, false);
  };

  $.global.aeWhisperRealignStep = function () {
    var rj = $.global.aeWhisperRealign;
    if (!rj) return;

    var terminar = function (dados, erro) {
      $.global.aeWhisperRealign = null;
      setProgressVisible(false);
      if (rj.onDone) rj.onDone(dados, erro);
    };

    if (rj.cancelled) { terminar(null, null); return; }

    rj.ticks++;
    // Teto de espera: se passar disso, algo travou do outro lado. Melhor
    // devolver o controle com uma mensagem do que deixar o painel esperando
    // pra sempre por um job que nao vem.
    if (rj.ticks > REALIGN_MAX_TICKS) {
      terminar(null, "O realinhamento demorou demais e foi abandonado.\n\n" +
                     "Os tempos estimados foram mantidos. Veja o server.log " +
                     "— normalmente e falta de VRAM (feche Premiere/AE/navegador).");
      return;
    }
    try { if (progressBar) progressBar.value = rj.ticks; } catch (e) {}

    var estado = pollTranscriptionJob(rj.jobId, rj.tempFolder);
    if (estado.status === "done" && estado.result) { terminar(estado.result, null); return; }
    if (estado.status === "error") {
      terminar(null, "O realinhamento falhou:\n" + (estado.error || "erro desconhecido"));
      return;
    }
    if (estado.status === "cancelled") { terminar(null, null); return; }

    if (progressLabel) {
      progressLabel.text = (estado.status === "running")
        ? "Medindo no audio... " + elapsedLabel()
        : "Na fila do servidor... " + elapsedLabel();
    }
    app.scheduleTask("$.global.aeWhisperRealignStep()", 700, false);
  };

  // ════════════════════════════════════════════════════════════════════════════
  // VERIFICACAO POR IA — aplicacao das mudancas aceitas
  //
  // "W_" (Sentence + Word Timing): reflow automatico completo, reaproveitando
  // o mesmo motor LCS do corretor manual (planCorrection + layoutGroup).
  // "C_" (Word Cascade) e "S_" (Sentence): o texto novo e redistribuido entre
  // as caixas que ja existem (applyBlockTextInPlace), preservando o modo, o
  // tempo e a animacao. Passar esses dois pelo reflow palavra-a-palavra
  // converteria a frase em camadas W_* -- mudaria o MODO da legenda em uma
  // frase so, que fica com cara diferente do resto do video.
  // ════════════════════════════════════════════════════════════════════════════
  var groupKind = function (group) {
    if (!group.words || group.words.length === 0 || !group.words[0].layer) return "W";
    return String(group.words[0].layer.name).charAt(0);
  };

  // Sugestao aceita da IA numa frase W_. Desde a v6.2 vai pela CORRECAO
  // SEGURA (13b): o caminho antigo refazia o layout da frase inteira e, com
  // isso, perdia keyframes, a segurada da legenda e o estilo original.
  var applyWordLevelChange = function (comp, change, s, tpl, meas, opts) {
    var rel = { trocadas: 0, novas: 0, removidas: 0, largas: 0 };
    return correctWordPhrase(comp, change.group, change.corrected, rel).ok;
  };

  // Modos C_/S_: so troca o texto se a contagem de tokens bater 1:1 (sem mexer
  // em timing/posicao). Se nao bater, nao aplica - fica so como aviso.
  // applySimpleTextChange foi removida na v5.1. Ela trocava o texto so quando
  // a contagem de palavras batia exatamente -- o que em modo Sentence (uma
  // camada = uma frase inteira) quase nunca batia, entao a sugestao da IA era
  // recusada e o usuario mandado "corrigir na mao". applyBlockTextInPlace faz
  // o mesmo trabalho sem essa exigencia.

  // Janela de revisao das sugestoes da IA.
  //
  // A versao antiga empilhava um painel com checkbox por sugestao, e so cabiam
  // 25: da 26a em diante a sugestao era descartada em silencio, e mesmo as 25
  // montavam uma janela mais alta que a tela (sem barra de rolagem, os botoes
  // ficavam fora do monitor). Agora e uma lista unica -- cabe qualquer
  // quantidade, rola sozinha, e o "antes/depois" completo aparece embaixo da
  // linha selecionada, sem precisar truncar.
  var openVerifyReviewDialog = function (comp, changes, onDone) {
    var dlg = new Window("dialog", "Verificacao por IA — " + changes.length + " sugestao(oes)");
    dlg.orientation = "column"; dlg.alignChildren = ["fill", "top"]; dlg.margins = 10; dlg.spacing = 6;

    var info = dlg.add("statictext", undefined,
      "Tudo vem marcado. Ctrl+clique desmarca o que voce NAO quer aplicar.\n" +
      "Clique numa linha pra ver a frase inteira, antes e depois, no quadro de baixo.",
      { multiline: true });
    info.preferredSize = [640, 34];

    var lista = dlg.add("listbox", undefined, [], {
      multiselect: true, numberOfColumns: 2, showHeaders: true,
      columnTitles: ["Antes", "Depois"], columnWidths: [310, 310]
    });
    lista.preferredSize = [640, 260];

    var i, item, prePick = [];
    var umaLinha = function (t) { return String(t || "").replace(/[\r\n]+/g, " "); };
    for (i = 0; i < changes.length; i++) {
      item = lista.add("item", umaLinha(changes[i].original));
      item.subItems[0].text = umaLinha(changes[i].corrected);
      prePick.push(i);
    }
    if (prePick.length > 0) lista.selection = prePick;

    // Detalhe da linha selecionada, sem truncar no meio da frase.
    var det = dlg.add("panel"); det.orientation = "column"; det.alignChildren = ["fill", "top"];
    det.margins = 8; det.spacing = 2;
    var detAntes  = det.add("statictext", undefined, "", { multiline: true }); detAntes.preferredSize  = [620, 32];
    var detDepois = det.add("statictext", undefined, "", { multiline: true }); detDepois.preferredSize = [620, 32];
    lista.onChange = function () {
      var sel = lista.selection;
      var alvo = null;
      if (sel) alvo = (typeof sel.length === "number") ? sel[sel.length - 1] : sel;
      if (!alvo) { detAntes.text = ""; detDepois.text = ""; return; }
      var c = changes[alvo.index];
      detAntes.text  = "Antes:   " + c.original;
      detDepois.text = "Depois: " + c.corrected;
    };
    try { lista.onChange(); } catch (eSel) {}

    // A selecao e lida ANTES de fechar: depois do close() a janela ja foi
    // destruida e lista.selection nao vale mais nada.
    var escolhidas = {};
    var guardarSelecao = function () {
      try {
        var sel = lista.selection;
        if (!sel) return;
        if (typeof sel.length !== "number") { escolhidas[sel.index] = true; return; }
        for (var k = 0; k < sel.length; k++) escolhidas[sel[k].index] = true;
      } catch (e) {}
    };

    var btns = dlg.add("group"); btns.alignment = ["right", "bottom"];
    var resultCode = { v: 0 };
    var btnIgnorar = btns.add("button", undefined, "Ignorar tudo");
    btnIgnorar.onClick = function () { resultCode.v = 0; dlg.close(); };
    var btnAplicar = btns.add("button", undefined, "Aplicar marcadas");
    btnAplicar.onClick = function () { resultCode.v = 1; guardarSelecao(); dlg.close(); };
    // Sem isto o Enter acionava o PRIMEIRO botao, "Ignorar tudo": apertar
    // Enter na janela jogava fora a verificacao inteira.
    try { dlg.defaultElement = btnAplicar; dlg.cancelElement = btnIgnorar; } catch (eDef) {}

    dlg.center(); dlg.show();

    var appliedAny = false;
    if (resultCode.v === 1) {
      var s = settingsFromUI(), tpl = null, meas = null, applied = 0, skipped = 0, glossaryAdd = [];
      app.beginUndoGroup("Whisper: Verificacao IA");
      try {
        tpl = createStyleTemplate(comp, s);
        meas = createMeasurer(comp, tpl.doc);
        var opts = layoutOptsFor(comp, s);
        for (i = 0; i < changes.length; i++) {
          if (!escolhidas[i]) continue;
          var ch2 = changes[i], kind2 = groupKind(ch2.group), ok;
          if (kind2 === "W") ok = applyWordLevelChange(comp, ch2, s, tpl, meas, opts);
          else ok = correctInPlacePhrase(comp, ch2.group, ch2.corrected, { trocadas: 0 }).ok;   // Sentence/Cascata: troca no lugar
          if (ok) { applied++; glossaryAdd = glossaryAdd.concat(ch2.terms || [], extractGlossaryCandidates(ch2.original, ch2.corrected)); }
          else skipped++;
        }
      } catch (e) { alert("Erro ao aplicar verificacao: " + e.toString()); }
      finally {
        try { if (meas) meas.dispose(); } catch (e) {}
        try { if (tpl) tpl.dispose(); } catch (e) {}
        app.endUndoGroup();
      }
      if (glossaryAdd.length > 0) addTermsToGlossary(glossaryAdd);
      appliedAny = applied > 0;
      if (applied > 0 || skipped > 0) {
        var msg = applied + " frase(s) corrigida(s).";
        if (skipped > 0) msg += "\n" + skipped + " nao aplicada(s) — ajuste em Revisar legendas.";
        alert(msg);
      }
    }
    if (onDone) onDone(appliedAny);
  };

  // ── LOOP ASSINCRONO (um LOTE de frases por tick, nao trava o AE) ───────────
  var runAiVerification = function (comp, ai, onFinished) {
    var groups = collectSubtitleGroups(comp, false);
    if (!groups || groups.length === 0) { if (onFinished) onFinished(false); return; }
    var scriptTempFolder = new Folder(TEMP_FOLDER_PATH + "/" + SCRIPT_TEMP_SUBFOLDER);
    try { if (!scriptTempFolder.exists) scriptTempFolder.create(); } catch (e) {}

    $.global.aeWhisperVerifyJob = {
      comp: comp, groups: groups, idx: 0, changes: [],
      ai: ai, tempFolder: scriptTempFolder,
      glossary: loadGlossaryFile(), onFinished: onFinished
    };
    setProgressVisible(true);
    if (progressLabel) progressLabel.text = "Verificando com IA: 0 / " + groups.length;
    if (progressBar) { progressBar.maxvalue = groups.length; progressBar.value = 0; }
    app.scheduleTask("$.global.aeWhisperVerifyStep()", 30, false);
  };

  $.global.aeWhisperVerifyStep = function () {
    var vj = $.global.aeWhisperVerifyJob;
    if (!vj) return;
    if (vj.cancelled) {
      setProgressVisible(false);
      $.global.aeWhisperVerifyJob = null;
      if (vj.onFinished) vj.onFinished(false);
      return;
    }
    if (vj.idx >= vj.groups.length || vj.pararAqui) {
      setProgressVisible(false);
      $.global.aeWhisperVerifyJob = null;
      // O erro e dito UMA vez, no fim, com a conta do que ficou sem verificar.
      // Antes a verificacao terminava igualzinha a uma verificacao bem
      // sucedida sem nenhuma sugestao -- e o usuario concluia que a legenda
      // estava limpa.
      if (vj.ultimoErro) {
        var faltaram = vj.groups.length - Math.min(vj.idx, vj.groups.length);
        try {
          alert("A verificacao por IA parou: " + vj.ultimoErro + "\n\n" +
                (faltaram > 0 ? faltaram + " frase(s) NAO foram verificadas.\n" : "") +
                (vj.changes && vj.changes.length > 0
                  ? "As " + vj.changes.length + " sugestao(oes) que deram tempo vao aparecer agora."
                  : "Nenhuma sugestao chegou — isto nao quer dizer que a legenda esta certa."));
        } catch (eAl) {}
      }
      if (!vj.changes || vj.changes.length === 0) { if (vj.onFinished) vj.onFinished(false); return; }
      openVerifyReviewDialog(vj.comp, vj.changes, vj.onFinished);
      return;
    }

    // Monta o lote deste tick. 'alvos' guarda a qual grupo cada frase do lote
    // pertence -- frases vazias nao entram, e sem esse mapa a resposta da
    // posicao 3 cairia no grupo 3 em vez do grupo certo.
    var lote = [], alvos = [], k = vj.idx;
    while (k < vj.groups.length && lote.length < VERIFY_BATCH_SIZE) {
      var txt = groupWordsToText(vj.groups[k].words);
      if (txt !== "") { lote.push(txt); alvos.push(k); }
      k++;
    }
    var consumidos = k - vj.idx;
    if (consumidos < 1) consumidos = 1;          // nunca deixa o loop parado

    try {
      if (lote.length > 0) {
        var res = callAiVerify(lote, vj.comp.name, vj.glossary, vj.ai, vj.tempFolder);
        if (res && res.erro) {
          vj.ultimoErro = res.erro;
          // Sem cota ou com a chave errada, os lotes seguintes falham igual:
          // nao vale queimar o resto do video (e o tempo do usuario) pra ouvir
          // o mesmo "no" sete vezes.
          if (res.fatal) vj.pararAqui = true;
        } else if (res && res.frases) {
          var aceitouAlgum = false;
          for (var f = 0; f < alvos.length; f++) {
            var r = res.frases[f];
            if (!r || !r.changed || !r.corrected) continue;
            var norm = normalizeSpaces(r.corrected);
            if (norm === "" || norm === lote[f]) continue;
            vj.changes.push({
              group: vj.groups[alvos[f]], original: lote[f], corrected: norm,
              // Os termos novos do lote vao SO na primeira sugestao dele.
              // Repetidos em todas, aceitar uma sugestao metia no glossario
              // termos tirados das outras 11 frases — inclusive das que o
              // usuario tinha desmarcado de proposito.
              terms: aceitouAlgum ? [] : (res.terms || [])
            });
            aceitouAlgum = true;
          }
        }
      }
    } catch (e) { vj.ultimoErro = "erro inesperado na verificacao: " + e.toString(); }

    vj.idx += consumidos;
    try {
      if (progressLabel) progressLabel.text = "Verificando com IA: " + Math.min(vj.idx, vj.groups.length) + " / " + vj.groups.length;
      if (progressBar) progressBar.value = Math.min(vj.idx, vj.groups.length);
    } catch (e) {}
    app.scheduleTask("$.global.aeWhisperVerifyStep()", 30, false);
  };


  // ════════════════════════════════════════════════════════════════════════════
  // APRENDIZADO — o painel ensina o servidor
  //
  // Toda troca de palavra feita na revisao vira uma regra no servidor. Duas
  // coisas acontecem com ela: as proximas transcricoes ja saem corrigidas, e
  // (mais importante) os alvos mais reforcados entram como CONTEXTO do
  // decoder, entao o erro passa a nao acontecer em vez de ser remendado.
  // ════════════════════════════════════════════════════════════════════════════
  var LEARN_API_URL = WHISPER_SERVER_BASE + "/learn";

  // Extrai os pares (antes -> depois) de uma correcao, com os vizinhos.
  //
  // So conta como "ensinar" a troca de UMA palavra por UMA palavra: e disso
  // que o servidor consegue tirar uma regra de pronuncia. Palavra apagada,
  // palavra inserida e reescrita de frase inteira sao edicoes legitimas, mas
  // nao ensinam nada sobre som — aprender com elas encheria o servidor de
  // regras que so fazem estrago depois.
  var learnablePairs = function (oldTexts, newTexts) {
    var pares = alignTokens(oldTexts, newTexts), saida = [], p = 0;

    var limpar = function (t) {
      return String(t || "").replace(/^[^0-9A-Za-zÀ-ÿ]+|[^0-9A-Za-zÀ-ÿ]+$/g, "");
    };
    var registrar = function (de, para, idxNovo) {
      if (de === "" || para === "" || de === para) return;
      if (de.indexOf(" ") > -1 || para.indexOf(" ") > -1) return;
      saida.push({
        de: de,
        para: para,
        antes:  idxNovo > 0 ? normalizeToken(newTexts[idxNovo - 1]) : "",
        depois: idxNovo < newTexts.length - 1 ? normalizeToken(newTexts[idxNovo + 1]) : ""
      });
    };

    while (p < pares.length) {
      if (pares[p][0] >= 0 && pares[p][1] >= 0) {
        // CORRECAO SO DE CAIXA — 'persona' -> 'Persona'.
        //
        // O alinhamento compara tokens NORMALIZADOS (minusculas), entao uma
        // troca que muda apenas a caixa casa como "a mesma palavra" e nunca
        // vira um bloco de remocao+insercao. Sem este ramo, esse tipo de
        // correcao — que e das mais comuns em nome proprio e marca — jamais
        // seria aprendido, por mais vezes que fosse feito.
        registrar(limpar(oldTexts[pares[p][0]]), limpar(newTexts[pares[p][1]]), pares[p][1]);
        p++;
        continue;
      }
      var dels = [], ins = [];
      while (p < pares.length && !(pares[p][0] >= 0 && pares[p][1] >= 0)) {
        if (pares[p][0] >= 0) dels.push(pares[p][0]);
        else ins.push(pares[p][1]);
        p++;
      }
      if (dels.length !== ins.length) continue;      // insercao/remocao: nao ensina
      for (var k = 0; k < dels.length; k++) {
        registrar(limpar(oldTexts[dels[k]]), limpar(newTexts[ins[k]]), ins[k]);
      }
    }
    return saida;
  };

  // Chamada JSON generica ao servidor. Devolve o objeto ou null (sem popup:
  // ensinar e um efeito colateral da revisao, nao a tarefa do usuario — se o
  // servidor estiver desligado, a correcao no AE tem que valer do mesmo
  // jeito, so nao aprende desta vez).
  var callServerJson = function (metodo, url, corpoObj, maxSegundos) {
    var tempFolder = new Folder(TEMP_FOLDER_PATH + "/" + SCRIPT_TEMP_SUBFOLDER);
    try { if (!tempFolder.exists) tempFolder.create(); } catch (e) { return null; }

    var respFile = new File(tempFolder.fsName + "/aew_json_resp.json");
    var bodyFile = null;
    try { if (respFile.exists) respFile.remove(); } catch (e) {}

    var cmd = curlBase();
    // Chamadas pequenas e laterais (aprender) nao podem congelar o AE por uma
    // hora se o servidor travar.
    if (maxSegundos) cmd = cmd.replace("--max-time 3600", "--max-time " + maxSegundos);
    cmd += ' -X ' + metodo;
    if (corpoObj) {
      bodyFile = new File(tempFolder.fsName + "/aew_json_body.json");
      try {
        bodyFile.open("w"); bodyFile.encoding = "UTF-8";
        bodyFile.write(JSON.stringify(corpoObj));
        bodyFile.close();
      } catch (e) { return null; }
      cmd += ' -H "Content-Type: application/json" --data-binary "@'
           + bodyFile.fsName.replace(/\\/g, "/") + '"';
    }
    cmd += ' "' + url + '" -o "' + respFile.fsName.replace(/\\/g, "/") + '"';

    var data = null;
    try { data = runCurlToFile(cmd, respFile); }
    catch (e) { data = null; }
    finally {
      try { if (respFile.exists) respFile.remove(); } catch (e) {}
      try { if (bodyFile && bodyFile.exists) bodyFile.remove(); } catch (e) {}
    }
    return data;
  };

  // Junta pares novos aos pendentes, sem repetir (mesmo de/para/contexto).
  var mergePendingLearn = function (atuais, novos) {
    var saida = [], vistos = {}, i, lista = (atuais || []).concat(novos || []);
    for (i = 0; i < lista.length; i++) {
      var p = lista[i];
      if (!p || !p.de || !p.para) continue;
      var k = p.de + "\u0001" + p.para + "\u0001" + (p.antes || "") + "\u0001" + (p.depois || "");
      if (vistos[k]) continue;
      vistos[k] = true;
      saida.push({ de: p.de, para: p.para, antes: p.antes || "", depois: p.depois || "" });
    }
    return saida;
  };

  // Ensina o servidor. Devolve { learned: n, queued: m }. Servidor
  // desligado NAO perde a troca: ela vai pra fila duravel (config.json) e
  // sobe quando o servidor ligar da proxima vez.
  var teachServer = function (pares) {
    if (!pares || pares.length === 0) return { learned: 0, queued: 0 };
    var data = callServerJson("POST", LEARN_API_URL, { corrections: pares }, 15);
    if (data && data.learned) return { learned: data.learned.length, queued: 0 };
    // O servidor RESPONDEU mas recusou (aprendizado desligado, pedido invalido):
    // guardar pra depois so enche a fila de algo que nunca vai ser aceito.
    if (data) return { learned: 0, queued: 0, refused: String(data.error || "") };
    try {
      var tudo = mergePendingLearn(configStore.pendingLearn, pares);
      configStore.pendingLearn = tudo.length > 500 ? tudo.slice(tudo.length - 500) : tudo;
      saveConfigStore();
    } catch (e) {}
    return { learned: 0, queued: pares.length };
  };

  // Envia o que ficou pendente. Chamar so com o servidor de pe.
  var flushPendingLearning = function () {
    var pend = configStore && configStore.pendingLearn;
    if (!pend || pend.length === 0) return 0;
    var data = callServerJson("POST", LEARN_API_URL, { corrections: pend }, 15);
    if (!data) return 0;
    if (!data.learned) {                       // recusou: descarta em vez de reenviar pra sempre
      configStore.pendingLearn = [];
      try { saveConfigStore(); } catch (e0) {}
      return 0;
    }
    var n = pend.length;
    configStore.pendingLearn = [];
    try { saveConfigStore(); } catch (e) {}
    return n;
  };

  var openLearningWindow = function () {
    var data = callServerJson("GET", LEARN_API_URL, null);
    if (!data || !data.rules) {
      alert("Nao consegui falar com o servidor.\n\nO aprendizado fica guardado NELE " +
            "(assim sobrevive a atualizar o script e vale pra fila inteira).\n" +
            "Ligue o servidor e tente de novo:\n" + WHISPER_SERVER_BASE);
      return;
    }

    var dlg = new Window("dialog", "O que o AeWhisper aprendeu com voce");
    dlg.orientation = "column"; dlg.alignChildren = ["fill", "top"];
    dlg.margins = 10; dlg.spacing = 6;

    var minC = data.min_count || 2;
    dlg.add("statictext", undefined,
      "Cada troca que voce faz na revisao vira uma regra. A partir de " + minC +
      " ocorrencia(s) ela passa a ser aplicada sozinha —\n" +
      "e os alvos mais reforcados viram contexto do decoder, entao o erro deixa de acontecer.",
      { multiline: true }).preferredSize = [620, 32];

    var lista = dlg.add("listbox", undefined, [], {
      numberOfColumns: 5, showHeaders: true,
      columnTitles: ["Ouviu", "Vira", "Vezes", "Ja aplicada", "Ativa"],
      columnWidths: [160, 160, 60, 90, 60]
    });
    lista.preferredSize = [620, 300];

    var recarregar = function (regras) {
      lista.removeAll();
      for (var i = 0; i < regras.length; i++) {
        var it = lista.add("item", regras[i].de);
        it.subItems[0].text = regras[i].para;
        it.subItems[1].text = String(regras[i].vezes);
        it.subItems[2].text = String(regras[i].aplicada || 0);
        it.subItems[3].text = regras[i].ativa ? "sim" : "ainda nao";
        it.regra = regras[i];
      }
    };
    recarregar(data.rules);

    var rodape = dlg.add("group"); rodape.alignment = ["fill", "bottom"];
    rodape.add("button", undefined, "Esquecer a selecionada").onClick = function () {
      var sel = lista.selection;
      if (!sel || !sel.regra) { alert("Selecione uma regra primeiro."); return; }
      var r = callServerJson("DELETE", LEARN_API_URL, { de: sel.regra.de, para: sel.regra.para });
      if (r && r.removed) {
        var novo = callServerJson("GET", LEARN_API_URL, null);
        if (novo && novo.rules) recarregar(novo.rules);
      } else {
        alert("Nao consegui remover essa regra.");
      }
    };
    rodape.add("button", undefined, "Esquecer tudo").onClick = function () {
      if (!confirm("Apagar TODAS as regras aprendidas?\n\nIsso nao pode ser desfeito.")) return;
      callServerJson("DELETE", LEARN_API_URL, { all: true });
      recarregar([]);
    };
    var espaco = rodape.add("group"); espaco.alignment = ["fill", "center"];
    rodape.add("button", undefined, "Fechar").onClick = function () { dlg.close(); };

    dlg.center(); dlg.show();
  };

  // ════════════════════════════════════════════════════════════════════════════
  // JANELA DE REVISAO POR BLOCOS
  //
  // O corretor antigo mostrava a legenda inteira como um bloco de texto so.
  // Isso tem dois problemas praticos:
  //
  //   1. NAO DA PRA VER O TEMPO. A legenda e um objeto temporal — "esta frase
  //      esta certa?" e quase sempre "esta frase esta certa NAQUELE ponto do
  //      audio?". Sem o tempo na frente, revisar vira adivinhacao.
  //   2. QUALQUER EDICAO REPROCESSA TUDO. Como o texto chegava como um bloco
  //      unico, o corretor tinha que realinhar a transcricao inteira pra
  //      descobrir o que mudou — e uma virgula custava o mesmo que reescrever
  //      o video.
  //
  // Aqui cada legenda e uma LINHA com o seu intervalo de tempo, editada
  // isoladamente. O painel sabe exatamente quais blocos mudaram, entao aplica
  // so esses: as outras camadas nao sao tocadas, nem remedidas, nem
  // reposicionadas.
  //
  // Quando o texto editado tem mais palavras que o original ("bom dia" ->
  // "bom dia maicon"), os tempos sao reencaixados dentro da janela do bloco,
  // esticando ate o silencio disponivel antes da proxima legenda. Isso e uma
  // ESTIMATIVA — e por isso existe o botao de medir no audio, que troca a
  // estimativa por alinhamento forcado de verdade.
  // ════════════════════════════════════════════════════════════════════════════
  var fmtTime = function (t) {
    if (typeof t !== "number" || isNaN(t) || t < 0) t = 0;
    var m = Math.floor(t / 60), s = t - m * 60;
    // Zero a esquerda pelo TAMANHO do texto ja arredondado, nao pelo valor
    // antes de arredondar: 9.999 e "< 10", mas toFixed(2) o transforma em
    // "10.00" — e a versao antiga produzia "0:010.00".
    var txt = s.toFixed(2);
    if (parseFloat(txt) >= 60) { m += 1; txt = "0.00"; }   // 59.999 vira 1:00.00
    if (txt.length < 5) txt = "0" + txt;
    return m + ":" + txt;
  };

  var groupSpan = function (grupo) {
    var ini = null, fim = null;
    for (var i = 0; i < grupo.words.length; i++) {
      var w = grupo.words[i];
      if (ini === null || w.start < ini) ini = w.start;
      if (fim === null || w.end > fim) fim = w.end;
    }
    return { start: ini === null ? 0 : ini, end: fim === null ? 0 : fim };
  };

  // Ate onde este bloco pode crescer sem invadir os vizinhos. E este limite
  // que permite "bom dia" virar "bom dia maicon" sem empurrar o video inteiro:
  // a palavra nova ocupa o SILENCIO que ja existia ali.
  var blockWindow = function (grupos, gi, compDuration) {
    var atual = groupSpan(grupos[gi]);
    var pisoAntes = 0, tetoDepois = compDuration > 0 ? compDuration : atual.end + 5;
    if (gi > 0) pisoAntes = groupSpan(grupos[gi - 1]).end;
    if (gi < grupos.length - 1) tetoDepois = groupSpan(grupos[gi + 1]).start;
    return {
      start: atual.start,
      end: atual.end,
      minStart: Math.max(0, pisoAntes),
      maxEnd: Math.max(atual.end, tetoDepois)
    };
  };

  var MIN_BLOCK_WORD_DUR = 0.12;

  // Reencaixa as palavras de um bloco dentro da janela dele.
  //
  // Nao mexe em nada quando ja cabe: os tempos MEDIDOS das palavras que o
  // usuario nao tocou sao a melhor informacao que existe, e sobrescrever isso
  // por uma distribuicao teorica seria piorar de proposito. So quando a
  // edicao estourou a janela e que a redistribuicao por peso falado entra —
  // e nesse caso o painel avisa e oferece medir no audio.
  var refitBlockTiming = function (palavras, janela) {
    if (!palavras || palavras.length === 0) return false;
    palavras.sort(function (a, b) { return a.start - b.start; });

    var i, ini = palavras[0].start, fim = ini;
    for (i = 0; i < palavras.length; i++) if (palavras[i].end > fim) fim = palavras[i].end;

    // O QUE CONTA COMO "PRECISA REENCAIXAR"
    //
    // Numa legenda em bloco as palavras SE ACUMULAM na tela: cada uma entra no
    // seu tempo e todas saem juntas, entao o layout da a todas o mesmo
    // outPoint. Ou seja, os intervalos [start, end] se sobrepoem POR
    // CONSTRUCAO, e cada palavra individual costuma ter a duracao de poucos
    // frames antes do bloco fechar.
    //
    // A primeira versao daqui checava "sobreposicao" e "duracao minima por
    // palavra" — dois sinais que sao NORMAIS neste modelo. Resultado: qualquer
    // bloco com um monossilabo disparava o reencaixe, e os tempos MEDIDOS eram
    // trocados por estimativa teorica justamente na operacao que promete nao
    // fazer isso. O que realmente importa e so: as palavras entram em ordem, e
    // o bloco cabe na janela dele.
    var precisa = (fim > janela.maxEnd + 0.001) || (ini < janela.minStart - 0.001);
    for (i = 1; !precisa && i < palavras.length; i++) {
      if (palavras[i].start <= palavras[i - 1].start + 0.001) precisa = true;  // fora de ordem
    }
    if (!precisa) return false;

    // Alvo: comeca onde comecava (sem invadir a legenda anterior) e termina no
    // maximo onde a proxima comeca. Estica ate o necessario, nunca alem.
    var alvoIni = Math.max(janela.minStart, Math.min(ini, janela.start));
    var precisaDe = 0;
    for (i = 0; i < palavras.length; i++) precisaDe += spokenWeight(palavras[i].text) * SEC_PER_SYLLABLE;
    var alvoFim = Math.min(janela.maxEnd, Math.max(janela.end, alvoIni + precisaDe));
    if (alvoFim <= alvoIni) {
      // Janela degenerada (a legenda seguinte comeca praticamente colada).
      // Abre o minimo pra caber, mas puxando o INICIO pra tras em vez de
      // avancar sobre a proxima legenda — invadir o vizinho poe duas legendas
      // na tela ao mesmo tempo, que e pior que comecar um pouco mais cedo.
      var minimo = Math.max(precisaDe, palavras.length * MIN_BLOCK_WORD_DUR);
      alvoFim = Math.max(alvoFim, janela.maxEnd);
      alvoIni = Math.max(janela.minStart, alvoFim - minimo);
      if (alvoFim <= alvoIni) alvoFim = alvoIni + minimo;   // nem isso coube: estica
    }

    var fatias = distributeByWeight(palavras, alvoIni, alvoFim);
    for (i = 0; i < palavras.length; i++) {
      palavras[i].start = fatias[i].start;
      palavras[i].end = Math.max(fatias[i].end, fatias[i].start + MIN_BLOCK_WORD_DUR);
      palavras[i].estimated = true;      // tempo teorico: vale medir no audio
    }
    return true;
  };

  // Aplica a edicao de UM bloco. Devolve {ok, palavras, reencaixado, estimadas}.
  // Troca o texto SEM refazer o bloco.
  //
  // Nos modos Sentence (S_) e Cascata (C_) uma camada nao e uma palavra: em
  // Sentence ela guarda a frase inteira (quebrada em caixas), em Cascata ela
  // carrega keyframes de posicao em HOLD. Passar esses dois pelo corretor
  // palavra-a-palavra renomeava tudo pra W_*, criava uma camada por palavra e
  // jogava fora a animacao -- ou seja, corrigir uma letra trocava o MODO da
  // legenda, e so naquela frase, que fica com cara diferente do resto do
  // video. Aqui o texto novo e redistribuido entre as caixas que ja existem,
  // na mesma proporcao de palavras de antes; tempo, nome e animacao ficam.
  var applyBlockTextInPlace = function (grupo, textoNovo) {
    var i, camadas = [], pesos = [], total = 0;
    for (i = 0; i < grupo.words.length; i++) {
      if (!grupo.words[i].layer) continue;
      var n = splitWords(grupo.words[i].text).length;
      if (n < 1) n = 1;
      camadas.push(grupo.words[i]); pesos.push(n); total += n;
    }
    if (camadas.length === 0) return { ok: false, motivo: "nenhuma camada" };

    var toks = splitWords(String(textoNovo));
    if (toks.length === 0) return { ok: false, motivo: "texto vazio" };

    var partes = [], usado = 0;
    for (i = 0; i < camadas.length; i++) {
      var quantas;
      if (i === camadas.length - 1) quantas = toks.length - usado;
      else quantas = Math.round(toks.length * (pesos[i] / total));
      if (quantas < 0) quantas = 0;
      if (usado + quantas > toks.length) quantas = toks.length - usado;
      partes.push(toks.slice(usado, usado + quantas).join(" "));
      usado += quantas;
    }
    // Nada pode se perder no arredondamento: o que sobrou vai pra ultima caixa.
    if (usado < toks.length) {
      var resto = toks.slice(usado).join(" ");
      var ult = partes.length - 1;
      partes[ult] = partes[ult] === "" ? resto : (partes[ult] + " " + resto);
    }

    for (i = 0; i < camadas.length; i++) {
      var lyr = camadas[i].layer;
      try {
        var prop = lyr.property("Source Text");
        var d = prop.value;
        d.text = partes[i];
        prop.setValue(d);
      } catch (e) { return { ok: false, motivo: "nao deu pra escrever o texto" }; }
      camadas[i].text = partes[i];
      try {
        var meta = readWordMeta(lyr) || {};
        writeWordMeta(lyr, styleIntoMeta(meta, camadas[i]));
      } catch (eM) {}
    }
    return { ok: true, palavras: camadas, reencaixado: false, estimadas: 0, noLugar: true };
  };

  // Aplicacao de UM bloco pela janela de revisao. Desde a v6.2 passa pela
  // CORRECAO SEGURA (13b): troca o texto sem repintar estilo, sem apagar
  // keyframes e sem recalcular a saida dos blocos. Os parametros de estilo e
  // layout (s, tpl, meas, opts) ficaram na assinatura so por compatibilidade.
  var applyBlockEdit = function (comp, grupos, gi, textoNovo, s, tpl, meas, opts) {
    var rel = { trocadas: 0, novas: 0, removidas: 0, largas: 0 };
    var grupo = grupos[gi];
    var r = groupKind(grupo) === "W" ? correctWordPhrase(comp, grupo, textoNovo, rel)
                                     : correctInPlacePhrase(comp, grupo, textoNovo, rel);
    if (!r.ok) return r;
    return { ok: true, palavras: r.palavras, reencaixado: false, estimadas: r.estimadas };
  };

  // ════════════════════════════════════════════════════════════════════════════
  // CORRECAO SEGURA (v6.2) — corrigir o texto SEM perder tempo nem estragar
  // camada
  //
  // O caminho antigo (applyBlockEdit -> layoutGroup) refazia a frase inteira:
  //   - REPINTAVA o estilo com a fonte/tamanho/cores ATUAIS do painel (se voce
  //     mudou o estilo depois de gerar, a frase corrigida ficava diferente);
  //   - APAGAVA keyframes de Posicao/Escala/Opacidade/Rotacao (zoom ritmico
  //     e qualquer ajuste feito a mao sumiam);
  //   - recalculava a SAIDA de cada bloco pelo fim da ultima palavra, jogando
  //     fora a segurada depois da fala e a ponte ate a proxima frase.
  //
  // Aqui a regra e: o que o usuario nao mudou, nao muda.
  //   * Mesma quantidade de palavras: so o TEXTO de cada camada troca. Camada,
  //     entrada, saida, keyframes, expressoes, efeitos, animacao e estilo
  //     ficam. A linha e reposicionada na horizontal mantendo os espacos e o
  //     centro que ela ja tinha (palavra mais curta/longa nao encosta).
  //   * Palavras a mais/a menos: as que ficaram mantem o tempo; palavra nova
  //     nasce como COPIA da vizinha (mesmo estilo, efeitos, animacao), sai junto
  //     com o bloco dela e entra num tempo estimado entre as vizinhas; palavra
  //     removida sai (com a caixa, se tiver).
  //   * Antes de aplicar confere se a frase nao mudou no After desde que a
  //     lista foi aberta; depois de aplicar, rele e confere que o texto ficou
  //     como digitado e que nenhum tempo de outra camada se mexeu.
  // ════════════════════════════════════════════════════════════════════════════

  var CORR_FRAME_TOL = 0.5;     // fracao de frame pra considerar dois tempos iguais

  var phraseTextOf = function (grupo) {
    var t = [], i;
    for (i = 0; i < grupo.words.length; i++) {
      var w = normalizeSpaces(String(grupo.words[i].text || "").replace(/[\r\n]+/g, " "));
      if (w !== "") t.push(w);
    }
    return t.join(" ");
  };
  var normPhrase = function (t) { return normalizeSpaces(String(t || "").replace(/[\r\n]+/g, " ")); };

  // Alinha palavras antigas e novas. O LCS (alignTokens) so casa palavras
  // IGUAIS; uma troca ("agente" -> "agende") sai como "apaga + insere". Aqui
  // trechos de apagar/inserir entre dois casamentos viram SUBSTITUICOES em
  // ordem, o que preserva a camada (e o tempo) da palavra corrigida.
  //   -> [{ o: indiceAntigo|-1, n: indiceNovo|-1 }]
  var alignForCorrection = function (oldTexts, newTexts) {
    var raw = alignTokens(oldTexts, newTexts), out = [], i = 0;
    while (i < raw.length) {
      if (raw[i][0] >= 0 && raw[i][1] >= 0) { out.push({ o: raw[i][0], n: raw[i][1] }); i++; continue; }
      var dels = [], ins = [];
      while (i < raw.length && !(raw[i][0] >= 0 && raw[i][1] >= 0)) {
        if (raw[i][0] >= 0) dels.push(raw[i][0]); else ins.push(raw[i][1]);
        i++;
      }
      var k, par = Math.min(dels.length, ins.length);
      for (k = 0; k < par; k++) out.push({ o: dels[k], n: ins[k] });
      for (k = par; k < ins.length; k++) out.push({ o: -1, n: ins[k] });
      for (k = par; k < dels.length; k++) out.push({ o: dels[k], n: -1 });
    }
    // ordem final = ordem do texto novo; apagadas vao pro fim (so sao removidas)
    out.sort(function (a, b) {
      if (a.n < 0 && b.n < 0) return a.o - b.o;
      if (a.n < 0) return 1;
      if (b.n < 0) return -1;
      return a.n - b.n;
    });
    return out;
  };

  // Tempo de entrada de m palavras novas entre duas existentes. Nunca antes
  // da anterior, nunca depois da seguinte, e nunca depois da saida do bloco.
  var estimateInsertTimes = function (prevStart, nextStart, blockOut, m, fd) {
    var out = [], k, ini, fim;
    fd = fd > 0 ? fd : 1 / 30;
    if (typeof prevStart === "number" && typeof nextStart === "number") { ini = prevStart; fim = nextStart; }
    else if (typeof prevStart === "number") { ini = prevStart; fim = Math.min(blockOut - fd, prevStart + 0.3 * (m + 1)); }
    else if (typeof nextStart === "number") { fim = nextStart; ini = Math.max(0, nextStart - 0.3 * (m + 1)); }
    else { ini = 0; fim = 0.3 * (m + 1); }
    if (!(fim > ini)) fim = ini;
    for (k = 1; k <= m; k++) {
      var t = ini + (fim - ini) * k / (m + 1);
      t = Math.round(t / fd) * fd;                      // cai em frame inteiro
      if (typeof prevStart === "number" && t < prevStart) t = prevStart;
      if (t > blockOut - fd) t = Math.max(typeof prevStart === "number" ? prevStart : 0, blockOut - fd);
      out.push(t);
    }
    return out;
  };

  // Reparte tokens entre as linhas como era antes (S_: uma camada com a frase
  // quebrada em linhas). Mantem a QUANTIDADE de linhas e a proporcao de
  // palavras por linha -- o antigo juntava tudo numa linha so.
  var wrapLikeOriginal = function (origText, toks) {
    var linhas = String(origText || "").split(/\r\n|\r|\n/), pesos = [], total = 0, i;
    for (i = 0; i < linhas.length; i++) { var n = splitWords(linhas[i]).length; pesos.push(n); total += n; }
    if (linhas.length <= 1 || total === 0 || toks.length < linhas.length) return toks.join(" ");
    var partes = [], usado = 0;
    for (i = 0; i < linhas.length; i++) {
      var q = i === linhas.length - 1 ? toks.length - usado : Math.max(1, Math.round(toks.length * pesos[i] / total));
      if (usado + q > toks.length - (linhas.length - 1 - i)) q = Math.max(1, toks.length - usado - (linhas.length - 1 - i));
      partes.push(toks.slice(usado, usado + q).join(" "));
      usado += q;
    }
    return partes.join("\r");
  };

  // Posicoes de uma linha depois da troca de texto. Mantem o CENTRO da linha
  // e os ESPACOS que ela tinha (palavra nova usa o espaco medio da linha).
  //   antes: [{ left, right }] em ordem visual; larguras: novas, em ordem visual;
  //   origem: pra cada palavra nova da linha, o indice dela em 'antes' (-1 = nova)
  //   -> lefts novos, em ordem visual
  var respaceRowMath = function (antes, larguras, origem, gapPadrao) {
    var i, gaps = [], soma = 0;
    for (i = 0; i < antes.length - 1; i++) { var g = antes[i + 1].left - antes[i].right; gaps.push(g); soma += g; }
    var gapMedio = gaps.length ? soma / gaps.length : (gapPadrao || 0);
    var centro = antes.length ? (antes[0].left + antes[antes.length - 1].right) / 2 : 0;
    var meusGaps = [];
    for (i = 0; i < larguras.length - 1; i++) {
      var a = origem[i], b = origem[i + 1];
      // dois vizinhos que ja eram vizinhos: mesmo espaco de antes
      meusGaps.push(a >= 0 && b === a + 1 ? gaps[a] : gapMedio);
    }
    var total = 0;
    for (i = 0; i < larguras.length; i++) total += larguras[i];
    for (i = 0; i < meusGaps.length; i++) total += meusGaps[i];
    var x = centro - total / 2, lefts = [];
    for (i = 0; i < larguras.length; i++) { lefts.push(x); x += larguras[i] + (i < meusGaps.length ? meusGaps[i] : 0); }
    return lefts;
  };

  // ── acesso ao After ────────────────────────────────────────────────────────
  // Medida na linha de tempo SEM expressao (a animacao do painel desloca a
  // posicao durante a entrada; medir com ela daria a posicao "no meio do pulo").
  var corrBox = function (lyr, fd) {
    var t = measureTimeFor(lyr, fd), box = measureLayerBox(lyr, t);
    if (!box) return null;
    var pos, anc;
    try {
      pos = lyr.property("ADBE Transform Group").property("ADBE Position").valueAtTime(t, true);
      anc = lyr.property("ADBE Transform Group").property("ADBE Anchor Point").valueAtTime(t, true);
    } catch (e) { return null; }
    var left = pos[0] + box.left - anc[0];
    return { left: left, right: left + box.width, width: box.width, ink: box, pos: pos, anc: anc,
             baseline: pos[1] - anc[1] };
  };

  var setLayerText = function (lyr, texto) {
    var prop = lyr.property("ADBE Text Properties").property("ADBE Text Document");
    if (prop.numKeys > 0) {
      for (var k = 1; k <= prop.numKeys; k++) { var dk = prop.keyValue(k); dk.text = texto; prop.setValueAtKey(k, dk); }
    } else {
      var d = prop.value; d.text = texto; prop.setValue(d);
    }
  };

  // Ancora X no centro da tinta nova (como o layout faz), sem mexer no Y e
  // sem mover a palavra na tela (a posicao compensa a diferenca).
  var recenterAnchorX = function (lyr, fd) {
    try {
      var t = measureTimeFor(lyr, fd), box = measureLayerBox(lyr, t);
      if (!box) return;
      var ap = lyr.property("ADBE Transform Group").property("ADBE Anchor Point");
      if (ap.numKeys > 0) return;
      var a = ap.value, nx = box.left + box.width / 2;
      ap.setValue(a.length > 2 ? [nx, a[1], a[2]] : [nx, a[1]]);
    } catch (e) {}
  };

  var setLayerLeft = function (lyr, left, fd) {
    var b = corrBox(lyr, fd);
    if (!b) return;
    shiftLayerX(lyr, left - b.left);
  };

  var sameTime = function (a, b, fd) { return Math.abs(a - b) <= (fd > 0 ? fd : 1 / 30) * CORR_FRAME_TOL; };

  // Blocos (mesma saida) e linhas (mesma linha de base) de uma frase W_.
  var rowsOfWords = function (words, fd) {
    var blocos = [], i, j;
    for (i = 0; i < words.length; i++) {
      var w = words[i];
      if (!w.layer) continue;
      var out = w.layer.outPoint, bl = null;
      for (j = 0; j < blocos.length; j++) if (sameTime(blocos[j].out, out, fd)) { bl = blocos[j]; break; }
      if (!bl) { bl = { out: out, items: [] }; blocos.push(bl); }
      w._box = corrBox(w.layer, fd);
      bl.items.push(w);
    }
    var rows = [];
    for (i = 0; i < blocos.length; i++) {
      var linhas = [];
      for (j = 0; j < blocos[i].items.length; j++) {
        var it = blocos[i].items[j], base = it._box ? it._box.baseline : 0, achou = null;
        for (var k = 0; k < linhas.length; k++) if (Math.abs(linhas[k].base - base) < 3) { achou = linhas[k]; break; }
        if (!achou) { achou = { base: base, out: blocos[i].out, items: [] }; linhas.push(achou); }
        achou.items.push(it);
      }
      for (j = 0; j < linhas.length; j++) {
        linhas[j].items.sort(function (a, b) { return (a._box ? a._box.left : 0) - (b._box ? b._box.left : 0); });
        rows.push(linhas[j]);
      }
    }
    return rows;
  };

  // ── nucleo: corrige UMA frase W_ ───────────────────────────────────────────
  var correctWordPhrase = function (comp, grupo, textoNovo, rel) {
    var fd = comp.frameDuration > 0 ? comp.frameDuration : 1 / 30;
    var words = [], i, k;
    for (i = 0; i < grupo.words.length; i++) if (grupo.words[i].layer) words.push(grupo.words[i]);
    if (!words.length) return { ok: false, motivo: "frase sem camadas" };
    // ordem de leitura = ordem de entrada (desempate pelo indice do nome)
    words.sort(function (a, b) { return a.start === b.start ? a.idx - b.idx : a.start - b.start; });

    var toks = parseCorrectedTokens(String(textoNovo));
    if (!toks.length) return { ok: false, motivo: "texto vazio (para apagar a frase, apague as camadas no After)" };

    var rows = rowsOfWords(words, fd);
    var rowOf = function (w) { for (var r = 0; r < rows.length; r++) if (arrayIndexOf(rows[r].items, w) >= 0) return rows[r]; return null; };
    var antesRow = [];
    for (i = 0; i < rows.length; i++) {
      var ab = [];
      for (k = 0; k < rows[i].items.length; k++) { var bx = rows[i].items[k]._box; ab.push(bx ? { left: bx.left, right: bx.right } : { left: 0, right: 0 }); }
      antesRow.push(ab);
    }

    var oldTexts = [], newTexts = [];
    for (i = 0; i < words.length; i++) oldTexts.push(words[i].text);
    for (i = 0; i < toks.length; i++) newTexts.push(toks[i].text);
    var ops = alignForCorrection(oldTexts, newTexts);

    // final: lista em ordem nova [{ word|null, text, impact }]
    var ordemFinal = [], apagar = [];
    for (i = 0; i < ops.length; i++) {
      if (ops[i].n < 0) { apagar.push(words[ops[i].o]); continue; }
      ordemFinal.push({ word: ops[i].o >= 0 ? words[ops[i].o] : null, text: toks[ops[i].n].text, impact: toks[ops[i].n].impact });
    }

    // 1) texto das palavras que ficaram
    var trocadas = 0;
    for (i = 0; i < ordemFinal.length; i++) {
      var f = ordemFinal[i];
      if (!f.word) continue;
      if (f.word.text !== f.text) {
        setLayerText(f.word.layer, f.text);
        recenterAnchorX(f.word.layer, fd);
        f.word.text = f.text;
        f.word._changed = true;
        trocadas++;
      }
      f.word.impact = !!f.impact || !!f.word.impact;
    }

    // 2) palavras novas: copia da vizinha, tempo estimado entre as vizinhas
    var novas = 0;
    for (i = 0; i < ordemFinal.length; i++) {
      if (ordemFinal[i].word) continue;
      var ini = i, fim = i;
      while (fim + 1 < ordemFinal.length && !ordemFinal[fim + 1].word) fim++;
      var prev = ini > 0 ? ordemFinal[ini - 1].word : null, next = fim + 1 < ordemFinal.length ? ordemFinal[fim + 1].word : null;
      // doadora: vizinha SEM destaque (senao a palavra nova nasceria com a cor
      // de destaque da outra); se nao houver, a vizinha mesmo
      var doadora = null, cands = [prev, next], c;
      for (c = 0; c < cands.length && !doadora; c++) if (cands[c] && !cands[c].highlight) doadora = cands[c];
      for (c = 0; !doadora && c < words.length; c++) if (!words[c].highlight && arrayIndexOf(apagar, words[c]) < 0) doadora = words[c];
      if (!doadora) doadora = prev || next;
      if (!doadora) return { ok: false, motivo: "sem camada para copiar" };
      var blocoOut = doadora.layer.outPoint;
      var tempos = estimateInsertTimes(prev ? prev.start : null, next ? next.start : null, blocoOut, fim - ini + 1, fd);
      for (k = ini; k <= fim; k++) {
        var lyr = doadora.layer.duplicate();
        setLayerText(lyr, ordemFinal[k].text);
        recenterAnchorX(lyr, fd);
        var st = tempos[k - ini];
        setLayerTiming(lyr, st, blocoOut, comp.duration);
        var nw = { layer: lyr, text: ordemFinal[k].text, start: st, end: Math.min(blocoOut, st + Math.max(fd * 4, 0.25)), idx: 0,
                   estimated: true, highlight: false, impact: !!ordemFinal[k].impact, _box: null, _rowFrom: rowOf(doadora), _isNew: true };
        ordemFinal[k].word = nw;
        novas++;
      }
      i = fim;
    }

    // 3) palavras que sairam (a linha delas precisa ser refeita)
    for (i = 0; i < apagar.length; i++) {
      var rowAp = rowOf(apagar[i]);
      if (rowAp) rowAp._lost = true;
      try { removeBoxFromLayer(apagar[i].layer); } catch (eB) {}
      try { apagar[i].layer.remove(); } catch (eR) {}
    }

    // 4) reposiciona so as linhas que mudaram, mantendo centro e espacos
    var largas = 0, mudouLinha = {}, r;
    for (i = 0; i < ordemFinal.length; i++) {
      var wf = ordemFinal[i].word, rr = wf._isNew ? wf._rowFrom : rowOf(wf);
      if (rr) rr._final = rr._final || [];
      if (rr) rr._final.push(wf);
    }
    for (r = 0; r < rows.length; r++) {
      var row = rows[r], lista = row._final || [];
      // so refaz a linha que teve palavra trocada, nova ou removida
      var mexeu = !!row._lost;
      for (k = 0; k < lista.length && !mexeu; k++) if (lista[k]._isNew || lista[k]._changed) mexeu = true;
      if (!mexeu || !lista.length) continue;
      mudouLinha[r] = true;
      // ordem visual: a ordem de leitura (RTL inverte)
      var vis = lista.slice(0);
      if (isRtlMode) vis.reverse();
      var larg = [], orig = [], gapPad = 0;
      for (k = 0; k < vis.length; k++) {
        var bb = corrBox(vis[k].layer, fd);
        larg.push(bb ? bb.width : 0);
        orig.push(vis[k]._isNew ? -1 : arrayIndexOf(row.items, vis[k]));
        if (!gapPad) { try { gapPad = vis[k].layer.property("ADBE Text Properties").property("ADBE Text Document").value.fontSize * 0.28; } catch (eF) {} }
      }
      var lefts = respaceRowMath(antesRow[r], larg, orig, gapPad);
      for (k = 0; k < vis.length; k++) setLayerLeft(vis[k].layer, lefts[k], fd);
      var safe = getSafeRect(comp, null);
      if (lefts.length && (lefts[0] < safe.left - 1 || lefts[lefts.length - 1] + larg[larg.length - 1] > safe.right + 1)) largas++;
    }

    // 5) nomes, meta, animacao e caixa
    var segId = grupo.seg, arr = [];
    for (i = 0; i < ordemFinal.length; i++) arr.push(ordemFinal[i].word);
    for (i = 0; i < arr.length; i++) {
      var w2 = arr[i];
      try {
        var velho = w2.layer.name, novo = "W_" + segId + "_" + i;
        if (velho !== novo) {
          var caixa = findBoxFor(w2.layer);
          w2.layer.name = novo;
          if (caixa) caixa.name = boxNameFor(w2.layer);
        }
      } catch (eN) {}
      var meta = readWordMeta(w2.layer) || {};
      meta.s = w2.start; meta.e = w2.end; meta.g = segId;
      if (w2._isNew) { delete meta.rs; delete meta.re; delete meta.hl; delete meta.hm; delete meta.em; delete meta.es; delete meta.sc; }
      if (w2.estimated) meta.et = 1;
      if (w2.impact) meta.im = 1;
      writeWordMeta(w2.layer, meta);
    }
    if (novas > 0 || apagar.length > 0) {
      try { refreshGroupMotion(arr, fd); } catch (eMo) {}
      try { refreshGroupBoxes(arr); } catch (eBx) {}
    }
    rel.trocadas += trocadas; rel.novas += novas; rel.removidas += apagar.length; rel.largas += largas;
    return { ok: true, palavras: arr, estimadas: novas };
  };

  // Frases S_ (frase numa camada) e C_ (cascata): troca o texto nas caixas que
  // ja existem, mantendo as quebras de linha de cada caixa.
  var correctInPlacePhrase = function (comp, grupo, textoNovo, rel) {
    var fd = comp.frameDuration > 0 ? comp.frameDuration : 1 / 30;
    var i, camadas = [], pesos = [], total = 0;
    for (i = 0; i < grupo.words.length; i++) {
      if (!grupo.words[i].layer) continue;
      var n = splitWords(String(grupo.words[i].text).replace(/[\r\n]+/g, " ")).length;
      camadas.push(grupo.words[i]); pesos.push(Math.max(1, n)); total += Math.max(1, n);
    }
    if (!camadas.length) return { ok: false, motivo: "frase sem camadas" };
    // '*' (impacto) e '|' (quebra) sao marcas do corretor palavra a palavra;
    // numa camada de frase inteira viram texto literal, entao saem aqui.
    var toks = splitWords(normPhrase(String(textoNovo).replace(/[*|]/g, " ")));
    if (!toks.length) return { ok: false, motivo: "texto vazio" };
    var usado = 0;
    for (i = 0; i < camadas.length; i++) {
      var q = i === camadas.length - 1 ? toks.length - usado : Math.round(toks.length * pesos[i] / total);
      if (q < 0) q = 0;
      if (usado + q > toks.length) q = toks.length - usado;
      var parte = toks.slice(usado, usado + q);
      usado += q;
      var lyr = camadas[i].layer, antes = "";
      try { antes = lyr.property("ADBE Text Properties").property("ADBE Text Document").value.text; } catch (e) {}
      var novoTxt = wrapLikeOriginal(antes, parte);
      if (normPhrase(novoTxt) === normPhrase(antes)) continue;
      setLayerText(lyr, novoTxt);
      if (String(lyr.name).charAt(0) === "S") recenterAnchorX(lyr, fd);
      camadas[i].text = novoTxt;
      rel.trocadas++;
    }
    return { ok: true, palavras: camadas, estimadas: 0 };
  };

  // ── lista de frases (o que a aba mostra) ───────────────────────────────────
  var correctionList = function (comp) {
    var grupos = collectSubtitleGroups(comp, false), out = [], i, j;
    for (i = 0; i < grupos.length; i++) {
      var g = grupos[i], ini = null, fim = null, est = 0;
      for (j = 0; j < g.words.length; j++) {
        var L = g.words[j].layer;
        if (!L) continue;
        if (ini === null || L.inPoint < ini) ini = L.inPoint;
        if (fim === null || L.outPoint > fim) fim = L.outPoint;
        if (g.words[j].estimated) est++;
      }
      out.push({ id: String(g.seg), seg: g.seg, kind: groupKind(g), text: phraseTextOf(g),
                 start: ini === null ? 0 : Math.round(ini * 1000) / 1000, end: fim === null ? 0 : Math.round(fim * 1000) / 1000,
                 words: g.words.length, estimated: est });
    }
    return out;
  };

  var timingFingerprint = function (comp) {
    var o = {};
    for (var i = 1; i <= comp.numLayers; i++) {
      var l = comp.layer(i);
      if (!isSubtitleLayer(l)) continue;
      o["L" + i + ":" + l.name] = [l.inPoint, l.outPoint];
    }
    return o;
  };

  // edits: [{ id, text, expected }]. Aplica tudo num Ctrl+Z so.
  var applyCorrections = function (comp, edits) {
    var rel = { aplicadas: 0, trocadas: 0, novas: 0, removidas: 0, largas: 0, conflitos: [], erros: [], conferencia: [], tempoMexido: 0, pares: [] };
    if (!edits || !edits.length) return rel;
    var grupos = collectSubtitleGroups(comp, false), porId = {}, i, j;
    for (i = 0; i < grupos.length; i++) porId["g" + grupos[i].seg] = grupos[i];

    // camadas que NAO vao ser corrigidas: o tempo delas nao pode mudar
    var tocadas = {};
    for (i = 0; i < edits.length; i++) {
      var gx = porId["g" + edits[i].id];
      if (gx) for (j = 0; j < gx.words.length; j++) if (gx.words[j].layer) tocadas[gx.words[j].layer.name] = true;
    }
    var antes = [];
    for (i = 1; i <= comp.numLayers; i++) {
      var l0 = comp.layer(i);
      if (isSubtitleLayer(l0) && !tocadas[l0.name]) antes.push({ layer: l0, inP: l0.inPoint, outP: l0.outPoint });
    }

    app.beginUndoGroup("AeWhisper: Corrigir legendas");
    try {
      for (i = 0; i < edits.length; i++) {
        var e = edits[i], g = porId["g" + e.id];
        if (!g) { rel.conflitos.push({ id: e.id, motivo: "a frase não existe mais na comp" }); continue; }
        var atual = phraseTextOf(g);
        if (typeof e.expected === "string" && normPhrase(e.expected) !== normPhrase(atual)) {
          rel.conflitos.push({ id: e.id, motivo: "a frase mudou no After depois que a lista foi aberta", atual: atual });
          continue;
        }
        if (normPhrase(e.text) === normPhrase(atual)) continue;
        var antesTxt = splitWords(atual);
        var r;
        try {
          r = groupKind(g) === "W" ? correctWordPhrase(comp, g, e.text, rel) : correctInPlacePhrase(comp, g, e.text, rel);
        } catch (err) { r = { ok: false, motivo: String(err && err.message ? err.message : err) }; }
        if (!r.ok) { rel.erros.push({ id: e.id, motivo: r.motivo }); continue; }
        rel.aplicadas++;
        rel.pares = rel.pares.concat(learnablePairs(antesTxt, splitWords(normPhrase(e.text))));
      }
    } finally { app.endUndoGroup(); }

    // CONFERENCIA: o texto ficou como digitado? algum tempo alheio mexeu?
    var depois = collectSubtitleGroups(comp, false), mapa = {};
    for (i = 0; i < depois.length; i++) mapa["g" + depois[i].seg] = depois[i];
    for (i = 0; i < edits.length; i++) {
      var gd = mapa["g" + edits[i].id];
      if (!gd) continue;
      var querido = normPhrase(String(edits[i].text).replace(/\*/g, "").replace(/\|/g, " "));
      if (normPhrase(phraseTextOf(gd)) !== querido) rel.conferencia.push({ id: edits[i].id, ficou: phraseTextOf(gd) });
    }
    var fd = comp.frameDuration > 0 ? comp.frameDuration : 1 / 30;
    for (i = 0; i < antes.length; i++) {
      try {
        if (!sameTime(antes[i].layer.inPoint, antes[i].inP, fd) || !sameTime(antes[i].layer.outPoint, antes[i].outP, fd)) rel.tempoMexido++;
      } catch (eL) {}
    }
    return rel;
  };

  // Deslocar/esticar uma frase inteira no tempo (entrada e saida de TODAS as
  // camadas dela, proporcionalmente). Usado quando o tempo e editado a mao.
  var retimePhrase = function (comp, grupo, novoIni, novoFim) {
    var ini = null, fim = null, i, L;
    for (i = 0; i < grupo.words.length; i++) {
      L = grupo.words[i].layer; if (!L) continue;
      if (ini === null || L.inPoint < ini) ini = L.inPoint;
      if (fim === null || L.outPoint > fim) fim = L.outPoint;
    }
    if (ini === null || !(novoFim > novoIni)) return false;
    var esc = (fim - ini) > 0 ? (novoFim - novoIni) / (fim - ini) : 1;
    var map = function (t) { return novoIni + (t - ini) * esc; };
    for (i = 0; i < grupo.words.length; i++) {
      L = grupo.words[i].layer; if (!L) continue;
      setLayerTiming(L, map(L.inPoint), map(L.outPoint), comp.duration);
      var m = readWordMeta(L);
      if (m) { m.s = map(m.s); if (typeof m.e === "number") m.e = map(m.e); writeWordMeta(L, m); }
      var bx = findBoxFor(L); if (bx) syncBoxTiming(bx, L);
    }
    var fd = comp.frameDuration > 0 ? comp.frameDuration : 1 / 30;
    try {
      var arr = [];
      for (i = 0; i < grupo.words.length; i++) if (grupo.words[i].layer) arr.push({ layer: grupo.words[i].layer });
      refreshGroupMotion(arr, fd);
    } catch (e) {}
    return true;
  };

  // ════════════════════════════════════════════════════════════════════════════
  // BUSCA, SUBSTITUICAO INTELIGENTE E REGRAS DE TERMOS
  //
  // Tudo aqui e PURO (texto entra, texto sai): nada toca no After Effects, entao
  // da pra testar de ponta a ponta fora dele. A janela de revisao e a etapa de
  // geracao so chamam estas funcoes.
  //
  // Por que regras e nao so "substituir tudo"? Porque o erro se repete em todo
  // video: o Whisper escreve "persona", "Per sona", "Persôna"... e voce quer
  // SEMPRE "Persona". Uma regra e a decisao tomada uma vez so, valendo pra
  // geracao (antes das camadas existirem) e pra revisao.
  // ════════════════════════════════════════════════════════════════════════════
  var FOLD_FROM = "ÀÁÂÃÄÅàáâãäåÈÉÊËèéêëÌÍÎÏìíîïÒÓÔÕÖòóôõöÙÚÛÜùúûüÇçÑñÝýÿ";
  var FOLD_TO   = "AAAAAAaaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuCcNnYyy";
  var WORD_CHAR_RE  = /[0-9A-Za-zÀ-ÿ]/;
  // So a pontuacao "de frase" sai das pontas do token. Simbolos (+ # $ % & @ /)
  // ficam: fazem parte de termos como C++, C# e R$.
  var PUNCT_SPLIT_RE = /^([,.;:!?…"'()\[\]{}«»“”‘’¿¡–—\-]*)([\s\S]*?)([,.;:!?…"'()\[\]{}«»“”‘’¿¡–—\-]*)$/;

  var isWordChar = function (c) { return c !== "" && WORD_CHAR_RE.test(c); };

  // Dobra o texto pra comparar: sem acento e sem caixa, SEMPRE com o mesmo
  // comprimento do original (um caractere vira um caractere) — e isso que
  // deixa os indices achados valerem no texto de verdade.
  //   opts.caseSensitive / opts.accentSensitive desligam cada dobra.
  var foldForSearch = function (t, opts) {
    opts = opts || {};
    t = String(t);
    var out = "", i, c, k, l;
    for (i = 0; i < t.length; i++) {
      c = t.charAt(i);
      if (!opts.accentSensitive) { k = FOLD_FROM.indexOf(c); if (k > -1) c = FOLD_TO.charAt(k); }
      if (!opts.caseSensitive) { l = c.toLowerCase(); if (l.length === 1) c = l; }
      out += c;
    }
    return out;
  };

  // Acha todas as ocorrencias. Devolve [{index, length}] no texto original.
  var findAllInText = function (text, query, opts) {
    opts = opts || {};
    var out = [];
    text = String(text); query = String(query === undefined || query === null ? "" : query);
    if (query === "" || text === "") return out;
    var hay = foldForSearch(text, opts), needle = foldForSearch(query, opts), nl = needle.length;
    var pos = 0, at, okL, okR;
    while (pos <= hay.length - nl) {
      at = hay.indexOf(needle, pos);
      if (at < 0) break;
      okL = true; okR = true;
      if (opts.wholeWord) {
        okL = at === 0 || !isWordChar(text.charAt(at - 1));
        okR = at + nl >= text.length || !isWordChar(text.charAt(at + nl));
      }
      if (okL && okR) { out.push({ index: at, length: nl }); pos = at + nl; }
      else pos = at + 1;
    }
    return out;
  };

  var capitalizeFirst = function (t) { return t.length ? t.charAt(0).toUpperCase() + t.substring(1) : t; };

  // Troca inteligente de caixa: se voce digitou o substituto em minusculas, ele
  // herda a "forma" do que foi achado (MAIUSCULO -> MAIUSCULO, Inicial -> Inicial).
  // Se voce digitou ja com maiuscula ("Persona"), vale exatamente o digitado.
  var adaptReplacementCase = function (achado, repl) {
    if (repl === repl.toLowerCase() && repl !== repl.toUpperCase()) {
      var letras = achado.replace(/[^A-Za-zÀ-ÿ]/g, "");
      if (letras.length >= 2 && letras === letras.toUpperCase() && letras !== letras.toLowerCase()) return repl.toUpperCase();
      if (letras.length >= 1 && letras.charAt(0) !== letras.charAt(0).toLowerCase() && letras.charAt(0) === letras.charAt(0).toUpperCase()) return capitalizeFirst(repl);
    }
    return repl;
  };

  // Substitui no texto. opts: caseSensitive, accentSensitive, wholeWord,
  // preserveCase (padrao ligado quando a busca ignora caixa), onlyIndex (so a
  // n-esima ocorrencia, base 0). Devolve { text, count }.
  var replaceInText = function (text, query, repl, opts) {
    opts = opts || {};
    repl = String(repl === undefined || repl === null ? "" : repl);
    var ms = findAllInText(text, query, opts);
    if (ms.length === 0) return { text: String(text), count: 0 };
    var keepCase = opts.preserveCase !== false && !opts.caseSensitive;
    var out = "", last = 0, count = 0, i, m, achado, novo, endIndex = -1;
    var unica = typeof opts.onlyIndex === "number" || typeof opts.fromIndex === "number";
    text = String(text);
    for (i = 0; i < ms.length; i++) {
      if (typeof opts.onlyIndex === "number" && opts.onlyIndex !== i) continue;
      // fromIndex: troca SO a primeira ocorrencia a partir dessa posicao do
      // texto — e o que faz "Substituir" andar pra frente quando o substituto
      // ainda casa com a busca (persona -> Persona).
      if (typeof opts.fromIndex === "number" && ms[i].index < opts.fromIndex) continue;
      m = ms[i];
      achado = text.substring(m.index, m.index + m.length);
      novo = keepCase ? adaptReplacementCase(achado, repl) : repl;
      out += text.substring(last, m.index) + novo;
      endIndex = out.length;
      last = m.index + m.length;
      count++;
      if (unica) break;
    }
    out += text.substring(last);
    return { text: out, count: count, endIndex: endIndex };
  };

  // ── REGRAS DE TERMOS ────────────────────────────────────────────────────────
  // Regra = { term: "Persona", aliases: ["persôna", ...], join: true }
  //   term     a grafia CERTA, exatamente como deve sair (caixa inclusa)
  //   aliases  grafias erradas conhecidas, alem das que a regra ja cobre sozinha
  //   join     "Per sona" / "per  sona" -> "Persona" (so p/ termo de uma palavra)
  // A regra ja cobre sozinha: outra caixa ("persona", "PERSONA"), sem acento
  // trocado e o termo escrito separado em ate 4 pedacos.
  var normalizeRule = function (r) {
    if (!r) return null;
    var term = String(r.term === undefined || r.term === null ? "" : r.term).replace(/^\s+|\s+$/g, "").replace(/\s+/g, " ");
    if (term === "") return null;
    var als = [], seen = {}, src = r.aliases, i, a, k;
    if (typeof src === "string") src = src.split(",");
    if (src && src.length) {
      for (i = 0; i < src.length; i++) {
        a = String(src[i] === undefined || src[i] === null ? "" : src[i]).replace(/^\s+|\s+$/g, "").replace(/\s+/g, " ");
        k = foldForSearch(a);
        if (a === "" || a === term || k === foldForSearch(term) || seen[k]) continue;
        seen[k] = true; als.push(a);
      }
    }
    var oneWord = term.indexOf(" ") === -1;
    return { term: term, aliases: als, join: oneWord && r.join !== false };
  };

  var normalizeRules = function (lista) {
    var out = [], i, r;
    if (!lista || !lista.length) return out;
    for (i = 0; i < lista.length; i++) { r = normalizeRule(lista[i]); if (r) out.push(r); }
    return out;
  };

  var keysOfPhrase = function (frase) {
    var toks = String(frase).split(/\s+/), keys = [], i;
    for (i = 0; i < toks.length; i++) if (toks[i] !== "") keys.push(foldForSearch(toks[i]));
    return keys;
  };

  // Prepara as regras uma vez (a busca roda palavra por palavra).
  var compileRules = function (rules) {
    var norm = normalizeRules(rules), out = [], i, j, r, pats;
    for (i = 0; i < norm.length; i++) {
      r = norm[i];
      pats = [keysOfPhrase(r.term)];
      for (j = 0; j < r.aliases.length; j++) pats.push(keysOfPhrase(r.aliases[j]));
      out.push({
        term: r.term, termTokens: r.term.split(" "), pats: pats,
        // Juntar pedacos so vale pra termo comprido: "Ela" ou "Ali" juntariam
        // "e la", "a li" de frases normais. Menos de 5 letras: so caixa/variacoes.
        joinKey: (r.join && foldForSearch(r.term).length >= 5) ? foldForSearch(r.term) : null
      });
    }
    // Termos de varias palavras primeiro: "Banco Central" tem que ganhar de "Banco".
    out.sort(function (a, b) { return b.termTokens.length - a.termTokens.length || b.term.length - a.term.length; });
    return out;
  };

  var splitPunct = function (tok) {
    var m = PUNCT_SPLIT_RE.exec(tok);
    return m ? { lead: m[1], core: m[2], trail: m[3] } : { lead: "", core: tok, trail: "" };
  };

  // Tenta casar UMA regra comecando em tokens[i]. Devolve
  // { consumed, tokens:[...novos], changed } ou null.
  var matchRuleAt = function (tokens, i, rule) {
    var n = tokens.length, p, k, j, sp, ok, spans, built, merged;

    var montar = function (consumed, spansArr) {
      var first = spansArr[0], last = spansArr[consumed - 1], novos = [], antes = [], q;
      for (q = 0; q < consumed; q++) antes.push(tokens[i + q]);
      if (consumed === rule.termTokens.length) {
        for (q = 0; q < consumed; q++) {
          novos.push((q === 0 ? first.lead : "") + rule.termTokens[q] + (q === consumed - 1 ? last.trail : ""));
        }
      } else if (rule.termTokens.length === 1) {
        novos.push(first.lead + rule.term + last.trail);
      } else {
        return null;      // alias com outra quantidade de palavras: nao da pra mapear 1:1
      }
      var mudou = false;
      for (q = 0; q < novos.length; q++) if (novos[q] !== antes[q] || novos.length !== antes.length) { mudou = true; break; }
      return { consumed: consumed, tokens: novos, changed: mudou };
    };

    // 1) a propria grafia certa + as variacoes cadastradas (ignora caixa/acento)
    for (p = 0; p < rule.pats.length; p++) {
      var keys = rule.pats[p];
      k = keys.length;
      if (k === 0 || i + k > n) continue;
      ok = true; spans = [];
      for (j = 0; j < k && ok; j++) {
        sp = splitPunct(tokens[i + j]);
        if (sp.core === "" || foldForSearch(sp.core) !== keys[j]) { ok = false; break; }
        if (j > 0 && sp.lead !== "") ok = false;
        if (j < k - 1 && sp.trail !== "") ok = false;
        spans.push(sp);
      }
      if (ok) { built = montar(k, spans); if (built) return built; }
    }

    // 2) termo de uma palavra escrito em pedacos: "Per sona" -> "Persona"
    if (rule.joinKey) {
      for (k = 2; k <= 4 && i + k <= n; k++) {
        ok = true; spans = []; merged = "";
        for (j = 0; j < k; j++) {
          sp = splitPunct(tokens[i + j]);
          if (sp.core === "" || sp.core.length < 2) { ok = false; break; }   // pedaco de 1 letra ("a", "e") e palavra de verdade
          if (j > 0 && sp.lead !== "") { ok = false; break; }
          if (j < k - 1 && sp.trail !== "") { ok = false; break; }
          merged += foldForSearch(sp.core);
          spans.push(sp);
        }
        if (ok && merged === rule.joinKey) { built = montar(k, spans); if (built) return built; }
      }
    }
    return null;
  };

  // Aplica as regras a uma lista de palavras. Devolve
  //   tokens   a lista nova
  //   map      pra cada token novo, [primeiroIndiceAntigo, ultimoIndiceAntigo]
  //            (e como o chamador junta o tempo de palavras que viraram uma)
  //   changes  [{de, para}] so do que realmente mudou
  var applyRulesToTokens = function (tokens, compiled) {
    var out = [], map = [], changes = [], i = 0, r, hit, q;
    while (i < tokens.length) {
      hit = null;
      for (r = 0; r < compiled.length && !hit; r++) hit = matchRuleAt(tokens, i, compiled[r]);
      if (!hit) { out.push(tokens[i]); map.push([i, i]); i++; continue; }
      if (hit.changed) {
        var antes = [];
        for (q = 0; q < hit.consumed; q++) antes.push(tokens[i + q]);
        changes.push({ de: antes.join(" "), para: hit.tokens.join(" ") });
      }
      if (hit.tokens.length === hit.consumed) {
        for (q = 0; q < hit.consumed; q++) { out.push(hit.tokens[q]); map.push([i + q, i + q]); }
      } else {
        out.push(hit.tokens[0]); map.push([i, i + hit.consumed - 1]);
      }
      i += hit.consumed;
    }
    return { tokens: out, map: map, changes: changes };
  };

  // Aplica as regras a um texto corrido (preserva espacos e quebras de linha
  // que nao foram mexidos).
  var applyRulesToText = function (text, rules) {
    text = String(text === undefined || text === null ? "" : text);
    var compiled = (rules && rules.length && rules[0] && rules[0].pats) ? rules : compileRules(rules);
    if (compiled.length === 0 || text === "") return { text: text, changes: [] };
    var partes = text.match(/\S+|\s+/g) || [], tokens = [], gaps = [], gap = "", i;
    for (i = 0; i < partes.length; i++) {
      if (/^\s/.test(partes[i])) gap += partes[i];
      else { tokens.push(partes[i]); gaps.push(gap); gap = ""; }
    }
    var res = applyRulesToTokens(tokens, compiled);
    if (res.changes.length === 0) return { text: text, changes: [] };
    var out = "";
    for (i = 0; i < res.tokens.length; i++) out += gaps[res.map[i][0]] + res.tokens[i];
    return { text: out + gap, changes: res.changes };
  };

  // Aplica as regras aos segmentos que vieram do servidor, ANTES de qualquer
  // camada existir: palavras que viram uma so (Per + sona) ficam com o inicio
  // da primeira e o fim da ultima. Muta os segmentos. Devolve a lista de
  // trocas feitas (pro log da fila).
  var applyRulesToSegments = function (segments, rules) {
    var compiled = compileRules(rules), all = [], s, w, seg, ws, toks, lead, res, q, a, b, nw, obj;
    if (compiled.length === 0 || !segments) return all;
    for (s = 0; s < segments.length; s++) {
      seg = segments[s];
      if (!seg) continue;
      ws = seg.words;
      if (ws && ws.length) {
        toks = []; lead = [];
        for (w = 0; w < ws.length; w++) {
          var raw = String(ws[w].word === undefined || ws[w].word === null ? "" : ws[w].word);
          var m = /^\s*/.exec(raw);
          lead.push(m ? m[0] : "");
          toks.push(raw.replace(/^\s+|\s+$/g, ""));
        }
        res = applyRulesToTokens(toks, compiled);
        if (res.changes.length > 0) {
          nw = [];
          for (q = 0; q < res.tokens.length; q++) {
            a = res.map[q][0]; b = res.map[q][1];
            obj = ws[a];
            obj.word = lead[a] + res.tokens[q];
            if (b > a && ws[b] && typeof ws[b].end !== "undefined") obj.end = ws[b].end;
            nw.push(obj);
          }
          seg.words = nw;
          all = all.concat(res.changes);
        }
      }
      if (typeof seg.text === "string" && seg.text !== "") {
        var rt = applyRulesToText(seg.text, compiled);
        if (rt.changes.length > 0) {
          seg.text = rt.text;
          // So conta de novo se as palavras nao tinham trazido a troca.
          if (!(ws && ws.length)) all = all.concat(rt.changes);
        }
      }
    }
    return all;
  };

  // ── guarda das regras (mesmo arquivo duravel dos presets) ───────────────────
  var getRules = function () {
    try { loadConfigStore(); } catch (e) {}
    return normalizeRules(configStore && configStore.rules ? configStore.rules : []);
  };
  var setRules = function (lista) {
    try { loadConfigStore(); } catch (e) {}
    configStore.rules = normalizeRules(lista);
    return saveConfigStore();
  };
  var addRule = function (regra) {
    var nova = normalizeRule(regra);
    if (!nova) return false;
    var atuais = getRules(), i, key = foldForSearch(nova.term, { caseSensitive: true });
    for (i = 0; i < atuais.length; i++) {
      if (foldForSearch(atuais[i].term, { caseSensitive: true }) === key) {
        // Mesma grafia certa: junta as variacoes em vez de duplicar a regra.
        nova.aliases = normalizeRule({ term: nova.term, aliases: atuais[i].aliases.concat(nova.aliases) }).aliases;
        atuais[i] = nova;
        return setRules(atuais);
      }
    }
    atuais.push(nova);
    return setRules(atuais);
  };

  // ════════════════════════════════════════════════════════════════════════════
  // LIMPEZA DO PROJETO — legendas sem comp-mae e arquivos/comps offline
  //
  // Fluxo do dia a dia: voce edita no Premiere, manda pro After por Dynamic
  // Link, gera a legenda ("Reel 1 legenda"), entrega, e apaga o projeto do
  // Premiere. No After ficam o arquivo offline, a comp que o usava e a comp de
  // legenda. Este bloco acha tudo isso, MOSTRA a lista e so entao apaga (um
  // Ctrl+Z desfaz tudo). O que o After nao deixar apagar vai pra uma pasta
  // EXCLUIR, pra voce apagar na mao depois.
  //
  // A parte que DECIDE e pura (planCleanup): recebe uma descricao do projeto e
  // devolve a lista. So a coleta e a execucao tocam no After Effects.
  // ════════════════════════════════════════════════════════════════════════════
  var CLEANUP_FOLDER_NAME = "EXCLUIR";
  var SUBTITLE_NAME_RE = /^(.*?)[\s_\-–—:.]*\b(legendas?|subtitles?|captions?)\b[\s_\-–—:.]*(.*)$/i;

  var foldName = function (t) {
    return foldForSearch(String(t === undefined || t === null ? "" : t)).replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
  };

  // "Reel 1 legenda" -> "Reel 1";  "Legendas - Reel 1" -> "Reel 1";  "Legenda" -> null.
  // Palavra de legenda no MEIO do nome ("Reel legenda final") nao conta: nao e
  // a convencao, e apagar por engano custa mais que deixar passar.
  var subtitleBaseName = function (name) {
    var orig = String(name === undefined || name === null ? "" : name);
    // "_" conta como separador ("Reel_1_legenda"), mas o nome-base sai com o "_" original
    var m = SUBTITLE_NAME_RE.exec(orig.replace(/_/g, " "));
    if (!m) return null;
    var antes = orig.substr(0, m[1].length).replace(/^\s+|\s+$/g, "");
    var depois = orig.substr(orig.length - m[3].length).replace(/^\s+|\s+$/g, "");
    if (antes !== "" && depois !== "") return null;
    var base = antes !== "" ? antes : depois;
    return base === "" ? null : base;
  };

  // inv = { comps:[{id,name,usedIn:[ids]}], footage:[{id,name,usedIn:[ids],path}] }
  //   footage: SO os itens offline.
  // opts = { offline:bool, legendas:bool }
  // Devolve [{kind, id, name, reason, warn, selected}] na ordem em que devem
  // ser removidos: legendas, comps, arquivos.
  var planCleanup = function (inv, opts) {
    opts = opts || {};
    var out = [], i, j, k;
    var comps = inv.comps || [], footage = inv.footage || [];
    var compById = {};
    for (i = 0; i < comps.length; i++) compById[comps[i].id] = comps[i];
    var nomeDe = function (ids) {
      var n = [];
      for (var q = 0; q < ids.length; q++) n.push(compById[ids[q]] ? compById[ids[q]].name : "?");
      return n.join(", ");
    };

    // 1) comps que usam arquivo offline
    var directSet = {}, directList = [];
    if (opts.offline) {
      for (i = 0; i < footage.length; i++) {
        var ui = footage[i].usedIn || [];
        for (j = 0; j < ui.length; j++) {
          if (!directSet[ui[j]] && compById[ui[j]]) { directSet[ui[j]] = true; directList.push(compById[ui[j]]); }
        }
      }
    }
    // comp so e apagada de forma segura se ninguem FORA do lote depende dela
    var removed = {};
    var compItems = [];
    for (i = 0; i < directList.length; i++) {
      var c = directList[i], fora = [];
      for (j = 0; j < (c.usedIn || []).length; j++) if (!directSet[c.usedIn[j]]) fora.push(c.usedIn[j]);
      var vivosN = c.vivos > 0 ? c.vivos : 0;
      var sel = fora.length === 0 && vivosN === 0;
      if (sel) removed[c.id] = true;
      var avisos = [];
      if (fora.length) avisos.push("tambem e usada em: " + nomeDe(fora) + " (a camada seria removida la)");
      if (vivosN) avisos.push("tem " + vivosN + " camada(s) com arquivo funcionando");
      compItems.push({ kind: "comp", id: c.id, name: c.name, selected: sel,
        reason: "usa arquivo offline", warn: avisos.join("; ") });
    }

    // 2) legendas cuja comp-mae nao existe (depois do passo 1)
    var legItems = [];
    if (opts.legendas) {
      var existentes = {};
      for (i = 0; i < comps.length; i++) if (!removed[comps[i].id]) existentes[comps[i].id] = true;
      for (i = 0; i < comps.length; i++) {
        var lc = comps[i];
        if (directSet[lc.id]) continue;                 // ja esta na lista de comps offline
        var base = subtitleBaseName(lc.name);
        if (base === null) continue;
        var achou = false, bf = foldName(base);
        for (k = 0; k < comps.length; k++) {
          if (comps[k].id === lc.id || !existentes[comps[k].id]) continue;
          if (foldName(comps[k].name) === bf) { achou = true; break; }
        }
        if (achou) continue;
        var vivos = [];
        for (j = 0; j < (lc.usedIn || []).length; j++) if (existentes[lc.usedIn[j]] && !removed[lc.usedIn[j]]) vivos.push(lc.usedIn[j]);
        legItems.push({ kind: "legenda", id: lc.id, name: lc.name, selected: vivos.length === 0,
          reason: "nao existe a comp \"" + base + "\"",
          warn: vivos.length ? "ainda e usada em: " + nomeDe(vivos) : "" });
      }
    }

    // 3) arquivos offline (so os que nenhuma comp VIVA ainda usa)
    var fileItems = [];
    if (opts.offline) {
      for (i = 0; i < footage.length; i++) {
        var f = footage[i], vivosF = [];
        for (j = 0; j < (f.usedIn || []).length; j++) if (!removed[f.usedIn[j]]) vivosF.push(f.usedIn[j]);
        fileItems.push({ kind: "arquivo", id: f.id, name: f.name, selected: vivosF.length === 0,
          reason: "offline" + (f.path ? " (" + f.path + ")" : ""),
          warn: vivosF.length ? "ainda usado em: " + nomeDe(vivosF) : "" });
      }
    }
    return legItems.concat(compItems, fileItems);
  };

  // ── coleta (toca no After Effects) ──────────────────────────────────────────
  var idsOfItems = function (arr) {
    var ids = [], i;
    try { for (i = 0; i < arr.length; i++) ids.push(arr[i].id); } catch (e) {}
    return ids;
  };

  var isFootageOffline = function (it) {
    try { if (it.footageMissing) return true; } catch (e) {}
    try { if (typeof PlaceholderSource !== "undefined" && it.mainSource instanceof PlaceholderSource) return true; } catch (e2) {}
    return false;
  };

  // Camadas da comp cujo arquivo AINDA funciona (footage online ou comp aninhada).
  // Solidos nao contam: nao sao "conteudo".
  var countLiveLayers = function (comp) {
    var n = 0, i, src;
    try {
      for (i = 1; i <= comp.numLayers; i++) {
        src = null;
        try { src = comp.layer(i).source; } catch (e) {}
        if (!src) continue;
        if (src instanceof CompItem) { n++; continue; }
        if (src instanceof FootageItem && !isFootageOffline(src)) {
          var solido = false;
          try { solido = (typeof SolidSource !== "undefined" && src.mainSource instanceof SolidSource); } catch (e2) {}
          if (!solido) n++;
        }
      }
    } catch (e3) {}
    return n;
  };

  var gatherProjectInventory = function () {
    var inv = { comps: [], footage: [], refs: {} }, i, it;
    for (i = 1; i <= app.project.numItems; i++) {
      it = null;
      try { it = app.project.item(i); } catch (e) { continue; }
      if (!it) continue;
      try {
        if (it instanceof CompItem) {
          inv.comps.push({ id: it.id, name: it.name, usedIn: idsOfItems(it.usedIn) });
          inv.refs[it.id] = it;
        } else if (it instanceof FootageItem && isFootageOffline(it)) {
          var path = "";
          try { path = it.mainSource.missingFootagePath || (it.file ? it.file.fsName : ""); } catch (eP) {}
          inv.footage.push({ id: it.id, name: it.name, usedIn: idsOfItems(it.usedIn), path: path });
          inv.refs[it.id] = it;
        }
      } catch (e3) {}
    }
    // So as comps que usam arquivo offline precisam saber se tem outro conteudo vivo
    var visto = {}, f, u, ci;
    for (f = 0; f < inv.footage.length; f++) {
      for (u = 0; u < inv.footage[f].usedIn.length; u++) {
        var cid = inv.footage[f].usedIn[u];
        if (visto[cid] || !inv.refs[cid]) continue;
        visto[cid] = true;
        for (ci = 0; ci < inv.comps.length; ci++) if (inv.comps[ci].id === cid) inv.comps[ci].vivos = countLiveLayers(inv.refs[cid]);
      }
    }
    return inv;
  };

  var getExcludeFolder = function () {
    var i, it;
    for (i = 1; i <= app.project.numItems; i++) {
      try {
        it = app.project.item(i);
        if (it instanceof FolderItem && it.name === CLEANUP_FOLDER_NAME && it.parentFolder === app.project.rootFolder) return it;
      } catch (e) {}
    }
    return app.project.items.addFolder(CLEANUP_FOLDER_NAME);
  };

  // Remove (ou so move, se moveOnly) os itens escolhidos. Se remover falhar,
  // tenta mover pra pasta EXCLUIR. Devolve { apagados, movidos, falhas:[nome] }.
  var executeCleanup = function (itens, refs, moveOnly) {
    var res = { apagados: 0, movidos: 0, falhas: [] }, i, ref, folder = null;
    var mover = function (r) {
      if (!folder) folder = getExcludeFolder();
      r.parentFolder = folder;
    };
    app.beginUndoGroup("Whisper: Limpar projeto");
    try {
      for (i = 0; i < itens.length; i++) {
        ref = refs[itens[i].id];
        if (!ref) { res.falhas.push(itens[i].name + " (nao encontrado)"); continue; }
        if (moveOnly) {
          try { mover(ref); res.movidos++; } catch (eM) { res.falhas.push(itens[i].name); }
          continue;
        }
        try { ref.remove(); res.apagados++; }
        catch (eR) {
          try { mover(ref); res.movidos++; } catch (eM2) { res.falhas.push(itens[i].name); }
        }
      }
    } finally { app.endUndoGroup(); }
    return res;
  };

  var openCleanupWindow = function () {
    if (!app.project) return;
    var inv = gatherProjectInventory();

    var dlg = new Window("dialog", "Limpar projeto");
    dlg.orientation = "column"; dlg.alignChildren = ["fill", "top"]; dlg.margins = 12; dlg.spacing = 8;
    dlg.add("statictext", undefined,
      "Mostra o que sera removido antes de tocar em qualquer coisa. Os itens marcados (azul) serao removidos;\n" +
      "clique nos itens para marcar/desmarcar (Ctrl = varios). Um Ctrl+Z no After desfaz tudo.",
      { multiline: true }).preferredSize = [640, 34];

    var chkOff = dlg.add("checkbox", undefined, "Arquivos offline (ex.: Dynamic Link do Premiere apagado) e as comps que os usam");
    chkOff.value = true;
    var chkLeg = dlg.add("checkbox", undefined, "Legendas sem comp-mae (\"Reel 1 legenda\" quando nao existe \"Reel 1\")");
    chkLeg.value = true;

    var lista = dlg.add("listbox", undefined, [], {
      numberOfColumns: 3, showHeaders: true, multiselect: true,
      columnTitles: ["Tipo", "Nome", "Motivo"], columnWidths: [70, 250, 320]
    });
    lista.preferredSize = [660, 260];
    var resumo = dlg.add("statictext", undefined, ""); resumo.preferredSize = [640, 34];
    var chkMover = dlg.add("checkbox", undefined, "Em vez de apagar, so mover para a pasta " + CLEANUP_FOLDER_NAME + " (para apagar na mao depois)");
    chkMover.value = false;
    chkMover.helpTip = "O After tambem faz isso sozinho quando nao consegue apagar um item.";

    var plano = [];
    var recalcular = function () {
      plano = planCleanup(inv, { offline: chkOff.value, legendas: chkLeg.value });
      lista.removeAll();
      for (var z = 0; z < plano.length; z++) {
        var p = plano[z];
        var it = lista.add("item", p.kind === "arquivo" ? "arquivo" : (p.kind === "comp" ? "comp" : "legenda"));
        it.subItems[0].text = p.name;
        it.subItems[1].text = p.reason + (p.warn ? "  ⚠ " + p.warn : "");
        it.plano = p;
        it.selected = !!p.selected;
      }
      resumo.text = plano.length === 0
        ? "Nada para limpar com as opcoes marcadas."
        : plano.length + " item(ns) encontrado(s). Itens com ⚠ vem desmarcados: ainda estao em uso por outra comp.";
    };
    chkOff.onClick = recalcular; chkLeg.onClick = recalcular;
    recalcular();

    var bt = dlg.add("group"); bt.alignment = ["right", "bottom"];
    var btnGo = bt.add("button", undefined, "Remover selecionados");
    bt.add("button", undefined, "Cancelar", { name: "cancel" });
    var feito = { pedido: false };
    btnGo.onClick = function () { feito.pedido = true; dlg.close(); };
    dlg.center(); dlg.show();
    if (!feito.pedido) return null;

    var sel = lista.selection, escolhidos = [], z2;
    if (sel && typeof sel.length === "number") { for (z2 = 0; z2 < sel.length; z2++) escolhidos.push(sel[z2].plano); }
    else if (sel && sel.plano) escolhidos.push(sel.plano);
    if (escolhidos.length === 0) { alert("Nenhum item selecionado."); return null; }

    var res = executeCleanup(escolhidos, inv.refs, !!chkMover.value);
    var msg = "";
    if (res.apagados > 0) msg += res.apagados + " item(ns) removido(s).\n";
    if (res.movidos > 0) msg += res.movidos + " item(ns) movido(s) para a pasta " + CLEANUP_FOLDER_NAME + (chkMover.value ? "." : " (o After nao deixou apagar).") + "\n";
    if (res.falhas.length > 0) msg += "Nao consegui mexer em: " + res.falhas.join(", ") + "\n";
    alert((msg === "" ? "Nada foi feito." : msg) + "\nCtrl+Z desfaz.");
    return res;
  };

  // ── JANELA DE REGRAS ────────────────────────────────────────────────────────
  var openRulesWindow = function (sugestao) {
    var data = getRules(), i;
    var w = new Window("dialog", "Regras de termos");
    w.orientation = "column"; w.alignChildren = ["fill", "top"]; w.margins = 12; w.spacing = 8;
    w.add("statictext", undefined,
      "Uma regra diz como um termo deve ser escrito, SEMPRE. Vale ao gerar a legenda e na revisao.\n" +
      "Ex.: termo \"Persona\" → nunca \"persona\", \"PERSONA\" nem \"Per sona\". Acento e caixa ja sao cobertos;\n" +
      "use \"Tambem corrigir\" so pra grafias erradas de verdade (ex.: perssona).",
      { multiline: true }).preferredSize = [540, 48];

    var lst = w.add("listbox", undefined, [], {
      numberOfColumns: 3, showHeaders: true,
      columnTitles: ["Termo certo", "Tambem corrigir", "Juntar"],
      columnWidths: [170, 280, 60]
    });
    lst.preferredSize = [540, 190];

    var pintar = function (manter) {
      lst.removeAll();
      for (var z = 0; z < data.length; z++) {
        var it = lst.add("item", data[z].term);
        it.subItems[0].text = data[z].aliases.join(", ");
        it.subItems[1].text = data[z].join ? "sim" : "";
      }
      if (typeof manter === "number" && manter >= 0 && manter < lst.items.length) lst.selection = manter;
    };

    var pn = w.add("panel", undefined, "Adicionar ou editar");
    pn.orientation = "column"; pn.alignChildren = ["fill", "top"]; pn.margins = [10, 14, 10, 8]; pn.spacing = 5;
    var r1 = pn.add("group"); r1.add("statictext", undefined, "Termo certo:").preferredSize = [100, 20];
    var fTermo = r1.add("edittext", undefined, ""); fTermo.preferredSize = [380, 22];
    var r2 = pn.add("group"); r2.add("statictext", undefined, "Tambem corrigir:").preferredSize = [100, 20];
    var fAlias = r2.add("edittext", undefined, ""); fAlias.preferredSize = [380, 22];
    fAlias.helpTip = "Grafias erradas separadas por virgula. Opcional.";
    var fJuntar = pn.add("checkbox", undefined, "Juntar se vier separado (per sona → Persona) — termo de uma palavra com 5+ letras");
    fJuntar.value = true;

    if (sugestao) {
      fTermo.text = sugestao.term || "";
      fAlias.text = (sugestao.aliases || []).join(", ");
    }

    lst.onChange = function () {
      if (!lst.selection) return;
      var r = data[lst.selection.index];
      fTermo.text = r.term; fAlias.text = r.aliases.join(", "); fJuntar.value = r.join;
    };

    var linhaBtn = pn.add("group");
    var bSalvar = linhaBtn.add("button", undefined, "Salvar regra");
    var bRemover = linhaBtn.add("button", undefined, "Remover");
    var bNova = linhaBtn.add("button", undefined, "Limpar campos");
    var rotulo = linhaBtn.add("statictext", undefined, ""); rotulo.preferredSize = [220, 20];

    var persistir = function () {
      if (!setRules(data)) alert("Nao consegui gravar as regras (pasta de configuracao sem permissao?).");
    };

    bSalvar.onClick = function () {
      var nova = normalizeRule({ term: fTermo.text, aliases: fAlias.text, join: fJuntar.value });
      if (!nova) { alert("Digite o termo certo (ex.: Persona)."); return; }
      var idx = lst.selection ? lst.selection.index : -1, z;
      if (idx < 0) {
        var chave = foldForSearch(nova.term, { caseSensitive: true });
        for (z = 0; z < data.length; z++) if (foldForSearch(data[z].term, { caseSensitive: true }) === chave) { idx = z; break; }
        // Mesmo termo, sem ter selecionado a regra: acrescenta as variacoes em
        // vez de apagar as que ja existiam.
        if (idx >= 0) nova = normalizeRule({ term: nova.term, aliases: data[idx].aliases.concat(nova.aliases), join: nova.join });
      }
      if (idx >= 0) data[idx] = nova; else data.push(nova);
      persistir(); pintar(-1);
      // Limpa os campos: senao o proximo termo digitado SOBRESCREVERIA a regra
      // que ainda estaria selecionada.
      lst.selection = null; fTermo.text = ""; fAlias.text = ""; fJuntar.value = true; fTermo.active = true;
      rotulo.text = "regra salva";
    };
    bRemover.onClick = function () {
      if (!lst.selection) { alert("Selecione uma regra na lista."); return; }
      data.splice(lst.selection.index, 1);
      persistir(); pintar(-1);
      fTermo.text = ""; fAlias.text = ""; fJuntar.value = true;
      rotulo.text = "regra removida";
    };
    bNova.onClick = function () {
      lst.selection = null; fTermo.text = ""; fAlias.text = ""; fJuntar.value = true; rotulo.text = "";
      fTermo.active = true;
    };

    var fim = w.add("group"); fim.alignment = ["right", "bottom"];
    fim.add("button", undefined, "Fechar", { name: "ok" });
    pintar(-1);
    w.center();
    w.show();
  };

  var openBlockReviewWindow = function () {
    var comp = app.project.activeItem;
    if (!(comp instanceof CompItem)) { alert("Abra a composicao de legendas primeiro."); return; }
    comp = resolveSubtitleComp(comp);
    var grupos = collectSubtitleGroups(comp, false);
    if (grupos.length === 0) { alert("Nenhuma camada de legenda encontrada nesta composicao."); return; }

    // Palavras que as duas passadas da transcricao disputaram. O servidor ja
    // decidiu o que deu pra decidir pelo audio; o que sobrou aqui e onde ele
    // ficou em duvida de verdade — exatamente onde um olho humano rende mais.
    var disputas = disputesForComp(comp.name);

    // A disputa vem com o tempo do AUDIO; o bloco esta em tempo de COMP, ja
    // deslocado pela antecipacao (leadFrames). Comparar os dois direto fazia o
    // aviso cair no bloco errado — ou em nenhum — assim que a antecipacao
    // passava da tolerancia. Quando as palavras tem o tempo bruto guardado na
    // meta (rs/re), usamos ELE, que esta na mesma escala do servidor; senao
    // caimos no tempo de comp com a tolerancia aumentada pelo deslocamento.
    var fdComp = comp.frameDuration > 0 ? comp.frameDuration : 1 / 30;
    var offComp = 0;
    try { offComp = getLeadFrames() * fdComp; } catch (eOff) { offComp = 0; }

    var rawSpanOf = function (grupo) {
      var ini = null, fim = null;
      for (var z = 0; z < grupo.words.length; z++) {
        var w = grupo.words[z];
        if (typeof w.rawStart === "number") { if (ini === null || w.rawStart < ini) ini = w.rawStart; }
        if (typeof w.rawEnd === "number") { if (fim === null || w.rawEnd > fim) fim = w.rawEnd; }
      }
      return (ini === null || fim === null) ? null : { start: ini, end: fim };
    };

    var disputaDoBloco = function (grupo, span) {
      var achadas = [], bruto = rawSpanOf(grupo);
      var ini, fim, folga;
      if (bruto) { ini = bruto.start; fim = bruto.end; folga = 0.35; }
      else { ini = span.start; fim = span.end; folga = 0.35 + offComp; }
      for (var d = 0; d < disputas.length; d++) {
        var dd = disputas[d];
        if (!dd.needs_review) continue;
        if (dd.start >= ini - folga && dd.start <= fim + folga) achadas.push(dd);
      }
      return achadas;
    };

    // Os campos de tempo mostram 2 casas decimais, e ao trocar de bloco o
    // valor exibido e escrito de volta no estado. Se a comparacao usasse o
    // tempo ORIGINAL (com todas as casas), so navegar pela lista marcaria os
    // blocos como alterados — um bloco que comeca em 12.3467 viraria 12.35, e
    // 3ms de arredondamento passariam pelo limiar de 1ms. Ao aplicar, esses
    // blocos "alterados" por engano teriam os tempos medidos substituidos por
    // estimativa. Guardando a versao ARREDONDADA como referencia, ler nao
    // altera nada; so digitar altera.
    var round2 = function (v) { return Math.round(v * 100) / 100; };

    var estados = [], i;
    for (i = 0; i < grupos.length; i++) {
      var span = groupSpan(grupos[i]);
      var texto = groupWordsToText(grupos[i].words);
      var temEstimado = false;
      for (var z = 0; z < grupos[i].words.length; z++) {
        if (grupos[i].words[z].estimated) { temEstimado = true; break; }
      }
      estados.push({
        idx: i, original: texto, atual: texto,
        start: round2(span.start), end: round2(span.end),
        startRef: round2(span.start), endRef: round2(span.end),
        spanOrig: span, estimado: temEstimado,
        alterado: false, disputas: disputaDoBloco(grupos[i], span)
      });
    }

    var dlg = new Window("dialog", "Revisar legendas — " + comp.name);
    dlg.orientation = "column"; dlg.alignChildren = ["fill", "top"];
    dlg.margins = 10; dlg.spacing = 6;

    dlg.add("statictext", undefined,
      "Cada linha e uma legenda, com o tempo dela. Edite so o que precisa: ao aplicar, " +
      "apenas os blocos alterados sao refeitos —\n" +
      "as outras camadas nao sao tocadas.\n" +
      "⚠ = as duas passadas da transcricao discordaram e o audio nao desempatou.    " +
      "~ = o tempo deste bloco foi ESTIMADO, nao medido no audio.",
      { multiline: true }).preferredSize = [760, 32];

    // ── BUSCAR E SUBSTITUIR (Ctrl+F) ─────────────────────────────────────────
    var painelBusca = dlg.add("panel", undefined, "Buscar e substituir   (Ctrl+F)");
    painelBusca.orientation = "column"; painelBusca.alignChildren = ["fill", "top"];
    painelBusca.margins = [10, 14, 10, 8]; painelBusca.spacing = 4;

    var bL1 = painelBusca.add("group"); bL1.orientation = "row";
    bL1.add("statictext", undefined, "Buscar:").preferredSize = [48, 20];
    var campoBusca = bL1.add("edittext", undefined, ""); campoBusca.preferredSize = [220, 22];
    bL1.add("statictext", undefined, "Trocar por:").preferredSize = [62, 20];
    var campoTroca = bL1.add("edittext", undefined, ""); campoTroca.preferredSize = [220, 22];
    var rotuloBusca = bL1.add("statictext", undefined, ""); rotuloBusca.preferredSize = [150, 20];

    var bL2 = painelBusca.add("group"); bL2.orientation = "row";
    var chkCaixa  = bL2.add("checkbox", undefined, "Maiusc./minusc.");
    var chkInteira = bL2.add("checkbox", undefined, "Palavra inteira");
    var chkAcento = bL2.add("checkbox", undefined, "Diferenciar acentos");
    var chkSoAchados = bL2.add("checkbox", undefined, "Mostrar so os blocos achados");
    chkCaixa.helpTip = "Desligado (padrao): 'persona' acha 'Persona' e 'PERSONA'.";
    chkAcento.helpTip = "Desligado (padrao): 'vicio' acha 'vício'.";
    chkInteira.helpTip = "'persona' deixa de achar 'personalidade'.";
    chkSoAchados.helpTip = "Esconde da lista os blocos sem o termo buscado.";

    var bL3 = painelBusca.add("group"); bL3.orientation = "row";
    var btnBAnt  = bL3.add("button", undefined, "◀");  btnBAnt.preferredSize = [30, 24];
    var btnBProx = bL3.add("button", undefined, "▶");  btnBProx.preferredSize = [30, 24];
    var btnTrocar = bL3.add("button", undefined, "Substituir"); btnTrocar.preferredSize = [78, 24];
    var btnTrocarTodos = bL3.add("button", undefined, "Substituir todos"); btnTrocarTodos.preferredSize = [108, 24];
    var btnViraRegra = bL3.add("button", undefined, "Virar regra"); btnViraRegra.preferredSize = [78, 24];
    var btnRegras = bL3.add("button", undefined, "Regras..."); btnRegras.preferredSize = [68, 24];
    var btnAplicaRegras = bL3.add("button", undefined, "Aplicar regras"); btnAplicaRegras.preferredSize = [100, 24];
    var rotuloRegras = bL3.add("statictext", undefined, ""); rotuloRegras.preferredSize = [190, 20];
    btnViraRegra.helpTip = "Transforma 'Buscar' → 'Trocar por' numa regra permanente: da proxima vez " +
                           "a legenda ja nasce certa, sem precisar buscar.";
    btnAplicaRegras.helpTip = "Aplica as suas regras de termos em todos os blocos desta lista.";

    var lista = dlg.add("listbox", undefined, [], {
      numberOfColumns: 4, showHeaders: true,
      columnTitles: ["#", "Tempo", "!", "Texto da legenda"],
      columnWidths: [58, 130, 26, 528]
    });
    lista.preferredSize = [760, 230];

    var pintarLinha = function (item, est) {
      item.text = (est._n > 0 ? "» " : "") + (est.alterado ? "● " : "") + (est.idx + 1);
      item.subItems[0].text = fmtTime(est.start) + " → " + fmtTime(est.end);
      // ⚠ = as duas passadas discordaram.  ~ = o tempo foi estimado, nao
      // medido no audio. Sao avisos diferentes e os dois cabem na coluna.
      var marcas = "";
      if (est.disputas.length > 0) marcas += "⚠";
      if (est.estimado) marcas += "~";
      item.subItems[1].text = marcas;
      item.subItems[2].text = est.atual;
    };
    for (i = 0; i < estados.length; i++) {
      var it = lista.add("item", "");
      it.est = estados[i];
      pintarLinha(it, estados[i]);
    }

    // ── editor do bloco selecionado ──────────────────────────────────────────
    var painel = dlg.add("panel", undefined, "Bloco selecionado");
    painel.orientation = "column"; painel.alignChildren = ["fill", "top"];
    painel.margins = 10; painel.spacing = 5;

    var linhaTempo = painel.add("group"); linhaTempo.orientation = "row";
    linhaTempo.add("statictext", undefined, "Inicio (s):");
    var campoIni = linhaTempo.add("edittext", undefined, ""); campoIni.characters = 8;
    linhaTempo.add("statictext", undefined, "Fim (s):");
    var campoFim = linhaTempo.add("edittext", undefined, ""); campoFim.characters = 8;
    var rotuloJanela = linhaTempo.add("statictext", undefined, "");
    rotuloJanela.preferredSize = [420, 18];

    var campoTexto = painel.add("edittext", undefined, "",
                                { multiline: true, scrolling: true, wantReturn: false });
    campoTexto.preferredSize = [740, 60];

    var linhaDisputa = painel.add("group"); linhaDisputa.orientation = "row";
    var rotuloDisputa = linhaDisputa.add("statictext", undefined, "");
    rotuloDisputa.preferredSize = [560, 18];
    var btnAlternativa = linhaDisputa.add("button", undefined, "Usar a alternativa");
    btnAlternativa.preferredSize = [160, 24];

    var linhaAcoes = painel.add("group"); linhaAcoes.orientation = "row";
    var btnDesfazer = linhaAcoes.add("button", undefined, "Desfazer este bloco");
    var btnAnterior = linhaAcoes.add("button", undefined, "◀ anterior");
    var btnProximo  = linhaAcoes.add("button", undefined, "proximo ▶");
    var chkSeguir = linhaAcoes.add("checkbox", undefined, "mover o tempo da comp pro bloco");
    chkSeguir.value = getSetting(REVIEW_FOLLOW_KEY) !== "false";
    chkSeguir.helpTip = "Ao selecionar um bloco, o indicador de tempo pula pro inicio dele — " +
                        "assim a composicao mostra a legenda que voce esta revisando, e da pra " +
                        "ouvir o trecho sem fechar esta janela.";
    chkSeguir.onClick = function () { saveSetting(REVIEW_FOLLOW_KEY, this.value ? "true" : "false"); };

    var selecionado = { est: null, item: null };

    var salvarEdicaoAtual = function () {
      if (!selecionado.est) return;
      var est = selecionado.est;
      var novoTexto = normalizeSpaces(campoTexto.text);
      var novoIni = parseFloat(campoIni.text), novoFim = parseFloat(campoFim.text);
      if (!isNaN(novoIni) && novoIni >= 0) est.start = novoIni;
      if (!isNaN(novoFim) && novoFim > est.start) est.end = novoFim;
      if (novoTexto !== "") est.atual = novoTexto;
      est.alterado = (est.atual !== est.original) ||
                     (Math.abs(est.start - est.startRef) > 0.001) ||
                     (Math.abs(est.end - est.endRef) > 0.001);
      if (selecionado.item) pintarLinha(selecionado.item, est);
      atualizarResumo();
    };

    var mostrarBloco = function (item) {
      if (!item || !item.est) return;
      selecionado.est = item.est;
      selecionado.item = item;
      var est = item.est;
      campoTexto.text = est.atual;
      campoIni.text = est.start.toFixed(2);
      campoFim.text = est.end.toFixed(2);
      var jan = blockWindow(grupos, est.idx, comp.duration);
      rotuloJanela.text = "espaco disponivel: " + fmtTime(jan.minStart) + " a " + fmtTime(jan.maxEnd) +
                          "  (" + (jan.maxEnd - jan.minStart).toFixed(2) + "s)";
      if (est.disputas.length > 0) {
        var d = est.disputas[0];
        rotuloDisputa.text = "⚠ as duas passadas discordaram: \"" + d.word + "\"  ↔  \"" +
                             d.alternative + "\"  (o audio nao desempatou)";
        btnAlternativa.enabled = true;
      } else {
        rotuloDisputa.text = "";
        btnAlternativa.enabled = false;
      }

      // ── O CURSOR DO TEMPO SEGUE O BLOCO ─────────────────────────────────
      // Revisar legenda lendo texto numa lista e revisar no escuro: "esta
      // frase esta certa?" e, na pratica, "esta certa NAQUELE ponto do
      // audio?". Movendo o indicador de tempo pro inicio do bloco
      // selecionado, a propria composicao mostra a legenda enquanto voce
      // edita, e da pra ouvir o trecho sem fechar a janela. E uma linha de
      // codigo que muda o que a revisao consegue pegar.
      if (chkSeguir && chkSeguir.value) {
        try {
          var alvo = est.start;
          if (alvo < 0) alvo = 0;
          if (comp.duration > 0 && alvo > comp.duration) alvo = comp.duration;
          comp.time = alvo;
        } catch (eT) {}
      }
    };

    lista.onChange = function () {
      if (suprimirLista) return;
      salvarEdicaoAtual();
      if (lista.selection) mostrarBloco(lista.selection);
    };
    campoTexto.onChanging = function () { /* so grava no blur/troca de selecao */ };
    campoTexto.onDeactivate = salvarEdicaoAtual;
    campoIni.onDeactivate = salvarEdicaoAtual;
    campoFim.onDeactivate = salvarEdicaoAtual;

    btnAlternativa.onClick = function () {
      if (!selecionado.est || selecionado.est.disputas.length === 0) return;
      var d = selecionado.est.disputas[0];
      // Troca so a PALAVRA disputada, preservando o resto do texto como esta.
      var partes = splitWords(campoTexto.text), trocou = false;
      for (var z = 0; z < partes.length; z++) {
        if (normalizeToken(partes[z]) === normalizeToken(d.word)) {
          partes[z] = partes[z].replace(
            String(d.word).replace(/^[^0-9A-Za-zÀ-ÿ]+|[^0-9A-Za-zÀ-ÿ]+$/g, ""),
            String(d.alternative).replace(/^[^0-9A-Za-zÀ-ÿ]+|[^0-9A-Za-zÀ-ÿ]+$/g, ""));
          trocou = true;
          break;
        }
      }
      if (!trocou) { alert("Nao achei \"" + d.word + "\" no texto atual deste bloco."); return; }
      campoTexto.text = partes.join(" ");
      salvarEdicaoAtual();
    };

    btnDesfazer.onClick = function () {
      if (!selecionado.est) return;
      var est = selecionado.est;
      est.atual = est.original; est.start = est.startRef; est.end = est.endRef; est.alterado = false;
      mostrarBloco(selecionado.item);
      pintarLinha(selecionado.item, est);
    };

    var mover = function (passo) {
      salvarEdicaoAtual();
      if (!lista.selection) { if (lista.items.length) lista.selection = 0; return; }
      var novo = lista.selection.index + passo;
      if (novo < 0 || novo >= lista.items.length) return;
      lista.selection = novo;
    };
    btnAnterior.onClick = function () { mover(-1); };
    btnProximo.onClick = function () { mover(1); };

    // ── rodape ───────────────────────────────────────────────────────────────
    var rodape = dlg.add("group"); rodape.alignment = ["fill", "bottom"];
    var resumo = rodape.add("statictext", undefined, "");
    resumo.preferredSize = [330, 20];
    var chkMedir = rodape.add("checkbox", undefined, "Medir no audio depois de aplicar");
    chkMedir.value = true;
    chkMedir.helpTip = "Alinhamento forcado: troca o tempo estimado das palavras novas " +
                       "pelo tempo REAL medido no audio. Precisa do servidor ligado.";
    var chkAprender = rodape.add("checkbox", undefined, "Aprender com as trocas");
    chkAprender.value = true;
    chkAprender.helpTip = "Manda as trocas de palavra pro servidor. Depois de algumas " +
                          "repeticoes ele passa a acertar sozinho.";
    var btnAplicar = rodape.add("button", undefined, "Aplicar alteracoes");
    rodape.add("button", undefined, "Fechar").onClick = function () { salvarEdicaoAtual(); dlg.close(); };

    var atualizarResumo = function () {
      var n = 0;
      for (var z = 0; z < estados.length; z++) if (estados[z].alterado) n++;
      resumo.text = n === 0 ? "nenhum bloco alterado"
                            : n + " bloco(s) alterado(s) de " + estados.length;
    };
    atualizarResumo();

    // ── logica da busca ─────────────────────────────────────────────────────
    var suprimirLista = false;

    var opcoesBusca = function () {
      return { caseSensitive: !!chkCaixa.value, wholeWord: !!chkInteira.value, accentSensitive: !!chkAcento.value };
    };

    var recalcAlterado = function (est) {
      est.alterado = (est.atual !== est.original) ||
                     (Math.abs(est.start - est.startRef) > 0.001) ||
                     (Math.abs(est.end - est.endRef) > 0.001);
    };

    var contarAchados = function () {
      var q = campoBusca.text, op = opcoesBusca(), total = 0, blocos = 0, z, n;
      for (z = 0; z < estados.length; z++) {
        n = q === "" ? 0 : findAllInText(estados[z].atual, q, op).length;
        estados[z]._n = n;
        total += n; if (n > 0) blocos++;
      }
      rotuloBusca.text = q === "" ? "" : (total === 0 ? "nenhum resultado" : total + " em " + blocos + " bloco(s)");
      return { total: total, blocos: blocos };
    };

    var pintarTodas = function () {
      for (var z = 0; z < lista.items.length; z++) pintarLinha(lista.items[z], lista.items[z].est);
    };

    var listaFiltrada = false;       // a lista mostra so os blocos achados?
    var reconstruirLista = function () {
      var manter = selecionado.est, q = campoBusca.text;
      var filtrar = chkSoAchados.value && q !== "", z, it, novoSel = null, primeiro = null;
      listaFiltrada = filtrar;
      suprimirLista = true;
      try {
        lista.removeAll();
        for (z = 0; z < estados.length; z++) {
          if (filtrar && !(estados[z]._n > 0)) continue;
          it = lista.add("item", "");
          it.est = estados[z];
          pintarLinha(it, estados[z]);
          if (!primeiro) primeiro = it;
          if (estados[z] === manter) novoSel = it;
        }
        if (!novoSel) novoSel = primeiro;
        if (novoSel) lista.selection = novoSel;
      } finally { suprimirLista = false; }
      if (novoSel) mostrarBloco(novoSel);
      else { selecionado.est = null; selecionado.item = null; }
    };

    var atualizarBusca = function () {
      cursorTroca.est = null;
      salvarEdicaoAtual();
      contarAchados();
      // Reconstroi quando o filtro esta ligado OU acabou de ser desligado
      // (pra os blocos escondidos voltarem).
      if ((chkSoAchados.value && campoBusca.text !== "") || listaFiltrada) reconstruirLista();
      else pintarTodas();
    };

    // Vai pro proximo (passo 1) ou anterior (-1) bloco com resultado.
    var irParaAchado = function (passo, excluirAtual) {
      salvarEdicaoAtual();
      var info = contarAchados();
      if (campoBusca.text === "" || info.total === 0) { pintarTodas(); return false; }
      var inicio = selecionado.est ? selecionado.est.idx : (passo > 0 ? -1 : estados.length);
      var z, k, alvo = null, n = estados.length;
      for (k = 1; k <= (excluirAtual ? n - 1 : n); k++) {
        z = ((inicio + passo * k) % n + n) % n;
        if (estados[z]._n > 0) { alvo = estados[z]; break; }
      }
      if (!alvo) { rotuloBusca.text = "fim dos resultados"; return false; }
      cursorTroca.est = null;
      if (chkSoAchados.value) reconstruirLista();
      else pintarTodas();
      var j, item = null;
      for (j = 0; j < lista.items.length; j++) if (lista.items[j].est === alvo) { item = lista.items[j]; break; }
      if (!item) return false;
      suprimirLista = true;
      try { lista.selection = item; } finally { suprimirLista = false; }
      mostrarBloco(item);
      return true;
    };

    var aplicarTextoNoBloco = function (est, novo) {
      est.atual = novo;
      recalcAlterado(est);
      if (selecionado.est === est) campoTexto.text = est.atual;
    };

    // Onde o "Substituir" parou no bloco atual: sem isso, trocar persona →
    // Persona (que ainda casa com a busca) trocava sempre a PRIMEIRA ocorrencia.
    var cursorTroca = { est: null, pos: 0 };

    var trocarAtual = function () {
      if (campoBusca.text === "") { campoBusca.active = true; return; }
      salvarEdicaoAtual();
      contarAchados();
      var est = selecionado.est;
      // Como num editor de texto: se o bloco atual nao tem o termo, o primeiro
      // clique so leva ate o proximo resultado.
      if (!est || !(est._n > 0)) { cursorTroca.est = null; irParaAchado(1); return; }
      if (cursorTroca.est !== est) { cursorTroca.est = est; cursorTroca.pos = 0; }
      var opUm = opcoesBusca(); opUm.fromIndex = cursorTroca.pos;
      var r = replaceInText(est.atual, campoBusca.text, campoTroca.text, opUm);
      if (r.count === 0) { irParaAchado(1, true); return; }
      var novo = normalizeSpaces(r.text);
      if (novo === "") { alert("Esse bloco ficaria vazio. Apague a legenda inteira pelo editor, se for o caso."); return; }
      // normalizeSpaces pode encurtar o texto: a posicao segue o que foi trocado.
      cursorTroca.pos = Math.min(r.endIndex, novo.length);
      aplicarTextoNoBloco(est, novo);
      contarAchados();
      if (selecionado.item) pintarLinha(selecionado.item, est);
      atualizarResumo();
      var restam = findAllInText(est.atual, campoBusca.text, opcoesBusca()), faltam = 0, q2;
      for (q2 = 0; q2 < restam.length; q2++) if (restam[q2].index >= cursorTroca.pos) faltam++;
      if (faltam === 0) { irParaAchado(1, true); } else pintarTodas();
    };

    var trocarTodos = function () {
      if (campoBusca.text === "") { campoBusca.active = true; return; }
      salvarEdicaoAtual();
      var info = contarAchados();
      if (info.total === 0) { alert("Nada pra substituir: \"" + campoBusca.text + "\" nao aparece em nenhum bloco."); return; }
      var resp = "\"" + campoBusca.text + "\" → \"" + campoTroca.text + "\"\n\n" +
                 info.total + " ocorrencia(s) em " + info.blocos + " bloco(s). Substituir tudo?\n" +
                 "(Nada vai pro After Effects ate voce clicar em Aplicar alteracoes.)";
      if (!confirm(resp)) return;
      var z, r, novo, feitos = 0, vazios = 0, op = opcoesBusca();
      for (z = 0; z < estados.length; z++) {
        if (!(estados[z]._n > 0)) continue;
        r = replaceInText(estados[z].atual, campoBusca.text, campoTroca.text, op);
        novo = normalizeSpaces(r.text);
        if (novo === "") { vazios++; continue; }
        aplicarTextoNoBloco(estados[z], novo);
        feitos += r.count;
      }
      contarAchados();
      if (chkSoAchados.value) reconstruirLista(); else pintarTodas();
      atualizarResumo();
      rotuloBusca.text = feitos + " trocada(s)";
      if (vazios > 0) alert(vazios + " bloco(s) ficariam vazios e foram deixados como estavam.");
    };

    var contarForaDasRegras = function () {
      var regras = getRules(), compiladas = compileRules(regras), z, n = 0;
      if (compiladas.length > 0) {
        for (z = 0; z < estados.length; z++) {
          if (applyRulesToText(estados[z].atual, compiladas).changes.length > 0) n++;
        }
      }
      rotuloRegras.text = regras.length === 0 ? "sem regras (use Virar regra)"
                        : regras.length + " regra(s)" + (n > 0 ? " · " + n + " bloco(s) fora delas" : " · tudo em dia");
      btnAplicaRegras.enabled = n > 0;
      return n;
    };

    var aplicarRegrasNosBlocos = function () {
      salvarEdicaoAtual();
      var compiladas = compileRules(getRules()), z, res, mudados = 0, trocas = 0;
      if (compiladas.length === 0) { alert("Voce ainda nao tem regras. Use \"Virar regra\" ou \"Regras...\"."); return; }
      for (z = 0; z < estados.length; z++) {
        res = applyRulesToText(estados[z].atual, compiladas);
        if (res.changes.length === 0) continue;
        var novo = normalizeSpaces(res.text);
        if (novo === "") continue;
        aplicarTextoNoBloco(estados[z], novo);
        mudados++; trocas += res.changes.length;
      }
      contarAchados();
      if (chkSoAchados.value && campoBusca.text !== "") reconstruirLista(); else pintarTodas();
      atualizarResumo();
      contarForaDasRegras();
      rotuloBusca.text = mudados === 0 ? "nada a ajustar" : trocas + " ajuste(s) em " + mudados + " bloco(s)";
    };

    campoBusca.onChanging = atualizarBusca;
    campoTroca.onChanging = function () { cursorTroca.est = null; };
    chkCaixa.onClick = atualizarBusca; chkInteira.onClick = atualizarBusca; chkAcento.onClick = atualizarBusca;
    chkSoAchados.onClick = function () { atualizarBusca(); };
    btnBProx.onClick = function () { irParaAchado(1); };
    btnBAnt.onClick = function () { irParaAchado(-1); };
    btnTrocar.onClick = trocarAtual;
    btnTrocarTodos.onClick = trocarTodos;
    btnAplicaRegras.onClick = aplicarRegrasNosBlocos;
    btnRegras.onClick = function () { openRulesWindow(); contarForaDasRegras(); };
    btnViraRegra.onClick = function () {
      var q = campoBusca.text.replace(/^\s+|\s+$/g, ""), t = campoTroca.text.replace(/^\s+|\s+$/g, "");
      if (t === "") {
        alert("Preencha \"Trocar por\" com a grafia CERTA (ex.: Persona). Se quiser, preencha \"Buscar\" " +
              "com um erro comum (ex.: perssona).");
        return;
      }
      openRulesWindow({ term: t, aliases: (q !== "" && q !== t) ? [q] : [] });
      contarForaDasRegras();
    };

    // Enter no campo de busca = proximo resultado (Shift+Enter = anterior).
    try {
      campoBusca.addEventListener("keydown", function (ev) {
        if (ev.keyName === "Enter") { irParaAchado(ev.shiftKey ? -1 : 1); }
      });
      // Ctrl+F em qualquer lugar da janela leva o cursor pra busca.
      dlg.addEventListener("keydown", function (ev) {
        if ((ev.ctrlKey || ev.metaKey) && (ev.keyName === "F" || ev.keyName === "f")) {
          campoBusca.active = true;
          try { ev.preventDefault(); } catch (e0) {}
        }
      });
    } catch (eKey) {}

    contarForaDasRegras();

    if (lista.items.length > 0) { lista.selection = 0; }

    var aplicar = { pedido: false };
    btnAplicar.onClick = function () {
      salvarEdicaoAtual();
      atualizarResumo();
      var n = 0;
      for (var z = 0; z < estados.length; z++) if (estados[z].alterado) n++;
      if (n === 0) { alert("Nenhum bloco foi alterado."); return; }
      aplicar.pedido = true;
      dlg.close();
    };

    dlg.center();
    dlg.show();
    if (!aplicar.pedido) return;

    // ── APLICACAO: so os blocos alterados ────────────────────────────────────
    var s = settingsFromUI();
    var tpl = null, meas = null;
    var aplicados = 0, reencaixados = 0, estimadas = 0, paresAprender = [], segsMedir = [];

    app.beginUndoGroup("Whisper: Revisar legendas");
    try {
      tpl = createStyleTemplate(comp, s);
      meas = createMeasurer(comp, tpl.doc);
      var opts = layoutOptsFor(comp, s);

      // ORDEM: da esquerda pra direita.
      //
      // A janela de um bloco depende dos dois vizinhos, e aplicar um bloco
      // pode mexer nos tempos dele — entao a ordem importa. Indo pra frente,
      // quando o bloco i e processado:
      //   - o vizinho da ESQUERDA ja foi aplicado, entao o piso da janela e o
      //     fim REAL dele (se ele cresceu, o bloco i sabe disso e nao invade);
      //   - o vizinho da DIREITA ainda nao foi tocado, entao o teto e a
      //     posicao original dele — que e exatamente o silencio disponivel.
      // De tras pra frente as duas coisas ficariam erradas: o piso viria de um
      // bloco que ainda vai crescer, e o teto de um que ja se mexeu.
      for (i = 0; i < estados.length; i++) {
        var est = estados[i];
        if (!est.alterado) continue;

        var textosAntes = splitWords(est.original);
        var textosDepois = splitWords(est.atual);

        var tempoMudou = Math.abs(est.start - est.startRef) > 0.001 || Math.abs(est.end - est.endRef) > 0.001;
        var r = applyBlockEdit(comp, grupos, i, est.atual, s, tpl, meas, opts);
        if (!r.ok) continue;
        // Ajuste de tempo pedido a mao: a frase inteira (entrada e saida de
        // todas as camadas) e deslocada/esticada proporcionalmente.
        if (tempoMudou) retimePhrase(comp, { words: r.palavras }, est.start, est.end);
        // O grupo passa a apontar pras palavras NOVAS. Sem isso, a janela do
        // proximo bloco seria calculada a partir de palavras que ja nao
        // existem mais (ou com tempos velhos), e o vizinho seguinte poderia
        // ser encaixado por cima deste.
        grupos[i].words = r.palavras;
        aplicados++;
        if (r.reencaixado) reencaixados++;
        estimadas += r.estimadas;

        if (chkAprender.value) {
          paresAprender = paresAprender.concat(learnablePairs(textosAntes, textosDepois));
        }
        if (r.estimadas > 0 || r.reencaixado) {
          var ini = null, fim = null, txt = [];
          for (var y = 0; y < r.palavras.length; y++) {
            txt.push(r.palavras[y].text);
            if (ini === null || r.palavras[y].start < ini) ini = r.palavras[y].start;
            if (fim === null || r.palavras[y].end > fim) fim = r.palavras[y].end;
          }
          segsMedir.push({
            text: txt.join(" "),
            start: Math.max(0, (ini === null ? 0 : ini) - 0.5),
            end: (fim === null ? 0 : fim) + 0.5
          });
        }
      }
    } catch (e) {
      alert("Erro ao aplicar as alteracoes:\n" + e.toString());
    } finally {
      try { if (meas) meas.dispose(); } catch (e) {}
      try { if (tpl) tpl.dispose(); } catch (e) {}
      app.endUndoGroup();
    }

    var msg = aplicados + " bloco(s) aplicado(s). Os outros " +
              (estados.length - aplicados) + " nao foram tocados.";
    if (reencaixados > 0) {
      msg += "\n\n" + reencaixados + " bloco(s) tiveram os tempos REENCAIXADOS porque o texto " +
             "novo nao cabia na janela original (as palavras ocuparam o silencio ate a proxima legenda).";
    }

    // Aprende com as trocas — depois de aplicar, pra uma falha de rede nunca
    // impedir a correcao no AE de acontecer.
    if (chkAprender.value && paresAprender.length > 0) {
      var ensino = teachServer(paresAprender);
      if (ensino.learned > 0) msg += "\n\n" + ensino.learned + " troca(s) enviada(s) pro aprendizado do servidor.";
      else if (ensino.queued > 0) msg += "\n\n" + ensino.queued + " troca(s) guardada(s): o servidor esta desligado, " +
                                         "entao elas sobem sozinhas na proxima vez que ele ligar.";
    }

    // Mede no audio o que ficou estimado — SEM travar o AE (ver
    // realignWithAudioAsync). O aviso do que ja foi aplicado sai na hora; o
    // resultado da medicao chega depois, quando o servidor responder.
    if (chkMedir.value && segsMedir.length > 0) {
      alert(msg + "\n\nAgora vou medir no audio as palavras novas. " +
            "Pode continuar usando o After Effects — aviso quando terminar.");
      // O alinhador precisa do servidor: pede (liga, se estiver no modo
      // Automatico) e devolve o uso quando terminar — desligando de novo se
      // foi o painel quem ligou.
      acquireServer(function (okSrv, msgSrv) {
        if (!okSrv) { if (msgSrv) alert(msgSrv); return; }
        try { flushPendingLearning(); } catch (eF) {}
        realignWithAudioAsync(comp, segsMedir, s, function (dados, erro) {
          try { releaseServer(); } catch (eRel) {}
          if (erro) { alert(erro); return; }
          if (!dados) return;                       // usuario cancelou / sem audio
          app.beginUndoGroup("Whisper: Medir no audio");
          var medidas = 0;
          try { medidas = applyRealignedTimes(comp, dados, s, segsMedir); }
          catch (eM) { alert("Nao foi possivel aplicar os tempos medidos:\n" + eM.toString()); }
          finally { app.endUndoGroup(); }
          alert(medidas > 0
            ? medidas + " palavra(s) com tempo REAL medido no audio."
            : "O alinhador nao encontrou essa fala no audio.\n" +
              "Os tempos estimados foram mantidos.");
        });
      });
      return;
    }

    if (estimadas > 0) {
      msg += "\n\n" + estimadas + " palavra(s) ficaram com tempo estimado. " +
             "Marque \"Medir no audio\" pra trocar por tempo real.";
    }
    alert(msg);
  };

  // O CORRETOR DE TEXTO CORRIDO FOI REMOVIDO (v5.0).
  //
  // Ele mostrava a legenda inteira como um bloco unico de texto e reaplicava
  // tudo de uma vez. Existiam DOIS corretores fazendo a mesma coisa por
  // caminhos diferentes, e o antigo era o pior dos dois em tudo que importa:
  //
  //   - nao mostrava TEMPO nenhum, e legenda e um objeto temporal: "esta
  //     frase esta certa?" e quase sempre "esta certa NAQUELE ponto do audio?";
  //   - reprocessava a comp inteira a cada aplicacao, entao corrigir uma
  //     virgula custava o mesmo que reescrever o video;
  //   - por vir de um bloco de texto so, dependia de adivinhar por LCS a que
  //     frase cada palavra pertencia — e era dai que saiam as palavras
  //     parando na frase errada.
  //
  // Manter os dois nao era dar opcao, era dividir a manutencao (toda correcao
  // de timing precisava ser feita duas vezes) e deixar o usuario escolher
  // errado. Hoje ha um caminho so: openBlockReviewWindow().

  // ════════════════════════════════════════════════════════════════════════════
  // SELETOR DE FONTES INSTALADAS
  // ════════════════════════════════════════════════════════════════════════════
  var cachedFonts = null;
  var getInstalledFonts = function (force) {
    if (cachedFonts && !force) return cachedFonts;
    var fonts = [], i, j;
    try {
      if (app.fonts && app.fonts.allFonts && app.fonts.allFonts.length > 0) {
        var all = app.fonts.allFonts;
        for (i = 0; i < all.length; i++) {
          var f = all[i], ps = "", fam = "", st = "";
          try { ps = String(f.postScriptName || ""); } catch (e) {}
          try { fam = String(f.familyName || ""); } catch (e) {}
          try { st  = String(f.styleName || ""); } catch (e) {}
          if (ps === "") continue;
          fonts.push({ ps: ps, family: fam !== "" ? fam : ps, style: st !== "" ? st : "Regular" });
        }
      }
    } catch (e) {}

    if (fonts.length === 0) {
      // Fallback para versoes do AE sem app.fonts: le os arquivos de fonte do sistema
      var dirs = [];
      if ($.os.indexOf("Windows") > -1) {
        var wd = $.getenv("WINDIR");
        dirs.push((wd && wd !== "" ? wd : "C:\\Windows") + "\\Fonts");
        var lad = $.getenv("LOCALAPPDATA");
        if (lad && lad !== "") dirs.push(lad + "\\Microsoft\\Windows\\Fonts");
      } else {
        dirs.push("/Library/Fonts");
        dirs.push("/System/Library/Fonts");
        try { dirs.push(Folder.userData.parent.fsName + "/Fonts"); } catch (e) {}
      }
      var seen = {};
      for (i = 0; i < dirs.length; i++) {
        var fo = new Folder(dirs[i]);
        if (!fo.exists) continue;
        var files = fo.getFiles(function (ff) { return ff instanceof File && /\.(ttf|otf|ttc|otc)$/i.test(ff.name); }) || [];
        for (j = 0; j < files.length; j++) {
          var nm = files[j].name;
          try { nm = decodeURI(nm); } catch (e) {}
          nm = nm.replace(/\.(ttf|otf|ttc|otc)$/i, "");
          if (seen[nm]) continue;
          seen[nm] = true;
          var dash = nm.lastIndexOf("-");
          fonts.push({
            ps: nm,
            family: dash > 0 ? nm.substring(0, dash) : nm,
            style:  dash > 0 ? nm.substring(dash + 1) : "Regular"
          });
        }
      }
    }

    fonts.sort(function (a, b) {
      var fa = a.family.toLowerCase(), fb = b.family.toLowerCase();
      if (fa < fb) return -1;
      if (fa > fb) return 1;
      return a.style.toLowerCase() < b.style.toLowerCase() ? -1 : 1;
    });
    cachedFonts = fonts;
    return fonts;
  };

  var openFontPicker = function (currentPs) {
    var fonts = getInstalledFonts(false);
    if (!fonts || fonts.length === 0) {
      alert("Nao foi possivel listar as fontes instaladas neste sistema.\nDigite o nome PostScript manualmente (ex: Poppins-SemiBold).");
      return null;
    }

    // familias -> estilos
    var famOrder = [], famMap = {}, i;
    for (i = 0; i < fonts.length; i++) {
      var key = fonts[i].family;
      if (!famMap[key]) { famMap[key] = []; famOrder.push(key); }
      famMap[key].push(fonts[i]);
    }

    var chosen = { ps: null };
    var dlg = new Window("dialog", "Escolher fonte (" + fonts.length + " instaladas)");
    dlg.orientation = "column"; dlg.alignChildren = ["fill", "top"]; dlg.margins = 10; dlg.spacing = 6;

    var srcRow = dlg.add("group"); srcRow.orientation = "row";
    srcRow.add("statictext", undefined, "Buscar:");
    var search = srcRow.add("edittext", undefined, ""); search.characters = 34;
    var clearBtn = srcRow.add("button", undefined, "X"); clearBtn.preferredSize = [26, 22];

    var cols = dlg.add("group"); cols.orientation = "row"; cols.alignChildren = ["fill", "fill"];
    var famCol = cols.add("panel", undefined, "Familia"); famCol.orientation = "column"; famCol.alignChildren = ["fill", "fill"]; famCol.margins = 6;
    var famList = famCol.add("listbox", undefined, []); famList.preferredSize = [280, 300];
    var styCol = cols.add("panel", undefined, "Estilo"); styCol.orientation = "column"; styCol.alignChildren = ["fill", "fill"]; styCol.margins = 6;
    var styList = styCol.add("listbox", undefined, []); styList.preferredSize = [220, 300];

    var psRow = dlg.add("group"); psRow.orientation = "row";
    psRow.add("statictext", undefined, "PostScript:");
    var psField = psRow.add("edittext", undefined, currentPs || ""); psField.characters = 40;

    var visibleFams = [];
    var fillFamilies = function () {
      var term = search.text.toLowerCase().replace(/^\s+|\s+$/g, "");
      famList.removeAll();
      visibleFams = [];
      for (var k = 0; k < famOrder.length; k++) {
        var fam = famOrder[k];
        var hit = term === "" || fam.toLowerCase().indexOf(term) > -1;
        if (!hit) {
          var arr = famMap[fam];
          for (var z = 0; z < arr.length; z++) if (arr[z].ps.toLowerCase().indexOf(term) > -1) { hit = true; break; }
        }
        if (hit) { famList.add("item", fam); visibleFams.push(fam); }
      }
      if (famList.items.length > 0) famList.selection = 0;
      else styList.removeAll();
    };

    var fillStyles = function () {
      styList.removeAll();
      if (!famList.selection) return;
      var arr = famMap[visibleFams[famList.selection.index]];
      for (var k = 0; k < arr.length; k++) styList.add("item", arr[k].style + "   [" + arr[k].ps + "]");
      if (styList.items.length > 0) styList.selection = 0;
    };

    var syncPs = function () {
      if (!famList.selection || !styList.selection) return;
      var arr = famMap[visibleFams[famList.selection.index]];
      var f = arr[styList.selection.index];
      if (f) psField.text = f.ps;
    };

    search.onChanging = function () { fillFamilies(); fillStyles(); syncPs(); };
    clearBtn.onClick = function () { search.text = ""; fillFamilies(); fillStyles(); syncPs(); };
    famList.onChange = function () { fillStyles(); syncPs(); };
    styList.onChange = syncPs;
    styList.onDoubleClick = function () { syncPs(); chosen.ps = psField.text; dlg.close(); };

    fillFamilies();
    // pre-seleciona a fonte atual
    if (currentPs) {
      for (i = 0; i < fonts.length; i++) {
        if (fonts[i].ps === currentPs) {
          for (var v = 0; v < visibleFams.length; v++) if (visibleFams[v] === fonts[i].family) { famList.selection = v; break; }
          break;
        }
      }
    }
    fillStyles(); syncPs();
    if (currentPs) psField.text = currentPs;

    var btns = dlg.add("group"); btns.alignment = ["right", "bottom"];
    btns.add("button", undefined, "Usar esta fonte").onClick = function () { chosen.ps = psField.text.replace(/^\s+|\s+$/g, ""); dlg.close(); };
    btns.add("button", undefined, "Recarregar lista").onClick = function () { cachedFonts = null; dlg.close(); chosen.ps = "__RELOAD__"; };
    btns.add("button", undefined, "Cancelar").onClick = function () { chosen.ps = null; dlg.close(); };

    dlg.center(); dlg.show();
    if (chosen.ps === "__RELOAD__") { getInstalledFonts(true); return openFontPicker(currentPs); }
    return chosen.ps;
  };

  // ── COLOR CONTROL ─────────────────────────────────────────────────────────────
  var createColorControl = function (parent, labelText, initialRgb, onChange) {
    var state = { rgb: initialRgb };
    var toHex = function (rgb) {
      var r = Math.round(rgb[0] * 255), g = Math.round(rgb[1] * 255), b = Math.round(rgb[2] * 255);
      return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).toUpperCase();
    };
    var grp = parent.add("group"); grp.orientation = "row";
    var lbl = grp.add("statictext", undefined, labelText); lbl.preferredSize = [LABEL_W, 20];
    var sw  = grp.add("iconbutton", undefined, undefined, { style: "toolbutton" }); sw.preferredSize = [36, 22];
    var hex = grp.add("statictext", undefined, toHex(state.rgb)); hex.characters = 9;
    sw.onDraw = function () {
      var g = this.graphics, br = g.newBrush(g.BrushType.SOLID_COLOR, [state.rgb[0], state.rgb[1], state.rgb[2], 1]);
      g.newPath(); g.rectPath(0, 0, this.size[0], this.size[1]); g.fillPath(br);
      g.newPath(); g.rectPath(0, 0, this.size[0], this.size[1]); g.strokePath(g.newPen(g.PenType.SOLID_COLOR, [0, 0, 0, 1], 1));
    };
    sw.onClick = function () {
      var rD = Math.round(state.rgb[0] * 255), gD = Math.round(state.rgb[1] * 255), bD = Math.round(state.rgb[2] * 255);
      var picked = $.colorPicker((rD << 16) + (gD << 8) + bD);
      if (picked !== -1) {
        state.rgb = [((picked >> 16) & 0xFF) / 255, ((picked >> 8) & 0xFF) / 255, (picked & 0xFF) / 255];
        hex.text = toHex(state.rgb);
        try { sw.notify("onDraw"); } catch (e) {}
        if (onChange) onChange(state.rgb);
      }
    };
    return {
      get: function () { return state.rgb; },
      set: function (rgb) { state.rgb = rgb; hex.text = toHex(rgb); try { sw.notify("onDraw"); } catch (e) {} }
    };
  };

  // ── UPDATE CHECK (desativado) ────────────────────────────────────────────────
  var checkForUpdates = function () {
    if (!ENABLE_AUTO_UPDATE || !GITHUB_RAW_URL || GITHUB_RAW_URL === "") return;
  };

  // Checagem de servidor REMOVIDA. Ela nunca foi pre-requisito pra nada: a
  // propria requisicao de transcricao ja e a checagem real, e ja da a
  // mensagem certa quando o servidor nao responde. Manter um status
  // separado so criava um segundo lugar pra "verdade" ficar errada -- e ja
  // ficou: com o servidor rodando pelo .bat, a checagem antiga por tasklist
  // dizia "Parado". O servidor se sobe pela mao, com server/start_server.bat.


  // ════════════════════════════════════════════════════════════════════════════
  // MOTION (v6): ANIMACAO POR EXPRESSAO, APLICADA EM CAMADAS SELECIONADAS
  //
  // A transcricao so cria as camadas. A animacao e um passo SEPARADO, feito na
  // aba Animacao, sobre as camadas que voce escolher (selecionadas, todas as
  // legendas da comp, ou so as palavras-chave).
  //
  // POR QUE EXPRESSAO E NAO KEYFRAME
  // ────────────────────────────────
  // O modo antigo gravava keyframes no momento de criar a camada. Isso tinha
  // tres problemas:
  //   1) o layout roda DEPOIS e apaga os keyframes de Posicao (applyPlacements);
  //   2) qualquer correcao de tempo (revisao, realinhamento) deixava a animacao
  //      no tempo velho;
  //   3) nao havia como ler de volta o que foi aplicado pra ajustar depois.
  //
  // Aqui cada camada ganha alguns controles de efeito ("AEW In: pop",
  // "AEW Amount"...) e uma expressao em Opacidade/Escala/Posicao/Rotacao que
  // le esses controles e o inPoint/outPoint da PROPRIA camada. Consequencias:
  //   - a animacao acompanha sozinha qualquer mudanca de tempo da camada;
  //   - as expressoes SOMAM ao valor existente (value), entao nao brigam com
  //     os keyframes HOLD de Posicao da cascata nem com o Zoom Ritmico;
  //   - da pra ajustar no painel Effect Controls do After, ou selecionar a
  //     camada e clicar "Ler selecao" no painel pra editar e reaplicar;
  //   - os deslocamentos sao proporcionais a ALTURA REAL do texto
  //     (sourceRectAtTime), entao o mesmo preset funciona em 1080p, 4K, fonte
  //     grande ou pequena;
  //   - a duracao nunca passa de metade da vida da camada: palavra curta ganha
  //     animacao curta, em vez de sumir antes de terminar de entrar.
  //
  // So expressoes que o proprio painel gerou sao tocadas: elas comecam com
  // MOTION_TAG. Expressao sua continua intacta.
  // ════════════════════════════════════════════════════════════════════════════
  var MOTION_TAG        = "// AEW-MOTION";
  var MOTION_FX_PREFIX  = "AEW ";
  var MOTION_SLOTS      = ["in", "loop", "kara", "out"];
  var MOTION_SLOT_FX    = { "in": "In", loop: "Loop", kara: "Kara", out: "Out" };
  var MOTION_SLOT_LABEL = { "in": "Entrada", loop: "Enfase", kara: "Ao falar", out: "Saida" };
  var MOTION_FX_AMOUNT  = "AEW Amount";
  var MOTION_FX_DELAY   = "AEW Delay";
  var MOTION_FX_SPEED   = "AEW Speed";
  var MOTION_FX_KSTART  = "AEW Kara start";
  var MOTION_FX_KEND    = "AEW Kara end";
  var MOTION_FX_KCOLOR  = "AEW Kara color";
  var MOTION_FX_BLUR    = "AEW Blur";
  var MOTION_DEFAULT_KCOLOR = [1, 0.85, 0.1];

  // Estados: o = opacidade (fator 0..1), s = escala (fator), x/y = desloca-
  // mento em ALTURAS de texto, r = rotacao (graus), b = desfoque (fracao da
  // altura do texto). 'from' = de onde a entrada parte; 'to' = pra onde a
  // saida vai; 'amp' = amplitude da enfase; 'bump' = pulso enquanto a palavra
  // e falada.
  var MOTION_PRESETS = [
    // ── ENTRADA ──────────────────────────────────────────────────────────────
    { id: "fade",       slot: "in", name: "Fade",            dur: 5,  ease: "outCubic",   from: { o: 0 } },
    { id: "pop",        slot: "in", name: "Pop",             dur: 6,  ease: "outBack",    from: { o: 0, s: 0.4 } },
    { id: "slideUp",    slot: "in", name: "Sobe",            dur: 6,  ease: "outCubic",   from: { o: 0, y: 0.7 } },
    { id: "slideDown",  slot: "in", name: "Desce",           dur: 6,  ease: "outCubic",   from: { o: 0, y: -0.7 } },
    { id: "slideLeft",  slot: "in", name: "Vem da direita",  dur: 7,  ease: "outExpo",    from: { o: 0, x: 1.4 } },
    { id: "slideRight", slot: "in", name: "Vem da esquerda", dur: 7,  ease: "outExpo",    from: { o: 0, x: -1.4 } },
    { id: "bounce",     slot: "in", name: "Bounce",          dur: 10, ease: "outBounce",  from: { o: 0, y: -1.2 } },
    { id: "zoomIn",     slot: "in", name: "Zoom forte",      dur: 7,  ease: "outExpo",    from: { o: 0, s: 2.4 } },
    { id: "stamp",      slot: "in", name: "Carimbo",         dur: 5,  ease: "outCubic",   from: { o: 0, s: 1.9, b: 0.5 } },
    { id: "blurIn",     slot: "in", name: "Desfoque",        dur: 8,  ease: "outCubic",   from: { o: 0, s: 1.08, b: 0.8 } },
    { id: "rotateIn",   slot: "in", name: "Gira",            dur: 8,  ease: "outBack",    from: { o: 0, s: 0.6, r: -25 } },
    { id: "elastic",    slot: "in", name: "Elastico",        dur: 14, ease: "outElastic", from: { s: 0 } },
    { id: "typewriter", slot: "in", name: "Maquina de escrever", dur: 8, ease: "linear", from: {}, text: "typewriter" },
    // ── SAIDA ────────────────────────────────────────────────────────────────
    { id: "fadeOut",    slot: "out", name: "Fade",           dur: 5,  ease: "inCubic",    to: { o: 0 } },
    { id: "shrinkOut",  slot: "out", name: "Encolhe",        dur: 5,  ease: "inBack",     to: { o: 0, s: 0.3 } },
    { id: "upOut",      slot: "out", name: "Sai por cima",   dur: 5,  ease: "inCubic",    to: { o: 0, y: -0.7 } },
    { id: "downOut",    slot: "out", name: "Sai por baixo",  dur: 5,  ease: "inCubic",    to: { o: 0, y: 0.7 } },
    { id: "zoomOut",    slot: "out", name: "Zoom (afasta)",  dur: 6,  ease: "inCubic",    to: { o: 0, s: 1.8 } },
    { id: "blurOut",    slot: "out", name: "Desfoque",       dur: 6,  ease: "inCubic",    to: { o: 0, b: 0.8 } },
    // ── ENFASE (enquanto a legenda esta na tela) ─────────────────────────────
    { id: "pulse",      slot: "loop", name: "Pulsar",        freq: 2.0, amp: { s: 0.06 } },
    { id: "float",      slot: "loop", name: "Flutuar",       freq: 0.7, amp: { y: 0.08 } },
    { id: "shake",      slot: "loop", name: "Tremer",        freq: 9,   amp: { x: 0.035, r: 1.5 }, noise: true },
    { id: "swing",      slot: "loop", name: "Balancar",      freq: 1.2, amp: { r: 4 } },
    { id: "breathe",    slot: "loop", name: "Respirar",      freq: 1.0, amp: { o: 0.25 } },
    // ── AO FALAR (karaoke: usa o tempo de fala de cada palavra) ──────────────
    { id: "karaColor",  slot: "kara", name: "Cor ao falar",     text: "color" },
    { id: "karaPop",    slot: "kara", name: "Pulo ao falar",    bump: { s: 0.18 } },
    { id: "karaLift",   slot: "kara", name: "Sobe ao falar",    bump: { y: -0.16 } },
    { id: "karaLight",  slot: "kara", name: "Acende ao falar",  light: 0.4 }
  ];

  // Combinacoes prontas (a "prateleira" de presets). Cada uma preenche os
  // slots; o que nao aparece fica vazio.
  var MOTION_COMBOS = [
    { id: "cViral",    name: "Viral",          combo: { "in": "pop",       kara: "karaColor" } },
    { id: "cHormozi",  name: "Hormozi",        combo: { "in": "stamp",     kara: "karaPop" } },
    { id: "cSuave",    name: "Suave",          combo: { "in": "slideUp",   out: "fadeOut" } },
    { id: "cCinema",   name: "Cinematico",     combo: { "in": "blurIn",    out: "blurOut" } },
    { id: "cKaraoke",  name: "Karaoke",        combo: { kara: "karaLight" } },
    { id: "cEnergia",  name: "Energia",        combo: { "in": "bounce",    loop: "pulse", out: "shrinkOut" } },
    { id: "cDigita",   name: "Digitando",      combo: { "in": "typewriter", out: "fadeOut" } },
    { id: "cImpacto",  name: "Impacto",        combo: { "in": "zoomIn",    loop: "shake" } },
    { id: "cLateral",  name: "Lateral",        combo: { "in": "slideLeft", out: "upOut" } },
    { id: "cDestaque", name: "Destaque vivo",  combo: { "in": "fade",      kara: "karaLift" } }
  ];

  var MOTION_CATEGORIES = [
    { id: "combos",  label: "Combos prontos" },
    { id: "in",      label: "Entrada" },
    { id: "loop",    label: "Enfase" },
    { id: "kara",    label: "Ao falar (karaoke)" },
    { id: "out",     label: "Saida" },
    { id: "favs",    label: "Favoritos" },
    { id: "mine",    label: "Meus combos" }
  ];

  var findMotionPreset = function (id) {
    if (!id) return null;
    for (var i = 0; i < MOTION_PRESETS.length; i++) if (MOTION_PRESETS[i].id === id) return MOTION_PRESETS[i];
    return null;
  };

  // Combo "vazio" com os valores padrao. Duracoes em FRAMES (o que o editor
  // pensa), intensidade em %, escalonamento em frames.
  var emptyMotionCombo = function () {
    return { "in": null, loop: null, kara: null, out: null,
             durIn: 0, durOut: 0, amount: 100, speed: 100, stagger: 2,
             voice: false, voiceIn: "stamp", voiceBoost: 60,
             karaColor: [MOTION_DEFAULT_KCOLOR[0], MOTION_DEFAULT_KCOLOR[1], MOTION_DEFAULT_KCOLOR[2]] };
  };

  // Normaliza qualquer coisa que pareca combo (vinda do disco, de um preset
  // pronto, da UI): ids invalidos viram null, duracao 0 vira a do preset.
  var normalizeMotionCombo = function (c) {
    var out = emptyMotionCombo(), i;
    if (!c || typeof c !== "object") return out;
    for (i = 0; i < MOTION_SLOTS.length; i++) {
      var slot = MOTION_SLOTS[i], p = findMotionPreset(c[slot]);
      out[slot] = (p && p.slot === slot) ? p.id : null;
    }
    var num = function (v, def, lo, hi) {
      var n = parseFloat(v);
      if (isNaN(n)) n = def;
      if (n < lo) n = lo;
      if (n > hi) n = hi;
      return n;
    };
    var pin = findMotionPreset(out["in"]), pout = findMotionPreset(out.out);
    out.durIn   = Math.round(num(c.durIn,  pin  ? pin.dur  : 0, 0, 120));
    out.durOut  = Math.round(num(c.durOut, pout ? pout.dur : 0, 0, 120));
    if (pin && out.durIn === 0) out.durIn = pin.dur;
    if (pout && out.durOut === 0) out.durOut = pout.dur;
    out.amount  = num(c.amount, 100, 0, 300);
    out.speed   = num(c.speed, 100, 10, 400);
    out.stagger = Math.round(num(c.stagger, 2, 0, 30));
    out.voice = c.voice === true || c.voice === "true";
    var pv = findMotionPreset(c.voiceIn);
    out.voiceIn = (typeof c.voiceIn === "undefined") ? "stamp" : ((pv && pv.slot === "in") ? pv.id : null);
    out.voiceBoost = Math.round(num(c.voiceBoost, 60, 0, 200));
    if (c.karaColor && c.karaColor.length >= 3) {
      out.karaColor = [num(c.karaColor[0], 1, 0, 1), num(c.karaColor[1], 0.85, 0, 1), num(c.karaColor[2], 0.1, 0, 1)];
    }
    return out;
  };

  var motionComboIsEmpty = function (c) {
    if (!c) return true;
    for (var i = 0; i < MOTION_SLOTS.length; i++) if (c[MOTION_SLOTS[i]]) return false;
    return true;
  };

  // Quais canais (propriedades) o combo realmente mexe. So essas recebem
  // expressao: uma camada com "Fade" nao ganha expressao em Posicao a toa.
  var motionChannels = function (c) {
    var ch = { o: false, s: false, p: false, r: false, b: false, tw: false, kc: false };
    var mark = function (st) {
      if (!st) return;
      if (typeof st.o === "number") ch.o = true;
      if (typeof st.s === "number") ch.s = true;
      if (typeof st.x === "number" || typeof st.y === "number") ch.p = true;
      if (typeof st.r === "number") ch.r = true;
      if (typeof st.b === "number") ch.b = true;
    };
    var pi = findMotionPreset(c["in"]), po = findMotionPreset(c.out);
    var pl = findMotionPreset(c.loop), pk = findMotionPreset(c.kara);
    if (pi) { mark(pi.from); if (pi.text === "typewriter") ch.tw = true; }
    if (po) mark(po.to);
    if (pl) mark(pl.amp);
    if (pk) {
      mark(pk.bump);
      if (typeof pk.light === "number") ch.o = true;
      if (pk.text === "color") ch.kc = true;
    }
    return ch;
  };

  var motionFxName = function (slot, id) { return MOTION_FX_PREFIX + MOTION_SLOT_FX[slot] + ": " + id; };

  // "AEW In: pop" -> { slot: "in", id: "pop" }. Qualquer outro nome -> null.
  var parseMotionFxName = function (name) {
    var m = /^AEW (In|Out|Loop|Kara): ([A-Za-z0-9_]+)$/.exec(String(name || ""));
    if (!m) return null;
    var slot = m[1] === "In" ? "in" : (m[1] === "Out" ? "out" : (m[1] === "Loop" ? "loop" : "kara"));
    var p = findMotionPreset(m[2]);
    if (!p || p.slot !== slot) return null;
    return { slot: slot, id: p.id };
  };

  var EASE_SRC = {
    linear:     "function eLinear(t){return t;}",
    outCubic:   "function eOutCubic(t){return 1-Math.pow(1-t,3);}",
    inCubic:    "function eInCubic(t){return t*t*t;}",
    outExpo:    "function eOutExpo(t){return t>=1?1:1-Math.pow(2,-10*t);}",
    outBack:    "function eOutBack(t){var c=1.70158,d=c+1;return 1+d*Math.pow(t-1,3)+c*Math.pow(t-1,2);}",
    inBack:     "function eInBack(t){var c=1.70158,d=c+1;return d*t*t*t-c*t*t;}",
    outElastic: "function eOutElastic(t){if(t<=0)return 0;if(t>=1)return 1;return Math.pow(2,-10*t)*Math.sin((t*10-0.75)*(2*Math.PI/3))+1;}",
    outBounce:  "function eOutBounce(t){var n=7.5625,d=2.75;if(t<1/d)return n*t*t;if(t<2/d){t-=1.5/d;return n*t*t+0.75;}if(t<2.5/d){t-=2.25/d;return n*t*t+0.9375;}t-=2.625/d;return n*t*t+0.984375;}"
  };
  var easeFnName = function (k) { return "e" + k.charAt(0).toUpperCase() + k.substring(1); };

  // As MESMAS curvas, como funcoes do painel (pra previa das cartas). Saem do
  // mesmo texto que vai nas expressoes: a previa nao tem como divergir do que
  // o After vai fazer.
  var EASE_FN = {};
  (function () {
    for (var k in EASE_SRC) {
      if (!EASE_SRC.hasOwnProperty(k)) continue;
      try { EASE_FN[k] = eval("(" + EASE_SRC[k].replace(/^function [A-Za-z]+/, "function") + ")"); }
      catch (e) { EASE_FN[k] = function (t) { return t; }; }
    }
  })();

  // ESTADO DA PREVIA num instante (segundos desde o inicio do ciclo).
  // Toca SO o movimento da carta, em loop: entrada = espera curta, entra na
  // velocidade real (30 fps) e segura; nada de saida no fim. Devolve
  //   { o, s, x, y, r, b, chars (0..1, maquina de escrever), kw (palavra
  //     falando no karaoke: 0..2), kb (0..1 forca do efeito ao falar) }
  // x/y/b em alturas de texto, r em graus -- as mesmas unidades do preset.
  var PREVIEW_FPS = 30, PREVIEW_PRE = 0.3, PREVIEW_HOLD = 0.9;
  var motionPreviewCycle = function (p) {
    if (!p) return 1;
    if (p.slot === "in") return PREVIEW_PRE + Math.max(1, p.dur) / PREVIEW_FPS + PREVIEW_HOLD;
    if (p.slot === "out") return PREVIEW_HOLD + Math.max(1, p.dur) / PREVIEW_FPS + PREVIEW_PRE;
    if (p.slot === "kara") return 1.5;
    return 2.5;
  };
  var motionPreviewState = function (p, t) {
    var st = { o: 1, s: 1, x: 0, y: 0, r: 0, b: 0, chars: 1, kw: -1, kb: 0 };
    if (!p) return st;
    var cyc = motionPreviewCycle(p);
    t = t % cyc; if (t < 0) t += cyc;
    var apply = function (from, k, ko) {
      if (!from) return;
      if (typeof from.o === "number") st.o *= 1 + (from.o - 1) * ko;
      if (typeof from.s === "number") st.s *= Math.max(0, 1 + (from.s - 1) * k);
      if (typeof from.x === "number") st.x += from.x * k;
      if (typeof from.y === "number") st.y += from.y * k;
      if (typeof from.r === "number") st.r += from.r * k;
      if (typeof from.b === "number") st.b += from.b * k;
    };
    var d = Math.max(1, p.dur || 1) / PREVIEW_FPS, pr, e, eo;
    if (p.slot === "in") {
      pr = Math.min(1, Math.max(0, (t - PREVIEW_PRE) / d));
      e = (EASE_FN[p.ease || "outCubic"] || EASE_FN.outCubic)(pr);
      eo = EASE_FN.outCubic(pr);
      apply(p.from, 1 - e, 1 - eo);
      if (p.text === "typewriter") st.chars = pr;
    } else if (p.slot === "out") {
      pr = Math.min(1, Math.max(0, (t - PREVIEW_HOLD) / d));
      e = (EASE_FN[p.ease || "inCubic"] || EASE_FN.inCubic)(pr);
      eo = EASE_FN.inCubic(pr);
      apply(p.to, e, eo);
    } else if (p.slot === "loop") {
      var f = p.freq || 1, w1, w2;
      if (p.noise) {
        w1 = Math.sin(t * f * 6.2832) * 0.6 + Math.sin(t * f * 1.7 * 6.2832 + 1.3) * 0.4;
        w2 = Math.sin(t * f * 1.3 * 6.2832 + 2.1) * 0.6 + Math.sin(t * f * 2.3 * 6.2832 + 0.4) * 0.4;
      } else { w1 = Math.sin(t * f * 6.2832); w2 = w1; }
      var a = p.amp || {};
      if (typeof a.o === "number") st.o *= 1 - a.o * (0.5 + 0.5 * w1);
      if (typeof a.s === "number") st.s *= 1 + a.s * w1;
      if (typeof a.x === "number") st.x += a.x * w1;
      if (typeof a.y === "number") st.y += a.y * w1;
      if (typeof a.r === "number") st.r += a.r * w2;
    } else if (p.slot === "kara") {
      // tres palavras faladas em sequencia, 0.4s cada
      st.kw = Math.min(2, Math.floor(t / 0.4));
      var loc = (t - st.kw * 0.4) / 0.4;
      st.kb = t < 1.2 ? Math.sin(Math.PI * Math.min(1, Math.max(0, loc))) : 0;
      if (t >= 1.2) st.kw = 3;
    }
    return st;
  };

  var fmtNum = function (n) {
    var r = Math.round(n * 10000) / 10000;
    return (r < 0 ? "(" + r + ")" : String(r));
  };

  // Linhas que aplicam um estado (from/to) a um fator k (1 = estado todo,
  // 0 = identidade). Opacidade nao escala com a intensidade: "Fade" a 50%
  // continua comecando invisivel; o que a intensidade muda e o MOVIMENTO.
  // ko: fator proprio da opacidade. Curvas com "passa e volta" (Back,
  // Bounce, Elastic) sao otimas pra escala/posicao, mas na opacidade fariam
  // a palavra piscar no meio do quique -- a opacidade sempre usa curva lisa.
  var stateLines = function (st, k, ko) {
    var L = [];
    if (!st) return L;
    if (typeof st.o === "number") L.push("o*=1+" + fmtNum(st.o - 1) + "*" + (ko || k) + ";");
    if (typeof st.s === "number") L.push("s*=Math.max(0,1+" + fmtNum(st.s - 1) + "*A*" + k + ");");
    if (typeof st.x === "number") L.push("x+=" + fmtNum(st.x) + "*h*A*" + k + ";");
    if (typeof st.y === "number") L.push("y+=" + fmtNum(st.y) + "*h*A*" + k + ";");
    if (typeof st.r === "number") L.push("r+=" + fmtNum(st.r) + "*A*" + k + ";");
    if (typeof st.b === "number") L.push("b+=" + fmtNum(st.b) + "*h*A*" + k + ";");
    return L;
  };

  // Gera a expressao de UM canal. O corpo e o mesmo pra todos os canais
  // (calcula o, s, x, y, r, b); so a ultima linha muda. Assim todos os canais
  // de uma camada concordam sobre o tempo e a intensidade.
  //   canal: "o" opacidade, "s" escala, "p" posicao, "px"/"py" posicao
  //          separada, "r" rotacao, "b" desfoque, "tw" inicio do seletor da
  //          maquina de escrever, "kc" inicio do seletor da cor ao falar.
  var buildMotionExpression = function (comboIn, channel) {
    var c = normalizeMotionCombo(comboIn);
    var pi = findMotionPreset(c["in"]), po = findMotionPreset(c.out);
    var pl = findMotionPreset(c.loop), pk = findMotionPreset(c.kara);
    var L = [], used = {}, k;
    var useEase = function (name) { used[name] = true; return easeFnName(name); };

    L.push(MOTION_TAG + " v1 -- gerado pelo AeWhisper. Ajuste pelos controles 'AEW ...' em Effect Controls ou pelo painel.");
    L.push("var fd=thisComp.frameDuration;");
    L.push("function P(n,d){try{return effect(n)(1).value;}catch(err){return d;}}");
    L.push("var A=P(\"" + MOTION_FX_AMOUNT + "\",100)/100;");
    L.push("var t0=inPoint+P(\"" + MOTION_FX_DELAY + "\",0)*fd;");
    L.push("var t1=outPoint;");
    L.push("var life=Math.max(fd,t1-t0);");
    L.push("var o=1,s=1,x=0,y=0,r=0,b=0,dI=0,dO=0,h=100;");
    // Altura real do texto, lida no meio da vida da camada (no inicio a
    // propria animacao pode estar mexendo na escala do texto).
    L.push("try{h=Math.max(1,sourceRectAtTime(t0+life*0.5,false).height);}catch(err){h=100;}");

    if (pi) {
      L.push("dI=Math.min(Math.max(fd,P(\"" + motionFxName("in", pi.id) + "\"," + pi.dur + ")*fd),life*0.5);");
      L.push("var pI=Math.min(1,Math.max(0,(time-t0)/dI));");
      L.push("var kI=1-" + useEase(pi.ease || "outCubic") + "(pI);");
      L.push("var kIo=1-" + useEase("outCubic") + "(pI);");
      L = L.concat(stateLines(pi.from, "kI", "kIo"));
    }
    if (po) {
      L.push("dO=Math.min(Math.max(fd,P(\"" + motionFxName("out", po.id) + "\"," + po.dur + ")*fd),life*0.5);");
      L.push("var pO=Math.min(1,Math.max(0,(time-(t1-dO))/dO));");
      L.push("var kO=" + useEase(po.ease || "inCubic") + "(pO);");
      L.push("var kOo=" + useEase("inCubic") + "(pO);");
      L = L.concat(stateLines(po.to, "kO", "kOo"));
    }
    if (pl) {
      // Enfase so roda entre o fim da entrada e o inicio da saida, com uma
      // rampa de 3 frames pra nao dar tranco.
      L.push("var sp=P(\"" + motionFxName("loop", pl.id) + "\",100)/100*P(\"" + MOTION_FX_SPEED + "\",100)/100;");
      L.push("var tl=time-t0;");
      L.push("var env=Math.min(1,Math.max(0,(time-t0-dI)/(3*fd)))*Math.min(1,Math.max(0,(t1-dO-time)/(3*fd)));");
      var f = fmtNum(pl.freq || 1);
      if (pl.noise) {
        L.push("var w1=Math.sin(tl*" + f + "*sp*6.2832)*0.6+Math.sin(tl*" + f + "*sp*1.7*6.2832+1.3)*0.4;");
        L.push("var w2=Math.sin(tl*" + f + "*sp*1.3*6.2832+2.1)*0.6+Math.sin(tl*" + f + "*sp*2.3*6.2832+0.4)*0.4;");
      } else {
        L.push("var w1=Math.sin(tl*" + f + "*sp*6.2832);var w2=w1;");
      }
      var a = pl.amp || {};
      if (typeof a.o === "number") L.push("o*=1-" + fmtNum(a.o) + "*env*(0.5+0.5*w1);");
      if (typeof a.s === "number") L.push("s*=1+" + fmtNum(a.s) + "*A*env*w1;");
      if (typeof a.x === "number") L.push("x+=" + fmtNum(a.x) + "*h*A*env*w1;");
      if (typeof a.y === "number") L.push("y+=" + fmtNum(a.y) + "*h*A*env*w1;");
      if (typeof a.r === "number") L.push("r+=" + fmtNum(a.r) + "*A*env*w2;");
    }
    if (pk) {
      // Tempo de fala: gravado pelo painel nos controles "AEW Kara start/end"
      // a partir da meta da palavra. Sem meta, cai no inicio da camada.
      L.push("var ts=P(\"" + MOTION_FX_KSTART + "\",t0),te=P(\"" + MOTION_FX_KEND + "\",t0+0.4);");
      L.push("if(te<=ts)te=ts+0.25;");
      if (pk.bump) {
        L.push("var kb=Math.sin(Math.PI*Math.min(1,Math.max(0,(time-ts)/(te-ts))));");
        L = L.concat(stateLines({ s: typeof pk.bump.s === "number" ? 1 + pk.bump.s : undefined,
                                  y: pk.bump.y }, "kb"));
      }
      if (typeof pk.light === "number") {
        L.push("var kl=Math.min(1,Math.max(0,(time-ts)/(2*fd)));");
        L.push("o*=" + fmtNum(pk.light) + "+" + fmtNum(1 - pk.light) + "*kl;");
      }
    }

    for (k in used) if (used.hasOwnProperty(k)) L.push(EASE_SRC[k]);

    switch (channel) {
      case "o":  L.push("value*Math.max(0,Math.min(1,o));"); break;
      case "s":  L.push("value.length>2?[value[0]*s,value[1]*s,value[2]]:[value[0]*s,value[1]*s];"); break;
      case "p":  L.push("value.length>2?[value[0]+x,value[1]+y,value[2]]:[value[0]+x,value[1]+y];"); break;
      case "px": L.push("value+x;"); break;
      case "py": L.push("value+y;"); break;
      case "r":  L.push("value+r;"); break;
      case "b":  L.push("Math.max(0,value+b);"); break;
      case "tw": L.push("dI>0?100*Math.min(1,Math.max(0,(time-t0)/dI)):100;"); break;
      case "kc": L.push("(typeof ts!=='undefined'&&time>=ts&&time<te)?0:100;"); break;
      default:   L.push("value;");
    }
    return L.join("\n");
  };

  // ESCALONAMENTO INTELIGENTE
  // Palavras que entram JUNTAS (mesmo inPoint: frase inteira aparecendo de
  // uma vez) ganham atraso em ordem de leitura -- linha por linha, da
  // esquerda pra direita (ou da direita pra esquerda em RTL). Palavras da
  // cascata ja entram em tempos diferentes: atraso 0, o proprio tempo delas
  // ja faz o efeito.
  //   items: [{ inPoint, x, y }]  ->  [atraso em frames, na mesma ordem]
  var computeMotionDelays = function (items, staggerFrames, fd, rtl) {
    var out = [], i, j;
    for (i = 0; i < items.length; i++) out.push(0);
    if (!(staggerFrames > 0) || items.length < 2) return out;
    fd = fd > 0 ? fd : 1 / 30;
    var idx = [];
    for (i = 0; i < items.length; i++) idx.push(i);
    idx.sort(function (a, b) {
      var da = items[a].inPoint - items[b].inPoint;
      if (Math.abs(da) > fd * 0.5) return da;
      var dy = items[a].y - items[b].y;
      if (Math.abs(dy) > 8) return dy;
      var dx = items[a].x - items[b].x;
      return rtl ? -dx : dx;
    });
    i = 0;
    while (i < idx.length) {
      j = i;
      while (j + 1 < idx.length && Math.abs(items[idx[j + 1]].inPoint - items[idx[i]].inPoint) <= fd * 0.5) j++;
      for (var r = i; r <= j; r++) out[idx[r]] = (r - i) * staggerFrames;
      i = j + 1;
    }
    return out;
  };

  // ── Acesso ao After (tudo em try: uma camada estranha nao derruba o lote) ──
  var motionParade = function (lyr) { try { return lyr.property("ADBE Effect Parade"); } catch (e) { return null; } };
  var motionTransform = function (lyr, mn) {
    try { return lyr.property("ADBE Transform Group").property(mn); } catch (e) { return null; }
  };
  var isMotionExpr = function (pr) {
    try { return !!pr && pr.canSetExpression && String(pr.expression).indexOf(MOTION_TAG) === 0; } catch (e) { return false; }
  };
  var clearMotionExpr = function (pr) {
    if (isMotionExpr(pr)) { try { pr.expression = ""; } catch (e) {} }
  };

  // Le o que ja esta aplicado numa camada. Devolve null se ela nao tem
  // animacao do painel. E o que permite "ajustar depois": selecionar a
  // camada e trazer os valores de volta pro painel.
  var readMotionFromLayer = function (lyr) {
    var fx = motionParade(lyr);
    if (!fx) return null;
    var c = emptyMotionCombo(), found = false, i;
    for (i = 1; i <= fx.numProperties; i++) {
      var ef = fx.property(i), nm = "";
      try { nm = ef.name; } catch (e) { continue; }
      if (nm.indexOf(MOTION_FX_PREFIX) !== 0) continue;
      var v = null;
      try { v = ef.property(1).value; } catch (e2) {}
      var p = parseMotionFxName(nm);
      if (p) {
        found = true;
        c[p.slot] = p.id;
        if (p.slot === "in" && typeof v === "number") c.durIn = Math.round(v);
        if (p.slot === "out" && typeof v === "number") c.durOut = Math.round(v);
        continue;
      }
      if (nm === MOTION_FX_AMOUNT && typeof v === "number") c.amount = v;
      else if (nm === MOTION_FX_SPEED && typeof v === "number") c.speed = v;
      else if (nm === MOTION_FX_KCOLOR && v && v.length >= 3) c.karaColor = [v[0], v[1], v[2]];
    }
    return found ? normalizeMotionCombo(c) : null;
  };

  var sameMotionShape = function (a, b) {
    if (!a || !b) return false;
    for (var i = 0; i < MOTION_SLOTS.length; i++) if ((a[MOTION_SLOTS[i]] || null) !== (b[MOTION_SLOTS[i]] || null)) return false;
    return true;
  };

  var removeMotionFromLayer = function (lyr) {
    var i, fx = motionParade(lyr);
    if (fx) {
      for (i = fx.numProperties; i >= 1; i--) {
        try { if (fx.property(i).name.indexOf(MOTION_FX_PREFIX) === 0) fx.property(i).remove(); } catch (e) {}
      }
    }
    var mns = ["ADBE Opacity", "ADBE Scale", "ADBE Position", "ADBE Position_0", "ADBE Position_1", "ADBE Rotate Z"];
    for (i = 0; i < mns.length; i++) clearMotionExpr(motionTransform(lyr, mns[i]));
    try {
      var an = lyr.property("ADBE Text Properties").property("ADBE Text Animators");
      for (i = an.numProperties; i >= 1; i--) {
        try { if (an.property(i).name.indexOf(MOTION_FX_PREFIX) === 0) an.property(i).remove(); } catch (e3) {}
      }
    } catch (e2) {}
  };

  // Cria um controle de efeito e ja grava nome e valor. IMPORTANTE: no After,
  // acrescentar uma propriedade INVALIDA as referencias pegas antes dela --
  // por isso nada aqui guarda referencia entre uma adicao e outra.
  var addMotionControl = function (lyr, matchName, name, val) {
    try {
      var ef = motionParade(lyr).addProperty(matchName);
      ef.name = name;
      if (val !== null && typeof val !== "undefined") {
        try { ef.property(1).setValue(val); } catch (e) {
          if (val && val.length === 3) { try { ef.property(1).setValue([val[0], val[1], val[2], 1]); } catch (e2) {} }
        }
      }
      return true;
    } catch (e3) { return false; }
  };

  var setMotionControl = function (lyr, name, val) {
    try {
      var ef = motionParade(lyr).property(name);
      if (!ef) return false;
      ef.property(1).setValue(val);
      return true;
    } catch (e) { return false; }
  };

  var setExpr = function (pr, expr) {
    if (!pr) return false;
    try { if (!pr.canSetExpression) return false; pr.expression = expr; return true; } catch (e) { return false; }
  };

  var isTextLayer = function (lyr) {
    try { return !!lyr.property("ADBE Text Properties"); } catch (e) { return false; }
  };

  // Animador de texto do painel: um seletor de intervalo cujo "Start" e
  // dirigido por expressao, e uma propriedade (opacidade ou cor).
  var addMotionTextAnimator = function (lyr, name, propMatch, propValue, startExpr, valueExpr) {
    try {
      var anims = lyr.property("ADBE Text Properties").property("ADBE Text Animators");
      var an = anims.addProperty("ADBE Text Animator");
      an.name = name;
      an = anims.property(anims.numProperties);
      an.property("ADBE Text Selectors").addProperty("ADBE Text Selector");
      an = anims.property(anims.numProperties);
      var pr = an.property("ADBE Text Animator Properties").addProperty(propMatch);
      try { pr.setValue(propValue); } catch (e) {
        if (propValue && propValue.length === 3) { try { pr.setValue([propValue[0], propValue[1], propValue[2], 1]); } catch (e2) {} }
      }
      an = anims.property(anims.numProperties);
      if (valueExpr) {
        try { an.property("ADBE Text Animator Properties").property(propMatch).expression = valueExpr; } catch (e3) {}
      }
      an = anims.property(anims.numProperties);
      var sel = an.property("ADBE Text Selectors").property(1);
      sel.property("ADBE Text Percent Start").expression = startExpr;
      return true;
    } catch (e4) { return false; }
  };

  // Tempo de fala da palavra (pra karaoke). Usa a meta que a transcricao
  // grava no comentario; camada sem meta (texto feito a mao) usa o inicio.
  var speakTimesOf = function (lyr) {
    var m = readWordMeta(lyr), ts, te;
    try { ts = lyr.inPoint; te = Math.min(lyr.outPoint, lyr.inPoint + 0.4); } catch (e) { ts = 0; te = 0.4; }
    if (m && typeof m.s === "number") {
      ts = m.s;
      te = (typeof m.e === "number" && m.e > m.s) ? m.e : m.s + 0.3;
    }
    return [ts, te];
  };

  // Aplica (ou atualiza) o combo numa camada.
  //   opts.delay  atraso em frames (escalonamento)
  //   opts.exprs  expressoes ja geradas (cache: todas as camadas do lote usam
  //               as mesmas)
  // Se a camada JA tem exatamente esses slots, so os valores dos controles sao
  // trocados -- rapido, e nao mexe em nada que voce tenha ajustado a mais.
  var applyMotionToLayer = function (lyr, combo, opts) {
    opts = opts || {};
    var c = normalizeMotionCombo(combo);
    if (motionComboIsEmpty(c)) { removeMotionFromLayer(lyr); return "removed"; }
    var sp = speakTimesOf(lyr);
    var atual = readMotionFromLayer(lyr);

    if (atual && sameMotionShape(atual, c)) {
      setMotionControl(lyr, MOTION_FX_AMOUNT, c.amount);
      setMotionControl(lyr, MOTION_FX_SPEED, c.speed);
      setMotionControl(lyr, MOTION_FX_DELAY, opts.delay || 0);
      if (c["in"]) setMotionControl(lyr, motionFxName("in", c["in"]), c.durIn);
      if (c.out) setMotionControl(lyr, motionFxName("out", c.out), c.durOut);
      if (c.kara) {
        setMotionControl(lyr, MOTION_FX_KSTART, sp[0]);
        setMotionControl(lyr, MOTION_FX_KEND, sp[1]);
        setMotionControl(lyr, MOTION_FX_KCOLOR, c.karaColor);
      }
      return "updated";
    }

    removeMotionFromLayer(lyr);
    var ch = motionChannels(c);
    var ex = opts.exprs || buildMotionExpressionSet(c);

    addMotionControl(lyr, "ADBE Slider Control", MOTION_FX_AMOUNT, c.amount);
    addMotionControl(lyr, "ADBE Slider Control", MOTION_FX_DELAY, opts.delay || 0);
    if (c["in"]) addMotionControl(lyr, "ADBE Slider Control", motionFxName("in", c["in"]), c.durIn);
    if (c.out) addMotionControl(lyr, "ADBE Slider Control", motionFxName("out", c.out), c.durOut);
    if (c.loop) {
      addMotionControl(lyr, "ADBE Slider Control", motionFxName("loop", c.loop), 100);
      addMotionControl(lyr, "ADBE Slider Control", MOTION_FX_SPEED, c.speed);
    }
    if (c.kara) {
      addMotionControl(lyr, "ADBE Slider Control", motionFxName("kara", c.kara), 100);
      addMotionControl(lyr, "ADBE Slider Control", MOTION_FX_KSTART, sp[0]);
      addMotionControl(lyr, "ADBE Slider Control", MOTION_FX_KEND, sp[1]);
      if (ch.kc) addMotionControl(lyr, "ADBE Color Control", MOTION_FX_KCOLOR, c.karaColor);
    }
    if (ch.b) {
      if (addMotionControl(lyr, "ADBE Gaussian Blur 2", MOTION_FX_BLUR, null)) {
        try { setExpr(motionParade(lyr).property(MOTION_FX_BLUR).property(1), ex.b); } catch (e) {}
      }
    }

    if (ch.o) setExpr(motionTransform(lyr, "ADBE Opacity"), ex.o);
    if (ch.s) setExpr(motionTransform(lyr, "ADBE Scale"), ex.s);
    if (ch.r) setExpr(motionTransform(lyr, "ADBE Rotate Z"), ex.r);
    if (ch.p) {
      var pos = motionTransform(lyr, "ADBE Position"), sepd = false;
      try { sepd = pos.dimensionsSeparated; } catch (e) {}
      if (sepd) {
        setExpr(motionTransform(lyr, "ADBE Position_0"), ex.px);
        setExpr(motionTransform(lyr, "ADBE Position_1"), ex.py);
      } else setExpr(pos, ex.p);
    }
    if (isTextLayer(lyr)) {
      if (ch.tw) addMotionTextAnimator(lyr, "AEW Typewriter", "ADBE Text Opacity", 0, ex.tw, null);
      if (ch.kc) addMotionTextAnimator(lyr, "AEW Kara color", "ADBE Text Fill Color", c.karaColor, ex.kc,
        "var c=effect(\"" + MOTION_FX_KCOLOR + "\")(1).value;value.length>3?[c[0],c[1],c[2],c[3]]:[c[0],c[1],c[2]];");
    }
    return "applied";
  };

  var buildMotionExpressionSet = function (c) {
    var out = {}, chans = ["o", "s", "p", "px", "py", "r", "b", "tw", "kc"];
    for (var i = 0; i < chans.length; i++) out[chans[i]] = buildMotionExpression(c, chans[i]);
    return out;
  };

  var layerPosAt = function (lyr) {
    try {
      var v = lyr.property("ADBE Transform Group").property("ADBE Position").valueAtTime(lyr.inPoint, true);
      return [v[0], v[1]];
    } catch (e) { return [0, 0]; }
  };

  // Aplica em um lote, com escalonamento automatico. Devolve contagem.
  var applyMotionToLayers = function (layers, combo, fd) {
    var c = normalizeMotionCombo(combo);
    var res = { applied: 0, updated: 0, removed: 0, failed: 0 };
    if (!layers || layers.length === 0) return res;
    var items = [], i;
    for (i = 0; i < layers.length; i++) {
      var pos = layerPosAt(layers[i]), ip = 0;
      try { ip = layers[i].inPoint; } catch (e) {}
      items.push({ inPoint: ip, x: pos[0], y: pos[1] });
    }
    var delays = computeMotionDelays(items, c.stagger, fd, isRtlMode);
    // Uma expressao por FORMATO de combo (com enfase da voz, palavras do
    // mesmo lote podem ter entradas diferentes).
    var cache = {};
    res.emphasized = 0;
    for (i = 0; i < layers.length; i++) {
      try {
        var ci = c;
        if (c.voice) {
          var forca = voiceStrengthOf(readWordMeta(layers[i]));
          ci = comboForVoice(c, forca);
          if (forca >= VOICE_SWAP_AT) res.emphasized++;
        }
        var key = motionShapeKey(ci);
        if (!cache[key] && !motionComboIsEmpty(ci)) cache[key] = buildMotionExpressionSet(ci);
        var r = applyMotionToLayer(layers[i], ci, { delay: delays[i], exprs: cache[key] || null });
        res[r] = (res[r] || 0) + 1;
      } catch (e2) { res.failed++; }
    }
    return res;
  };

  // Depois de uma correcao (revisao, troca de palavra), as camadas do bloco
  // podem ter mudado: copias novas herdam o combo da doadora, mas o tempo de
  // fala e o escalonamento ficaram velhos. Reaplica o combo que o bloco ja
  // usava em todas as camadas dele. Bloco sem animacao: nada acontece.
  var refreshGroupMotion = function (arr, fd) {
    var layers = [], combo = null, i;
    for (i = 0; i < arr.length; i++) {
      if (!arr[i] || !arr[i].layer) continue;
      layers.push(arr[i].layer);
      if (!combo) combo = readMotionFromLayer(arr[i].layer);
    }
    if (!combo || layers.length === 0) return null;
    return applyMotionToLayers(layers, combo, fd);
  };

  // Combo atual guardado nas configuracoes (JSON).
  var loadMotionCombo = function () {
    var raw = getSetting(MOTION_COMBO_KEY), c = null;
    if (raw) { try { c = JSON.parse(raw); } catch (e) { c = null; } }
    return normalizeMotionCombo(c);
  };
  var saveMotionCombo = function (c) {
    try { saveSetting(MOTION_COMBO_KEY, JSON.stringify(normalizeMotionCombo(c))); } catch (e) {}
  };

  var loadMotionUserCombos = function () {
    var store = loadConfigStore();
    return store.motionCombos || {};
  };
  var saveMotionUserCombos = function (all) {
    var store = loadConfigStore();
    store.motionCombos = all || {};
    return saveConfigStore();
  };

  var loadMotionFavs = function () {
    var raw = getSetting(MOTION_FAVS_KEY) || "", out = [], parts = String(raw).split(","), i;
    for (i = 0; i < parts.length; i++) if (parts[i] !== "") out.push(parts[i]);
    return out;
  };
  var toggleMotionFav = function (id) {
    var favs = loadMotionFavs(), at = arrayIndexOf(favs, id);
    if (at >= 0) favs.splice(at, 1); else favs.push(id);
    saveSetting(MOTION_FAVS_KEY, favs.join(","));
    return at < 0;
  };

  // Cartas que a grade mostra pra uma categoria (e filtro de busca).
  //   carta: { key, kind: "preset"|"combo"|"mine", name, slot?, preset?, combo? }
  var motionCardsFor = function (cat, query, favs, mine) {
    var cards = [], i, q = String(query || "").toLowerCase(), k;
    var pass = function (name) { return q === "" || String(name).toLowerCase().indexOf(q) >= 0; };
    var pushPreset = function (p) {
      if (pass(p.name) || pass(MOTION_SLOT_LABEL[p.slot])) cards.push({ key: p.id, kind: "preset", name: p.name, slot: p.slot, preset: p });
    };
    var pushCombo = function (cb) {
      if (pass(cb.name)) cards.push({ key: cb.id, kind: "combo", name: cb.name, combo: cb.combo });
    };
    if (q !== "") {
      for (i = 0; i < MOTION_COMBOS.length; i++) pushCombo(MOTION_COMBOS[i]);
      for (i = 0; i < MOTION_PRESETS.length; i++) pushPreset(MOTION_PRESETS[i]);
      return cards;
    }
    if (cat === "combos") { for (i = 0; i < MOTION_COMBOS.length; i++) pushCombo(MOTION_COMBOS[i]); return cards; }
    if (cat === "favs") {
      favs = favs || [];
      for (i = 0; i < MOTION_COMBOS.length; i++) if (arrayIndexOf(favs, MOTION_COMBOS[i].id) >= 0) pushCombo(MOTION_COMBOS[i]);
      for (i = 0; i < MOTION_PRESETS.length; i++) if (arrayIndexOf(favs, MOTION_PRESETS[i].id) >= 0) pushPreset(MOTION_PRESETS[i]);
      return cards;
    }
    if (cat === "mine") {
      var names = [];
      for (k in mine) if (mine.hasOwnProperty(k)) names.push(k);
      names.sort();
      for (i = 0; i < names.length; i++) cards.push({ key: "mine:" + names[i], kind: "mine", name: names[i], combo: mine[names[i]] });
      return cards;
    }
    for (i = 0; i < MOTION_PRESETS.length; i++) if (MOTION_PRESETS[i].slot === cat) pushPreset(MOTION_PRESETS[i]);
    return cards;
  };

  // Quais camadas recebem a animacao.
  //   "sel"  camadas selecionadas na comp aberta (qualquer camada, nao so legenda)
  //   "all"  todas as legendas da comp (ou da pre-comp de legenda dentro dela)
  //   "hl"   so as palavras destacadas (palavras-chave)
  var collectMotionTargets = function (mode) {
    var comp = app.project.activeItem;
    if (!(comp instanceof CompItem)) return { comp: null, layers: [], erro: "Abra uma composicao primeiro." };
    var out = [], i;
    if (mode === "sel") {
      var sel = comp.selectedLayers || [];
      for (i = 0; i < sel.length; i++) if (!isBoxLayer(sel[i])) out.push(sel[i]);
      return { comp: comp, layers: out, erro: out.length ? "" : "Selecione uma ou mais camadas na timeline." };
    }
    var sc = resolveSubtitleComp(comp) || comp;
    if (mode === "cti") {
      var cand = [], info = [];
      for (i = 1; i <= sc.numLayers; i++) {
        var lc = sc.layer(i);
        if (!isSubtitleLayer(lc)) continue;
        cand.push(lc); info.push({ inPoint: lc.inPoint, outPoint: lc.outPoint, meta: readWordMeta(lc) });
      }
      var idxs = phraseIndicesAt(info, ctiInSubtitleComp(comp, sc));
      for (i = 0; i < idxs.length; i++) out.push(cand[idxs[i]]);
      return { comp: sc, layers: out, erro: out.length ? "" : "Nenhuma legenda no tempo da agulha. Posicione a agulha sobre uma frase." };
    }
    for (i = 1; i <= sc.numLayers; i++) {
      var l = sc.layer(i);
      if (!isSubtitleLayer(l)) continue;
      if (mode === "hl") { var m = readWordMeta(l); if (!m || !m.hl) continue; }
      out.push(l);
    }
    var vazio = mode === "hl" ? "Nenhuma palavra destacada nesta comp." : "Nenhuma legenda do AeWhisper nesta comp.";
    return { comp: sc, layers: out, erro: out.length ? "" : vazio };
  };

  var describeMotionCombo = function (c) {
    var parts = [], i;
    for (i = 0; i < MOTION_SLOTS.length; i++) {
      var p = findMotionPreset(c[MOTION_SLOTS[i]]);
      if (p) parts.push(MOTION_SLOT_LABEL[MOTION_SLOTS[i]] + ": " + p.name);
    }
    return parts.length ? parts.join("  ·  ") : "(nenhuma animacao escolhida)";
  };

  // ════════════════════════════════════════════════════════════════════════════
  // ENFASE DA VOZ (v6.1)
  //
  // O servidor ja mede a enfase de cada palavra pela prosodia (volume, pitch,
  // duracao) e a transcricao grava na meta da camada:
  //   em  intensidade 0..1      es  "bold" | "italic" | "bold_italic"
  //   hl  palavra-chave         im  marcada com *asterisco* na revisao
  // Com "Enfase da voz" ligada, a animacao passa a seguir isso: palavra dita
  // com mais forca anima mais forte, e as bem enfatizadas trocam a entrada por
  // outra mais marcante (Carimbo, por padrao).
  // ════════════════════════════════════════════════════════════════════════════
  var VOICE_SWAP_AT = 0.5;   // a partir dessa forca a entrada e trocada

  var voiceStrengthOf = function (meta) {
    if (!meta) return 0;
    var v = 0;
    if (typeof meta.em === "number") v = Math.max(v, Math.min(1, meta.em));
    if (meta.es) v = Math.max(v, meta.es === "bold_italic" ? 0.85 : 0.7);
    if (meta.im) v = Math.max(v, 1);
    if (meta.hl) v = Math.max(v, 0.6);
    return v;
  };

  // Combo efetivo de UMA palavra, dado o combo base e a forca da voz.
  var comboForVoice = function (base, strength) {
    var c = normalizeMotionCombo(base);
    if (!c.voice || !(strength > 0)) return c;
    c.amount = Math.round(c.amount * (1 + (c.voiceBoost / 100) * strength));
    if (c.amount > 300) c.amount = 300;
    if (strength >= VOICE_SWAP_AT && c.voiceIn) {
      var p = findMotionPreset(c.voiceIn);
      if (p && p.slot === "in") { c["in"] = p.id; c.durIn = p.dur; }
    }
    return c;
  };

  var motionShapeKey = function (c) {
    return (c["in"] || "-") + "|" + (c.loop || "-") + "|" + (c.kara || "-") + "|" + (c.out || "-");
  };

  // ════════════════════════════════════════════════════════════════════════════
  // CAIXA ATRAS DA PALAVRA
  //
  // Uma camada de forma por palavra, logo abaixo dela e PARENTEADA a ela: herda
  // posicao, escala e rotacao da animacao sem precisar de nada. O retangulo le
  // o tamanho real do texto (sourceRectAtTime) a cada quadro, entao acompanha
  // qualquer palavra, fonte ou correcao. A opacidade segue a da palavra e some
  // fora do tempo dela (parentear nao esconde o filho sozinho).
  // ════════════════════════════════════════════════════════════════════════════
  var BOX_PREFIX = "AEW Box";
  var BOX_TAG = "// AEW-BOX";
  var defaultBoxStyle = function () {
    return { color: [1, 0.85, 0.1], pad: 22, round: 30, opacity: 100, target: "all" };
  };
  var normalizeBoxStyle = function (b) {
    var d = defaultBoxStyle();
    if (!b || typeof b !== "object") return d;
    var num = function (v, def, lo, hi) { var n = parseFloat(v); if (isNaN(n)) n = def; return Math.max(lo, Math.min(hi, n)); };
    if (b.color && b.color.length >= 3) d.color = [num(b.color[0], 1, 0, 1), num(b.color[1], 0.85, 0, 1), num(b.color[2], 0.1, 0, 1)];
    d.pad = num(b.pad, 22, 0, 200);
    d.round = num(b.round, 30, 0, 50);
    d.opacity = num(b.opacity, 100, 0, 100);
    d.target = (b.target === "hl" || b.target === "sel" || b.target === "cti") ? b.target : "all";
    return d;
  };
  var loadBoxStyle = function () {
    var raw = getSetting(BOX_KEY), o = null;
    if (raw) { try { o = JSON.parse(raw); } catch (e) { o = null; } }
    return normalizeBoxStyle(o);
  };
  var saveBoxStyle = function (b) { try { saveSetting(BOX_KEY, JSON.stringify(normalizeBoxStyle(b))); } catch (e) {} };

  var boxNameFor = function (lyr) { var n = ""; try { n = lyr.name; } catch (e) {} return BOX_PREFIX + " · " + n; };
  var isBoxLayer = function (l) { try { return String(l.name).indexOf(BOX_PREFIX) === 0; } catch (e) { return false; } };

  var BOX_EXPR = {
    size:  BOX_TAG + "\nvar r=thisLayer.parent.sourceRectAtTime(time,false);var p=r.height*effect(\"AEW Box padding\")(1)/100;[r.width+2*p,r.height+2*p];",
    pos:   BOX_TAG + "\nvar r=thisLayer.parent.sourceRectAtTime(time,false);[r.left+r.width/2,r.top+r.height/2];",
    round: BOX_TAG + "\nvar r=thisLayer.parent.sourceRectAtTime(time,false);var p=r.height*effect(\"AEW Box padding\")(1)/100;(r.height+2*p)*effect(\"AEW Box roundness\")(1)/100;",
    fill:  BOX_TAG + "\neffect(\"AEW Box color\")(1);",
    op:    BOX_TAG + "\nvar P=thisLayer.parent;(time<P.inPoint||time>=P.outPoint)?0:P.transform.opacity*effect(\"AEW Box opacity\")(1)/100;",
    lpos:  BOX_TAG + "\n[0,0];"
  };

  var findBoxFor = function (lyr) {
    var comp = null, i;
    try { comp = lyr.containingComp; } catch (e) { return null; }
    if (!comp) return null;
    for (i = 1; i <= comp.numLayers; i++) {
      var l = comp.layer(i);
      if (!isBoxLayer(l)) continue;
      try { if (l.parent === lyr) return l; } catch (e2) {}
    }
    return null;
  };

  var readBoxStyleFrom = function (box) {
    var b = defaultBoxStyle();
    try {
      var fx = box.property("ADBE Effect Parade");
      var v = fx.property("AEW Box color").property(1).value; b.color = [v[0], v[1], v[2]];
      b.pad = fx.property("AEW Box padding").property(1).value;
      b.round = fx.property("AEW Box roundness").property(1).value;
      b.opacity = fx.property("AEW Box opacity").property(1).value;
    } catch (e) {}
    return normalizeBoxStyle(b);
  };

  var syncBoxTiming = function (box, lyr) {
    try { box.startTime = lyr.startTime; } catch (e) {}
    try { box.inPoint = lyr.inPoint; box.outPoint = lyr.outPoint; } catch (e2) {}
  };

  // Cria (ou atualiza) a caixa de uma palavra. Devolve "applied"|"updated"|null.
  var applyBoxToLayer = function (lyr, style) {
    var st = normalizeBoxStyle(style);
    var box = findBoxFor(lyr);
    var setCtrls = function (bx) {
      setMotionControl(bx, "AEW Box color", st.color);
      setMotionControl(bx, "AEW Box padding", st.pad);
      setMotionControl(bx, "AEW Box roundness", st.round);
      setMotionControl(bx, "AEW Box opacity", st.opacity);
    };
    if (box) { setCtrls(box); syncBoxTiming(box, lyr); return "updated"; }
    var comp = null;
    try { comp = lyr.containingComp; } catch (e) {}
    if (!comp) return null;
    try {
      box = comp.layers.addShape();
      box.name = boxNameFor(lyr);
      try { box.moveAfter(lyr); } catch (e1) {}
      syncBoxTiming(box, lyr);
      try { box.parent = lyr; } catch (e2) {}
      addMotionControl(box, "ADBE Color Control", "AEW Box color", st.color);
      addMotionControl(box, "ADBE Slider Control", "AEW Box padding", st.pad);
      addMotionControl(box, "ADBE Slider Control", "AEW Box roundness", st.round);
      addMotionControl(box, "ADBE Slider Control", "AEW Box opacity", st.opacity);
      var root = box.property("ADBE Root Vectors Group");
      root.addProperty("ADBE Vector Group");
      var vecs = function () { return box.property("ADBE Root Vectors Group").property(1).property("ADBE Vectors Group"); };
      vecs().addProperty("ADBE Vector Shape - Rect");
      vecs().addProperty("ADBE Vector Graphic - Fill");
      var rect = vecs().property(1), fill = vecs().property(2);
      setExpr(rect.property("ADBE Vector Rect Size"), BOX_EXPR.size);
      setExpr(rect.property("ADBE Vector Rect Position"), BOX_EXPR.pos);
      setExpr(rect.property("ADBE Vector Rect Roundness"), BOX_EXPR.round);
      setExpr(fill.property("ADBE Vector Fill Color"), BOX_EXPR.fill);
      var tr = box.property("ADBE Transform Group");
      try { tr.property("ADBE Anchor Point").setValue([0, 0]); } catch (e3) {}
      try { tr.property("ADBE Scale").setValue([100, 100]); } catch (e4) {}
      try { tr.property("ADBE Rotate Z").setValue(0); } catch (e5) {}
      setExpr(tr.property("ADBE Position"), BOX_EXPR.lpos);
      setExpr(tr.property("ADBE Opacity"), BOX_EXPR.op);
      return "applied";
    } catch (e6) {
      try { if (box) box.remove(); } catch (e7) {}
      return null;
    }
  };

  var removeBoxFromLayer = function (lyr) {
    var b = findBoxFor(lyr);
    if (!b) return false;
    try { b.remove(); return true; } catch (e) { return false; }
  };

  var applyBoxToLayers = function (layers, style) {
    var res = { applied: 0, updated: 0, failed: 0 };
    for (var i = 0; i < layers.length; i++) {
      if (isBoxLayer(layers[i])) continue;
      var r = applyBoxToLayer(layers[i], style);
      if (r) res[r]++; else res.failed++;
    }
    return res;
  };

  // Correcao de bloco: se o bloco tinha caixa, palavra nova ganha caixa com
  // o mesmo estilo, e todas acertam o tempo.
  var refreshGroupBoxes = function (arr) {
    var style = null, layers = [], i;
    for (i = 0; i < arr.length; i++) {
      if (!arr[i] || !arr[i].layer) continue;
      layers.push(arr[i].layer);
      if (!style) { var b = findBoxFor(arr[i].layer); if (b) style = readBoxStyleFrom(b); }
    }
    if (!style) return null;
    return applyBoxToLayers(layers, style);
  };

  // ════════════════════════════════════════════════════════════════════════════
  // ASSAR EM KEYFRAMES
  //
  // Expressao em milhares de camadas pesa no preview e no render. "Assar"
  // mede o valor de cada propriedade animada quadro a quadro, grava como
  // keyframes, e tira a expressao e os controles. O visual fica identico, mas
  // nao da mais pra ajustar pelo painel (por isso pergunta antes).
  // So keyframes que mudam alguma coisa sao gravados: trecho parado vira dois.
  // ════════════════════════════════════════════════════════════════════════════
  var sameVal = function (a, b) {
    if (typeof a === "number" || typeof b === "number") return Math.abs(a - b) < 1e-6;
    if (!a || !b || a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) >= 1e-6) return false;
    return true;
  };
  var compressKeys = function (times, vals) {
    var t = [], v = [], n = times.length;
    for (var i = 0; i < n; i++) {
      var keep = i === 0 || i === n - 1 || !sameVal(vals[i], vals[i - 1]) || !sameVal(vals[i], vals[i + 1]);
      if (keep) { t.push(times[i]); v.push(vals[i]); }
    }
    return { times: t, vals: v };
  };
  var bakeProperty = function (pr, t0, t1, fd) {
    if (!pr) return false;
    var times = [], vals = [], t;
    try {
      for (t = t0; t <= t1 + fd * 0.01; t += fd) { times.push(t); vals.push(pr.valueAtTime(t, false)); }
      var k = compressKeys(times, vals);
      pr.expression = "";
      while (pr.numKeys > 0) pr.removeKey(1);
      if (k.times.length === 1 || (k.times.length === 2 && sameVal(k.vals[0], k.vals[1]))) { pr.setValue(k.vals[0]); return true; }
      pr.setValuesAtTimes(k.times, k.vals);
      try {
        for (var i = 1; i <= pr.numKeys; i++) pr.setInterpolationTypeAtKey(i, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR);
      } catch (e2) {}
      return true;
    } catch (e) { return false; }
  };

  var bakeMotionOnLayer = function (lyr, fd) {
    if (!readMotionFromLayer(lyr)) return false;
    fd = fd > 0 ? fd : 1 / 30;
    var t0 = 0, t1 = 0, i;
    try { t0 = lyr.inPoint; t1 = lyr.outPoint - fd; } catch (e) { return false; }
    if (t1 < t0) t1 = t0;
    var mns = ["ADBE Opacity", "ADBE Scale", "ADBE Position", "ADBE Position_0", "ADBE Position_1", "ADBE Rotate Z"];
    for (i = 0; i < mns.length; i++) {
      var pr = motionTransform(lyr, mns[i]);
      if (isMotionExpr(pr)) bakeProperty(pr, t0, t1, fd);
    }
    var fx = motionParade(lyr);
    try {
      var bl = fx.property(MOTION_FX_BLUR);
      if (bl) { bakeProperty(bl.property(1), t0, t1, fd); bl.name = "Desfoque (AeWhisper)"; }
    } catch (e2) {}
    try {
      var an = lyr.property("ADBE Text Properties").property("ADBE Text Animators");
      for (i = 1; i <= an.numProperties; i++) {
        var a = an.property(i);
        if (String(a.name).indexOf(MOTION_FX_PREFIX) !== 0) continue;
        var props = a.property("ADBE Text Animator Properties");
        for (var j = 1; j <= props.numProperties; j++) {
          var pp = props.property(j);
          try {
            if (pp.expression && String(pp.expression).indexOf("AEW Kara color") >= 0) {
              var cv = pp.valueAtTime(t0, false); pp.expression = ""; pp.setValue(cv);
            }
          } catch (e3) {}
        }
        var sel = a.property("ADBE Text Selectors").property(1);
        bakeProperty(sel.property("ADBE Text Percent Start"), t0, t1, fd);
        a.name = String(a.name).replace(MOTION_FX_PREFIX, "") + " (AeWhisper)";
      }
    } catch (e4) {}
    // controles nao tem mais quem os leia
    if (fx) {
      for (i = fx.numProperties; i >= 1; i--) {
        try { if (fx.property(i).name.indexOf(MOTION_FX_PREFIX) === 0) fx.property(i).remove(); } catch (e5) {}
      }
    }
    return true;
  };

  var bakeMotionOnLayers = function (layers, fd) {
    var n = 0;
    for (var i = 0; i < layers.length; i++) { try { if (bakeMotionOnLayer(layers[i], fd)) n++; } catch (e) {} }
    return n;
  };

  // ════════════════════════════════════════════════════════════════════════════
  // EXPORTAR / IMPORTAR COMBOS (.json)
  // ════════════════════════════════════════════════════════════════════════════
  var COMBOS_FORMAT = "aewhisper-combos";
  var serializeMotionCombos = function (all) {
    var out = {}, k;
    for (k in all) if (all.hasOwnProperty(k)) out[k] = normalizeMotionCombo(all[k]);
    return JSON.stringify({ format: COMBOS_FORMAT, version: 1, combos: out }, null, 2);
  };
  // Junta o que veio do arquivo com o que ja existe. Nome repetido NAO
  // sobrescreve: ganha " (2)", " (3)"... Combo vazio/invalido e ignorado.
  var parseMotionCombosImport = function (text, existing) {
    var res = { merged: {}, added: [], renamed: [], skipped: 0, error: "" }, k, obj;
    existing = existing || {};
    for (k in existing) if (existing.hasOwnProperty(k)) res.merged[k] = existing[k];
    try { obj = JSON.parse(String(text)); } catch (e) { res.error = "O arquivo nao e um JSON valido."; return res; }
    if (!obj || typeof obj !== "object") { res.error = "Arquivo vazio."; return res; }
    var src = (obj.format === COMBOS_FORMAT && obj.combos) ? obj.combos : obj;
    if (obj.format && obj.format !== COMBOS_FORMAT) { res.error = "Esse arquivo nao e de combos do AeWhisper."; return res; }
    for (k in src) {
      if (!src.hasOwnProperty(k)) continue;
      var c = normalizeMotionCombo(src[k]);
      if (motionComboIsEmpty(c)) { res.skipped++; continue; }
      var nome = String(k).replace(/^\s+|\s+$/g, "") || "Combo";
      if (res.merged[nome]) {
        if (sameMotionShape(normalizeMotionCombo(res.merged[nome]), c)) { res.skipped++; continue; }
        var n = 2;
        while (res.merged[nome + " (" + n + ")"]) n++;
        res.renamed.push(nome + " → " + nome + " (" + n + ")");
        nome = nome + " (" + n + ")";
      }
      res.merged[nome] = c;
      res.added.push(nome);
    }
    return res;
  };

  // ════════════════════════════════════════════════════════════════════════════
  // FRASE SOB A AGULHA
  // Tempo da agulha na comp de legenda (a aberta pode ser a do video, com a
  // legenda numa pre-comp deslocada no tempo).
  // ════════════════════════════════════════════════════════════════════════════
  var ctiInSubtitleComp = function (comp, sc) {
    var t = 0;
    try { t = comp.time; } catch (e) {}
    if (sc === comp) return t;
    for (var i = 1; i <= comp.numLayers; i++) {
      try { var l = comp.layer(i); if (l.source === sc) return t - l.startTime; } catch (e2) {}
    }
    return t;
  };
  // layers: [{ inPoint, outPoint, meta }] -> indices da frase sob t.
  // Pega as palavras visiveis em t e completa com a frase inteira (meta.g).
  var phraseIndicesAt = function (items, t) {
    var grupos = {}, out = [], achou = false, i;
    for (i = 0; i < items.length; i++) {
      var it = items[i];
      if (it.inPoint <= t && t < it.outPoint) {
        achou = true;
        if (it.meta && typeof it.meta.g !== "undefined") grupos["g" + it.meta.g] = true;
        else out.push(i);
      }
    }
    if (!achou) return [];
    for (i = 0; i < items.length; i++) {
      var m = items[i].meta;
      if (m && typeof m.g !== "undefined" && grupos["g" + m.g] && arrayIndexOf(out, i) < 0) out.push(i);
    }
    out.sort(function (a, b) { return a - b; });
    return out;
  };

  // ════════════════════════════════════════════════════════════════════════════
  // ZONAS SEGURAS POR PLATAFORMA
  // Fracoes da tela ocupadas pela interface de cada app (perfil, descricao,
  // botoes do lado direito). Medidas aproximadas, em tela 9:16; mudam quando
  // os apps mudam o layout.
  // ════════════════════════════════════════════════════════════════════════════
  var PLATFORMS = [
    { id: "free",   name: "Livre (área segura %)" },
    { id: "tiktok", name: "TikTok",          top: 0.10, bottom: 0.20, left: 0.06, right: 0.15 },
    { id: "reels",  name: "Instagram Reels", top: 0.12, bottom: 0.22, left: 0.06, right: 0.13 },
    { id: "shorts", name: "YouTube Shorts",  top: 0.12, bottom: 0.19, left: 0.06, right: 0.14 },
    { id: "yt169",  name: "YouTube 16:9",    top: 0.06, bottom: 0.12, left: 0.05, right: 0.05 }
  ];
  var findPlatform = function (id) {
    for (var i = 0; i < PLATFORMS.length; i++) if (PLATFORMS[i].id === id) return PLATFORMS[i];
    return PLATFORMS[0];
  };
  // Retangulo seguro em pixels. "free" = o comportamento de sempre (margem
  // simetrica pela % de area segura).
  var safeRectFor = function (w, h, platformId, frac) {
    var p = findPlatform(platformId);
    if (p.id === "free") {
      var f = (frac > 0 && frac <= 1) ? frac : DEFAULT_SAFE_AREA_PERCENT / 100;
      var mx = (w * (1 - f)) / 2, my = (h * (1 - f)) / 2;
      return { left: mx, right: w - mx, top: my, bottom: h - my };
    }
    return { left: w * p.left, right: w * (1 - p.right), top: h * p.top, bottom: h * (1 - p.bottom) };
  };

  // ── BUILD UI ──────────────────────────────────────────────────────────────────
  // ════════════════════════════════════════════════════════════════════════════
  // PRESETS POR CLIENTE
  //
  // Cada preset guarda um conjunto nomeado de configuracoes (o nome costuma
  // ser o do cliente). Guardado num JSON unico ao lado do glossario, e nao nas
  // settings do AE, por dois motivos: da pra versionar/levar pra outra
  // maquina, e o formato de lista nomeada nao cabe bem no par chave/valor das
  // settings.
  //
  // A CHAVE DA API NAO ENTRA (escolha do usuario): e sua credencial, nao uma
  // preferencia do cliente, e vazaria junto se voce mandasse o arquivo de
  // presets pra alguem.
  // ════════════════════════════════════════════════════════════════════════════
  var colorFieldAdapter = function (ctrl, fallback) {
    if (!ctrl || !ctrl.get) return null;
    var rgb = ctrl.get() || fallback;
    return {
      text: rgb[0] + "," + rgb[1] + "," + rgb[2],
      setValue: function (v) { ctrl.set(parseRgbSetting(String(v), fallback)); }
    };
  };

  // Ajuste guardado como JSON nas configuracoes (combo, caixa). Sem valor
  // salvo, o campo nao entra no preset (devolve null).
  var jsonSettingAdapter = function (key) {
    var v = getSetting(key);
    if (!v) return null;
    return {
      text: String(v),
      setValue: function (nv) {
        saveSetting(key, String(nv));
        try { if ($.global.aeWhisperMotionChanged) $.global.aeWhisperMotionChanged(); } catch (e) {}
      }
    };
  };
  var platformFieldAdapter = function () {
    return {
      text: getPlatform(),
      setValue: function (id) {
        var p = findPlatform(String(id));
        saveSetting(PLATFORM_KEY, p.id);
        if (platformDropdown) {
          for (var i = 0; i < PLATFORMS.length; i++) if (PLATFORMS[i].id === p.id) { platformDropdown.selection = i; break; }
        }
      }
    };
  };

  var PRESET_FIELDS = [
    // [chave do preset, chave da setting, controle na UI]
    ["font",          FONT_KEY,         function () { return fontNameInput; }],
    ["fontSize",      FONT_SIZE_KEY,    function () { return fontSizeInput; }],
    ["strokeWidth",   STROKE_W_KEY,     function () { return strokeWidthInput; }],
    ["maxWords",      MAX_WORDS_KEY,    function () { return maxWordsInput; }],
    ["maxLines",      MAX_LINES_KEY,    function () { return maxLinesInput; }],
    ["safeArea",      SAFE_AREA_KEY,    function () { return safeAreaInput; }],
    ["wordGap",       WORD_GAP_KEY,     function () { return wordGapInput; }],
    ["lineGap",       LINE_GAP_KEY,     function () { return lineGapInput; }],
    ["minGap",        MIN_GAP_KEY,      function () { return minGapInput; }],
    ["leadFrames",    LEAD_FRAMES_KEY,  function () { return leadFramesInput; }],
    ["minWordDur",    MIN_WORD_DUR_KEY, function () { return minWordDurInput; }],
    ["maxGapClose",   MAX_GAP_KEY,      function () { return maxGapInput; }],
    ["highlightOn",   HIGHLIGHT_ON_KEY, function () { return highlightCheckbox; }],
    ["zoomIn",        null,             function () { return zoomInInput; }],
    ["zoomOut",       null,             function () { return zoomOutInput; }],
    ["language",      null,             function () { return languageInput; }],
    ["pipelineAhead", null,             function () { return pipelineAheadInput; }],
    // Cores: o controle de cor nao e um edittext, entao entra por um
    // adaptador com a mesma cara (.text pra ler, .setValue pra escrever).
    ["fillColor",     FILL_COLOR_KEY,   function () { return colorFieldAdapter(fillColorControl, DEFAULT_TEXT_FILL_COLOR); }],
    ["strokeColor",   STROKE_COLOR_KEY, function () { return colorFieldAdapter(strokeColorControl, DEFAULT_TEXT_STROKE_COLOR); }],
    ["highlightColor", HIGHLIGHT_COL_KEY, function () { return colorFieldAdapter(highlightColorControl, DEFAULT_HIGHLIGHT_COLOR); }],
    // v6.1: o cliente leva tambem o visual animado e a plataforma.
    ["platform",      PLATFORM_KEY,     function () { return platformFieldAdapter(); }],
    ["motionCombo",   MOTION_COMBO_KEY, function () { return jsonSettingAdapter(MOTION_COMBO_KEY); }],
    ["boxStyle",      BOX_KEY,          function () { return jsonSettingAdapter(BOX_KEY); }]
  ];

  // Presets agora vivem DENTRO do config.json, na pasta durável -- nao mais
  // num arquivo solto no %TEMP%, que o sistema podia esvaziar a qualquer hora.
  var loadPresets = function () {
    var store = loadConfigStore();
    return store.presets || {};
  };

  var savePresets = function (all) {
    var store = loadConfigStore();
    store.presets = all || {};
    return saveConfigStore();
  };

  // Le o estado atual da UI no formato do preset. Pura o suficiente pra ser
  // testada: recebe um leitor de campo, em vez de tocar na UI direto.
  var collectPresetValues = function (readField) {
    var out = {};
    for (var i = 0; i < PRESET_FIELDS.length; i++) {
      var key = PRESET_FIELDS[i][0];
      var v = readField(key);
      if (v !== null && typeof v !== "undefined") out[key] = String(v);
    }
    return out;
  };

  // Um checkbox guarda o estado em .value; o .text dele e o ROTULO. Ler .text
  // de um checkbox salvaria a legenda inteira no preset em vez de true/false,
  // entao o tipo do controle precisa ser respeitado nos dois sentidos.
  var isCheckboxCtrl = function (ctrl) {
    try { return typeof ctrl.value === "boolean"; } catch (e) { return false; }
  };

  var currentPresetValues = function () {
    return collectPresetValues(function (key) {
      for (var i = 0; i < PRESET_FIELDS.length; i++) {
        if (PRESET_FIELDS[i][0] !== key) continue;
        var ctrl = PRESET_FIELDS[i][2]();
        if (!ctrl) return null;
        try { return isCheckboxCtrl(ctrl) ? (ctrl.value ? "true" : "false") : ctrl.text; }
        catch (e) { return null; }
      }
      return null;
    });
  };

  var applyPresetValues = function (preset) {
    if (!preset) return 0;
    var applied = 0;
    for (var i = 0; i < PRESET_FIELDS.length; i++) {
      var key = PRESET_FIELDS[i][0], settingKey = PRESET_FIELDS[i][1], ctrl = PRESET_FIELDS[i][2]();
      if (!ctrl || typeof preset[key] === "undefined") continue;
      try {
        // setValue existe nos campos que viraram slider (move o slider junto);
        // checkbox usa .value; os demais sao edittext comum (.text).
        if (isCheckboxCtrl(ctrl)) ctrl.value = (String(preset[key]) === "true");
        else if (typeof ctrl.setValue === "function") ctrl.setValue(preset[key]);
        else ctrl.text = String(preset[key]);
        if (settingKey) saveSetting(settingKey, preset[key]);
        applied++;
      } catch (e) {}
    }
    return applied;
  };

  // ── SLIDER COM VALOR ────────────────────────────────────────────────────────
  // O ScriptUI so tem slider continuo; este helper junta rotulo + slider +
  // leitura numerica editavel, arredonda pro passo pedido e persiste sozinho.
  //
  // Devolve o PROPRIO edittext (nao um wrapper com getters): todos os getters
  // existentes (getMaxWords, getSafeAreaFraction, getLeadFrames...) leem
  // '.text' do controle, entao devolver o controle real mantem tudo isso
  // funcionando sem mudanca. Um metodo extra .setValue(v) e anexado nele pra
  // os presets conseguirem mover o slider junto com o texto.
  // (Getter/setter de object literal e ES5 — o ExtendScript do AE e ES3,
  // entao um wrapper com 'get text()' quebraria dentro do After Effects
  // mesmo passando no Node.)
  var addSlider = function (parent, label, settingKey, minV, maxV, defVal, decimals, help) {
    var row = parent.add("group");
    row.alignment = ["fill", "top"];
    var lab = row.add("statictext", undefined, label);
    lab.preferredSize = [150, 20];
    var saved = parseFloat(getSetting(settingKey));
    var initial = isNaN(saved) ? defVal : saved;
    if (initial < minV) initial = minV;
    if (initial > maxV) initial = maxV;

    var sld = row.add("slider", undefined, initial, minV, maxV);
    sld.preferredSize = [130, 18];
    var box = row.add("edittext", undefined, String(initial));
    box.characters = 5;
    if (help) { lab.helpTip = help; sld.helpTip = help; box.helpTip = help; }

    var round = function (v) {
      var f = Math.pow(10, decimals || 0);
      return Math.round(v * f) / f;
    };
    var commit = function (v, persist) {
      if (isNaN(v)) v = defVal;
      if (v < minV) v = minV;
      if (v > maxV) v = maxV;
      v = round(v);
      try { sld.value = v; } catch (e) {}
      box.text = String(v);
      if (persist !== false) saveSetting(settingKey, v);
    };
    // onChanging da feedback continuo enquanto arrasta; onChange e quem grava.
    sld.onChanging = function () { box.text = String(round(sld.value)); };
    sld.onChange   = function () { commit(sld.value, true); };
    box.onChange   = function () { commit(parseFloat(box.text), true); };

    box.setValue = function (v, persist) { commit(parseFloat(v), persist); };
    return box;
  };

  // ════════════════════════════════════════════════════════════════════════════
  // UI v6 — painel quadrado, duas abas (Transcricao | Animacao)
  //
  // Visual inspirado em navegadores de presets de motion (barra de abas no
  // topo, coluna de categorias a esquerda, conteudo a direita, barra de acoes
  // embaixo). Tudo e ScriptUI puro: os elementos "desenhados" (abas, itens da
  // coluna, cartas da grade, botao principal) sao botoes com onDraw proprio.
  //
  // Regra que nao muda: a aba Transcricao NAO tem nada de animacao. Ela so
  // cria as camadas do jeito configurado. Animar e na outra aba, depois, nas
  // camadas que voce escolher.
  // ════════════════════════════════════════════════════════════════════════════
  var UI_C = {
    bg:      [0.118, 0.118, 0.122, 1],
    side:    [0.094, 0.094, 0.098, 1],
    panel:   [0.145, 0.145, 0.150, 1],
    row:     [0.205, 0.205, 0.215, 1],
    card:    [0.035, 0.035, 0.040, 1],
    strip:   [0.165, 0.165, 0.172, 1],
    line:    [0.24, 0.24, 0.25, 1],
    accent:  [0.247, 0.486, 0.965, 1],
    accentD: [0.20, 0.40, 0.82, 1],
    text:    [0.88, 0.88, 0.89, 1],
    muted:   [0.56, 0.56, 0.58, 1],
    dim:     [0.36, 0.36, 0.38, 1],
    gold:    [1.0, 0.80, 0.25, 1],
    hl:      [1.0, 0.85, 0.10, 1]
  };
  var UI_W = 640, UI_H = 640, UI_SIDE_W = 168, LABEL_W = 140;

  var uiFont = function (style, size) {
    try { return ScriptUI.newFont("Arial", style || "REGULAR", size || 12); } catch (e) { return null; }
  };
  var setBg = function (el, rgba) {
    try { el.graphics.backgroundColor = el.graphics.newBrush(el.graphics.BrushType.SOLID_COLOR, rgba); } catch (e) {}
  };
  var setFg = function (el, rgba) {
    try { el.graphics.foregroundColor = el.graphics.newPen(el.graphics.PenType.SOLID_COLOR, rgba, 1); } catch (e) {}
  };
  var repaint = function (el) { try { el.notify("onDraw"); } catch (e) {} };
  var relayout = function () {
    try { if (win) { win.layout.layout(true); if ($.global.aeWhisperInvalidateScroll) $.global.aeWhisperInvalidateScroll(); win.update(); } } catch (e) {}
  };
  // Mistura duas cores: o ScriptUI no Windows ignora alfa no texto, entao
  // "transparencia" se faz misturando com o fundo.
  var mix = function (a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, 1];
  };

  var fillRect = function (g, x, y, w, h, rgba) {
    try { g.newPath(); g.rectPath(x, y, w, h); g.fillPath(g.newBrush(g.BrushType.SOLID_COLOR, rgba)); } catch (e) {}
  };
  var strokeRect = function (g, x, y, w, h, rgba, lw) {
    try { g.newPath(); g.rectPath(x, y, w, h); g.strokePath(g.newPen(g.PenType.SOLID_COLOR, rgba, lw || 1)); } catch (e) {}
  };
  var fillPill = function (g, x, y, w, h, rgba) {
    try {
      var r = h / 2;
      g.newPath();
      g.ellipsePath(x, y, h, h);
      g.rectPath(x + r, y, Math.max(0, w - h), h);
      g.ellipsePath(x + w - h, y, h, h);
      g.fillPath(g.newBrush(g.BrushType.SOLID_COLOR, rgba));
    } catch (e) {}
  };
  var drawText = function (g, txt, rgba, x, y, font) {
    try { g.drawString(txt, g.newPen(g.PenType.SOLID_COLOR, rgba, 1), x, y, font); } catch (e) {}
  };
  var measure = function (g, txt, font) {
    try { var m = g.measureString(txt, font); return [m[0], m[1]]; } catch (e) { return [txt.length * 7, 14]; }
  };
  var drawTextCentered = function (g, txt, rgba, cx, cy, font) {
    var m = measure(g, txt, font);
    drawText(g, txt, rgba, cx - m[0] / 2, cy - m[1] / 2, font);
  };

  // Botao desenhado: "primary" (pilula azul, como o CTA da referencia),
  // "ghost" (contorno discreto) ou "tab" (texto + sublinhado quando ativo).
  var drawnButton = function (parent, text, w, h, kind) {
    var b = parent.add("button", undefined, text);
    b.preferredSize = [w, h];
    b.aewKind = kind || "ghost";
    b.aewActive = false;
    b.onDraw = function () {
      var g = this.graphics, W = this.size[0], H = this.size[1], k = this.aewKind;
      var en = this.enabled !== false;
      if (k === "primary") {
        fillPill(g, 0, 0, W, H, en ? UI_C.accent : UI_C.dim);
        drawTextCentered(g, this.text, [1, 1, 1, 1], W / 2, H / 2, uiFont("BOLD", 12));
      } else if (k === "tab") {
        var f = uiFont(this.aewActive ? "BOLD" : "REGULAR", 13);
        drawTextCentered(g, this.text, this.aewActive ? UI_C.text : UI_C.muted, W / 2, H / 2 - 1, f);
        if (this.aewActive) fillRect(g, 6, H - 2, W - 12, 2, UI_C.text);
      } else if (k === "chip") {
        var on = !!this.aewActive;
        fillPill(g, 0, 0, W, H, on ? UI_C.row : UI_C.panel);
        if (on) fillRect(g, H / 2, H - 2, W - H, 2, UI_C.accent);
        drawTextCentered(g, this.text, on ? UI_C.text : UI_C.dim, W / 2, H / 2, uiFont("REGULAR", 11));
      } else {
        strokeRect(g, 0.5, 0.5, W - 1, H - 1, UI_C.line, 1);
        drawTextCentered(g, this.text, en ? UI_C.text : UI_C.dim, W / 2, H / 2, uiFont("REGULAR", 11));
      }
    };
    return b;
  };

  // ── COLUNA LATERAL (lista de categorias/secoes) ──────────────────────────
  // items: [{ id, label } | { header: "TITULO" }]. onPick(id).
  var buildSideNav = function (parent, items, startId, onPick) {
    var col = parent.add("group");
    col.orientation = "column"; col.alignChildren = ["fill", "top"]; col.alignment = ["left", "fill"];
    col.spacing = 1; col.margins = [0, 6, 0, 6];
    col.preferredSize = [UI_SIDE_W, -1];
    setBg(col, UI_C.side);
    var rows = [], api = { current: startId, rows: rows };
    var pick = function (id, silent) {
      api.current = id;
      for (var r = 0; r < rows.length; r++) { rows[r].aewActive = rows[r].aewId === id; repaint(rows[r]); }
      if (!silent && onPick) onPick(id);
    };
    api.pick = pick;
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (it.header) {
        var hd = col.add("statictext", undefined, "▾  " + it.header);
        hd.preferredSize = [UI_SIDE_W, 20];
        setFg(hd, UI_C.muted);
        continue;
      }
      var row = col.add("button", undefined, it.label);
      row.preferredSize = [UI_SIDE_W, 24];
      row.aewId = it.id;
      row.aewActive = it.id === startId;
      row.onDraw = function () {
        var g = this.graphics, W = this.size[0], H = this.size[1];
        if (this.aewActive) { fillRect(g, 0, 0, W, H, UI_C.row); fillRect(g, 0, 0, 3, H, UI_C.accent); }
        // icone de pasta, como na referencia
        var fc = this.aewActive ? UI_C.text : UI_C.muted;
        fillRect(g, 14, 8, 5, 2, fc);
        fillRect(g, 14, 9, 12, 8, fc);
        drawText(g, this.text, this.aewActive ? UI_C.text : mix(UI_C.side, UI_C.text, 0.8), 34, (H - 14) / 2, uiFont("REGULAR", 12));
      };
      row.onClick = function () { pick(this.aewId); };
      rows.push(row);
    }
    return api;
  };

  // ── ROLAGEM (generalizada: um rolador por secao) ─────────────────────────
  // O ScriptUI nao tem container rolavel. Um grupo com altura limitada recorta
  // os filhos, e da pra deslocar o filho mudando .location.y. A barra so
  // aparece quando o conteudo nao cabe.
  var scrollers = [];
  var makeScroller = function (parent) {
    var host = parent.add("group");
    host.orientation = "row"; host.alignChildren = ["fill", "fill"]; host.alignment = ["fill", "fill"];
    host.spacing = 0; host.margins = 0;
    var viewport = host.add("group");
    viewport.orientation = "column"; viewport.alignChildren = ["fill", "top"]; viewport.alignment = ["fill", "fill"];
    viewport.spacing = 0; viewport.margins = 0;
    var content = viewport.add("group");
    content.orientation = "column"; content.alignChildren = ["fill", "top"];
    content.spacing = 6; content.margins = [12, 10, 12, 10];
    var bar = host.add("scrollbar");
    bar.preferredSize = [14, -1]; bar.alignment = ["right", "fill"];
    bar.minvalue = 0; bar.maxvalue = 0; bar.value = 0; bar.visible = false;
    var st = { host: host, viewport: viewport, content: content, bar: bar, baseY: 0, natural: 0 };
    bar.onChanging = bar.onChange = function () {
      try { st.content.location.y = st.baseY - Math.round(this.value); } catch (e) {}
    };
    scrollers.push(st);
    return st;
  };
  var syncScroller = function (st) {
    if (!st || !st.content || !st.viewport || !st.bar) return;
    try {
      if (!st.natural) { st.natural = st.content.size.height; st.baseY = st.content.location.y; }
      var over = st.natural - st.viewport.size.height;
      if (over > 2) {
        st.bar.visible = true; st.bar.minvalue = 0; st.bar.maxvalue = over;
        if (st.bar.value > over) st.bar.value = over;
        st.content.location.y = st.baseY - Math.round(st.bar.value);
      } else {
        st.bar.visible = false; st.bar.value = 0; st.content.location.y = st.baseY;
      }
    } catch (e) {}
  };
  var syncScroll = function () { for (var i = 0; i < scrollers.length; i++) syncScroller(scrollers[i]); };
  $.global.aeWhisperInvalidateScroll = function () {
    for (var i = 0; i < scrollers.length; i++) scrollers[i].natural = 0;
    syncScroll();
  };

  var sectionHeader = function (parent, title) {
    var pad = parent.add("group"); pad.preferredSize = [-1, 4];
    var h = parent.add("statictext", undefined, String(title).toUpperCase());
    setFg(h, UI_C.muted);
    return h;
  };
  var sectionTitle = function (parent, title, sub) {
    var t = parent.add("statictext", undefined, title);
    try { t.graphics.font = uiFont("BOLD", 15); } catch (e) {}
    setFg(t, UI_C.text);
    if (sub) {
      var s = parent.add("statictext", undefined, sub, { multiline: true });
      s.preferredSize = [-1, 30];
      setFg(s, UI_C.muted);
    }
    var ln = parent.add("panel"); ln.preferredSize = [-1, 1];
    return t;
  };
  var hint = function (parent, txt, h) {
    var s = parent.add("statictext", undefined, txt, { multiline: true });
    s.preferredSize = [-1, h || 28];
    setFg(s, UI_C.muted);
    return s;
  };
  var labeledRow = function (parent, label) {
    var r = parent.add("group"); r.orientation = "row"; r.alignChildren = ["left", "center"];
    r.add("statictext", undefined, label).preferredSize = [LABEL_W, 20];
    return r;
  };

  var makeDisclosure = function (parent, title, startOpen) {
    var wrap = parent.add("group"); wrap.orientation = "column"; wrap.alignChildren = ["fill", "top"]; wrap.spacing = 2;
    var toggle = wrap.add("button", undefined, (startOpen ? "▾ " : "▸ ") + title);
    setFg(toggle, UI_C.muted);
    var body = wrap.add("group"); body.orientation = "column"; body.alignChildren = ["fill", "top"]; body.spacing = 6;
    body.visible = !!startOpen;
    toggle.onClick = function () {
      body.visible = !body.visible;
      toggle.text = (body.visible ? "▾ " : "▸ ") + title;
      relayout();
    };
    return body;
  };

  // ── ARTE DAS CARTAS ──────────────────────────────────────────────────────
  // Sem video no ScriptUI, a carta mostra o MOVIMENTO como rastro: copias
  // esmaecidas do texto ao longo do caminho, terminando no texto cheio.
  var drawMotionArt = function (g, p, W, H, sel) {
    var cx = W / 2, cy = H / 2 - 2, base = UI_C.card, i;
    var word = "TEXTO", size = 20, U = 16;      // U: "altura do texto" em px
    if (!p) return;
    var ghost = function (dx, dy, sc, alpha, col) {
      var f = uiFont("BOLD", Math.max(6, Math.round(size * sc)));
      drawTextCentered(g, word, mix(base, col || UI_C.text, alpha), cx + dx, cy + dy, f);
    };
    if (p.slot === "in" || p.slot === "out") {
      var st = p.slot === "in" ? p.from : p.to;
      if (p.text === "typewriter") {
        var f0 = uiFont("BOLD", size), m = measure(g, word, f0);
        drawText(g, "TEX", UI_C.text, cx - m[0] / 2, cy - m[1] / 2, f0);
        var m3 = measure(g, "TEX", f0);
        fillRect(g, cx - m[0] / 2 + m3[0] + 2, cy - m[1] / 2 + 2, 2, m[1] - 4, UI_C.accent);
        return;
      }
      var steps = 3;
      for (i = steps; i >= 1; i--) {
        var k = i / (steps + 1);
        var dx = (st.x || 0) * U * 1.6 * k, dy = (st.y || 0) * U * 1.6 * k;
        var sc = typeof st.s === "number" ? 1 + (st.s - 1) * k : 1;
        var al = 0.07 + 0.09 * (steps - i);
        if (typeof st.b === "number") { ghost(dx - 2 * k, dy, sc, al * 0.8); ghost(dx + 2 * k, dy, sc, al * 0.8); }
        else ghost(dx, dy, sc, al);
      }
      ghost(0, 0, 1, p.slot === "out" ? 0.55 : 1);
      if (typeof st.r === "number") drawText(g, "↻", UI_C.accent, W - 22, 6, uiFont("BOLD", 13));
      return;
    }
    if (p.slot === "loop") {
      var a = p.amp || {};
      if (typeof a.s === "number") { ghost(0, 0, 1.18, 0.18); ghost(0, 0, 1.08, 0.35); }
      if (typeof a.y === "number") { ghost(0, -6, 1, 0.2); ghost(0, 6, 1, 0.2); }
      if (typeof a.x === "number") { ghost(-4, 0, 1, 0.25); ghost(4, 0, 1, 0.25); }
      if (typeof a.r === "number" && typeof a.x !== "number") { drawText(g, "↺", UI_C.accent, 10, 6, uiFont("BOLD", 13)); drawText(g, "↻", UI_C.accent, W - 22, 6, uiFont("BOLD", 13)); }
      ghost(0, 0, 1, typeof a.o === "number" ? 0.6 : 1);
      return;
    }
    if (p.slot === "kara") {
      var fs = uiFont("BOLD", 15), w1 = measure(g, "fala ", fs)[0], w2 = measure(g, "com ", fs)[0], w3 = measure(g, "ritmo", fs)[0];
      var x0 = cx - (w1 + w2 + w3) / 2, yy = cy - 8;
      var dim = typeof p.light === "number" ? mix(base, UI_C.text, 0.4) : UI_C.text;
      drawText(g, "fala", UI_C.text, x0, yy, fs);
      var c2 = p.text === "color" ? UI_C.hl : UI_C.text;
      var lift = p.bump && typeof p.bump.y === "number" ? -5 : 0;
      var f2 = p.bump && typeof p.bump.s === "number" ? uiFont("BOLD", 18) : fs;
      drawText(g, "com", c2, x0 + w1, yy + lift - (f2 === fs ? 0 : 2), f2);
      drawText(g, "ritmo", dim, x0 + w1 + w2 + (f2 === fs ? 0 : 3), yy, fs);
    }
  };

  // Um QUADRO da previa animada. Mesmas unidades do preset: U px = 1 altura
  // de texto. Opacidade = mistura com o fundo (o ScriptUI ignora alfa no
  // texto); desfoque = copias espalhadas; rotacao = a linha de base gira
  // (o ScriptUI nao gira glifo, mas da pra ver o movimento).
  var drawMotionFrame = function (g, p, W, H, t) {
    var base = UI_C.card, word = "TEXTO", size = 20, U = 16;
    var cx = W / 2, cy = H / 2 - 2;
    var st = motionPreviewState(p, t);
    if (p && p.slot === "kara") {
      var fs = uiFont("BOLD", 15), ws = ["fala", "com", "ritmo"], i, wd = [], tot = 0;
      for (i = 0; i < 3; i++) { wd.push(measure(g, ws[i] + " ", fs)[0]); tot += wd[i]; }
      var x0 = cx - tot / 2, yy = cy - 8;
      for (i = 0; i < 3; i++) {
        var falando = st.kw === i, jaFalou = st.kw > i, kcol = UI_C.text, kdy = 0, f = fs;
        if (typeof p.light === "number") kcol = (falando || jaFalou) ? UI_C.text : mix(base, UI_C.text, p.light);
        if (p.text === "color" && falando) kcol = UI_C.hl;
        if (falando && p.bump && typeof p.bump.y === "number") kdy = p.bump.y * U * st.kb * 1.6;
        if (falando && p.bump && typeof p.bump.s === "number") f = uiFont("BOLD", Math.round(15 * (1 + p.bump.s * st.kb * 1.4)));
        drawText(g, ws[i], kcol, x0, yy + kdy - (f === fs ? 0 : (f.size - 15) / 2), f);
        x0 += wd[i];
      }
      return;
    }
    var al = Math.max(0, Math.min(1, st.o));
    if (al <= 0.01) return;
    var fsz = Math.max(4, Math.round(size * st.s));
    var font = uiFont("BOLD", fsz), col = mix(base, UI_C.text, al);
    var txt = word;
    if (st.chars < 1) txt = word.substring(0, Math.floor(st.chars * word.length + 0.0001));
    var full = measure(g, word, font), dx = st.x * U, dy = st.y * U;
    var left = cx - full[0] / 2 + dx, top = cy - full[1] / 2 + dy;
    var drawLine = function (ox, c) {
      if (Math.abs(st.r) < 0.5) { drawText(g, txt, c, left + ox, top, font); return; }
      var rad = st.r * Math.PI / 180, acc = 0;
      for (var k = 0; k < txt.length; k++) {
        var ch = txt.charAt(k), cw = measure(g, ch, font)[0];
        var rel = left + acc + cw / 2 - (cx + dx);
        drawText(g, ch, c, cx + dx + rel * Math.cos(rad) - cw / 2 + ox, top + rel * Math.sin(rad), font);
        acc += cw;
      }
    };
    if (st.b > 0.02) {
      var spread = st.b * U * 0.6, cg = mix(base, UI_C.text, al * 0.35);
      drawLine(-spread, cg); drawLine(spread, cg);
      drawLine(-spread / 2, mix(base, UI_C.text, al * 0.5)); drawLine(spread / 2, mix(base, UI_C.text, al * 0.5));
      if (st.b < 0.3) drawLine(0, col);
    } else drawLine(0, col);
    if (p && p.text === "typewriter" && st.chars < 1) {
      var tw = measure(g, txt, font)[0];
      fillRect(g, left + tw + 2, top + 2, 2, full[1] - 4, UI_C.accent);
    }
  };

  // PREVIA AO PASSAR O MOUSE: um relogio unico (app.scheduleTask) redesenha
  // so a carta sob o mouse, ~25 qps. Sai do mouse = para. Clicar numa carta
  // tambem toca a previa (se o After nao mandar o evento de mouse).
  var motionPreview = { card: null, t0: 0, ticking: false, until: 0, lastTick: 0 };
  var nowSec = function () { return new Date().getTime() / 1000; };
  var forceRedraw = function (el) {
    // Trocar o texto invalida o botao e o Windows chama o onDraw de verdade
    // (notify("onDraw") sozinho nem sempre chega a pintar).
    try { el.aewFlip = !el.aewFlip; el.text = el.aewCard.name + (el.aewFlip ? " " : ""); } catch (e) {}
    repaint(el);
  };
  var startMotionPreview = function (el) {
    var prev = motionPreview.card;
    motionPreview.card = el; motionPreview.t0 = nowSec();
    motionPreview.until = motionPreview.t0 + 12;     // seguranca: para sozinho
    if (prev && prev !== el) forceRedraw(prev);
    // "ticking" preso (um tick agendado que nunca chegou, ex.: painel
    // recarregado) nao pode travar a previa pra sempre: sem tick ha mais de
    // meio segundo, agenda de novo.
    if (!motionPreview.ticking || nowSec() - motionPreview.lastTick > 0.5) {
      motionPreview.ticking = true;
      motionPreview.lastTick = nowSec();
      try { app.scheduleTask("$.global.aeWhisperPreviewTick()", 40, false); } catch (e) { motionPreview.ticking = false; }
    }
  };
  var stopMotionPreview = function (el) {
    if (el && motionPreview.card !== el) return;
    var c = motionPreview.card;
    motionPreview.card = null;
    if (c) forceRedraw(c);
  };
  $.global.aeWhisperPreviewTick = function () {
    var c = motionPreview.card;
    if (!c || nowSec() > motionPreview.until) {
      motionPreview.ticking = false;
      if (c) stopMotionPreview(c);
      return;
    }
    motionPreview.lastTick = nowSec();
    forceRedraw(c);
    try { app.scheduleTask("$.global.aeWhisperPreviewTick()", 40, false); } catch (e) { motionPreview.ticking = false; }
  };

  // Uma carta da grade. card.kind: preset | combo | mine
  var CARD_W = 136, CARD_H = 104, CARD_STRIP = 24;
  // Qual animacao a carta mostra. Combo: so a ENTRADA (se tiver); sem
  // entrada, o efeito ao falar, depois a enfase, por ultimo a saida.
  var cardPreviewPreset = function (cd) {
    if (cd.kind === "preset") return cd.preset;
    var cmb = normalizeMotionCombo(cd.combo);
    return findMotionPreset(cmb["in"]) || findMotionPreset(cmb.kara) || findMotionPreset(cmb.loop) || findMotionPreset(cmb.out);
  };

  var buildMotionCard = function (parent, card, state, handlers) {
    var b = parent.add("button", undefined, card.name);
    b.preferredSize = [CARD_W, CARD_H];
    b.aewCard = card;
    b.onDraw = function () {
      var g = this.graphics, W = this.size[0], H = this.size[1], cd = this.aewCard;
      var artH = H - CARD_STRIP;
      fillRect(g, 0, 0, W, artH, UI_C.card);
      fillRect(g, 0, artH, W, CARD_STRIP, UI_C.strip);
      var p = cardPreviewPreset(cd);
      if (motionPreview.card === this) drawMotionFrame(g, p, W, artH, nowSec() - motionPreview.t0);
      else drawMotionArt(g, p, W, artH, false);
      // selo do slot (IN / OUT / FX / KAR / COMBO)
      var tag = cd.kind === "preset" ? MOTION_SLOT_FX[cd.slot].toUpperCase() : (cd.kind === "mine" ? "MEU" : "COMBO");
      var tf = uiFont("BOLD", 9), tm = measure(g, tag, tf);
      fillRect(g, 6, 6, tm[0] + 8, 14, UI_C.panel);
      drawText(g, tag, UI_C.muted, 10, 7, tf);
      // icone + nome na faixa de baixo
      strokeRect(g, 7.5, artH + 6.5, 11, 11, UI_C.muted, 1);
      fillRect(g, 10, artH + 9, 6, 6, UI_C.muted);
      var nf = uiFont("REGULAR", 11), nm = cd.name;
      while (nm.length > 3 && measure(g, nm, nf)[0] > W - 48) nm = nm.substring(0, nm.length - 2);
      if (nm !== cd.name) nm += "…";
      drawText(g, nm, UI_C.text, 24, artH + 5, nf);
      // estrela (favorito)
      var fav = arrayIndexOf(state.favs, cd.key) >= 0;
      drawText(g, fav ? "★" : "☆", fav ? UI_C.gold : UI_C.muted, W - 18, artH + 4, uiFont("REGULAR", 13));
      // borda de selecao
      if (handlers.isSelected(cd)) {
        strokeRect(g, 1, 1, W - 2, H - 2, UI_C.accent, 2);
      }
    };
    // Clique na estrela (canto inferior direito) favorita; clique no resto
    // escolhe; duplo clique escolhe E aplica.
    b.aewLastX = -1; b.aewLastY = -1;
    try {
      b.addEventListener("mousedown", function (ev) {
        try { b.aewLastX = ev.clientX; b.aewLastY = ev.clientY; } catch (e) {}
        try { if (ev.detail === 2) { b.aewDouble = true; } } catch (e2) {}
      });
      b.addEventListener("mouseover", function () { startMotionPreview(b); });
      b.addEventListener("mouseout", function () { stopMotionPreview(b); });
    } catch (e) {}
    b.onClick = function () {
      var W = this.size[0], H = this.size[1];
      if (this.aewLastX >= W - 24 && this.aewLastY >= H - CARD_STRIP) {
        handlers.toggleFav(this.aewCard); repaint(this); return;
      }
      handlers.pick(this.aewCard);
      startMotionPreview(this);
      if (this.aewDouble) { this.aewDouble = false; handlers.apply(); }
    };
    return b;
  };

  // ════════════════════════════════════════════════════════════════════════════
  // ABA CORRECAO (painel ScriptUI)
  //
  // Mesma ideia da aba do painel HTML: todas as frases da comp, com o tempo de
  // tela, numa lista. Seleciona a frase, corrige no campo de baixo, e no fim
  // "Aplicar correcoes" manda TODAS as alteradas de uma vez pela CORRECAO
  // SEGURA (13b) -- sem perder tempo, keyframe, estilo ou animacao.
  // ════════════════════════════════════════════════════════════════════════════
  var buildCorrectionPage = function (page) {
    var st = { phrases: [], edits: {}, errors: {}, comp: null, loaded: false, sel: -1 };

    var head = page.add("group");
    head.orientation = "row"; head.alignChildren = ["left", "center"]; head.alignment = ["fill", "top"];
    head.margins = [10, 6, 10, 4];
    setBg(head, UI_C.panel);
    var compLbl = head.add("statictext", undefined, "Abra a comp da legenda e clique em Recarregar.");
    compLbl.alignment = ["fill", "center"];
    setFg(compLbl, UI_C.muted);
    var btnReload = drawnButton(head, "↻ Recarregar", 96, 22, "ghost");

    var tools = page.add("group");
    tools.orientation = "row"; tools.alignChildren = ["left", "center"]; tools.alignment = ["fill", "top"];
    tools.margins = [10, 2, 10, 6];
    setBg(tools, UI_C.panel);
    tools.add("statictext", undefined, "Buscar:");
    var findBox = tools.add("edittext", undefined, ""); findBox.characters = 12;
    tools.add("statictext", undefined, "por:");
    var replBox = tools.add("edittext", undefined, ""); replBox.characters = 12;
    var btnReplace = drawnButton(tools, "Substituir em todas", 124, 22, "ghost");
    var btnRules = drawnButton(tools, "Aplicar regras", 92, 22, "ghost");

    var list = page.add("listbox", undefined, [], {
      numberOfColumns: 3, showHeaders: true,
      columnTitles: ["Tempo", "Frase", ""], columnWidths: [120, 380, 90]
    });
    list.alignment = ["fill", "fill"];
    list.preferredSize = [-1, 200];

    var ed = page.add("group");
    ed.orientation = "column"; ed.alignChildren = ["fill", "top"]; ed.alignment = ["fill", "bottom"];
    ed.margins = [10, 6, 10, 8]; ed.spacing = 5;
    setBg(ed, UI_C.panel);
    var edRow = ed.add("group"); edRow.orientation = "row"; edRow.alignChildren = ["left", "center"];
    var edText = edRow.add("edittext", undefined, ""); edText.alignment = ["fill", "center"]; edText.characters = 48;
    edText.helpTip = "Texto da frase selecionada. Pode trocar, acrescentar ou tirar palavras.";
    var btnRevert = drawnButton(edRow, "↺", 28, 22, "ghost"); btnRevert.helpTip = "Voltar ao texto original desta frase";
    var tRow = ed.add("group"); tRow.orientation = "row"; tRow.alignChildren = ["left", "center"];
    var btnSeek = drawnButton(tRow, "Ir para", 60, 22, "ghost"); btnSeek.helpTip = "Leva a agulha do After ate a frase";
    tRow.add("statictext", undefined, "Tempo:");
    var tIni = tRow.add("edittext", undefined, ""); tIni.characters = 7;
    tRow.add("statictext", undefined, "a");
    var tFim = tRow.add("edittext", undefined, ""); tFim.characters = 7;
    var btnTime = drawnButton(tRow, "Mudar tempo", 92, 22, "ghost");
    btnTime.helpTip = "Move/estica a frase inteira (todas as camadas, proporcionalmente). Formato 0:01.50";
    var note = tRow.add("statictext", undefined, ""); note.alignment = ["fill", "center"];
    setFg(note, UI_C.gold);

    var actRow = ed.add("group"); actRow.orientation = "row"; actRow.alignChildren = ["left", "center"];
    var count = actRow.add("statictext", undefined, "Nenhuma alteração"); count.preferredSize = [140, 18];
    var teach = actRow.add("checkbox", undefined, "ensinar o servidor");
    teach.value = getSetting(CORR_TEACH_KEY) !== "false";
    teach.helpTip = "As trocas viram aprendizado do servidor: a próxima transcrição já acerta.";
    var sp = actRow.add("group"); sp.alignment = ["fill", "center"];
    var btnDiscard = drawnButton(actRow, "Descartar", 76, 26, "ghost");
    var btnApply = drawnButton(actRow, "▶  Aplicar correções", 150, 30, "primary");
    var result = ed.add("statictext", undefined, "", { multiline: true });
    result.preferredSize = [-1, 30];
    setFg(result, UI_C.muted);

    var fmt = function (t) { return fmtTime(t); };
    var parseT = function (txt) {
      txt = String(txt || "").replace(/^\s+|\s+$/g, "").replace(",", ".");
      if (txt === "") return NaN;
      var p = txt.split(":");
      return p.length === 1 ? parseFloat(p[0]) : parseInt(p[0], 10) * 60 + parseFloat(p[1]);
    };
    var textOf = function (ph) { return st.edits.hasOwnProperty(ph.id) ? st.edits[ph.id] : ph.text; };
    var changed = function (ph) { return st.edits.hasOwnProperty(ph.id) && normPhrase(st.edits[ph.id]) !== normPhrase(ph.text); };
    var nChanged = function () { var n = 0; for (var i = 0; i < st.phrases.length; i++) if (changed(st.phrases[i])) n++; return n; };
    var noteOf = function (ph) {
      if (st.errors[ph.id]) return "⚠ " + st.errors[ph.id];
      if (!changed(ph)) return ph.estimated ? ph.estimated + " estimada(s)" : "";
      var d = splitWords(textOf(ph)).length - splitWords(ph.text).length;
      if (ph.kind === "W" && d > 0) return "+" + d + " (tempo estimado)";
      if (ph.kind === "W" && d < 0) return d + " palavra(s)";
      return "alterada";
    };
    var setRow = function (item, ph) {
      item.text = fmt(ph.start) + " – " + fmt(ph.end);
      try {
        item.subItems[0].text = (changed(ph) ? "● " : "") + textOf(ph);
        item.subItems[1].text = noteOf(ph);
      } catch (e) {}
    };
    var updateCount = function () {
      var n = nChanged();
      count.text = n ? n + " frase(s) alterada(s)" : "Nenhuma alteração";
      btnApply.enabled = n > 0; repaint(btnApply);
    };
    var fill = function () {
      var keep = st.sel;
      list.removeAll();
      for (var i = 0; i < st.phrases.length; i++) setRow(list.add("item", ""), st.phrases[i]);
      if (keep >= 0 && keep < st.phrases.length) list.selection = keep;
      updateCount();
    };
    var current = function () { return st.sel >= 0 ? st.phrases[st.sel] : null; };
    var showSel = function () {
      var ph = current();
      edText.text = ph ? textOf(ph) : ""; edText.enabled = !!ph;
      tIni.text = ph ? fmt(ph.start) : ""; tFim.text = ph ? fmt(ph.end) : "";
      note.text = ph ? noteOf(ph) : "";
    };

    var load = function () {
      var comp = app.project.activeItem;
      if (!(comp instanceof CompItem)) { compLbl.text = "Abra a composição da legenda (ou a do vídeo que tem a legenda dentro)."; return; }
      st.comp = resolveSubtitleComp(comp);
      st.phrases = correctionList(st.comp);
      var ids = {}, i;
      for (i = 0; i < st.phrases.length; i++) ids[st.phrases[i].id] = true;
      for (var k in st.edits) if (st.edits.hasOwnProperty(k) && !ids[k]) delete st.edits[k];
      st.loaded = true;
      compLbl.text = st.phrases.length ? (st.comp.name + "  ·  " + st.phrases.length + " frases") : ("Nenhuma legenda do AeWhisper em “" + st.comp.name + "”.");
      if (st.sel >= st.phrases.length) st.sel = -1;
      fill(); showSel();
    };

    list.onChange = function () { st.sel = list.selection ? list.selection.index : -1; showSel(); };
    edText.onChanging = function () {
      var ph = current(); if (!ph) return;
      if (normPhrase(edText.text) === normPhrase(ph.text)) delete st.edits[ph.id]; else st.edits[ph.id] = edText.text;
      delete st.errors[ph.id];
      try { setRow(list.items[st.sel], ph); } catch (e) {}
      note.text = noteOf(ph);
      updateCount();
    };
    btnRevert.onClick = function () { var ph = current(); if (!ph) return; delete st.edits[ph.id]; delete st.errors[ph.id]; fill(); showSel(); };
    btnReload.onClick = function () { result.text = ""; load(); };
    btnDiscard.onClick = function () { st.edits = {}; st.errors = {}; result.text = ""; fill(); showSel(); };
    btnSeek.onClick = function () {
      var ph = current(); if (!ph || !st.comp) return;
      var comp = app.project.activeItem, off = 0;
      if (comp instanceof CompItem && comp !== st.comp) {
        for (var i = 1; i <= comp.numLayers; i++) { try { if (comp.layer(i).source === st.comp) { off = comp.layer(i).startTime; break; } } catch (e) {} }
      }
      try { (comp instanceof CompItem ? comp : st.comp).time = ph.start + off; } catch (e2) {}
    };
    btnTime.onClick = function () {
      var ph = current(); if (!ph || !st.comp) return;
      var a = parseT(tIni.text), b = parseT(tFim.text);
      if (!(a >= 0) || !(b > a)) { alert("Tempo inválido. Use o formato 0:01.50 (o fim depois do início)."); return; }
      var grupos = collectSubtitleGroups(st.comp, false), g = null, i;
      for (i = 0; i < grupos.length; i++) if (String(grupos[i].seg) === ph.id) g = grupos[i];
      if (!g || normPhrase(phraseTextOf(g)) !== normPhrase(ph.text)) { alert("A frase mudou no After. Clique em Recarregar."); return; }
      app.beginUndoGroup("AeWhisper: Tempo da frase");
      try { retimePhrase(st.comp, g, a, b); } finally { app.endUndoGroup(); }
      result.text = "Tempo da frase atualizado. Ctrl+Z desfaz.";
      var sel = st.sel; load(); st.sel = sel; showSel();
    };
    var takeTexts = function (novos) {
      var n = 0;
      for (var i = 0; i < st.phrases.length; i++) {
        var ph = st.phrases[i];
        if (novos[i] === textOf(ph)) continue;
        n++;
        if (normPhrase(novos[i]) === normPhrase(ph.text)) delete st.edits[ph.id]; else st.edits[ph.id] = novos[i];
      }
      fill(); showSel();
      return n;
    };
    btnReplace.onClick = function () {
      if (!st.phrases.length) return;
      if (findBox.text === "") { alert("Digite o que buscar."); return; }
      var novos = [], total = 0;
      for (var i = 0; i < st.phrases.length; i++) {
        var r = replaceInText(textOf(st.phrases[i]), findBox.text, replBox.text, { wholeWord: true });
        novos.push(r.text); total += r.count;
      }
      var n = takeTexts(novos);
      result.text = n ? total + " troca(s) em " + n + " frase(s). Confira e clique em Aplicar correções." : "Nada encontrado.";
    };
    btnRules.onClick = function () {
      if (!st.phrases.length) return;
      var regras = getRules();
      if (!regras.length) { result.text = "Nenhuma regra de termos cadastrada (Transcrição › IA e correção › Regras)."; return; }
      var novos = [];
      for (var i = 0; i < st.phrases.length; i++) novos.push(applyRulesToText(textOf(st.phrases[i]), regras).text);
      var n = takeTexts(novos);
      result.text = n ? "Regras aplicadas em " + n + " frase(s). Confira e clique em Aplicar correções." : "Nenhuma frase precisou de regra.";
    };
    btnApply.onClick = function () {
      if (!st.comp) return;
      var edits = [], i;
      for (i = 0; i < st.phrases.length; i++) if (changed(st.phrases[i])) edits.push({ id: st.phrases[i].id, text: st.edits[st.phrases[i].id], expected: st.phrases[i].text });
      if (!edits.length) return;
      saveSetting(CORR_TEACH_KEY, teach.value ? "true" : "false");
      var r = applyCorrections(st.comp, edits);
      st.errors = {};
      for (i = 0; i < r.conflitos.length; i++) st.errors[r.conflitos[i].id] = r.conflitos[i].motivo;
      for (i = 0; i < r.erros.length; i++) st.errors[r.erros[i].id] = r.erros[i].motivo;
      for (i = 0; i < r.conferencia.length; i++) st.errors[r.conferencia[i].id] = "ficou “" + r.conferencia[i].ficou + "”";
      for (i = 0; i < edits.length; i++) if (!st.errors[edits[i].id]) delete st.edits[edits[i].id];
      var msg = "✓ " + r.aplicadas + " frase(s) corrigida(s)" +
        (r.trocadas ? " · " + r.trocadas + " palavra(s) trocada(s)" : "") +
        (r.novas ? " · " + r.novas + " nova(s) c/ tempo estimado" : "") +
        (r.removidas ? " · " + r.removidas + " removida(s)" : "") + ".  " +
        (r.tempoMexido ? "⚠ " + r.tempoMexido + " camada(s) de outras frases mudaram de tempo (Ctrl+Z)." : "Tempos das outras frases: intactos.");
      var nErr = 0; for (var k in st.errors) if (st.errors.hasOwnProperty(k)) nErr++;
      if (nErr) msg += "  ⚠ " + nErr + " não aplicada(s) (veja a coluna da direita).";
      if (r.largas) msg += "  ⚠ " + r.largas + " linha(s) passaram da área segura.";
      if (teach.value && r.pares && r.pares.length) {
        try { var en = teachServer(r.pares); if (en.learned) msg += "  " + en.learned + " troca(s) ensinada(s)."; else if (en.queued) msg += "  " + en.queued + " guardada(s) pra ensinar depois."; } catch (eT) {}
      }
      result.text = msg;
      load();
    };

    return { opened: function () { if (!st.loaded) load(); } };
  };

  // ════════════════════════════════════════════════════════════════════════════
  // BUILD UI
  // ════════════════════════════════════════════════════════════════════════════
  var buildUI = function (uiObj) {
    win = uiObj instanceof Panel ? uiObj : new Window("palette", "AE Whisper " + SCRIPT_VERSION, undefined, { resizeable: true });
    if (!win) return null;
    win.orientation = "column"; win.alignChildren = ["fill", "fill"]; win.spacing = 0; win.margins = 0;
    if (!(uiObj instanceof Panel)) win.preferredSize = [UI_W, UI_H];
    setBg(win, UI_C.bg);

    // ── BARRA DE ABAS ─────────────────────────────────────────────────────────
    var top = win.add("group");
    top.orientation = "row"; top.alignChildren = ["left", "center"]; top.alignment = ["fill", "top"];
    top.margins = [10, 6, 10, 0]; top.spacing = 4;
    setBg(top, UI_C.bg);
    var brand = top.add("statictext", undefined, "AeWhisper");
    brand.preferredSize = [86, 20];
    try { brand.graphics.font = uiFont("BOLD", 13); } catch (e) {}
    setFg(brand, UI_C.text);
    var brandSp = top.add("group"); brandSp.preferredSize = [10, 10];
    var tabT = drawnButton(top, "Transcrição", 104, 30, "tab");
    var tabC = drawnButton(top, "Corre\u00E7\u00E3o", 92, 30, "tab");
    var tabA = drawnButton(top, "Animação", 96, 30, "tab");
    var topSp = top.add("group"); topSp.alignment = ["fill", "center"];
    var statusTxt = top.add("statictext", undefined, "● servidor: ?");
    statusTxt.preferredSize = [130, 18];
    setFg(statusTxt, UI_C.muted);
    var btnStatus = drawnButton(top, "verificar", 64, 22, "ghost");
    btnStatus.helpTip = "Pergunta ao servidor se ele esta pronto e com qual modelo. Leva menos de um segundo.";
    var verTxt = top.add("statictext", undefined, "v" + SCRIPT_VERSION);
    setFg(verTxt, UI_C.dim);

    var pintarStatus = function (saude) {
      try {
        statusTxt.text = "● " + serverStatusText(saude, getServerMode());
        var atencao = saude && (saude.model_loaded === false || saude.model_size_auto_adjusted);
        setFg(statusTxt, !saude ? [0.85, 0.4, 0.4, 1] : (atencao ? [0.85, 0.7, 0.2, 1] : [0.4, 0.75, 0.4, 1]));
      } catch (e) {}
    };
    btnStatus.onClick = function () { pintarStatus(fetchServerHealth()); };

    var sep = win.add("panel"); sep.preferredSize = [-1, 1]; sep.alignment = ["fill", "top"];

    // ── PAGINAS (empilhadas: so uma visivel) ──────────────────────────────────
    var pages = win.add("group");
    pages.orientation = "stack"; pages.alignChildren = ["fill", "fill"]; pages.alignment = ["fill", "fill"];
    var pageT = pages.add("group"); pageT.orientation = "column"; pageT.alignChildren = ["fill", "fill"]; pageT.spacing = 0;
    var pageA = pages.add("group"); pageA.orientation = "column"; pageA.alignChildren = ["fill", "fill"]; pageA.spacing = 0;
    var pageC = pages.add("group"); pageC.orientation = "column"; pageC.alignChildren = ["fill", "fill"]; pageC.spacing = 0;
    var corrPage = buildCorrectionPage(pageC);

    var showPage = function (which) {
      pageT.visible = which === "t"; pageA.visible = which === "a"; pageC.visible = which === "c";
      tabT.aewActive = which === "t"; tabA.aewActive = which === "a"; tabC.aewActive = which === "c";
      repaint(tabT); repaint(tabA); repaint(tabC);
      saveSetting(UI_PAGE_KEY, which);
      if (which === "c") { try { corrPage.opened(); } catch (eC) {} }
      relayout();
    };
    tabT.onClick = function () { showPage("t"); };
    tabC.onClick = function () { showPage("c"); };
    tabA.onClick = function () { showPage("a"); };

    // ════════════════════════════════════════════════════════════════════════
    // ABA 1: TRANSCRICAO (so transcrever e criar as camadas)
    // ════════════════════════════════════════════════════════════════════════
    // Cliente (preset geral) fica no topo da aba: trocar de cliente e a
    // primeira coisa que se faz ao comecar um trabalho.
    var cliRow = pageT.add("group");
    cliRow.orientation = "row"; cliRow.alignChildren = ["left", "center"]; cliRow.alignment = ["fill", "top"];
    cliRow.margins = [10, 6, 10, 6];
    setBg(cliRow, UI_C.panel);
    cliRow.add("statictext", undefined, "Cliente:");
    presetDropdown = cliRow.add("dropdownlist", undefined, []);
    presetDropdown.preferredSize = [190, 22];
    presetDropdown.helpTip = "Presets salvos. Selecionar aplica todas as configuracoes de transcricao daquele cliente.";
    var refreshPresetList = function (selectName) {
      var all = loadPresets(), names = [], k;
      for (k in all) if (all.hasOwnProperty(k)) names.push(k);
      names.sort();
      presetDropdown.removeAll();
      presetDropdown.add("item", "(nenhum)");
      for (k = 0; k < names.length; k++) presetDropdown.add("item", names[k]);
      var want = selectName || getSetting(LAST_PRESET_KEY);
      var idx = 0;
      if (want) for (k = 0; k < names.length; k++) if (names[k] === want) { idx = k + 1; break; }
      presetDropdown.selection = idx;
    };
    presetDropdown.onChange = function () {
      if (!this.selection || this.selection.index === 0) { saveSetting(LAST_PRESET_KEY, ""); return; }
      var name = this.selection.text;
      var all = loadPresets();
      var n = applyPresetValues(all[name]);
      saveSetting(LAST_PRESET_KEY, name);
      if (n === 0) alert("O preset \"" + name + "\" esta vazio.");
    };
    var btnSalvarCli = drawnButton(cliRow, "Salvar", 60, 22, "ghost");
    btnSalvarCli.onClick = function () {
      var suggested = (presetDropdown.selection && presetDropdown.selection.index > 0) ? presetDropdown.selection.text : "";
      var name = prompt("Nome do preset (ex: nome do cliente):", suggested);
      if (!name) return;
      name = String(name).replace(/^\s+|\s+$/g, "");
      if (name === "") return;
      var all = loadPresets();
      if (all[name] && !confirm("Ja existe um preset \"" + name + "\".\nSobrescrever com as configuracoes atuais?")) return;
      all[name] = currentPresetValues();
      if (!savePresets(all)) { alert("Nao foi possivel gravar o arquivo de presets."); return; }
      refreshPresetList(name);
      saveSetting(LAST_PRESET_KEY, name);
    };
    var btnExcluirCli = drawnButton(cliRow, "Excluir", 60, 22, "ghost");
    btnExcluirCli.onClick = function () {
      if (!presetDropdown.selection || presetDropdown.selection.index === 0) { alert("Selecione um preset."); return; }
      var name = presetDropdown.selection.text;
      if (!confirm("Excluir o preset \"" + name + "\"?")) return;
      var all = loadPresets();
      delete all[name];
      savePresets(all);
      saveSetting(LAST_PRESET_KEY, "");
      refreshPresetList("");
    };

    var tBody = pageT.add("group");
    tBody.orientation = "row"; tBody.alignChildren = ["fill", "fill"]; tBody.alignment = ["fill", "fill"]; tBody.spacing = 0;

    var T_SECTIONS = [
      { header: "Transcrição" },
      { id: "lang",  label: "Idioma e áudio" },
      { id: "style", label: "Estilo do texto" },
      { id: "lay",   label: "Layout na tela" },
      { id: "space", label: "Espaçamento" },
      { id: "sync",  label: "Sincronia" },
      { header: "Revisão" },
      { id: "ai",    label: "IA e correção" },
      { id: "tools", label: "Ferramentas" },
      { header: "Sistema" },
      { id: "srv",   label: "Servidor" }
    ];
    var tStack = null, tPages = {};
    var tStartId = getSetting(UI_TSECTION_KEY) || "lang";
    var tNav = buildSideNav(tBody, T_SECTIONS, tStartId, function (id) {
      for (var k in tPages) if (tPages.hasOwnProperty(k)) tPages[k].host.visible = (k === id);
      saveSetting(UI_TSECTION_KEY, id);
      relayout();
    });
    tStack = tBody.add("group");
    tStack.orientation = "stack"; tStack.alignChildren = ["fill", "fill"]; tStack.alignment = ["fill", "fill"];
    var tPage = function (id) { var st = makeScroller(tStack); tPages[id] = st; return st.content; };

    // ── Idioma e audio ───────────────────────────────────────────────────────
    var sL = tPage("lang");
    sectionTitle(sL, "Idioma e áudio", "De onde vem o áudio e em que língua ele está.");
    var gR2 = labeledRow(sL, "Idioma (código):");
    languageInput = gR2.add("edittext", undefined, getSetting(LANGUAGE_KEY) || "pt"); languageInput.characters = 8;
    languageInput.helpTip =
      "Codigo do idioma do audio (pt, en, es...).\n" +
      "Deixar preenchido e MELHOR que deixar vazio: fixar o idioma evita que o modelo\n" +
      "troque de idioma no meio e erre nome proprio, e ainda pula a etapa de deteccao.";
    languageInput.onChange = function () { saveSetting(LANGUAGE_KEY, this.text); };
    var gR3 = labeledRow(sL, "Pasta de áudio:");
    batchPathInput = gR3.add("edittext", undefined, getSetting(BATCH_FOLDER_KEY) || ""); batchPathInput.characters = 24;
    batchPathInput.onChange = function () { saveSetting(BATCH_FOLDER_KEY, this.text); };
    drawnButton(gR3, "...", 30, 22, "ghost").onClick = function () { var f = Folder.selectDialog(); if (f) { batchPathInput.text = f.fsName; saveSetting(BATCH_FOLDER_KEY, f.fsName); } };
    hint(sL, "Cada comp procura na pasta o áudio com o nome mais parecido com o dela.", 18);

    sectionHeader(sL, "Desempenho");
    var pipeGrp = labeledRow(sL, "Transcrever adiantado:");
    pipelineAheadInput = pipeGrp.add("edittext", undefined, getSetting(PIPELINE_AHEAD_KEY) || String(PIPELINE_AHEAD_DEFAULT));
    pipelineAheadInput.characters = 4;
    pipelineAheadInput.onChange = function () {
      var v = parseInt(this.text, 10);
      if (isNaN(v) || v < 1) v = 1;
      if (v > 8) v = 8;
      this.text = String(v);
      saveSetting(PIPELINE_AHEAD_KEY, this.text);
    };
    pipelineAheadInput.helpTip =
      "Quantas comps o servidor transcreve ADIANTADO enquanto o After Effects monta as camadas da atual.\n\n" +
      "1 = serial. 2-3 = a GPU ja trabalha nas proximas enquanto o AE monta a atual.";
    var pipeHint = pipeGrp.add("statictext", undefined, "(1 = serial, 2-3 recomendado)");
    setFg(pipeHint, UI_C.muted);

    // ── Estilo do texto ──────────────────────────────────────────────────────
    var tS = tPage("style");
    sectionTitle(tS, "Estilo do texto", "Como as camadas de legenda nascem: fonte, tamanho e cores.");
    var sR1 = labeledRow(tS, "Fonte:");
    fontNameInput = sR1.add("edittext", undefined, getSetting(FONT_KEY) || DEFAULT_TEXT_FONT_POSTSCRIPT_NAME);
    fontNameInput.characters = 20;
    fontNameInput.onChange = function () { saveSetting(FONT_KEY, this.text); };
    var openPicker = function () {
      var chosen = openFontPicker(fontNameInput.text);
      if (chosen && chosen !== "") { fontNameInput.text = chosen; saveSetting(FONT_KEY, chosen); }
    };
    var pickFontBtn = drawnButton(sR1, "Escolher...", 74, 22, "ghost");
    pickFontBtn.helpTip = "Escolher entre todas as fontes instaladas (duplo-clique no campo tambem abre)";
    pickFontBtn.onClick = openPicker;
    try { fontNameInput.addEventListener("click", function (ev) { if (ev.detail === 2) openPicker(); }); } catch (e) {}

    var sR2 = labeledRow(tS, "Tamanho:");
    fontSizeInput = sR2.add("edittext", undefined, getSetting(FONT_SIZE_KEY) || String(DEFAULT_TEXT_FONT_SIZE)); fontSizeInput.characters = 5;
    fontSizeInput.onChange = function () { saveSetting(FONT_SIZE_KEY, this.text); };

    sectionHeader(tS, "Cores");
    fillColorControl = createColorControl(tS, "Preenchimento:", parseRgbSetting(getSetting(FILL_COLOR_KEY), DEFAULT_TEXT_FILL_COLOR),
      function (rgb) { saveSetting(FILL_COLOR_KEY, rgb.join(",")); });
    var sR3 = labeledRow(tS, "Contorno (px):");
    strokeWidthInput = sR3.add("edittext", undefined, getSetting(STROKE_W_KEY) || String(DEFAULT_TEXT_STROKE_WIDTH)); strokeWidthInput.characters = 5;
    strokeWidthInput.onChange = function () { saveSetting(STROKE_W_KEY, this.text); };
    strokeColorControl = createColorControl(tS, "Cor do contorno:", parseRgbSetting(getSetting(STROKE_COLOR_KEY), DEFAULT_TEXT_STROKE_COLOR),
      function (rgb) { saveSetting(STROKE_COLOR_KEY, rgb.join(",")); });

    var colRow = labeledRow(tS, "Preset de cor:");
    var colorPresetKeys = objectKeys(COLOR_PRESETS), colorPresetNames = [], cpI;
    for (cpI = 0; cpI < colorPresetKeys.length; cpI++) colorPresetNames.push(COLOR_PRESETS[colorPresetKeys[cpI]].name);
    colorPresetDropdown = colRow.add("dropdownlist", undefined, colorPresetNames);
    var presetIdx = arrayIndexOf(colorPresetKeys, getSetting(COLOR_PRESET_KEY) || "default");
    colorPresetDropdown.selection = presetIdx < 0 ? 0 : presetIdx;
    colorPresetDropdown.onChange = function () { if (this.selection) saveSetting(COLOR_PRESET_KEY, colorPresetKeys[this.selection.index]); };
    colorPresetDropdown.helpTip = "Aplicado por cima das cores acima quando diferente de 'Branco'.";

    var bindVisibility = function (checkbox, target) {
      target.visible = checkbox.value;
      var prevClick = checkbox.onClick;
      checkbox.onClick = function () {
        if (prevClick) prevClick.call(this);
        target.visible = this.value;
        relayout();
      };
    };

    sectionHeader(tS, "Destaque");
    highlightCheckbox = tS.add("checkbox", undefined, "Destacar palavras-chave com cor");
    highlightCheckbox.value = getSetting(HIGHLIGHT_ON_KEY) === "true";
    highlightCheckbox.onClick = function () { saveSetting(HIGHLIGHT_ON_KEY, this.value ? "true" : "false"); };
    var hlColorRow = tS.add("group"); hlColorRow.orientation = "row"; hlColorRow.alignChildren = ["left", "center"]; hlColorRow.margins = [16, 0, 0, 0];
    highlightColorControl = createColorControl(hlColorRow, "Cor do destaque:", parseRgbSetting(getSetting(HIGHLIGHT_COL_KEY), DEFAULT_HIGHLIGHT_COLOR),
      function (rgb) { saveSetting(HIGHLIGHT_COL_KEY, rgb.join(",")); });
    bindVisibility(highlightCheckbox, hlColorRow);
    smartWeightCheckbox = tS.add("checkbox", undefined, "Peso inteligente (palavras importantes maiores)");
    smartWeightCheckbox.value = getSetting(SMART_WEIGHT_KEY) === "true";
    smartWeightCheckbox.onClick = function () { saveSetting(SMART_WEIGHT_KEY, this.value ? "true" : "false"); };

    // ── Layout na tela ───────────────────────────────────────────────────────
    var tU = tPage("lay");
    sectionTitle(tU, "Layout na tela", "Quanto texto cabe por legenda e onde ela fica.");
    maxWordsInput = addSlider(tU, "Max palavras por linha:", MAX_WORDS_KEY, 1, 20, DEFAULT_MAX_WORDS_PER_LINE, 0,
      "Quantas palavras cabem numa linha antes de quebrar.");
    maxLinesInput = addSlider(tU, "Max linhas por legenda:", MAX_LINES_KEY, 1, 6, DEFAULT_MAX_LINES, 0,
      "Quantas linhas uma legenda pode ocupar antes de virar outro bloco.");
    safeAreaInput = addSlider(tU, "Área segura (%):", SAFE_AREA_KEY, 20, 100, DEFAULT_SAFE_AREA_PERCENT, 0,
      "Porcentagem da tela que a legenda pode ocupar. Menor = mais margem nas bordas.");
    autoFitCheckbox = tU.add("checkbox", undefined, "Ajustar à largura da tela (auto-fit)");
    autoFitCheckbox.value = getSetting(AUTO_FIT_KEY) !== "false";
    autoFitCheckbox.onClick = function () { saveSetting(AUTO_FIT_KEY, this.value ? "true" : "false"); };
    var uR4 = tU.add("group"); uR4.add("statictext", undefined, "Posição:").preferredSize = [150, 20];
    subtitlePositionDropdown = uR4.add("dropdownlist", undefined, ["Inferior", "Centro"]);
    subtitlePositionDropdown.selection = getSetting(SUB_POSITION_KEY) === "center" ? 1 : 0;
    subtitlePositionDropdown.onChange = function () { saveSetting(SUB_POSITION_KEY, this.selection.index === 1 ? "center" : "bottom"); };
    var platRow = tU.add("group"); platRow.add("statictext", undefined, "Plataforma:").preferredSize = [150, 20];
    var platNames = [], pli;
    for (pli = 0; pli < PLATFORMS.length; pli++) platNames.push(PLATFORMS[pli].name);
    platformDropdown = platRow.add("dropdownlist", undefined, platNames);
    var platSel = 0, platAtual = getSetting(PLATFORM_KEY) || "free";
    for (pli = 0; pli < PLATFORMS.length; pli++) if (PLATFORMS[pli].id === platAtual) platSel = pli;
    platformDropdown.selection = platSel;
    platformDropdown.preferredSize = [190, 22];
    platformDropdown.helpTip = "Desvia da interface do app (perfil, descri\u00E7\u00E3o, bot\u00F5es da direita). " +
      "Livre = margem sim\u00E9trica pela \u00C1rea segura (%). Medidas aproximadas, em tela 9:16.";
    platformDropdown.onChange = function () { if (this.selection) saveSetting(PLATFORM_KEY, PLATFORMS[this.selection.index].id); };
    hint(tU, "Use Ferramentas \u203A Guias de seguran\u00E7a para ver a zona na comp.", 18);
    forceRtlCheckbox = tU.add("checkbox", undefined, "Forçar escrita da direita p/ esquerda (RTL)");
    forceRtlCheckbox.value = getSetting(FORCE_RTL_KEY) === "true" || isRtlMode;
    isRtlMode = forceRtlCheckbox.value;
    forceRtlCheckbox.onClick = function () { isRtlMode = this.value; saveSetting(FORCE_RTL_KEY, this.value ? "true" : "false"); };

    // ── Espacamento ──────────────────────────────────────────────────────────
    var tE = tPage("space");
    sectionTitle(tE, "Espaçamento", "Afinar legendas já geradas (modo Sentence + Word Timing). Não altera o tempo.");
    var activeComp = function () {
      var comp = app.project.activeItem;
      if (!(comp instanceof CompItem)) { alert("Abra a composicao de legendas primeiro."); return null; }
      return resolveSubtitleComp(comp);
    };
    var spacingStatus = hint(tE, "", 18);
    var spacingRow = function (parent, label, initial, step, minVal, key, tip) {
      var row = labeledRow(parent, label);
      var minus = row.add("button", undefined, "−"); minus.preferredSize = [26, 22];
      var fld = row.add("edittext", undefined, String(initial)); fld.characters = 6;
      var plus = row.add("button", undefined, "+"); plus.preferredSize = [26, 22];
      if (tip) fld.helpTip = tip;
      var clamp = function (v) { if (isNaN(v)) v = initial; if (v < minVal) v = minVal; return Math.round(v * 1000) / 1000; };
      var commit = function () { saveSetting(key, fld.text); };
      minus.onClick = function () { fld.text = String(clamp(parseFloat(fld.text) - step)); commit(); };
      plus.onClick  = function () { fld.text = String(clamp(parseFloat(fld.text) + step)); commit(); };
      fld.onChange  = function () { fld.text = String(clamp(parseFloat(fld.text))); commit(); };
      return { group: row, field: fld };
    };
    var presetRow = labeledRow(tE, "Predefinido:");
    var applySpacingPreset = function (wg, mg, lg) {
      wordGapInput.text = String(wg); saveSetting(WORD_GAP_KEY, wg);
      minGapInput.text  = String(mg); saveSetting(MIN_GAP_KEY, mg);
      lineGapInput.text = String(lg); saveSetting(LINE_GAP_KEY, lg);
      spacingStatus.text = "Preset aplicado. Use o botão abaixo para ver na comp.";
    };
    drawnButton(presetRow, "Compacto", 72, 22, "ghost").onClick = function () { applySpacingPreset(0.8, 0.12, 0.12); };
    drawnButton(presetRow, "Normal", 64, 22, "ghost").onClick = function () { applySpacingPreset(1.0, 0.16, 0.20); };
    drawnButton(presetRow, "Arejado", 64, 22, "ghost").onClick = function () { applySpacingPreset(1.45, 0.24, 0.32); };
    var adjBtn = drawnButton(tE, "▶  Aplicar espaçamento (preserva timing)", 300, 28, "primary");
    adjBtn.alignment = ["left", "top"];
    adjBtn.helpTip = "Recalcula apenas as posicoes com a medicao real. NAO altera inPoint/outPoint, texto, fonte nem a composicao das linhas.";
    adjBtn.onClick = function () {
      var comp = activeComp(); if (!comp) return;
      var n = adjustSpacingOnly(comp, false);
      if (n >= 0) spacingStatus.text = n + " palavra(s) reposicionada(s). Timing intacto.";
    };
    var fineBody = makeDisclosure(tE, "Ajuste avançado", false);
    sectionHeader(fineBody, "Valores brutos");
    wordGapInput = spacingRow(fineBody, "Gap palavras:", getSetting(WORD_GAP_KEY) || String(DEFAULT_WORD_GAP_MULT), 0.05, 0, WORD_GAP_KEY,
      "Multiplicador da largura REAL do espaco da fonte. 1 = espaco normal, 1.4 = mais arejado.").field;
    minGapInput = spacingRow(fineBody, "Gap mínimo:", getSetting(MIN_GAP_KEY) || String(DEFAULT_MIN_GAP_FACTOR), 0.02, 0, MIN_GAP_KEY,
      "Piso de seguranca em fracao do corpo da fonte.").field;
    lineGapInput = spacingRow(fineBody, "Gap linhas:", getSetting(LINE_GAP_KEY) || String(DEFAULT_LINE_GAP_FACT), 0.05, 0, LINE_GAP_KEY,
      "Folga vertical extra entre linhas, em fracao do corpo da fonte.").field;
    var fbRow = fineBody.add("group");
    drawnButton(fbRow, "Só nas selecionadas", 140, 24, "ghost").onClick = function () {
      var comp = activeComp(); if (!comp) return;
      var n = adjustSpacingOnly(comp, true);
      if (n >= 0) spacingStatus.text = n + " palavra(s) reposicionada(s).";
    };
    var sweepBtn = drawnButton(fbRow, "Varredura anti-colisão", 160, 24, "ghost");
    sweepBtn.helpTip = "Nao redistribui nada: empurra apenas o que estiver encostando e recentraliza a linha.";
    sweepBtn.onClick = function () {
      var comp = activeComp(); if (!comp) return;
      var fixed = sweepSpacing(comp, false);
      if (fixed < 0) return;
      spacingStatus.text = fixed === 0 ? "Nenhuma colisão encontrada." : fixed + " colisão(ões) corrigida(s).";
    };
    sectionHeader(fineBody, "Refazer do zero");
    var relayoutBtn = drawnButton(fineBody, "⚠ Refazer layout completo", 200, 24, "ghost");
    relayoutBtn.helpTip = "Reaplica fonte, tamanho, Max Palavras e Max Linhas atuais. Refaz as quebras de linha e os tempos de saida.";
    relayoutBtn.onClick = function () {
      var comp = activeComp(); if (!comp) return;
      if (!confirm("Refazer o layout do zero?\n\nIsto re-quebra as linhas e recalcula os tempos de saida\n" +
                   "usando Fonte, Tamanho, Max Palavras e Max Linhas atuais.")) return;
      var n = relayoutComp(comp, false);
      if (n > 0) spacingStatus.text = "Layout refeito em " + n + " frase(s).";
    };

    // ── Sincronia ────────────────────────────────────────────────────────────
    var tY = tPage("sync");
    sectionTitle(tY, "Sincronia", "Aplicado automaticamente ao gerar.");
    leadFramesInput = addSlider(tY, "Antecipar (frames):", LEAD_FRAMES_KEY, 0, 15, DEFAULT_LEAD_FRAMES, 0,
      "Quantos frames ANTES do timestamp do Whisper a legenda aparece/some.\nPadrao: " + DEFAULT_LEAD_FRAMES + ". Se as legendas parecerem atrasadas, aumente.");
    minWordDurInput = addSlider(tY, "Duração mínima (s):", MIN_WORD_DUR_KEY, 0, 1.5, DEFAULT_MIN_WORD_DUR, 2,
      "Tempo minimo que uma legenda fica na tela. Evita palavra que 'pisca'.");
    maxGapInput = addSlider(tY, "Fechar buraco até (s):", MAX_GAP_KEY, 0, 1.0, DEFAULT_MAX_GAP_CLOSE, 2,
      "Silencios menores que isso entre duas legendas sao fechados (anti-piscada).");
    tailHoldInput = addSlider(tY, "Segurar após a fala (s):", TAIL_HOLD_KEY, 0, 3.0, DEFAULT_TAIL_HOLD, 2,
      "Quanto a legenda ainda fica na tela DEPOIS da fala terminar.");

    // ── IA e correcao ────────────────────────────────────────────────────────
    var tG = tPage("ai");
    sectionTitle(tG, "IA e correção", "Revisão do texto transcrito: IA, glossário, regras de termos.");
    var gP = labeledRow(tG, "IA verifica:");
    var aiProvDrop = gP.add("dropdownlist", undefined, []);
    var apAtual = aiProviderConfig().id, apSel = 0, api;
    for (api = 0; api < AI_PROVIDERS.length; api++) {
      aiProvDrop.add("item", AI_PROVIDERS[api].label);
      if (AI_PROVIDERS[api].id === apAtual) apSel = api;
    }
    aiProvDrop.selection = apSel;
    aiProvDrop.preferredSize = [200, 22];
    var btnTestarIa = drawnButton(gP, "Testar", 56, 22, "ghost");
    btnTestarIa.helpTip = "Manda uma frase de teste pra IA escolhida e diz se chave, endereco e modelo estao certos.";
    btnTestarIa.onClick = testAiProvider;
    var gRk = labeledRow(tG, "Chave:");
    var aiKeyInput = gRk.add("edittext", undefined, ""); aiKeyInput.characters = 30;
    aiKeyInput.helpTip = "Chave do servico escolhido. Em Ollama / LM Studio pode ficar vazia.";
    aiKeyInput.onChange = function () {
      var p = AI_PROVIDERS[aiProvDrop.selection ? aiProvDrop.selection.index : 0];
      setAiKeyFor(p.id, this.text);
    };
    var gRb = labeledRow(tG, "Endereço:");
    var aiBaseInput = gRb.add("edittext", undefined, ""); aiBaseInput.characters = 30;
    aiBaseInput.helpTip = "Base da API (termina em /v1). Vazio = o padrao do servico.";
    aiBaseInput.onChange = function () { saveSetting(AI_BASE_URL_KEY, this.text); };
    var gRm = labeledRow(tG, "Modelo:");
    var aiModelInput = gRm.add("edittext", undefined, ""); aiModelInput.characters = 30;
    aiModelInput.helpTip = "Nome do modelo. Os nomes mudam com o tempo: confira no site do servico.";
    aiModelInput.onChange = function () { saveSetting(AI_MODEL_KEY, this.text); };
    var aiProvNote = hint(tG, "", 30);
    var aplicarProvedorUI = function (reposicionar) {
      var prov = AI_PROVIDERS[aiProvDrop.selection ? aiProvDrop.selection.index : 0];
      if (reposicionar) { aiBaseInput.text = ""; aiModelInput.text = ""; saveSetting(AI_BASE_URL_KEY, ""); saveSetting(AI_MODEL_KEY, ""); }
      aiKeyInput.text = getAiKeyFor(prov.id);
      aiBaseInput.text = getSetting(AI_BASE_URL_KEY) || prov.base;
      aiModelInput.text = getSetting(AI_MODEL_KEY) || prov.model;
      aiProvNote.text = prov.note;
      relayout();
    };
    aiProvDrop.onChange = function () {
      if (!this.selection) return;
      saveSetting(AI_PROVIDER_KEY, AI_PROVIDERS[this.selection.index].id);
      aplicarProvedorUI(true);
    };
    aplicarProvedorUI(false);
    var aiVerifyCheckbox = tG.add("checkbox", undefined, "Verificar com IA automaticamente após gerar");
    aiVerifyCheckbox.value = getSetting(AI_VERIFY_KEY) !== "false";
    aiVerifyCheckbox.helpTip = "Compara cada frase com o glossario acumulado e o nome da comp, e mostra um diff antes de aplicar qualquer mudanca.";
    aiVerifyCheckbox.onClick = function () { saveSetting(AI_VERIFY_KEY, this.value ? "true" : "false"); };
    hint(tG, "Sem a IA configurada, a verificação fica desligada. O que você aceitar entra num glossário que melhora as próximas.", 30);
    sectionHeader(tG, "Revisar");
    var revRow = tG.add("group"); revRow.alignment = ["fill", "top"];
    var btnRev = drawnButton(revRow, "◱ Revisar e corrigir legendas", 210, 26, "primary");
    btnRev.helpTip = "Uma legenda por linha, com o tempo dela. Ao aplicar, so os blocos editados sao refeitos.";
    btnRev.onClick = openBlockReviewWindow;
    var btnApr = drawnButton(revRow, "Aprendido", 76, 26, "ghost");
    btnApr.helpTip = "O que o AeWhisper aprendeu com as suas correcoes (e como esquecer uma regra).";
    btnApr.onClick = openLearningWindow;
    var btnRegras = drawnButton(revRow, "Regras", 60, 26, "ghost");
    btnRegras.helpTip = "Regras de termos: \"Persona\" sempre assim. Valem ao gerar e na revisao.";
    btnRegras.onClick = function () { openRulesWindow(); };

    // ── Ferramentas ──────────────────────────────────────────────────────────
    var tF = tPage("tools");
    sectionTitle(tF, "Ferramentas", "Utilitários de projeto e de camadas.");
    var btnLimpar = drawnButton(tF, "Limpar projeto...", 180, 26, "ghost");
    btnLimpar.alignment = ["left", "top"];
    btnLimpar.helpTip = "Acha arquivos offline, as comps que os usam e as legendas orfas. Mostra a lista antes de remover; Ctrl+Z desfaz.";
    btnLimpar.onClick = openCleanupWindow;
    sectionHeader(tF, "Camadas");
    var toolRow = tF.add("group"); toolRow.alignment = ["fill", "top"];
    var toolPick = toolRow.add("dropdownlist", undefined, [
      "Guias de segurança",
      "Combinar camadas selecionadas",
      "Organizar palavras em linha",
      "Combinar por tempo de saída",
      "Reajustar layout das legendas",
      "Verificar timing e sobreposição"
    ]);
    toolPick.selection = 0;
    toolPick.preferredSize = [240, 22];
    drawnButton(toolRow, "Aplicar", 64, 22, "ghost").onClick = function () {
      var idx = toolPick.selection ? toolPick.selection.index : 0;
      var comp = app.project.activeItem instanceof CompItem ? resolveSubtitleComp(app.project.activeItem) : null;
      var needComp = function () { if (!comp) alert("Abra a composicao de legendas primeiro."); return !!comp; };
      if (idx === 0) { createSafeAreaGuides(); return; }
      if (idx === 1) { combineSelectedTextLayers(); return; }
      if (idx === 2) { arrangeWordsSideBySide(); return; }
      if (idx === 3) { combineGroupsByEndTime(); return; }
      if (idx === 4) {
        if (!needComp()) return;
        var n = relayoutComp(comp, false);
        alert(n ? ("Layout reajustado em " + n + " frases.") : "Nada a reajustar.");
        return;
      }
      if (idx === 5) {
        if (!needComp()) return;
        app.beginUndoGroup("Whisper: Ajuste de timing");
        var summary = autoFixCompTiming(comp);
        app.endUndoGroup();
        alert(summary ? ("Ajustado: " + summary + ".") : "Nenhum problema de timing ou sobreposicao encontrado.");
      }
    };

    // ── Servidor ─────────────────────────────────────────────────────────────
    var tV = tPage("srv");
    sectionTitle(tV, "Servidor", "Quem liga e desliga o servidor de transcrição (Whisper).");
    var gR4 = labeledRow(tV, "Modo:");
    var SERVER_MODE_ITEMS = [
      ["auto",   "Automático: liga ao gerar, desliga no fim"],
      ["keep",   "Ligar ao gerar e deixar ligado"],
      ["manual", "Manual: eu abro o INICIAR SERVIDOR.bat"]
    ];
    var serverModeDrop = gR4.add("dropdownlist", undefined, []);
    var smi, smSel = 0, smAtual = getServerMode();
    for (smi = 0; smi < SERVER_MODE_ITEMS.length; smi++) {
      serverModeDrop.add("item", SERVER_MODE_ITEMS[smi][1]);
      if (SERVER_MODE_ITEMS[smi][0] === smAtual) smSel = smi;
    }
    serverModeDrop.selection = smSel;
    serverModeDrop.preferredSize = [280, 22];
    serverModeDrop.helpTip =
      "Automatico: o Gerar Legenda liga o servidor, transcreve a fila e desliga no fim (libera a VRAM).\n" +
      "Ligar e deixar ligado: bom se voce gera varias vezes seguidas.\nManual: o painel nunca liga nem desliga nada.";
    if ($.os.indexOf("Windows") === -1) serverModeDrop.enabled = false;
    serverModeDrop.onChange = function () {
      if (!this.selection) return;
      saveSetting(SERVER_MODE_KEY, SERVER_MODE_ITEMS[this.selection.index][0]);
      try { pintarStatus(fetchServerHealth()); } catch (e) {}
    };
    var gR5 = labeledRow(tV, "Pasta server:");
    var serverDirInput = gR5.add("edittext", undefined, getSetting(SERVER_DIR_KEY) || ""); serverDirInput.characters = 24;
    serverDirInput.helpTip = "Pasta \"server\" do AeWhisper (a que tem o whisperAPI.py). Vazio = o painel acha sozinho.";
    serverDirInput.onChange = function () { saveSetting(SERVER_DIR_KEY, this.text); };
    drawnButton(gR5, "...", 30, 22, "ghost").onClick = function () {
      var f = Folder.selectDialog("Escolha a pasta \"server\" (a que tem o whisperAPI.py)");
      if (!f) return;
      if (!isServerDirValid(f)) { alert(serverDirProblem(f)); return; }
      serverDirInput.text = f.fsName; saveSetting(SERVER_DIR_KEY, f.fsName);
    };

    // ── Barra de acao da Transcricao (sempre visivel) ────────────────────────
    var tBar = pageT.add("group");
    tBar.orientation = "column"; tBar.alignChildren = ["fill", "top"]; tBar.alignment = ["fill", "bottom"];
    tBar.margins = [10, 6, 10, 8]; tBar.spacing = 4;
    setBg(tBar, UI_C.panel);
    queueLabel = tBar.add("statictext", undefined, "Fila vazia");
    queueLabel.alignment = ["fill", "center"]; queueLabel.visible = false;
    queueList = tBar.add("listbox", undefined, []);
    queueList.preferredSize = [-1, 70]; queueList.visible = false;
    progressGroup = tBar.add("group"); progressGroup.orientation = "column"; progressGroup.alignChildren = ["fill", "top"]; progressGroup.visible = false;
    progressLabel = progressGroup.add("statictext", undefined, ""); progressLabel.alignment = ["fill", "center"];
    var progRow = progressGroup.add("group"); progRow.orientation = "row"; progRow.alignChildren = ["fill", "center"];
    progressBar = progRow.add("progressbar", undefined, 0, 100); progressBar.preferredSize = [-1, 8]; progressBar.alignment = ["fill", "center"];
    uiCancelBtn = drawnButton(progRow, "Cancelar", 72, 22, "ghost");
    uiCancelBtn.onClick = function () { cancelEverything(); };
    var actRow = tBar.add("group"); actRow.orientation = "row"; actRow.alignChildren = ["left", "center"];
    actRow.add("statictext", undefined, "Modo:");
    transcriptionLevelDropdown = actRow.add("dropdownlist", undefined, ["Sentence", "Sentence + Word Timing", "Word Cascade"]);
    transcriptionLevelDropdown.preferredSize = [190, 24];
    var sm = parseInt(getSetting(TRANSCRIPTION_MODE_KEY) || "0", 10);
    transcriptionLevelDropdown.selection = (sm >= 0 && sm <= 2) ? sm : 0;
    transcriptionLevelDropdown.onChange = function () { saveSetting(TRANSCRIPTION_MODE_KEY, String(this.selection.index)); };
    var actSp = actRow.add("group"); actSp.alignment = ["fill", "center"];
    uiResumeBtn = drawnButton(actRow, "↩ Retomar", 84, 30, "ghost");
    uiResumeBtn.visible = hasCheckpoint();
    uiResumeBtn.onClick = function () { resumeFromCheckpoint(true); };
    var genBtn = drawnButton(actRow, "▶  Gerar Legenda", 150, 30, "primary");
    genBtn.helpTip = "Transcreve as comps selecionadas (ou a ativa) e cria as camadas. Sem animacao: anime depois na aba Animacao.";
    genBtn.onClick = generateSubtitles;

    // ════════════════════════════════════════════════════════════════════════
    // ABA 2: ANIMACAO
    // ════════════════════════════════════════════════════════════════════════
    var mState = {
      combo: loadMotionCombo(),
      favs: loadMotionFavs(),
      mine: loadMotionUserCombos(),
      cat: getSetting(MOTION_CAT_KEY) || "combos",
      query: "",
      page: 0,
      cards: [],
      lastMine: null
    };

    var aBody = pageA.add("group");
    aBody.orientation = "row"; aBody.alignChildren = ["fill", "fill"]; aBody.alignment = ["fill", "fill"]; aBody.spacing = 0;

    var A_NAV = [{ header: "Animações" }];
    var ci;
    for (ci = 0; ci < 5; ci++) A_NAV.push({ id: MOTION_CATEGORIES[ci].id, label: MOTION_CATEGORIES[ci].label });
    A_NAV.push({ header: "Biblioteca" });
    A_NAV.push({ id: "favs", label: "Favoritos" });
    A_NAV.push({ id: "mine", label: "Meus combos" });
    A_NAV.push({ header: "Ferramentas" });
    A_NAV.push({ id: "box", label: "Caixa atr\u00E1s" });
    A_NAV.push({ id: "tools", label: "Zoom, assar, autom\u00E1tico" });

    var aRight, gridArea, gridHolder, toolsArea, pageLbl, statusA, slotChips = {}, renderGrid, syncInspector;

    var aNav = buildSideNav(aBody, A_NAV, mState.cat, function (id) {
      mState.cat = id; mState.page = 0;
      saveSetting(MOTION_CAT_KEY, id);
      searchBox.text = ""; mState.query = "";
      renderGrid();
    });

    aRight = aBody.add("group");
    aRight.orientation = "column"; aRight.alignChildren = ["fill", "top"]; aRight.alignment = ["fill", "fill"];
    aRight.margins = [10, 8, 10, 6]; aRight.spacing = 6;

    // busca + paginacao
    var sRow = aRight.add("group"); sRow.orientation = "row"; sRow.alignChildren = ["left", "center"]; sRow.alignment = ["fill", "top"];
    var lupa = sRow.add("statictext", undefined, "⌕"); setFg(lupa, UI_C.muted);
    var searchBox = sRow.add("edittext", undefined, ""); searchBox.characters = 22;
    searchBox.helpTip = "Busca em todas as animacoes e combos.";
    var sSp = sRow.add("group"); sSp.alignment = ["fill", "center"];
    var prevPg = drawnButton(sRow, "◀", 26, 22, "ghost");
    pageLbl = sRow.add("statictext", undefined, "1/1"); pageLbl.preferredSize = [40, 18]; pageLbl.justify = "center";
    setFg(pageLbl, UI_C.muted);
    var nextPg = drawnButton(sRow, "▶", 26, 22, "ghost");
    searchBox.onChanging = function () { mState.query = this.text; mState.page = 0; renderGrid(); };
    prevPg.onClick = function () { if (mState.page > 0) { mState.page--; renderGrid(); } };
    nextPg.onClick = function () { mState.page++; renderGrid(); };

    var aStack = aRight.add("group");
    aStack.orientation = "stack"; aStack.alignChildren = ["fill", "top"]; aStack.alignment = ["fill", "fill"];
    gridArea = aStack.add("group"); gridArea.orientation = "column"; gridArea.alignChildren = ["left", "top"]; gridArea.alignment = ["fill", "fill"];
    gridHolder = gridArea.add("group"); gridHolder.orientation = "column"; gridHolder.alignChildren = ["left", "top"]; gridHolder.spacing = 8;
    var toolStack = aStack.add("group"); toolStack.orientation = "stack"; toolStack.alignChildren = ["fill", "top"]; toolStack.alignment = ["fill", "fill"];
    toolsArea = toolStack.add("group"); toolsArea.orientation = "column"; toolsArea.alignChildren = ["fill", "top"]; toolsArea.alignment = ["fill", "fill"]; toolsArea.spacing = 6;
    var boxArea = toolStack.add("group"); boxArea.orientation = "column"; boxArea.alignChildren = ["fill", "top"]; boxArea.alignment = ["fill", "fill"]; boxArea.spacing = 6;

    // ── Ferramentas de animacao ──────────────────────────────────────────────
    sectionTitle(toolsArea, "Zoom, assar e autom\u00E1tico", "O que acontece sozinho ao gerar, o zoom r\u00EDtmico e o acabamento para render.");
    var autoMotion = toolsArea.add("checkbox", undefined, "Aplicar o combo atual automaticamente ao gerar legendas");
    autoMotion.value = getSetting(MOTION_AUTO_KEY) === "true";
    autoMotion.helpTip = "Desligado (padrao): a transcricao so cria as camadas. Ligado: ao terminar, aplica o combo escolhido aqui em todas as legendas.";
    autoMotion.onClick = function () { saveSetting(MOTION_AUTO_KEY, this.value ? "true" : "false"); };
    sectionHeader(toolsArea, "Zoom rítmico");
    zoomRhythmCheckbox = toolsArea.add("checkbox", undefined, "Aplicar zoom rítmico ao gerar");
    zoomRhythmCheckbox.value = getSetting(ZOOM_RHYTHM_KEY) === "true";
    zoomRhythmCheckbox.onClick = function () { saveSetting(ZOOM_RHYTHM_KEY, this.value ? "true" : "false"); };
    var zVals = toolsArea.add("group"); zVals.orientation = "row"; zVals.alignChildren = ["left", "center"];
    zVals.add("statictext", undefined, "Aproxima %:");
    zoomInInput = zVals.add("edittext", undefined, getSetting(ZOOM_IN_KEY) || String(DEFAULT_ZOOM_IN_PCT)); zoomInInput.characters = 5;
    zVals.add("statictext", undefined, "Afasta %:");
    zoomOutInput = zVals.add("edittext", undefined, getSetting(ZOOM_OUT_KEY) || String(DEFAULT_ZOOM_OUT_PCT)); zoomOutInput.characters = 5;
    zoomInInput.onChange  = function () { saveSetting(ZOOM_IN_KEY,  this.text); };
    zoomOutInput.onChange = function () { saveSetting(ZOOM_OUT_KEY, this.text); };
    var zNow = drawnButton(toolsArea, "Aplicar zoom rítmico na comp agora", 240, 26, "ghost");
    zNow.alignment = ["left", "top"];
    zNow.onClick = function () {
      var comp = app.project.activeItem instanceof CompItem ? resolveSubtitleComp(app.project.activeItem) : null;
      if (!comp) {
        for (var i = 1; i <= app.project.numItems; i++) {
          var it = app.project.item(i);
          if (it instanceof CompItem && (it.name.substring(0, PRECOMP_BASE_NAME.length) === PRECOMP_BASE_NAME || it.name.toLowerCase() === "subtitles")) { comp = it; break; }
        }
      }
      if (!comp) { alert("Nenhum comp de legenda encontrado.\nAbra o comp 'Legenda - [nome]' antes."); return; }
      app.beginUndoGroup("Whisper: Zoom Ritmico");
      try { applyZoomRhythm(comp, getZoomIn(), getZoomOut()); statusA.text = "Zoom aplicado em \"" + comp.name + "\"."; }
      catch (e) { alert("Erro: " + e.toString()); }
      app.endUndoGroup();
    };
    hint(toolsArea, "O zoom rítmico usa keyframes de Escala por bloco. As animações do painel multiplicam por cima, então os dois convivem.", 30);
    sectionHeader(toolsArea, "Assar para o render");
    var bakeBtn = drawnButton(toolsArea, "Assar anima\u00E7\u00E3o em keyframes", 240, 26, "ghost");
    bakeBtn.alignment = ["left", "top"];
    bakeBtn.helpTip = "Converte as express\u00F5es em keyframes nas camadas do 'Em:' l\u00E1 embaixo. Render e preview mais leves; n\u00E3o d\u00E1 mais para ajustar pelo painel (Ctrl+Z desfaz).";
    hint(toolsArea, "Usa o alvo escolhido em \u201CEm:\u201D. Visual id\u00EAntico, render mais leve. Depois de assar, o painel n\u00E3o ajusta mais essas camadas; Ctrl+Z desfaz.", 30);

    // ── Caixa atras da palavra ───────────────────────────────────────────────
    var bState = loadBoxStyle();
    sectionTitle(boxArea, "Caixa atr\u00E1s", "Uma tarja que acompanha o tamanho real de cada palavra e anima junto com ela.");
    var boxColor = createColorControl(boxArea, "Cor da caixa:", bState.color, function (rgb) { bState.color = [rgb[0], rgb[1], rgb[2]]; saveBoxStyle(bState); });
    var boxNum = function (label, key, lo, hi, tip) {
      var row = labeledRow(boxArea, label);
      var sl = row.add("slider", undefined, bState[key], lo, hi); sl.preferredSize = [140, 16];
      var bx = row.add("edittext", undefined, String(Math.round(bState[key]))); bx.characters = 4;
      row.add("statictext", undefined, "%");
      if (tip) { sl.helpTip = tip; bx.helpTip = tip; }
      var commit = function (v) { v = parseFloat(v); if (isNaN(v)) v = bState[key]; v = Math.max(lo, Math.min(hi, Math.round(v))); bState[key] = v; bx.text = String(v); try { sl.value = v; } catch (e) {} saveBoxStyle(bState); };
      sl.onChanging = function () { bx.text = String(Math.round(this.value)); };
      sl.onChange = function () { commit(this.value); };
      bx.onChange = function () { commit(this.text); };
      return { slider: sl, box: bx, set: function (v) { bx.text = String(Math.round(v)); try { sl.value = v; } catch (e) {} } };
    };
    var boxPad = boxNum("Folga:", "pad", 0, 100, "Espa\u00E7o em volta do texto, em % da altura da letra.");
    var boxRound = boxNum("Arredondamento:", "round", 0, 50, "0 = canto reto, 50 = p\u00EDlula.");
    var boxOp = boxNum("Opacidade:", "opacity", 0, 100, "Segue tamb\u00E9m a opacidade da palavra (fade, etc.).");
    var boxTRow = labeledRow(boxArea, "Em:");
    var BOX_TARGETS = ["all", "hl", "sel", "cti"];
    var boxTarget = boxTRow.add("dropdownlist", undefined, ["Todas as legendas da comp", "S\u00F3 palavras destacadas", "Camadas selecionadas", "Frase sob a agulha"]);
    boxTarget.preferredSize = [200, 22];
    var btSel = arrayIndexOf(BOX_TARGETS, bState.target); boxTarget.selection = btSel < 0 ? 0 : btSel;
    boxTarget.onChange = function () { if (this.selection) { bState.target = BOX_TARGETS[this.selection.index]; saveBoxStyle(bState); } };
    var boxBtns = boxArea.add("group"); boxBtns.orientation = "row";
    var boxApply = drawnButton(boxBtns, "\u25B6  Aplicar caixa", 130, 28, "primary");
    var boxRem = drawnButton(boxBtns, "Remover caixas", 110, 26, "ghost");
    hint(boxArea, "Cada caixa \u00E9 uma camada de forma \u201CAEW Box\u201D logo abaixo da palavra, ligada a ela. Aplicar de novo s\u00F3 atualiza cor e medidas.", 30);
    var syncBoxUI = function () {
      bState = loadBoxStyle();
      try { boxColor.set(bState.color); } catch (e) {}
      boxPad.set(bState.pad); boxRound.set(bState.round); boxOp.set(bState.opacity);
      var i2 = arrayIndexOf(BOX_TARGETS, bState.target); boxTarget.selection = i2 < 0 ? 0 : i2;
    };
    boxApply.onClick = function () {
      var tg = collectMotionTargets(bState.target);
      if (!tg.layers.length) { alert(tg.erro); return; }
      app.beginUndoGroup("AeWhisper: Caixa");
      var r = null;
      try { r = applyBoxToLayers(tg.layers, bState); } catch (e) { alert("Erro: " + e.toString()); }
      app.endUndoGroup();
      if (r) statusA.text = "Caixa: " + r.applied + " criada(s), " + r.updated + " atualizada(s)" + (r.failed ? ", " + r.failed + " falha(s)" : "") + ".";
    };
    boxRem.onClick = function () {
      var tg = collectMotionTargets(bState.target);
      if (!tg.layers.length) { alert(tg.erro); return; }
      app.beginUndoGroup("AeWhisper: Remover caixas");
      var n = 0;
      for (var i = 0; i < tg.layers.length; i++) if (removeBoxFromLayer(tg.layers[i])) n++;
      app.endUndoGroup();
      statusA.text = n + " caixa(s) removida(s).";
    };

    // ── Inspetor (slots + ajustes + aplicar) ─────────────────────────────────
    var insp = pageA.add("group");
    insp.orientation = "column"; insp.alignChildren = ["fill", "top"]; insp.alignment = ["fill", "bottom"];
    insp.margins = [10, 6, 10, 8]; insp.spacing = 5;
    setBg(insp, UI_C.panel);

    var chipRow = insp.add("group"); chipRow.orientation = "row"; chipRow.alignChildren = ["left", "center"]; chipRow.spacing = 6;
    var si;
    for (si = 0; si < MOTION_SLOTS.length; si++) {
      (function (slot) {
        var chip = drawnButton(chipRow, MOTION_SLOT_LABEL[slot], 140, 22, "chip");
        chip.helpTip = "Clique para limpar este slot.";
        chip.onClick = function () {
          mState.combo[slot] = null;
          if (slot === "in") mState.combo.durIn = 0;
          if (slot === "out") mState.combo.durOut = 0;
          syncInspector(); renderGrid();
        };
        slotChips[slot] = chip;
      })(MOTION_SLOTS[si]);
    }

    var parRow = insp.add("group"); parRow.orientation = "row"; parRow.alignChildren = ["left", "center"]; parRow.spacing = 4;
    parRow.add("statictext", undefined, "Entrada");
    var durInBox = parRow.add("edittext", undefined, "0"); durInBox.characters = 3;
    parRow.add("statictext", undefined, "f   Saída");
    var durOutBox = parRow.add("edittext", undefined, "0"); durOutBox.characters = 3;
    parRow.add("statictext", undefined, "f   Intensidade");
    var amtSlider = parRow.add("slider", undefined, 100, 0, 200); amtSlider.preferredSize = [90, 16];
    var amtBox = parRow.add("edittext", undefined, "100"); amtBox.characters = 4;
    parRow.add("statictext", undefined, "%   Escalonar");
    var stagBox = parRow.add("edittext", undefined, "2"); stagBox.characters = 3;
    parRow.add("statictext", undefined, "f");
    durInBox.helpTip = "Duracao da entrada em frames. Nunca passa de metade do tempo da palavra na tela.";
    durOutBox.helpTip = "Duracao da saida em frames.";
    amtSlider.helpTip = amtBox.helpTip = "Quanto movimento: 100% = o preset como foi desenhado. A opacidade nao muda.";
    stagBox.helpTip = "Palavras que aparecem JUNTAS entram uma depois da outra, em ordem de leitura, com esse atraso. 0 = todas juntas.";

    var kRow = insp.add("group"); kRow.orientation = "row"; kRow.alignChildren = ["left", "center"];
    var kColor = createColorControl(kRow, "Cor ao falar:", mState.combo.karaColor, function (rgb) {
      mState.combo.karaColor = [rgb[0], rgb[1], rgb[2]]; saveMotionCombo(mState.combo);
    });
    var spdGrp = kRow.add("group"); spdGrp.orientation = "row"; spdGrp.alignChildren = ["left", "center"];
    spdGrp.add("statictext", undefined, "   Velocidade da ênfase");
    var spdBox = spdGrp.add("edittext", undefined, "100"); spdBox.characters = 4;
    spdGrp.add("statictext", undefined, "%");

    var vRow = insp.add("group"); vRow.orientation = "row"; vRow.alignChildren = ["left", "center"]; vRow.spacing = 4;
    var voiceChk = vRow.add("checkbox", undefined, "\u00CAnfase da voz:");
    voiceChk.helpTip = "Usa a \u00EAnfase que o servidor mediu na fala (volume, tom, dura\u00E7\u00E3o) e as palavras destacadas. " +
      "Palavra dita com mais for\u00E7a anima mais forte; as bem enfatizadas trocam de entrada.";
    vRow.add("statictext", undefined, "fortes entram com");
    var VOICE_INS = [null], voiceNames = ["(a mesma)"], vi;
    for (vi = 0; vi < MOTION_PRESETS.length; vi++) if (MOTION_PRESETS[vi].slot === "in") { VOICE_INS.push(MOTION_PRESETS[vi].id); voiceNames.push(MOTION_PRESETS[vi].name); }
    var voiceInDrop = vRow.add("dropdownlist", undefined, voiceNames); voiceInDrop.preferredSize = [120, 22];
    vRow.add("statictext", undefined, "  for\u00E7a +");
    var voiceBoostBox = vRow.add("edittext", undefined, "60"); voiceBoostBox.characters = 3;
    vRow.add("statictext", undefined, "%");
    voiceBoostBox.helpTip = "Quanto a intensidade cresce na palavra mais enfatizada (as outras, proporcionalmente).";

    var actA = insp.add("group"); actA.orientation = "row"; actA.alignChildren = ["left", "center"];
    actA.add("statictext", undefined, "Em:");
    var targetDrop = actA.add("dropdownlist", undefined, ["Camadas selecionadas", "Todas as legendas da comp", "Só palavras destacadas", "Frase sob a agulha"]);
    var TARGETS = ["sel", "all", "hl", "cti"];
    var tSaved = arrayIndexOf(TARGETS, getSetting(MOTION_TARGET_KEY) || "sel");
    targetDrop.selection = tSaved < 0 ? 0 : tSaved;
    targetDrop.preferredSize = [168, 22];
    targetDrop.onChange = function () { if (this.selection) saveSetting(MOTION_TARGET_KEY, TARGETS[this.selection.index]); };
    var btnLer = drawnButton(actA, "↺ Ler seleção", 86, 26, "ghost");
    btnLer.helpTip = "Le a animacao que ja esta na camada selecionada e traz pro painel pra voce ajustar e reaplicar.";
    var btnRem = drawnButton(actA, "Remover", 60, 26, "ghost");
    btnRem.helpTip = "Tira a animacao do painel das camadas-alvo. Expressoes e efeitos seus nao sao tocados.";
    var btnSalvarCombo = drawnButton(actA, "Salvar combo", 84, 26, "ghost");
    var aSp = actA.add("group"); aSp.alignment = ["fill", "center"];
    var btnAplicar = drawnButton(actA, "▶  Aplicar", 92, 30, "primary");
    statusA = insp.add("statictext", undefined, "");
    statusA.preferredSize = [-1, 16];
    setFg(statusA, UI_C.muted);

    var readParams = function () {
      var c = mState.combo;
      c.durIn = parseInt(durInBox.text, 10) || 0;
      c.durOut = parseInt(durOutBox.text, 10) || 0;
      c.amount = parseFloat(amtBox.text); if (isNaN(c.amount)) c.amount = 100;
      c.stagger = parseInt(stagBox.text, 10); if (isNaN(c.stagger)) c.stagger = 0;
      c.speed = parseFloat(spdBox.text); if (isNaN(c.speed)) c.speed = 100;
      c.voice = !!voiceChk.value;
      c.voiceIn = VOICE_INS[voiceInDrop.selection ? voiceInDrop.selection.index : 0];
      c.voiceBoost = parseFloat(voiceBoostBox.text); if (isNaN(c.voiceBoost)) c.voiceBoost = 60;
      mState.combo = normalizeMotionCombo(c);
      saveMotionCombo(mState.combo);
    };

    syncInspector = function () {
      var c = mState.combo = normalizeMotionCombo(mState.combo);
      for (var s = 0; s < MOTION_SLOTS.length; s++) {
        var slot = MOTION_SLOTS[s], p = findMotionPreset(c[slot]), chip = slotChips[slot];
        chip.text = MOTION_SLOT_LABEL[slot] + ": " + (p ? p.name : "—");
        chip.aewActive = !!p;
        repaint(chip);
      }
      durInBox.text = String(c.durIn); durInBox.enabled = !!c["in"];
      durOutBox.text = String(c.durOut); durOutBox.enabled = !!c.out;
      amtBox.text = String(Math.round(c.amount)); try { amtSlider.value = Math.min(200, c.amount); } catch (e) {}
      stagBox.text = String(c.stagger);
      spdBox.text = String(Math.round(c.speed));
      try { kColor.set(c.karaColor); } catch (e2) {}
      var temKara = c.kara === "karaColor", temLoop = !!c.loop;
      kRow.visible = temKara || temLoop;
      spdGrp.visible = temLoop;
      voiceChk.value = !!c.voice;
      var vIdx = arrayIndexOf(VOICE_INS, c.voiceIn); voiceInDrop.selection = vIdx < 0 ? 0 : vIdx;
      voiceBoostBox.text = String(c.voiceBoost);
      voiceInDrop.enabled = voiceBoostBox.enabled = !!c.voice;
      btnAplicar.enabled = !motionComboIsEmpty(c); repaint(btnAplicar);
      saveMotionCombo(c);
    };

    amtSlider.onChanging = function () { amtBox.text = String(Math.round(this.value)); };
    amtSlider.onChange = function () { amtBox.text = String(Math.round(this.value)); readParams(); };
    amtBox.onChange = durInBox.onChange = durOutBox.onChange = stagBox.onChange = spdBox.onChange = voiceBoostBox.onChange = function () { readParams(); syncInspector(); };
    voiceChk.onClick = function () { readParams(); syncInspector(); };
    voiceInDrop.onChange = function () { readParams(); };

    var cardIsSelected = function (cd) {
      var c = mState.combo;
      if (cd.kind === "preset") return c[cd.slot] === cd.key;
      var cb = normalizeMotionCombo(cd.combo);
      return !motionComboIsEmpty(cb) && sameMotionShape(cb, c);
    };

    var runApply = function (comboOverride) {
      readParams();
      var combo = comboOverride || mState.combo;
      var mode = TARGETS[targetDrop.selection ? targetDrop.selection.index : 0];
      var tg = collectMotionTargets(mode);
      if (!tg.layers.length) { alert(tg.erro); return; }
      if (motionComboIsEmpty(combo)) { statusA.text = "Escolha pelo menos uma animação na grade."; return; }
      var fd = tg.comp && tg.comp.frameDuration > 0 ? tg.comp.frameDuration : 1 / 30;
      app.beginUndoGroup("AeWhisper: Animar");
      var r;
      try { r = applyMotionToLayers(tg.layers, combo, fd); }
      catch (e) { alert("Erro ao animar: " + e.toString()); }
      app.endUndoGroup();
      if (r) {
        var partes = [];
        if (r.applied) partes.push(r.applied + " animada(s)");
        if (r.updated) partes.push(r.updated + " ajustada(s)");
        if (r.failed) partes.push(r.failed + " falha(s)");
        if (r.emphasized) partes.push(r.emphasized + " com \u00EAnfase forte");
        statusA.text = (partes.join(", ") || "Nada mudou") + " — " + describeMotionCombo(normalizeMotionCombo(combo));
      }
    };

    var cardHandlers = {
      isSelected: cardIsSelected,
      toggleFav: function (cd) {
        var on = toggleMotionFav(cd.key);
        mState.favs = loadMotionFavs();
        statusA.text = on ? ("★ " + cd.name + " nos favoritos.") : (cd.name + " saiu dos favoritos.");
        if (mState.cat === "favs") renderGrid();
      },
      pick: function (cd) {
        var c = mState.combo;
        if (cd.kind === "preset") {
          if (c[cd.slot] === cd.key) {
            c[cd.slot] = null;
          } else {
            c[cd.slot] = cd.key;
            if (cd.slot === "in") c.durIn = cd.preset.dur;
            if (cd.slot === "out") c.durOut = cd.preset.dur;
          }
        } else {
          var cb = normalizeMotionCombo(cd.combo);
          for (var s = 0; s < MOTION_SLOTS.length; s++) c[MOTION_SLOTS[s]] = cb[MOTION_SLOTS[s]];
          c.durIn = cb.durIn; c.durOut = cb.durOut;
          if (cd.kind === "mine") { c.amount = cb.amount; c.stagger = cb.stagger; c.speed = cb.speed; c.karaColor = cb.karaColor; mState.lastMine = cd.name; }
        }
        syncInspector();
        for (var i = 0; i < mState.cards.length; i++) repaint(mState.cards[i]);
        statusA.text = describeMotionCombo(mState.combo) + "   (duplo clique aplica)";
      },
      apply: function () { runApply(); }
    };

    // Quantas linhas de cartas cabem na area da grade (recalculado no resize).
    var gridRowsFit = function () {
      var h = 0;
      try { h = gridArea.size.height; } catch (e) {}
      if (!(h > 0)) h = 3 * (CARD_H + 8);
      return Math.max(1, Math.floor((h + 8) / (CARD_H + 8)));
    };
    var gridColsFit = function () {
      var w = 0;
      try { w = gridArea.size.width; } catch (e) {}
      if (!(w > 0)) w = 3 * (CARD_W + 8);
      return Math.max(1, Math.floor((w + 8) / (CARD_W + 8)));
    };

    renderGrid = function () {
      var isTools = (mState.cat === "tools" || mState.cat === "box") && mState.query === "";
      gridArea.visible = !isTools; toolStack.visible = isTools;
      toolsArea.visible = mState.cat === "tools"; boxArea.visible = mState.cat === "box";
      prevPg.visible = nextPg.visible = pageLbl.visible = !isTools;
      while (gridHolder.children.length > 0) { try { gridHolder.remove(gridHolder.children[0]); } catch (e) { break; } }
      motionPreview.card = null;
      mState.cards = [];
      if (isTools) { relayout(); return; }
      var cards = motionCardsFor(mState.cat, mState.query, mState.favs, mState.mine);
      var cols = gridColsFit(), rows = gridRowsFit(), per = cols * rows;
      var nPages = Math.max(1, Math.ceil(cards.length / per));
      if (mState.page >= nPages) mState.page = nPages - 1;
      if (mState.page < 0) mState.page = 0;
      pageLbl.text = (mState.page + 1) + "/" + nPages;
      if (cards.length === 0) {
        var vazio = mState.cat === "favs" ? "Nenhum favorito ainda. Clique na ☆ de uma carta."
                  : (mState.cat === "mine" ? "Nenhum combo salvo. Monte um e clique em Salvar combo." : "Nada encontrado.");
        var em = gridHolder.add("statictext", undefined, vazio); setFg(em, UI_C.muted);
      }
      var start = mState.page * per, row = null;
      for (var i = start; i < Math.min(cards.length, start + per); i++) {
        if ((i - start) % cols === 0) { row = gridHolder.add("group"); row.orientation = "row"; row.spacing = 8; row.alignChildren = ["left", "top"]; }
        mState.cards.push(buildMotionCard(row, cards[i], mState, cardHandlers));
      }
      if (mState.cat === "mine") {
        var delRow = gridHolder.add("group");
        if (cards.length > 0) {
          drawnButton(delRow, "Excluir selecionado", 130, 22, "ghost").onClick = function () {
            if (!mState.lastMine) { alert("Clique num combo seu primeiro."); return; }
            if (!confirm("Excluir o combo \"" + mState.lastMine + "\"?")) return;
            var all = loadMotionUserCombos(); delete all[mState.lastMine];
            saveMotionUserCombos(all); mState.mine = all; mState.lastMine = null; renderGrid();
          };
          drawnButton(delRow, "Exportar...", 84, 22, "ghost").onClick = function () {
            var f = File.saveDialog("Salvar combos do AeWhisper", "JSON:*.json");
            if (!f) return;
            if (!/\.json$/i.test(f.name)) f = new File(f.fsName + ".json");
            f.encoding = "UTF-8";
            if (!f.open("w")) { alert("Nao foi possivel gravar o arquivo."); return; }
            f.write(serializeMotionCombos(loadMotionUserCombos())); f.close();
            statusA.text = "Combos exportados para " + f.fsName;
          };
        }
        drawnButton(delRow, "Importar...", 84, 22, "ghost").onClick = function () {
          var f = File.openDialog("Escolha um arquivo de combos (.json)", "JSON:*.json");
          if (!f) return;
          f.encoding = "UTF-8";
          if (!f.open("r")) { alert("Nao foi possivel abrir o arquivo."); return; }
          var txt = f.read(); f.close();
          var r = parseMotionCombosImport(txt, loadMotionUserCombos());
          if (r.error) { alert(r.error); return; }
          saveMotionUserCombos(r.merged); mState.mine = r.merged;
          statusA.text = r.added.length + " combo(s) importado(s)" + (r.renamed.length ? ", " + r.renamed.length + " renomeado(s) para n\u00E3o sobrescrever" : "") +
            (r.skipped ? ", " + r.skipped + " ignorado(s)" : "") + ".";
          renderGrid();
        };
      }
      relayout();
    };

    btnAplicar.onClick = function () { runApply(); };
    bakeBtn.onClick = function () {
      var mode = TARGETS[targetDrop.selection ? targetDrop.selection.index : 0];
      var tg = collectMotionTargets(mode);
      if (!tg.layers.length) { alert(tg.erro); return; }
      if (!confirm("Assar a anima\u00E7\u00E3o de " + tg.layers.length + " camada(s) em keyframes?\n\n" +
                   "O visual fica igual, mas o painel n\u00E3o vai mais conseguir ajustar essas camadas. Ctrl+Z desfaz.")) return;
      var fd = tg.comp && tg.comp.frameDuration > 0 ? tg.comp.frameDuration : 1 / 30;
      app.beginUndoGroup("AeWhisper: Assar animacao");
      var n = 0;
      try { n = bakeMotionOnLayers(tg.layers, fd); } catch (e) { alert("Erro: " + e.toString()); }
      app.endUndoGroup();
      statusA.text = n + " camada(s) assada(s) em keyframes.";
    };
    // Quem troca o combo por fora (preset de Cliente) avisa o painel.
    $.global.aeWhisperMotionChanged = function () {
      try { mState.combo = loadMotionCombo(); syncInspector(); syncBoxUI(); renderGrid(); } catch (e) {}
    };
    btnRem.onClick = function () {
      var mode = TARGETS[targetDrop.selection ? targetDrop.selection.index : 0];
      var tg = collectMotionTargets(mode);
      if (!tg.layers.length) { alert(tg.erro); return; }
      app.beginUndoGroup("AeWhisper: Remover animacao");
      for (var i = 0; i < tg.layers.length; i++) { try { removeMotionFromLayer(tg.layers[i]); } catch (e) {} }
      app.endUndoGroup();
      statusA.text = "Animação removida de " + tg.layers.length + " camada(s).";
    };
    btnLer.onClick = function () {
      var comp = app.project.activeItem;
      var sel = (comp instanceof CompItem) ? comp.selectedLayers : [];
      if (!sel || sel.length === 0) { alert("Selecione uma camada animada pelo painel."); return; }
      var lido = null;
      for (var i = 0; i < sel.length && !lido; i++) lido = readMotionFromLayer(sel[i]);
      if (!lido) { statusA.text = "A camada selecionada não tem animação do AeWhisper."; return; }
      lido.stagger = mState.combo.stagger;
      mState.combo = lido;
      targetDrop.selection = 0;
      syncInspector();
      for (var k = 0; k < mState.cards.length; k++) repaint(mState.cards[k]);
      statusA.text = "Lido: " + describeMotionCombo(lido) + ". Ajuste e clique Aplicar.";
    };
    btnSalvarCombo.onClick = function () {
      readParams();
      if (motionComboIsEmpty(mState.combo)) { alert("Monte um combo primeiro (escolha pelo menos uma animação)."); return; }
      var nome = prompt("Nome do combo:", mState.lastMine || "");
      if (!nome) return;
      nome = String(nome).replace(/^\s+|\s+$/g, "");
      if (nome === "") return;
      var all = loadMotionUserCombos();
      if (all[nome] && !confirm("Ja existe \"" + nome + "\". Sobrescrever?")) return;
      all[nome] = normalizeMotionCombo(mState.combo);
      if (!saveMotionUserCombos(all)) { alert("Nao foi possivel gravar."); return; }
      mState.mine = all; mState.lastMine = nome;
      statusA.text = "Combo \"" + nome + "\" salvo em Meus combos.";
      if (mState.cat === "mine") renderGrid();
    };

    // ── Inicializacao ────────────────────────────────────────────────────────
    try { refreshPresetList(); } catch (e) {}
    for (var tk in tPages) if (tPages.hasOwnProperty(tk)) tPages[tk].host.visible = (tk === tNav.current);
    if (!tPages[tNav.current]) { tNav.pick("lang", true); tPages.lang.host.visible = true; }
    syncInspector();

    win.layout.layout(true);
    renderGrid();
    var pgSalva = getSetting(UI_PAGE_KEY);
    showPage(pgSalva === "a" || pgSalva === "c" ? pgSalva : "t");
    syncScroll();
    var lastFit = gridColsFit() + "x" + gridRowsFit();
    win.onResizing = win.onResize = function () {
      try { this.layout.resize(); } catch (e) {}
      var fit = gridColsFit() + "x" + gridRowsFit();
      if (fit !== lastFit) { lastFit = fit; renderGrid(); }
      syncScroll();
    };
    if (avisarSePermissaoDesligada()) {
      try { statusTxt.text = "ative: Preferências > Scripting & Expressions"; } catch (eP) {}
    }
    return win;
  };

  // ════════════════════════════════════════════════════════════════════════════
  // MODO HTML (painel CEP)
  //
  // O painel HTML (pasta cep/) carrega ESTE MESMO arquivo dentro do After, com
  // $.global.AEW_HEADLESS = true. Nada de janela ScriptUI: em vez dela, cada
  // controle vira um objeto simples ("controle invisivel") com a mesma cara
  // (.text, .value, .selection, .get/.set). Toda a logica existente -- fila,
  // servidor, montagem em lote, revisao, IA -- le esses objetos exatamente
  // como lia os controles de verdade, entao nada disso precisou mudar.
  //
  // O HTML conversa com o After por $.global.AEW_CEP.<funcao>(...), sempre
  // recebendo TEXTO JSON de volta (evalScript so devolve string).
  // ════════════════════════════════════════════════════════════════════════════

  // Cancelar tudo e retomar: antes moravam dentro do botao da UI ScriptUI.
  // Agora os dois paineis chamam a mesma coisa.
  var cancelEverything = function () {
    if ($.global.aeWhisperJob) { $.global.aeWhisperJob.cancelled = true; if (uiResumeBtn) uiResumeBtn.visible = true; }
    $.global.aeWhisperQueue = []; $.global.isProcessingQueue = false;
    if ($.global.aeWhisperVerifyJob) $.global.aeWhisperVerifyJob.cancelled = true;
    if ($.global.aeWhisperRealign) $.global.aeWhisperRealign.cancelled = true;
    cancelInFlightJobs();
    try { cancelServerBoot(); } catch (eB) {}
    try { releaseQueueServer(); } catch (eR) {}
    refreshQueueUI();
  };
  var resumeFromCheckpoint = function (perguntar) {
    if ($.global.aeWhisperJob) { alert("Aguarde ou cancele o processo atual."); return false; }
    var cp = loadCheckpoint();
    if (!cp || !cp.segments) return false;
    if (perguntar !== false && !confirm("Retomar: " + cp.compName + "?")) return false;
    $.global.aeWhisperJob = { compName: cp.compName, segments: cp.segments, nextSeg: cp.nextSeg, isSeparateMode: cp.isSeparateMode, isCascadeMode: cp.isCascadeMode, settings: cp.settings, cancelled: false };
    setProgressVisible(true); updateProgressUI(cp.nextSeg, cp.segments.length);
    if (uiResumeBtn) uiResumeBtn.visible = false;
    app.scheduleTask("$.global.aeWhisperProcessBatch()", 30, false);
    return true;
  };

  // ── Campos do painel HTML: chave da setting -> controle invisivel ─────────
  //   kind: text | check | drop | color
  //   def:  valor padrao quando a setting nao existe
  //   attach: quem recebe o controle (a variavel que a logica le)
  var HEADLESS_FIELDS = [
    { key: FONT_KEY,          kind: "text",  def: DEFAULT_TEXT_FONT_POSTSCRIPT_NAME, attach: function (c) { fontNameInput = c; } },
    { key: FONT_SIZE_KEY,     kind: "text",  def: String(DEFAULT_TEXT_FONT_SIZE),   attach: function (c) { fontSizeInput = c; } },
    { key: STROKE_W_KEY,      kind: "text",  def: String(DEFAULT_TEXT_STROKE_WIDTH), attach: function (c) { strokeWidthInput = c; } },
    { key: MAX_WORDS_KEY,     kind: "text",  def: String(DEFAULT_MAX_WORDS_PER_LINE), attach: function (c) { maxWordsInput = c; } },
    { key: MAX_LINES_KEY,     kind: "text",  def: String(DEFAULT_MAX_LINES),        attach: function (c) { maxLinesInput = c; } },
    { key: SAFE_AREA_KEY,     kind: "text",  def: String(DEFAULT_SAFE_AREA_PERCENT), attach: function (c) { safeAreaInput = c; } },
    { key: WORD_GAP_KEY,      kind: "text",  def: String(DEFAULT_WORD_GAP_MULT),    attach: function (c) { wordGapInput = c; } },
    { key: LINE_GAP_KEY,      kind: "text",  def: String(DEFAULT_LINE_GAP_FACT),    attach: function (c) { lineGapInput = c; } },
    { key: MIN_GAP_KEY,       kind: "text",  def: String(DEFAULT_MIN_GAP_FACTOR),   attach: function (c) { minGapInput = c; } },
    { key: LEAD_FRAMES_KEY,   kind: "text",  def: String(DEFAULT_LEAD_FRAMES),      attach: function (c) { leadFramesInput = c; } },
    { key: MIN_WORD_DUR_KEY,  kind: "text",  def: String(DEFAULT_MIN_WORD_DUR),     attach: function (c) { minWordDurInput = c; } },
    { key: MAX_GAP_KEY,       kind: "text",  def: String(DEFAULT_MAX_GAP_CLOSE),    attach: function (c) { maxGapInput = c; } },
    { key: TAIL_HOLD_KEY,     kind: "text",  def: String(DEFAULT_TAIL_HOLD),        attach: function (c) { tailHoldInput = c; } },
    { key: ZOOM_IN_KEY,       kind: "text",  def: String(DEFAULT_ZOOM_IN_PCT),      attach: function (c) { zoomInInput = c; } },
    { key: ZOOM_OUT_KEY,      kind: "text",  def: String(DEFAULT_ZOOM_OUT_PCT),     attach: function (c) { zoomOutInput = c; } },
    { key: LANGUAGE_KEY,      kind: "text",  def: "pt",                             attach: function (c) { languageInput = c; } },
    { key: BATCH_FOLDER_KEY,  kind: "text",  def: DEFAULT_BATCH_FOLDER,             attach: function (c) { batchPathInput = c; } },
    { key: PIPELINE_AHEAD_KEY, kind: "text", def: String(PIPELINE_AHEAD_DEFAULT),   attach: function (c) { pipelineAheadInput = c; } },
    { key: AUTO_FIT_KEY,      kind: "check", def: "true",  attach: function (c) { autoFitCheckbox = c; } },
    { key: FORCE_RTL_KEY,     kind: "check", def: "false", attach: function (c) { forceRtlCheckbox = c; isRtlMode = c.value; } },
    { key: SMART_WEIGHT_KEY,  kind: "check", def: "false", attach: function (c) { smartWeightCheckbox = c; } },
    { key: HIGHLIGHT_ON_KEY,  kind: "check", def: "false", attach: function (c) { highlightCheckbox = c; } },
    { key: ZOOM_RHYTHM_KEY,   kind: "check", def: "false", attach: function (c) { zoomRhythmCheckbox = c; } },
    { key: SUB_POSITION_KEY,  kind: "drop",  def: "bottom", values: ["bottom", "center"], attach: function (c) { subtitlePositionDropdown = c; } },
    { key: TRANSCRIPTION_MODE_KEY, kind: "drop", def: "0", values: ["0", "1", "2"], attach: function (c) { transcriptionLevelDropdown = c; } },
    { key: COLOR_PRESET_KEY,  kind: "drop",  def: "default", values: objectKeys(COLOR_PRESETS), attach: function (c) { colorPresetDropdown = c; } },
    { key: PLATFORM_KEY,      kind: "drop",  def: "free", values: (function () { var o = []; for (var i = 0; i < PLATFORMS.length; i++) o.push(PLATFORMS[i].id); return o; })(),
      attach: function (c) { platformDropdown = c; } },
    { key: FILL_COLOR_KEY,    kind: "color", def: DEFAULT_TEXT_FILL_COLOR,   attach: function (c) { fillColorControl = c; } },
    { key: STROKE_COLOR_KEY,  kind: "color", def: DEFAULT_TEXT_STROKE_COLOR, attach: function (c) { strokeColorControl = c; } },
    { key: HIGHLIGHT_COL_KEY, kind: "color", def: DEFAULT_HIGHLIGHT_COLOR,   attach: function (c) { highlightColorControl = c; } }
  ];
  var headlessCtrls = {};

  var makeHeadlessCtrl = function (f) {
    var raw = getSetting(f.key), c;
    if (f.kind === "text") {
      c = { text: (raw === null || raw === undefined) ? f.def : String(raw), visible: true, enabled: true };
      c.setValue = function (v) { c.text = String(v); };
    } else if (f.kind === "check") {
      c = { value: String(raw === null || raw === undefined ? f.def : raw) === "true", visible: true };
    } else if (f.kind === "drop") {
      var v = (raw === null || raw === undefined) ? f.def : String(raw);
      // a setting do modo de posicao era gravada como "center"/"bottom";
      // a de modo de transcricao, como indice ("0".."2")
      var idx = arrayIndexOf(f.values, v);
      if (idx < 0) idx = arrayIndexOf(f.values, f.def);
      c = { selection: { index: idx < 0 ? 0 : idx, text: f.values[idx < 0 ? 0 : idx] }, visible: true };
    } else {
      var rgb = parseRgbSetting(raw, f.def);
      c = { rgb: rgb };
      c.get = function () { return c.rgb; };
      c.set = function (x) { c.rgb = x; };
    }
    c.kind = f.kind;
    return c;
  };

  var buildHeadless = function () {
    win = null;
    for (var i = 0; i < HEADLESS_FIELDS.length; i++) {
      var f = HEADLESS_FIELDS[i], c = makeHeadlessCtrl(f);
      headlessCtrls[f.key] = c;
      f.attach(c);
    }
    progressGroup = { visible: false };
    progressLabel = { text: "" };
    progressBar = { value: 0, maxvalue: 100 };
    uiCancelBtn = { visible: true };
    uiResumeBtn = { visible: hasCheckpoint() };
    queueLabel = { text: "Fila vazia", visible: false };
    queueList = { items: [], visible: false,
      removeAll: function () { this.items = []; },
      add: function (t, txt) { this.items.push(String(txt)); return { text: txt }; } };
    presetDropdown = null;
  };

  // Grava uma setting vinda do HTML e atualiza o controle invisivel dela.
  var headlessSet = function (key, value) {
    var v = (value === null || value === undefined) ? "" : String(value);
    saveSetting(key, v);
    var c = headlessCtrls[key];
    if (!c) return true;
    var f = null;
    for (var i = 0; i < HEADLESS_FIELDS.length; i++) if (HEADLESS_FIELDS[i].key === key) f = HEADLESS_FIELDS[i];
    if (c.kind === "text") c.text = v;
    else if (c.kind === "check") { c.value = v === "true"; if (key === FORCE_RTL_KEY) isRtlMode = c.value; }
    else if (c.kind === "drop") { var idx = arrayIndexOf(f.values, v); if (idx < 0) idx = 0; c.selection = { index: idx, text: f.values[idx] }; }
    else if (c.kind === "color") c.rgb = parseRgbSetting(v, f.def);
    return true;
  };

  // Recarrega todos os controles invisiveis (depois de aplicar um preset de
  // cliente, que grava varias settings de uma vez).
  var headlessReload = function () {
    for (var i = 0; i < HEADLESS_FIELDS.length; i++) {
      var f = HEADLESS_FIELDS[i], c = makeHeadlessCtrl(f);
      headlessCtrls[f.key] = c; f.attach(c);
    }
  };

  // ── Funcoes que o HTML chama ─────────────────────────────────────────────
  var J = function (o) { try { return JSON.stringify(o); } catch (e) { return "{\"erro\":\"json\"}"; } };
  var parseArg = function (s, def) {
    if (s === null || s === undefined || s === "") return def;
    if (typeof s !== "string") return s;
    try { return JSON.parse(s); } catch (e) { return def; }
  };
  var guard = function (fn) {
    return function () {
      try { return J(fn.apply(null, arguments)); }
      catch (e) { return J({ erro: String(e && e.message ? e.message : e), linha: e && e.line }); }
    };
  };
  var allSettings = function () {
    var o = {};
    for (var i = 0; i < SETTING_KEYS.length; i++) {
      var k = SETTING_KEYS[i];
      if (k === AI_KEY_KEY) continue;   // credencial nao vai pro HTML a toa
      var v = getSetting(k);
      if (v !== null && v !== undefined) o[k] = v;
    }
    return o;
  };
  // Valor EM USO de cada campo (setting salva ou o padrao), no formato texto
  // das settings: o HTML preenche o formulario direto com isto.
  var effectiveValues = function () {
    var o = {};
    for (var i = 0; i < HEADLESS_FIELDS.length; i++) {
      var f = HEADLESS_FIELDS[i], c = headlessCtrls[f.key];
      if (!c) continue;
      if (c.kind === "text") o[f.key] = c.text;
      else if (c.kind === "check") o[f.key] = c.value ? "true" : "false";
      else if (c.kind === "drop") o[f.key] = f.values[c.selection.index];
      else o[f.key] = c.rgb.join(",");
    }
    return o;
  };
  var clientPresetNames = function () {
    var all = loadPresets(), names = [], k;
    for (k in all) if (all.hasOwnProperty(k)) names.push(k);
    names.sort();
    return names;
  };
  var targetResult = function (tg) { return { comp: tg.comp ? tg.comp.name : "", n: tg.layers.length, erro: tg.erro }; };
  var findSubtitleCompForTools = function () {
    var comp = app.project.activeItem instanceof CompItem ? resolveSubtitleComp(app.project.activeItem) : null;
    if (comp) return comp;
    for (var i = 1; i <= app.project.numItems; i++) {
      var it = app.project.item(i);
      if (it instanceof CompItem && (it.name.substring(0, PRECOMP_BASE_NAME.length) === PRECOMP_BASE_NAME || it.name.toLowerCase() === "subtitles")) return it;
    }
    return null;
  };

  // ── Ponte com a Central ─────────────────────────────────────────────────
  // A Central deixa pedidos no servidor; o painel pergunta (bridgeTick) e executa com
  // o corretor seguro de sempre. So nomes de comp e frases passam por aqui.
  var bridgeActivate = function (nome) {
    if (!nome) return true;
    var atual = app.project.activeItem;
    if (atual instanceof CompItem && atual.name === nome) return true;
    for (var i = 1; i <= app.project.numItems; i++) {
      var it = app.project.item(i);
      if (it instanceof CompItem && it.name === nome) { it.openInViewer(); return true; }
    }
    return false;
  };
  var bridgeHandle = function (rq) {
    var api = $.global.AEW_CEP, p = rq.payload || {}, i;
    var P = function (txt) { return JSON.parse(txt); };
    if (rq.type === "comps") {
      var nomes = [];
      for (i = 1; i <= app.project.numItems; i++) {
        var it = app.project.item(i);
        if (it instanceof CompItem && it.name.indexOf(PRECOMP_BASE_NAME) === 0) nomes.push(it.name);
      }
      var ativo = app.project.activeItem;
      return { comps: nomes, active: (ativo instanceof CompItem) ? ativo.name : "" };
    }
    if (!bridgeActivate(p.comp ? String(p.comp) : "")) return { erro: "A comp \u201c" + p.comp + "\u201d nao existe mais no projeto." };
    if (rq.type === "list")   return P(api.corrList());
    if (rq.type === "apply")  return P(api.corrApply(p.edits || [], p.teach !== false));
    if (rq.type === "retime") return P(api.corrRetime(p.id, p.start, p.end, p.expected));
    if (rq.type === "seek")   return P(api.seek(p.time));
    return { erro: "pedido desconhecido" };
  };
  var bridgeCurl = function (tf, cmdTail, outName) {
    var out = new File(tf.fsName + "/" + outName);
    try { if (out.exists) out.remove(); } catch (e) {}
    runCurlToFile('curl -s -S --max-time 3' + AEW_HDR + cmdTail + ' -o "' + out.fsName.replace(/\\/g, "/") + '"', out);
  };

  var makeCepApi = function () {
    return {
      // estado inicial de tudo que o HTML desenha
      state: guard(function () {
        var provs = [], i;
        for (i = 0; i < AI_PROVIDERS.length; i++) provs.push({ id: AI_PROVIDERS[i].id, label: AI_PROVIDERS[i].label, base: AI_PROVIDERS[i].base, model: AI_PROVIDERS[i].model, note: AI_PROVIDERS[i].note });
        var cores = [], ck = objectKeys(COLOR_PRESETS);
        for (i = 0; i < ck.length; i++) cores.push({ id: ck[i], name: COLOR_PRESETS[ck[i]].name });
        var ap = aiProviderConfig();
        return {
          version: SCRIPT_VERSION, settings: allSettings(), effective: effectiveValues(),
          serverMode: getServerMode(), aiVerify: getSetting(AI_VERIFY_KEY) !== "false",
          aiProvider: ap.id, aiHasKey: !!aiIsReady(ap),
          clientPresets: clientPresetNames(), lastClient: getSetting(LAST_PRESET_KEY) || "",
          colorPresets: cores, platforms: PLATFORMS, aiProviders: provs,
          motion: { presets: MOTION_PRESETS, combos: MOTION_COMBOS, categories: MOTION_CATEGORIES,
                    combo: loadMotionCombo(), favs: loadMotionFavs(), mine: loadMotionUserCombos(), box: loadBoxStyle() },
          resume: hasCheckpoint(), isWindows: $.os.indexOf("Windows") >= 0
        };
      }),
      set: guard(function (key, value) { return { ok: headlessSet(String(key), value) }; }),
      setSecret: guard(function (provider, value) {
        setAiKeyFor(String(provider), String(value));
        return { ok: true };
      }),

      // ── Clientes ──
      clientApply: guard(function (name) {
        var all = loadPresets();
        if (!all[name]) return { erro: "Preset nao encontrado." };
        var n = applyPresetValues(all[name]);
        saveSetting(LAST_PRESET_KEY, name);
        headlessReload();
        return { ok: true, n: n, settings: allSettings(), combo: loadMotionCombo(), box: loadBoxStyle() };
      }),
      clientSave: guard(function (name) {
        name = String(name || "").replace(/^\s+|\s+$/g, "");
        if (!name) return { erro: "Nome vazio." };
        var all = loadPresets();
        all[name] = currentPresetValues();
        if (!savePresets(all)) return { erro: "Nao foi possivel gravar o arquivo de presets." };
        saveSetting(LAST_PRESET_KEY, name);
        return { ok: true, list: clientPresetNames() };
      }),
      clientDelete: guard(function (name) {
        var all = loadPresets(); delete all[name]; savePresets(all);
        saveSetting(LAST_PRESET_KEY, "");
        return { ok: true, list: clientPresetNames() };
      }),

      // ── Transcricao ──
      generate: guard(function () { generateSubtitles(); return { ok: true }; }),
      cancel: guard(function () { cancelEverything(); return { ok: true }; }),
      resume: guard(function () { return { ok: resumeFromCheckpoint(false) }; }),
      status: guard(function () {
        return {
          progress: !!progressGroup.visible, label: progressLabel.text,
          value: progressBar.value, max: progressBar.maxvalue,
          queue: !!queueLabel.visible, queueLabel: queueLabel.text, queueItems: queueList.items,
          resume: hasCheckpoint() && !$.global.aeWhisperJob,
          busy: !!($.global.aeWhisperJob || $.global.isProcessingQueue || $.global.aeWhisperGenerating)
        };
      }),
      server: guard(function () {
        var h = fetchServerHealth();
        return { text: serverStatusText(h, getServerMode()), ok: !!h, warn: !!(h && (h.model_loaded === false || h.model_size_auto_adjusted)) };
      }),
      pickFolder: guard(function (key) {
        var f = Folder.selectDialog(key === SERVER_DIR_KEY ? "Escolha a pasta \"server\" (a que tem o whisperAPI.py)" : "Escolha a pasta");
        if (!f) return { ok: false };
        if (key === SERVER_DIR_KEY && !isServerDirValid(f)) return { erro: serverDirProblem(f) };
        headlessSet(key, f.fsName);
        return { ok: true, path: f.fsName };
      }),
      pickFont: guard(function () {
        var chosen = openFontPicker(fontNameInput ? fontNameInput.text : "");
        if (chosen) headlessSet(FONT_KEY, chosen);
        return { ok: !!chosen, font: chosen || "" };
      }),
      testAi: guard(function () { testAiProvider(); return { ok: true }; }),
      setAiProvider: guard(function (id) {
        saveSetting(AI_PROVIDER_KEY, String(id)); saveSetting(AI_BASE_URL_KEY, ""); saveSetting(AI_MODEL_KEY, "");
        var p = findAiProvider(String(id));
        return { ok: true, hasKey: !!getAiKeyFor(String(id)), base: p ? p.base : "", model: p ? p.model : "" };
      }),
      openWindow: guard(function (which) {
        if (which === "review") openBlockReviewWindow();
        else if (which === "learning") openLearningWindow();
        else if (which === "rules") openRulesWindow();
        else if (which === "cleanup") openCleanupWindow();
        return { ok: true };
      }),
      spacing: guard(function (acao, soSelecionadas) {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) return { erro: "Abra a composicao de legendas primeiro." };
        comp = resolveSubtitleComp(comp);
        if (acao === "adjust") return { n: adjustSpacingOnly(comp, !!soSelecionadas) };
        if (acao === "sweep") return { n: sweepSpacing(comp, false) };
        if (acao === "relayout") return { n: relayoutComp(comp, false) };
        return { erro: "acao desconhecida" };
      }),
      tool: guard(function (idx) {
        idx = parseInt(idx, 10);
        var comp = app.project.activeItem instanceof CompItem ? resolveSubtitleComp(app.project.activeItem) : null;
        if (idx === 0) { createSafeAreaGuides(); return { ok: true }; }
        if (idx === 1) { combineSelectedTextLayers(); return { ok: true }; }
        if (idx === 2) { arrangeWordsSideBySide(); return { ok: true }; }
        if (idx === 3) { combineGroupsByEndTime(); return { ok: true }; }
        if (!comp) return { erro: "Abra a composicao de legendas primeiro." };
        if (idx === 4) return { n: relayoutComp(comp, false) };
        if (idx === 5) {
          app.beginUndoGroup("Whisper: Ajuste de timing");
          var summary = autoFixCompTiming(comp);
          app.endUndoGroup();
          return { summary: summary || "" };
        }
        return { erro: "ferramenta desconhecida" };
      }),

      bridgeTick: guard(function () {
        var tf = new Folder(TEMP_FOLDER_PATH + "/" + SCRIPT_TEMP_SUBFOLDER);
        if (!tf.exists) tf.create();
        var out = new File(tf.fsName + "/bridge_pending.json"), got = null;
        try { if (out.exists) out.remove(); } catch (e0) {}
        try { got = runCurlToFile('curl -s -S --max-time 3' + AEW_HDR + ' "' + WHISPER_SERVER_BASE + '/bridge/pending" -o "' + out.fsName.replace(/\\/g, "/") + '"', out); }
        catch (e1) { got = null; }
        try { if (out.exists) out.remove(); } catch (e2) {}
        if (!got || !got.request) return { idle: true };
        var res;
        try { res = bridgeHandle(got.request); } catch (e3) { res = { erro: String(e3 && e3.message ? e3.message : e3) }; }
        var body = new File(tf.fsName + "/bridge_resp.json");
        body.open("w"); body.encoding = "UTF-8"; body.write(JSON.stringify({ result: res })); body.close();
        try {
          bridgeCurl(tf, ' -X POST -H "Content-Type: application/json" --data-binary "@' + body.fsName.replace(/\\/g, "/") + '" "' + WHISPER_SERVER_BASE + '/bridge/response/' + got.request.id + '"', "bridge_ack.json");
        } catch (e4) {}
        try { if (body.exists) body.remove(); } catch (e5) {}
        return { handled: got.request.type };
      }),

      // ── Correcao ──
      corrList: guard(function () {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) return { erro: "Abra a composi\u00e7\u00e3o da legenda (ou a do v\u00eddeo que tem a legenda dentro)." };
        var sc = resolveSubtitleComp(comp);
        var lista = correctionList(sc);
        if (!lista.length) return { erro: "Nenhuma legenda do AeWhisper em \u201c" + sc.name + "\u201d." };
        return { comp: sc.name, fps: sc.frameDuration > 0 ? Math.round(1 / sc.frameDuration * 1000) / 1000 : 30,
                 duration: sc.duration, phrases: lista, teach: getSetting(CORR_TEACH_KEY) !== "false" };
      }),
      corrApply: guard(function (edits, ensinar) {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) return { erro: "Abra a composi\u00e7\u00e3o da legenda." };
        var sc = resolveSubtitleComp(comp);
        var lista = parseArg(edits, []);
        var rel = applyCorrections(sc, lista);
        saveSetting(CORR_TEACH_KEY, ensinar === false || ensinar === "false" ? "false" : "true");
        if (ensinar !== false && ensinar !== "false" && rel.pares.length) {
          try { var en = teachServer(rel.pares); rel.ensino = { learned: en.learned || 0, queued: en.queued || 0 }; } catch (eT) {}
        }
        delete rel.pares;
        rel.phrases = correctionList(sc);
        return rel;
      }),
      corrRetime: guard(function (id, ini, fim, expected) {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) return { erro: "Abra a composi\u00e7\u00e3o da legenda." };
        var sc = resolveSubtitleComp(comp), grupos = collectSubtitleGroups(sc, false), g = null, i;
        for (i = 0; i < grupos.length; i++) if (String(grupos[i].seg) === String(id)) g = grupos[i];
        if (!g) return { erro: "A frase n\u00e3o existe mais na comp." };
        if (typeof expected === "string" && expected !== "" && normPhrase(expected) !== normPhrase(phraseTextOf(g))) return { erro: "A frase mudou no After. Recarregue a lista." };
        ini = parseFloat(ini); fim = parseFloat(fim);
        if (!(fim > ini) || ini < 0) return { erro: "O fim precisa ser depois do in\u00edcio." };
        app.beginUndoGroup("AeWhisper: Tempo da frase");
        var ok;
        try { ok = retimePhrase(sc, g, ini, fim); } finally { app.endUndoGroup(); }
        return ok ? { ok: true, phrases: correctionList(sc) } : { erro: "N\u00e3o deu pra mudar o tempo." };
      }),
      seek: guard(function (t) {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem)) return { erro: "sem comp" };
        var sc = resolveSubtitleComp(comp), off = 0;
        if (sc !== comp) {
          for (var i = 1; i <= comp.numLayers; i++) { try { if (comp.layer(i).source === sc) { off = comp.layer(i).startTime; break; } } catch (e) {} }
        }
        comp.time = Math.max(0, parseFloat(t) + off);
        return { ok: true };
      }),
      corrReplace: guard(function (texts, query, repl, opts) {
        var lista = parseArg(texts, []), o = parseArg(opts, {}), out = [], n = 0;
        for (var i = 0; i < lista.length; i++) {
          var r = replaceInText(lista[i], String(query || ""), String(repl || ""), { wholeWord: !!o.wholeWord, caseSensitive: !!o.caseSensitive });
          out.push(r.text); n += r.count;
        }
        return { texts: out, count: n };
      }),
      corrRules: guard(function (texts) {
        var lista = parseArg(texts, []), regras = getRules(), out = [], n = 0;
        for (var i = 0; i < lista.length; i++) { var r = applyRulesToText(lista[i], regras); out.push(r.text); n += r.changes.length; }
        return { texts: out, count: n, rules: regras.length };
      }),

      // ── Animacao ──
      motionSave: guard(function (combo) { saveMotionCombo(parseArg(combo, {})); return { ok: true, combo: loadMotionCombo() }; }),
      motionApply: guard(function (combo, target) {
        var c = normalizeMotionCombo(parseArg(combo, {}));
        saveMotionCombo(c);
        if (motionComboIsEmpty(c)) return { erro: "Escolha pelo menos uma animação." };
        var tg = collectMotionTargets(String(target || "sel"));
        if (!tg.layers.length) return { erro: tg.erro };
        var fd = tg.comp && tg.comp.frameDuration > 0 ? tg.comp.frameDuration : 1 / 30;
        app.beginUndoGroup("AeWhisper: Animar");
        var r;
        try { r = applyMotionToLayers(tg.layers, c, fd); } finally { app.endUndoGroup(); }
        r.desc = describeMotionCombo(c);
        return r;
      }),
      motionRemove: guard(function (target) {
        var tg = collectMotionTargets(String(target || "sel"));
        if (!tg.layers.length) return { erro: tg.erro };
        app.beginUndoGroup("AeWhisper: Remover animacao");
        for (var i = 0; i < tg.layers.length; i++) { try { removeMotionFromLayer(tg.layers[i]); } catch (e) {} }
        app.endUndoGroup();
        return { n: tg.layers.length };
      }),
      motionRead: guard(function () {
        var comp = app.project.activeItem;
        var sel = (comp instanceof CompItem) ? comp.selectedLayers : [];
        if (!sel || !sel.length) return { erro: "Selecione uma camada animada pelo painel." };
        for (var i = 0; i < sel.length; i++) { var c = readMotionFromLayer(sel[i]); if (c) return { combo: c, desc: describeMotionCombo(c) }; }
        return { erro: "A camada selecionada não tem animação do AeWhisper." };
      }),
      motionBake: guard(function (target) {
        var tg = collectMotionTargets(String(target || "sel"));
        if (!tg.layers.length) return { erro: tg.erro };
        var fd = tg.comp && tg.comp.frameDuration > 0 ? tg.comp.frameDuration : 1 / 30;
        app.beginUndoGroup("AeWhisper: Assar animacao");
        var n = 0;
        try { n = bakeMotionOnLayers(tg.layers, fd); } finally { app.endUndoGroup(); }
        return { n: n };
      }),
      targetCount: guard(function (target) { return targetResult(collectMotionTargets(String(target || "sel"))); }),
      favToggle: guard(function (id) { var on = toggleMotionFav(String(id)); return { on: on, favs: loadMotionFavs() }; }),
      mineSave: guard(function (name, combo) {
        name = String(name || "").replace(/^\s+|\s+$/g, "");
        if (!name) return { erro: "Nome vazio." };
        var all = loadMotionUserCombos(); all[name] = normalizeMotionCombo(parseArg(combo, {}));
        if (!saveMotionUserCombos(all)) return { erro: "Nao foi possivel gravar." };
        return { mine: all };
      }),
      mineDelete: guard(function (name) { var all = loadMotionUserCombos(); delete all[name]; saveMotionUserCombos(all); return { mine: all }; }),
      mineExport: guard(function () {
        var f = File.saveDialog("Salvar combos do AeWhisper", "JSON:*.json");
        if (!f) return { ok: false };
        if (!/\.json$/i.test(f.name)) f = new File(f.fsName + ".json");
        f.encoding = "UTF-8";
        if (!f.open("w")) return { erro: "Nao foi possivel gravar o arquivo." };
        f.write(serializeMotionCombos(loadMotionUserCombos())); f.close();
        return { ok: true, path: f.fsName };
      }),
      mineImport: guard(function () {
        var f = File.openDialog("Escolha um arquivo de combos (.json)", "JSON:*.json");
        if (!f) return { ok: false };
        f.encoding = "UTF-8";
        if (!f.open("r")) return { erro: "Nao foi possivel abrir o arquivo." };
        var txt = f.read(); f.close();
        var r = parseMotionCombosImport(txt, loadMotionUserCombos());
        if (r.error) return { erro: r.error };
        saveMotionUserCombos(r.merged);
        return { mine: r.merged, added: r.added.length, renamed: r.renamed.length, skipped: r.skipped };
      }),
      boxApply: guard(function (style) {
        var st = normalizeBoxStyle(parseArg(style, {}));
        saveBoxStyle(st);
        var tg = collectMotionTargets(st.target);
        if (!tg.layers.length) return { erro: tg.erro };
        app.beginUndoGroup("AeWhisper: Caixa");
        var r;
        try { r = applyBoxToLayers(tg.layers, st); } finally { app.endUndoGroup(); }
        return r;
      }),
      boxRemove: guard(function (target) {
        var tg = collectMotionTargets(String(target || "all"));
        if (!tg.layers.length) return { erro: tg.erro };
        app.beginUndoGroup("AeWhisper: Remover caixas");
        var n = 0;
        for (var i = 0; i < tg.layers.length; i++) if (removeBoxFromLayer(tg.layers[i])) n++;
        app.endUndoGroup();
        return { n: n };
      }),
      boxSave: guard(function (style) { saveBoxStyle(parseArg(style, {})); return { box: loadBoxStyle() }; }),
      zoomNow: guard(function () {
        var comp = findSubtitleCompForTools();
        if (!comp) return { erro: "Nenhum comp de legenda encontrado. Abra o comp 'Legenda - [nome]' antes." };
        app.beginUndoGroup("Whisper: Zoom Ritmico");
        try { applyZoomRhythm(comp, getZoomIn(), getZoomOut()); } finally { app.endUndoGroup(); }
        return { comp: comp.name };
      })
    };
  };

  // Painel HTML (CEP): sem janela ScriptUI, so a API pro HTML.
  if ($.global && $.global.AEW_HEADLESS) {
    buildHeadless();
    $.global.AEW_CEP = makeCepApi();
  }

  // Hook de teste automatizado (inerte durante o uso normal no After Effects)
  if ($.global && $.global.AEW_TESTING) {
    $.global.AEW_API = {
      scriptsCanWriteFiles: scriptsCanWriteFiles,
      avisarSePermissaoDesligada: avisarSePermissaoDesligada,
      computeLayout: computeLayout,
      alignTokens: alignTokens,
      parseCorrectedTokens: parseCorrectedTokens,
      wrapTextToScreen: wrapTextToScreen,
      analyzeWordImportance: analyzeWordImportance,
      isHighlightWord: isHighlightWord,
      pickHighlightFlags: pickHighlightFlags,
      ANIMATION_MODES: ANIMATION_MODES,
      COLOR_PRESETS: COLOR_PRESETS,
      applyAnimationKeyframes: applyAnimationKeyframes,
      normalizeSpaces: normalizeSpaces,
      splitWords: splitWords,
      levenshtein: levenshtein,
      planCorrection: planCorrection,
      spokenWeight: spokenWeight,
      distributeByWeight: distributeByWeight,
      resolveOverlaps: resolveOverlaps,
      getZoomTargetForGroup: getZoomTargetForGroup,
      enforceRowSpacing: enforceRowSpacing,
      realBoxOf: realBoxOf,
      shiftLayerX: shiftLayerX,
      detectClusters: detectClusters,
      setLayerTiming: setLayerTiming,
      mergeGlossary: mergeGlossary,
      extractGlossaryCandidates: extractGlossaryCandidates,
      groupWordsToText: groupWordsToText,
      buildVerifyPrompt: buildVerifyPrompt,
      parseVerifyResponse: parseVerifyResponse,
      groupKind: groupKind,
      applyBlockTextInPlace: applyBlockTextInPlace,
      decideGenerateAction: decideGenerateAction,
      refineSpeechTiming: refineSpeechTiming,
      blockOutFor: blockOutFor,
      layoutOptsWithTail: layoutOptsWithTail,
      refineSegmentsTiming: refineSegmentsTiming,
      fixOverlapsBySpacing: fixOverlapsBySpacing,
      clusterOverlaps: clusterOverlaps,
      collectPresetValues: collectPresetValues,
      applyPresetValues: applyPresetValues,
      presetFieldKeys: function () {
        var out = []; for (var i = 0; i < PRESET_FIELDS.length; i++) out.push(PRESET_FIELDS[i][0]); return out;
      },
      auditSubtitleLayers: auditSubtitleLayers,
      fixTimingDesyncs: fixTimingDesyncs,
      writeWordMeta: writeWordMeta,
      readWordMeta: readWordMeta,
      spinnerFrame: spinnerFrame,
      elapsedLabel: elapsedLabel,
      // Pipeline / fila assincrona
      pipelineAhead: pipelineAhead,
      submitTranscriptionJob: submitTranscriptionJob,
      pollTranscriptionJob: pollTranscriptionJob,
      currentTranscribeParams: currentTranscribeParams,
      fillPipeline: function () { return $.global.aeWhisperFillPipeline(); },
      awaitJob: function () { return $.global.aeWhisperAwaitJob(); },
      cancelInFlightJobs: cancelInFlightJobs,
      // Estilo como dado da palavra (destaque + peso tipografico)
      migrateLegacyStyle: migrateLegacyStyle,
      colorsClose: colorsClose,
      disputesForComp: disputesForComp,
      rememberDisputes: rememberDisputes,
      styleIntoMeta: styleIntoMeta,
      styleFromMeta: styleFromMeta,
      readServerStyle: readServerStyle,
      wordFontSize: wordFontSize,
      applyWordVisualToDoc: applyWordVisualToDoc,
      refreshGroupHighlights: refreshGroupHighlights,
      clearLayerAnimation: clearLayerAnimation,
      // Revisao por blocos
      groupSpan: groupSpan,
      blockWindow: blockWindow,
      refitBlockTiming: refitBlockTiming,
      fmtTime: fmtTime,
      // Aprendizado
      learnablePairs: learnablePairs,
      // Provedores de IA
      AI_PROVIDERS: AI_PROVIDERS,
      findAiProvider: findAiProvider,
      aiProviderConfig: aiProviderConfig,
      aiIsReady: aiIsReady,
      buildOpenAiVerifyPayload: buildOpenAiVerifyPayload,
      parseOpenAiHttpEnvelope: parseOpenAiHttpEnvelope,
      isFatalAiError: isFatalAiError,
      cleanLlmJson: cleanLlmJson,
      isSafeForBat: isSafeForBat,
      getAiKeyFor: getAiKeyFor,
      setAiKeyFor: setAiKeyFor,
      callAiVerify: callAiVerify,
      callOpenAiVerify: callOpenAiVerify,
      // Limpeza do projeto
      subtitleBaseName: subtitleBaseName,
      planCleanup: planCleanup,
      gatherProjectInventory: gatherProjectInventory,
      executeCleanup: executeCleanup,
      openCleanupWindow: openCleanupWindow,
      // Busca, substituicao e regras de termos
      openBlockReviewWindow: openBlockReviewWindow,
      openRulesWindow: openRulesWindow,
      foldForSearch: foldForSearch,
      findAllInText: findAllInText,
      replaceInText: replaceInText,
      adaptReplacementCase: adaptReplacementCase,
      normalizeRule: normalizeRule,
      normalizeRules: normalizeRules,
      compileRules: compileRules,
      applyRulesToTokens: applyRulesToTokens,
      applyRulesToText: applyRulesToText,
      applyRulesToSegments: applyRulesToSegments,
      getRules: getRules,
      setRules: setRules,
      addRule: addRule,
      mergePendingLearn: mergePendingLearn,
      teachServer: teachServer,
      flushPendingLearning: flushPendingLearning,
      // Ciclo de vida do servidor (liga ao gerar, desliga no fim)
      normalizeServerMode: normalizeServerMode,
      getServerMode: getServerMode,
      serverState: serverState,
      planServerAccess: planServerAccess,
      shouldStopServer: shouldStopServer,
      isServerDirValid: isServerDirValid,
      findServerDir: findServerDir,
      buildServerLaunchBat: buildServerLaunchBat,
      acquireServer: acquireServer,
      releaseServer: releaseServer,
      releaseQueueServer: releaseQueueServer,
      cancelServerBoot: cancelServerBoot,
      cancelAcquire: cancelAcquire,
      reapStep: function () { return $.global.aeWhisperServerReapStep(); },
      bootStep: function () { return $.global.aeWhisperServerBootStep(); },
      // Armazenamento durável dos ajustes
      serverStatusText: serverStatusText,
      loadGlossaryFile: loadGlossaryFile,
      saveGlossaryFile: saveGlossaryFile,
      loadConfigStore: loadConfigStore,
      saveConfigStore: saveConfigStore,
      configStoreRef: function () { return configStore; },
      resetConfigStore: function () { configStore = null; configAvisou.falhaGravar = false; avisouPermissao = false; },
      SETTING_KEYS: SETTING_KEYS,
      // v6: motion por expressao + UI
      MOTION_PRESETS: MOTION_PRESETS,
      MOTION_COMBOS: MOTION_COMBOS,
      MOTION_CATEGORIES: MOTION_CATEGORIES,
      findMotionPreset: findMotionPreset,
      normalizeMotionCombo: normalizeMotionCombo,
      motionComboIsEmpty: motionComboIsEmpty,
      motionChannels: motionChannels,
      motionFxName: motionFxName,
      parseMotionFxName: parseMotionFxName,
      buildMotionExpression: buildMotionExpression,
      computeMotionDelays: computeMotionDelays,
      readMotionFromLayer: readMotionFromLayer,
      removeMotionFromLayer: removeMotionFromLayer,
      applyMotionToLayer: applyMotionToLayer,
      applyMotionToLayers: applyMotionToLayers,
      refreshGroupMotion: refreshGroupMotion,
      motionCardsFor: motionCardsFor,
      collectMotionTargets: collectMotionTargets,
      describeMotionCombo: describeMotionCombo,
      sameMotionShape: sameMotionShape,
      colorFieldAdapter: colorFieldAdapter,
      settingsFromUI: settingsFromUI,
      buildUI: buildUI,
      buildHeadless: buildHeadless,
      alignForCorrection: alignForCorrection,
      applyBlockEdit: applyBlockEdit,
      applyWordLevelChange: applyWordLevelChange,
      estimateInsertTimes: estimateInsertTimes,
      wrapLikeOriginal: wrapLikeOriginal,
      respaceRowMath: respaceRowMath,
      correctionList: correctionList,
      applyCorrections: applyCorrections,
      retimePhrase: retimePhrase,
      collectSubtitleGroups: collectSubtitleGroups,
      makeCepApi: makeCepApi,
      headlessSet: headlessSet,
      cancelEverything: cancelEverything,
      EASE_FN: EASE_FN,
      motionPreviewState: motionPreviewState,
      motionPreviewCycle: motionPreviewCycle,
      cardPreviewPreset: cardPreviewPreset,
      motionPreviewRef: function () { return motionPreview; },
      previewTick: function () { return $.global.aeWhisperPreviewTick(); },
      // v6.1
      voiceStrengthOf: voiceStrengthOf,
      comboForVoice: comboForVoice,
      normalizeBoxStyle: normalizeBoxStyle,
      applyBoxToLayer: applyBoxToLayer,
      applyBoxToLayers: applyBoxToLayers,
      removeBoxFromLayer: removeBoxFromLayer,
      findBoxFor: findBoxFor,
      refreshGroupBoxes: refreshGroupBoxes,
      compressKeys: compressKeys,
      bakeMotionOnLayer: bakeMotionOnLayer,
      bakeMotionOnLayers: bakeMotionOnLayers,
      serializeMotionCombos: serializeMotionCombos,
      parseMotionCombosImport: parseMotionCombosImport,
      phraseIndicesAt: phraseIndicesAt,
      PLATFORMS: PLATFORMS,
      safeRectFor: safeRectFor,
      getSafeRect: getSafeRect,
      getSubtitleCenter: getSubtitleCenter,
      layoutOptsFor: layoutOptsFor,
      BOX_EXPR: BOX_EXPR
    };
    return;
  }

  if ($.global && $.global.AEW_HEADLESS) return;

  var uiObject = buildUI(thisObj);
  if (uiObject) {
    if (uiObject instanceof Window) { uiObject.center(); uiObject.show(); }
    else if (win && win.layout) win.layout.layout(true);
    syncScroll();
    checkForUpdates();
    refreshQueueUI();
  }
})(this);
