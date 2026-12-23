/* =====================================================================
   SOM.JS — microfone, gravação e as fontes de música
   Fontes: 'app' (acompanhamento gerado), 'arquivo' (MP3 da pessoa),
           'yt' (vídeo do YouTube) e 'fora' (toca em outro aparelho/app).
   ===================================================================== */
(function (raiz) {
  'use strict';
  let ctx, fluxo, analisador, fonteMic, buf, gravador, pedacos = [], nos = [], audio, yt, relogio = () => 0;

  function contexto() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    ctx.resume(); // celulares só liberam som depois de um toque
    return ctx;
  }

  /* ---------- Microfone ---------- */
  async function abrirMic(fone) {
    contexto(); fecharMic();
    if (raiz.Som.simulado) fluxo = raiz.Som.simulado(ctx); // só para testes em localhost
    else {
      if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('sem mic'), { name: 'NotFoundError' });
      fluxo = await navigator.mediaDevices.getUserMedia({ audio: {
        // Filtros de chamada "comem" notas longas: desligados. O cancelamento de eco só ajuda sem fone.
        echoCancellation: !fone, noiseSuppression: false, autoGainControl: false } });
    }
    analisador = ctx.createAnalyser(); analisador.fftSize = 4096; analisador.smoothingTimeConstant = 0;
    fonteMic = ctx.createMediaStreamSource(fluxo); fonteMic.connect(analisador);
    buf = new Float32Array(4096);
  }
  function fecharMic() {
    if (gravador && gravador.state !== 'inactive') gravador.stop();
    fluxo?.getTracks().forEach(t => t.stop()); fonteMic?.disconnect(); fluxo = fonteMic = analisador = null;
  }
  // Lê ~64 ms do microfone agora mesmo
  function ouvir() {
    if (!analisador) return { m: 0, c: 0, r: -100 };
    analisador.getFloatTimeDomainData(buf);
    const n = Math.min(4096, Math.round(ctx.sampleRate * 0.064));
    return raiz.Motor.detectar(buf.subarray(4096 - n), ctx.sampleRate);
  }
  const ATRASO_JANELA = 0.032; // a leitura representa o meio da janela, não o fim

  function gravar() {
    pedacos = []; gravador = null;
    try { gravador = new MediaRecorder(fluxo); gravador.ondataavailable = e => e.data.size && pedacos.push(e.data); gravador.start(1000); } catch { /* aparelho sem gravador: segue só com a nota */ }
  }
  // Anúncio, pausa ou carregamento não entram na gravação
  function pausarGravacao(sim) { if (gravador?.state === (sim ? 'recording' : 'paused')) sim ? gravador.pause() : gravador.resume(); }
  const pararGravacao = () => new Promise(ok => {
    if (!gravador || gravador.state === 'inactive') return ok(null);
    gravador.onstop = () => ok(pedacos.length ? new Blob(pedacos, { type: gravador.mimeType }) : null);
    gravador.stop();
  });

  /* ---------- Acompanhamento gerado ---------- */
  function toca(tipo, midi, t, d, vol, saida) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = tipo; o.frequency.value = 440 * 2 ** ((midi - 69) / 12);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(vol * 0.35, t + d * 0.6); g.gain.linearRampToValueAtTime(0, t + d);
    o.connect(g).connect(saida); o.start(t); o.stop(t + d + 0.02); nos.push(o);
  }
  function chimbal(t, vol, saida) {
    const n = Math.floor(ctx.sampleRate * 0.05), b = ctx.createBuffer(1, n, ctx.sampleRate), x = b.getChannelData(0);
    for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 4;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b; f.type = 'highpass'; f.frequency.value = 6000; g.gain.value = vol; s.connect(f).connect(g).connect(saida); s.start(t); nos.push(s);
  }
  const acorde = (r, t, d, v, s) => [0, 4, 7].forEach((i, k) => toca('triangle', 55 + ((r + i) % 12 + 12) % 12, t + k * 0.012, d, v, s));
  // Agenda a música inteira. t0 = instante do primeiro tempo; antes dele, 3 batidas de contagem no tom.
  function tocarApp(mus, dados, t0, guia, passo) {
    const saida = ctx.createDynamicsCompressor(), vol = ctx.createGain(); vol.gain.value = 0.8; saida.connect(vol).connect(ctx.destination);
    for (let i = 0; i < 3; i++) { acorde(dados.acordes[0].r, t0 - (3 - i) * passo, passo * 0.8, 0.12, saida); chimbal(t0 - (3 - i) * passo, 0.25, saida); }
    for (const a of dados.acordes) {
      const baixo = 36 + ((a.r % 12) + 12) % 12, n = Math.round(a.d / mus.un);
      for (let i = 0; i < n; i++) {
        const t = t0 + a.t + i * mus.un, forte = i % mus.comp === 0;
        if (forte) { toca('sine', baixo + (i % (2 * mus.comp) ? 7 : 0), t, mus.un * mus.comp * 0.9, 0.3, saida); chimbal(t, 0.18, saida); }
        else { acorde(a.r, t, mus.un * 0.9, 0.09, saida); chimbal(t, 0.08, saida); }
      }
    }
    if (guia) for (const n of dados.notas) toca('sine', n.m + 12, t0 + n.t, n.d * 0.95, 0.09, saida);
    relogio = () => ctx.currentTime - t0;
  }

  /* ---------- Arquivo da pessoa ---------- */
  // Decodifica para descobrir as notas da música (nada é enviado para fora)
  async function analisarArquivo(arquivo) {
    const a = await contexto().decodeAudioData(await arquivo.arrayBuffer());
    const e = a.getChannelData(0), d = a.numberOfChannels > 1 ? a.getChannelData(1) : e, x = new Float32Array(e.length);
    for (let i = 0; i < x.length; i++) x[i] = (e[i] + d[i]) / 2;
    return raiz.Motor.croma(x, a.sampleRate, () => new Promise(r => setTimeout(r)));
  }
  // Para a transcrição: um canal, 16 kHz
  async function mono16k(arquivo) {
    const a = await contexto().decodeAudioData(await arquivo.arrayBuffer()), o = new OfflineAudioContext(1, Math.ceil(a.duration * 16000), 16000), s = o.createBufferSource();
    s.buffer = a; s.connect(o.destination); s.start(); return (await o.startRendering()).getChannelData(0);
  }
  async function prepararArquivo(arquivo) { audio = new Audio(URL.createObjectURL(arquivo)); audio.preload = 'auto'; relogio = () => audio.currentTime; }

  /* ---------- YouTube ---------- */
  const idYoutube = u => (String(u).match(/(?:v=|youtu\.be\/|embed\/|shorts\/|live\/)([\w-]{11})/) || [])[1] || null;
  function prepararYoutube(id, el) {
    return new Promise((ok, erro) => {
      const cria = () => {
        // O YouTube informa o tempo em degraus; o relógio local preenche entre eles
        let base = 0, quando = 0, naMusica = false;
        yt = new YT.Player(el, { videoId: id, width: '100%', height: '100%', playerVars: { playsinline: 1, rel: 0 }, events: { onReady: () => ok(), onError: () => { erro(new Error('youtube')); raiz.Som.erroVideo?.(); } } });
        relogio = () => {
          /* Durante um anúncio o estado é -1 e getCurrentTime devolve o tempo DO ANÚNCIO, não o da música.
             Nessa hora o relógio fica parado onde a música estava, até ela tocar (estado 1). */
          const e = yt.getPlayerState?.(); if (e === 1 || e === 0) naMusica = true; else if (e === -1) naMusica = false;
          if (!naMusica) return base;
          const t = yt.getCurrentTime?.() || 0, ag = performance.now();
          if (t !== base) { base = t; quando = ag; }
          return base + (tocando() ? Math.min(0.5, (ag - quando) / 1000) : 0);
        };
      };
      if (window.YT?.Player) return cria();
      window.onYouTubeIframeAPIReady = cria;
      const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { s.remove(); erro(new Error('youtube')); }; document.head.append(s);
      setTimeout(() => erro(new Error('youtube')), 15000);
    });
  }

  /* ---------- Controle comum ---------- */
  function iniciarFora() { const t0 = performance.now(); relogio = () => (performance.now() - t0) / 1000; }
  const tocando = () => yt ? yt.getPlayerState?.() === 1 : audio ? !audio.paused : true;
  const anuncio = () => !!yt && yt.getPlayerState?.() === -1 && yt.getCurrentTime?.() > 0;
  const acabou = () => yt ? yt.getPlayerState?.() === 0 : audio ? audio.ended : false;
  const duracao = () => (yt ? yt.getDuration?.() : audio?.duration) || 0; // da música que está tocando
  const play = () => yt ? yt.playVideo() : audio?.play();
  function parar() {
    nos.forEach(n => { try { n.stop(); } catch { } }); nos = [];
    if (audio) { audio.pause(); URL.revokeObjectURL(audio.src); audio = null; }
    if (yt) { try { yt.destroy(); } catch { } yt = null; }
    relogio = () => 0;
  }
  // Clique do metrônomo (treino de ritmo)
  function clique(t, forte) { toca('square', forte ? 88 : 81, t, 0.06, 0.12, ctx.destination); }
  raiz.Som = { clique, mono16k, contexto, abrirMic, fecharMic, ouvir, gravar, pausarGravacao, pararGravacao, tocarApp, analisarArquivo, prepararArquivo, prepararYoutube, idYoutube, iniciarFora, tocando, anuncio, acabou, duracao, play, parar, tempo: () => relogio(), ATRASO_JANELA };
})(window);
