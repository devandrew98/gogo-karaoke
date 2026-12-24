/* =====================================================================
   MOTOR.JS — o "ouvido" do Gogó
   Só matemática: não mexe na tela, por isso também roda no Node (teste/).

   1) detectar()  transforma um pedacinho de áudio em nota (algoritmo YIN)
   2) croma()     descobre quais notas tocam em cada instante de um arquivo
   3) avaliar()   compara o canto com a referência e devolve a nota 0–100

   Um "quadro" (frame) é a medida de ~20 ms de canto:
     { t: segundos, m: nota MIDI (0 = sem nota), c: clareza 0–1, r: volume em dB, q: quem canta }
   ===================================================================== */
(function (raiz) {
  'use strict';

  const limita = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const media = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
  const mediana = a => { if (!a.length) return 0; const o = [...a].sort((x, y) => x - y); return o[o.length >> 1]; };
  const percentil = (a, p) => { if (!a.length) return 0; const o = [...a].sort((x, y) => x - y); return o[Math.min(o.length - 1, Math.floor(p * o.length))]; };
  // Nota cheia até "bom", zero a partir de "ruim", linear no meio
  const rampa = (x, bom, ruim) => limita((ruim - x) / (ruim - bom));
  // Distância em semitons ignorando a oitava (homem e mulher cantam a mesma música em oitavas diferentes)
  const dobra = d => ((d + 6) % 12 + 12) % 12 - 6;

  /* ---------- 1. Detector de nota (YIN) ---------- */
  function detectar(buf, sr) {
    let soma = 0;
    for (let i = 0; i < buf.length; i++) soma += buf[i] * buf[i];
    const r = 10 * Math.log10(soma / buf.length + 1e-10);
    if (r < -75) return { m: 0, c: 0, r };

    // Reduz a taxa de amostragem: a voz cabe em 16 kHz e a conta fica ~9x mais leve
    const k = Math.max(1, Math.floor(sr / 15000)), n = Math.floor(buf.length / k), x = new Float32Array(n), fs = sr / k;
    for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < k; j++) s += buf[i * k + j]; x[i] = s / k; }

    const tMin = Math.floor(fs / 1050), tMax = Math.min(Math.floor(fs / 72), n >> 1), W = n - tMax;
    const d = new Float32Array(tMax + 1);
    let acum = 0, melhor = -1;
    d[0] = 1;
    for (let tau = 1; tau <= tMax; tau++) {
      let s = 0;
      for (let i = 0; i < W; i++) { const e = x[i] - x[i + tau]; s += e * e; }
      acum += s;
      d[tau] = acum > 0 ? s * tau / acum : 1;
    }
    for (let tau = tMin; tau < tMax; tau++) {
      if (d[tau] < 0.16) { while (tau + 1 < tMax && d[tau + 1] < d[tau]) tau++; melhor = tau; break; }
    }
    if (melhor < 0) { // nenhum vale nítido: usa o menor, com clareza baixa
      melhor = tMin;
      for (let tau = tMin; tau < tMax; tau++) if (d[tau] < d[melhor]) melhor = tau;
    }
    // Ajuste fino por parábola: precisão de poucos cents
    const a = d[melhor - 1], b = d[melhor], c = d[melhor + 1] ?? b, den = a - 2 * b + c;
    const tau = melhor + (den ? limita((a - c) / (2 * den), -1, 1) : 0);
    return { m: 69 + 12 * Math.log2(fs / tau / 440), c: limita(1 - b), r };
  }

  /* ---------- 2. Croma de um arquivo de música ---------- */
  function fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
      for (let i = 0; i < n; i += len) {
        let cr = 1, ci = 0;
        for (let j = 0; j < len / 2; j++) {
          const p = i + j, q = p + len / 2, tr = re[q] * cr - im[q] * ci, ti = re[q] * ci + im[q] * cr;
          re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti;
          const x = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = x;
        }
      }
    }
  }
  // Devolve { passo, q: [12 forças por instante] }. "pausa" deixa a tela respirar entre blocos.
  async function croma(sinal, sr, pausa = async () => {}) {
    const k = Math.max(1, Math.floor(sr / 11000)), fs = sr / k, N = 4096, H = 2048, q = [];
    for (let ini = 0; ini + N * k < sinal.length; ini += H * k) {
      const re = new Float32Array(N), im = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        let s = 0;
        for (let j = 0; j < k; j++) s += sinal[ini + i * k + j];
        re[i] = s / k * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
      }
      fft(re, im);
      const v = new Array(12).fill(0);
      for (let b = Math.ceil(150 * N / fs); b < 1400 * N / fs; b++) {
        const pc = Math.round(69 + 12 * Math.log2(b * fs / N / 440)) % 12;
        v[pc] += re[b] * re[b] + im[b] * im[b];
      }
      const mx = Math.max(...v);
      q.push(mx > 1e-3 ? v.map(x => Math.sqrt(x / mx)) : null);
      if (q.length % 60 === 0) await pausa();
    }
    return { passo: H / fs, q };
  }

  /* ---------- 3. Avaliação ---------- */
  /* Voz de perto ou música?
     A "clareza" diz quanto do som é UMA nota só. Uma pessoa perto do microfone domina o som (clareza alta);
     banda, bateria e várias vozes juntas embaralham a nota (clareza baixa) sem baixar o volume.
     Por isso medimos a ENERGIA: que fatia do que o microfone ouviu era voz limpa e próxima? */
  function separar(quadros, corte, nivelVoz) {
    const clara = f => f.c > 0.86 && f.r > corte && f.m > 38 && f.m < 88;
    const forte = percentil(quadros.filter(clara).map(f => f.r), 0.9);
    // Muito mais baixo que a voz principal (ou que a voz do teste de microfone) = alguém longe ou som de fundo
    const perto = Math.max(corte, forte - 20, nivelVoz != null ? nivelVoz - 16 : -99);
    let voz = 0, tudo = 0;
    const v = quadros.map(f => {
      const e = f.r > corte ? 10 ** (f.r / 10) : 0, ok = clara(f) && f.r > perto; tudo += e; if (ok) voz += e;
      return { ...f, v: ok };
    });
    // Segunda pista: o que sobra entre as frases. Quem canta respira e o som despenca; música não para.
    const resto = v.filter(f => !f.v).map(f => f.r), queda = forte && resto.length > 10 ? forte - percentil(resto, 0.35) : 40;
    return { v, pureza: tudo ? voz / tudo : 0, queda };
  }
  // Instrumento e sintetizador seguram a nota parada demais: toda voz humana oscila alguns cents
  function humana(segs) {
    const m = segs.filter(s => s.p.length > 12).map(s => { const p = s.p.slice(3, -3), d = p.slice(1).map((x, i) => Math.abs(x - p[i])); return media(d); });
    return m.length < 4 ? 1 : mediana(m);
  }
  // Limpa os quadros: decide o que é voz e tira saltos isolados
  function limpar(v) {
    return v.map((f, i) => {
      if (!f.v) return f;
      const viz = [];
      for (let j = i - 2; j <= i + 2; j++) if (v[j] && v[j].v) viz.push(v[j].m);
      return { ...f, s: mediana(viz) };
    });
  }
  // Agrupa os quadros em notas sustentadas
  function segmentar(fs) {
    const segs = []; let at = null;
    for (const f of fs) {
      if (f.v && at && f.t - at.f < 0.09 && Math.abs(f.s - media(at.p.slice(-6))) < 0.75) { at.p.push(f.s); at.f = f.t; }
      else { if (at) segs.push(at); at = f.v ? { t: f.t, f: f.t, p: [f.s] } : null; }
    }
    if (at) segs.push(at);
    return segs.filter(s => s.f - s.t >= 0.14);
  }
  // Tremor em volta da linha da nota. Vibrato (oscilação regular de 4–8 Hz) é técnica, não defeito.
  function tremor(s) {
    const n = s.p.length, dur = s.f - s.t, mx = (n - 1) / 2, my = media(s.p);
    let a = 0, b = 0;
    s.p.forEach((y, i) => { a += (i - mx) * (y - my); b += (i - mx) ** 2; });
    const inc = b ? a / b : 0, res = s.p.map((y, i) => y - my - inc * (i - mx));
    const dp = Math.sqrt(media(res.map(x => x * x)));
    const cruz = [];
    for (let i = 1; i < n; i++) if (res[i - 1] < 0 !== res[i] < 0) cruz.push(i);
    const hz = cruz.length / 2 / dur, inter = cruz.slice(1).map((c, i) => c - cruz[i]);
    const regular = inter.length > 3 && Math.sqrt(media(inter.map(x => (x - media(inter)) ** 2))) / media(inter) < 0.38;
    const vibrato = dur > 0.5 && hz > 3.8 && hz < 8.5 && regular && dp > 0.12 && dp < 0.9;
    return { dp: vibrato ? dp * 0.3 : dp, desce: Math.abs(inc) * n / dur, vibrato };
  }
  // Fatia dos quadros entre dois instantes (busca binária: a avaliação roda ao vivo)
  function fatia(fs, a, b) {
    const acha = x => { let l = 0, h = fs.length; while (l < h) { const m = (l + h) >> 1; fs[m].t < x ? l = m + 1 : h = m; } return l; };
    return fs.slice(acha(a), acha(b));
  }

  // Mede cada nota da melodia conhecida com um atraso "lag" entre microfone e música
  function medirNotas(fs, notas, lag) {
    return notas.map(n => {
      const dentro = fatia(fs, n.t + lag, n.t + n.d + lag), voz = dentro.filter(f => f.v);
      // o começo da sílaba é consoante e deslize: não conta contra o cantor
      const miolo = voz.filter(f => f.t > n.t + lag + Math.min(0.07, n.d * 0.2));
      const erros = miolo.map(f => dobra(f.s - n.m));
      // Entrada = momento em que a voz CHEGA na nota. Se ela já estava lá (nota repetida, emendada), não há o que cronometrar.
      const jan = fatia(fs, n.t + lag - 0.3, n.t + lag + Math.min(0.55, n.d + 0.1)), certa = f => f.v && Math.abs(dobra(f.s - n.m)) < 0.9;
      let ent = null, houve = false;
      jan.forEach((f, i) => { if (!certa(f)) return; houve = true; if (i && !certa(jan[i - 1]) && (!ent || Math.abs(f.t - n.t - lag) < Math.abs(ent.t - n.t - lag))) ent = f; });
      return {
        n, peso: Math.min(n.d, 1.2), cob: dentro.length ? voz.length / dentro.length : 0,
        af: erros.length ? media(erros.map(e => rampa(Math.abs(e), 0.18, 0.95))) : null,
        erro: erros.length ? mediana(erros) : null,
        atraso: ent ? ent.t - n.t - lag : null, emenda: houve && !ent
      };
    });
  }
  // Resume os atrasos (em segundos, + = atrasado) para explicar o ritmo a quem cantou
  function resumoRitmo(l, tol) {
    if (l.length < 3) return undefined;
    const mt = media(l.map(x => x.t)), ma = media(l.map(x => x.a));
    let a = 0, b = 0; for (const x of l) { a += (x.t - mt) * (x.a - ma); b += (x.t - mt) ** 2; }
    return { total: l.length, naHora: l.filter(x => Math.abs(x.a) <= tol).length, cedo: l.filter(x => x.a < -tol).length, tarde: l.filter(x => x.a > tol).length,
      media: +ma.toFixed(2), deriva: +(b ? a / b * (l[l.length - 1].t - l[0].t) : 0).toFixed(2), pontos: l.map(x => +x.a.toFixed(2)), tol };
  }
  const ponderada = (l, val) => { let s = 0, p = 0; for (const x of l) { const v = val(x); if (v == null) continue; s += v * x.peso; p += x.peso; } return p ? s / p : 0; };

  /* Encaixa a letra na música que está tocando de verdade.
     A letra publicada quase sempre foi cronometrada em OUTRA gravação: ela pode começar antes ou depois (l)
     e andar um pouco mais rápido ou devagar (k). Isso é defeito da letra, não do cantor, então não desconta nota.
     Procura primeiro de longe em longe e depois refina em volta do melhor. */
  function encaixar(fs, linhas) {
    const t0 = linhas[0].t, retoma = []; let calou = -9;
    for (const f of fs) if (f.v) { if (f.t - calou > 0.2) retoma.push(f); calou = f.t; }
    const mede = (l, k) => {
      const x = linhas.map((li, n) => {
        const c = li.t + l + k * (li.t - t0), f = li.f + l + k * (li.f - t0);
        const v = fatia(fs, c, f), cob = v.length ? v.filter(q => q.v).length / v.length : 0;
        // entrada = a retomada da voz (depois de um respiro) mais perto da hora certa; sem respiro por perto, a frase foi emendada
        let a = null; for (const o of fatia(retoma, c - 1, c + 1.2)) if (a == null || Math.abs(o.t - c) < Math.abs(a)) a = o.t - c;
        const emenda = a == null && fatia(fs, c - 0.1, c + 0.3).some(q => q.v);
        return { t: li.t, peso: li.f - li.t, cob, a, emenda, pausa: n > 0 && li.t - linhas[n - 1].f > 0.8, ent: emenda ? 0.4 : a == null ? null : Math.abs(a), txt: li.txt };
      });
      return { l, k, t0, mel: x, v: ponderada(x, y => y.cob) + ponderada(x, y => y.ent == null ? 0 : rampa(y.ent, 0.15, 0.9)) - Math.abs(l) * 0.04 - Math.abs(k) * 1.5 };
    };
    let m = mede(0, 0); const tenta = (l, k) => { const x = mede(l, k); if (x.v > m.v) m = x; };
    // velocidade só dá para medir com tempo de música suficiente
    const ks = linhas.length > 7 && linhas[linhas.length - 1].t - t0 > 25 ? [-0.03, 0, 0.03] : [0];
    for (const k of ks) for (let l = -1.2; l <= 1.55; l += 0.25) tenta(l, k);
    const b = m; for (const k of ks.length > 1 ? [-0.02, -0.01, 0, 0.01, 0.02] : [0]) for (const l of [-0.2, -0.1, 0, 0.1, 0.2]) tenta(b.l + l, b.k + k);
    return m;
  }

  /* avaliar(quadros, ref, corte)
     ref = { ate, tempo?, notas?, linhas?, croma?, nivelVoz? }  (nivelVoz = volume da voz no teste de microfone)  — quanto mais referência, mais precisa a nota
     Devolve { nota, partes: {afinacao, ritmo, firmeza, presenca, expressao}, dados } */
  function avaliar(quadros, ref, corte = -48) {
    const zero = { nota: 0, partes: { afinacao: 0, ritmo: 0, firmeza: 0, presenca: 0, expressao: 0 }, pontos: null, dados: { voz: 0, teto: 100 } };
    if (quadros.length < 20) return zero;
    const sep = separar(quadros, corte, ref.nivelVoz), pct = Math.round((1 - sep.pureza) * 100);
    const fs = limpar(sep.v), voz = fs.filter(f => f.v), dt = mediana(fs.slice(1).map((f, i) => f.t - fs[i].t)) || 0.02;
    const segVoz = voz.length * dt, ate = ref.ate ?? fs[fs.length - 1].t;
    zero.dados.musica = pct; zero.dados.voz = +segVoz.toFixed(1);
    /* confia = 1: quem cantou foi uma pessoa perto do microfone;  0: foi uma música.
       Pausas de respiração "absolvem" vozes roucas, mas não um som que é quase todo mistura. */
    const ouviu = quadros.filter(f => f.r > corte).length * dt; // segundos com som de verdade (silêncio não é música)
    zero.dados.ouviu = +ouviu.toFixed(1);
    let confia = Math.max(rampa(pct, 16, 34), limita((sep.queda - 7.5) / 4.5) * rampa(pct, 45, 75));
    if (ouviu > 6 && confia < 0.1) zero.dados.origem = 'musica';
    if (segVoz < 0.6) return zero;

    const segs = segmentar(fs), dados = { voz: +segVoz.toFixed(1), ouviu: +ouviu.toFixed(1), musica: pct, queda: +sep.queda.toFixed(1), oscila: +humana(segs).toFixed(4) };
    if (humana(segs) < 0.004) { confia = 0; dados.origem = 'instrumento'; }
    else if (ouviu > 6 && confia < 0.1) { confia = 0; dados.origem = 'musica'; }
    const p = {};
    let fator = 1; const teto = 100;

    /* ---- Firmeza: notas longas sem tremer nem escorregar ---- */
    const longas = segs.filter(s => s.f - s.t > 0.24).map(s => ({ ...tremor(s), peso: Math.min(s.f - s.t, 1.5) }));
    const partida = limita(longas.reduce((s, x) => s + x.peso, 0) / (segVoz * 0.55)); // voz "picada" (fala) quase não gera nota longa
    p.firmeza = longas.length ? ponderada(longas, x => 0.75 * rampa(x.dp, 0.1, 0.5) + 0.25 * rampa(x.desce, 0.5, 3)) * (0.35 + 0.65 * partida) : 0;
    dados.vibratos = longas.filter(x => x.vibrato).length;

    /* ---- Expressão: variação de volume, extensão e vibrato ---- */
    const vol = voz.map(f => f.r), din = percentil(vol, 0.92) - percentil(vol, 0.12);
    const ext = percentil(voz.map(f => f.s), 0.95) - percentil(voz.map(f => f.s), 0.05);
    p.expressao = 0.45 * limita((din - 2) / 9) * rampa(din, 24, 40) + 0.3 * limita(ext / 8) + 0.25 * limita(dados.vibratos / Math.max(2, longas.length * 0.15));
    dados.dinamicaDb = +din.toFixed(1); dados.extensao = +ext.toFixed(1);

    const notas = ref.notas && ref.notas.filter(n => n.t + n.d <= ate);
    const linhas = ref.linhas && ref.linhas.filter(l => l.f <= ate);
    
    if (notas && notas.length) {
      /* ==== Temos a melodia: compara nota por nota ==== */
      // O som leva um tempo para sair da caixa e voltar pelo microfone; acha esse atraso sozinho.
      let lag = 0, top = -1;
      for (let l = -0.06; l <= 0.36; l += 0.03) {
        const x = medirNotas(fs, notas, l), v = ponderada(x, y => (y.af || 0) * y.cob) - Math.abs(l - 0.09) * 0.05;
        if (v > top) { top = v; lag = l; }
      }
      const md = medirNotas(fs, notas, lag);
      p.afinacao = ponderada(md, x => x.af);
      p.presenca = limita(ponderada(md, x => limita(x.cob / 0.8)));
      const atrasos = md.filter(x => x.atraso != null).map(x => x.atraso), centro = mediana(atrasos);
      p.ritmo = ponderada(md, x => x.emenda ? 0.75 : x.atraso == null ? 0 : rampa(Math.abs(x.atraso - limita(centro, -0.05, 0.05)), 0.07, 0.34));
      fator = limita(p.presenca / 0.6) * limita(0.35 + p.afinacao * 1.3);
      dados.desvioCents = Math.round(mediana(md.filter(x => x.erro != null).map(x => x.erro)) * 100);
      dados.atrasoMs = Math.round(centro * 1000);
      dados.ritmo = resumoRitmo(md.filter(x => x.atraso != null).map(x => ({ t: x.n.t, a: x.atraso - limita(centro, -0.05, 0.05) })), 0.12);
      dados.acertos = md.filter(x => x.af > 0.6).length; dados.total = md.length;
      if (linhas) dados.linhas = linhas.map(l => {
        const y = md.filter(x => x.n.t >= l.t - 0.01 && x.n.t < l.f);
        return { txt: l.txt, v: ponderada(y, x => (x.af || 0) * limita(x.cob / 0.8)) };
      });
    } else {
      /* ==== Sem melodia: mede afinação interna do cantor ==== */
      // Uma pessoa afinada cai sempre na mesma "grade" de semitons; uma desafinada escorrega entre elas.
      let sx = 0, sy = 0;
      const nts = segs.map(s => ({ m: mediana(s.p), peso: Math.min(s.f - s.t, 1.2) }));
      for (const n of nts) { sx += Math.cos(2 * Math.PI * n.m) * n.peso; sy += Math.sin(2 * Math.PI * n.m) * n.peso; }
      const desl = Math.atan2(sy, sx) / (2 * Math.PI);
      const grade = nts.length ? ponderada(nts, n => { const e = n.m - desl; return rampa(Math.abs(e - Math.round(e)), 0.07, 0.38); }) : 0;
      // Aderência ao tom: quanto do canto cabe numa única escala maior/menor natural
      const hist = new Array(12).fill(0); let tot = 0;
      for (const n of nts) { hist[((Math.round(n.m - desl) % 12) + 12) % 12] += n.peso; tot += n.peso; }
      let esc = 0;
      for (let k = 0; k < 12; k++) esc = Math.max(esc, [0, 2, 4, 5, 7, 9, 11].reduce((s, i) => s + hist[(i + k) % 12], 0) / (tot || 1));
      const tom = limita((esc - 0.68) / 0.28);
      // Quem canta uma nota só não está cantando uma música
      const variedade = limita(new Set(nts.map(n => Math.round(n.m - desl))).size / 5);
      dados.variedade = +variedade.toFixed(2);
      p.afinacao = (0.6 * grade + 0.4 * tom) * (0.4 + 0.6 * variedade) * (0.4 + 0.6 * partida);

      if (ref.croma) {
        /* Temos o arquivo da música: a nota cantada precisa existir no que está tocando */
        const C = ref.croma, bate = nts.length ? voz.map(f => {
          const i = Math.round((f.t - 0.12) / C.passo), pc = ((Math.round(f.s) % 12) + 12) % 12;
          const v = [C.q[i - 1], C.q[i], C.q[i + 1]].filter(Boolean).map(x => x[pc]);
          return v.length ? Math.max(...v) : null;
        }).filter(x => x != null) : [];
        if (bate.length > 40) { dados.casaMusica = Math.round(media(bate) * 100); p.afinacao = 0.5 * p.afinacao + 0.5 * limita((media(bate) - 0.38) / 0.4); }
      }

      if (linhas && linhas.length) {
        /* Temos a letra sincronizada: confere entrada das frases e silêncio nas pausas */
        const { l: lag, k, mel, t0 } = encaixar(fs, linhas);
        p.presenca = ponderada(mel, x => limita(x.cob / 0.62));
        // frase emendada na anterior não mostra a entrada: vale quase tudo; mas se a música tinha pausa ali, a pessoa passou por cima dela
        p.ritmo = ponderada(mel, x => x.ent == null ? 0 : x.emenda ? (x.pausa ? 0.5 : 0.75) : rampa(x.ent, 0.3, 0.9));
        fator = limita(p.presenca / 0.5);
        dados.linhas = mel.map(x => ({ txt: x.txt, v: limita(x.cob / 0.62) }));
        dados.ritmo = resumoRitmo(mel.filter(x => x.a != null && !x.emenda), 0.35);
        dados.letraAtrasoMs = Math.round(lag * 1000);
        // instante real = t + l + k * (t - t0): o app usa isto para a letra acompanhar a música
        dados.letra = { l: +lag.toFixed(2), k: +k.toFixed(3), t0 };
      } else {
        /* Só a voz: procura um pulso regular nos ataques das notas */
        const at = segs.map(s => s.t), n = at.length; let pulso = 0;
        if (n > 7) for (let T = 0.2; T < 0.62; T += 0.004) {
          let a = 0, b = 0, w = 0;
          // compara cada ataque com os próximos: tolera a pessoa acelerar um pouco no longo prazo
          for (let i = 0; i < n; i++) for (let j = i + 1; j < Math.min(n, i + 5); j++) { a += Math.cos(2 * Math.PI * (at[j] - at[i]) / T); w++; }
          pulso = Math.max(pulso, a / w);
        }
        // Sem a letra não há como saber a hora certa de entrar: é só uma estimativa, vale pouco e não zera
        p.ritmo = 0.25 + 0.75 * limita((pulso - 0.1) / 0.45); dados.ritmoEstimado = true;
        const ativo = segVoz / Math.max(1, ref.tempo ?? ate - fs[0].t); // tempo = só os turnos desta pessoa, em dueto
        p.presenca = limita(ativo / 0.42) * limita(segVoz / 12);
        fator = limita(p.presenca / 0.4) * (ref.minimo ? limita(segVoz / ref.minimo) : 1); // a capela: cantar só um pedacinho não pode valer o mesmo que cantar de verdade
      }
      fator *= limita(0.25 + p.afinacao * 1.3) * (0.5 + 0.5 * variedade);
    }

    /* ---- Nota final: pesos + curva exigente (100 é quase impossível) ---- */
    const W = notas && notas.length ? { afinacao: .46, ritmo: .2, firmeza: .11, presenca: .15, expressao: .08 }
      : linhas && linhas.length ? { afinacao: .38, ritmo: .2, firmeza: .16, presenca: .16, expressao: .1 }
        : { afinacao: .46, ritmo: .08, firmeza: .22, presenca: .12, expressao: .12 };
    let bruto = 0;
    for (const k in W) bruto += W[k] * p[k];
    const cheia = teto * Math.pow(limita(bruto), notas && notas.length ? 1.9 : 1.5) * fator, nota = cheia * confia; // teto multiplica (não corta) para não empatar todo mundo no máximo
    dados.desconto = +(cheia - nota).toFixed(1); // pontos perdidos por música tocando mais que a voz
    dados.teto = teto;
    const partes = {}, pontos = {};
    dados.rigor = +(teto * bruto - cheia).toFixed(1); // o que a curva exigente e a afinação baixa tiraram do conjunto
    for (const k in W) {
      partes[k] = Math.round(p[k] * 100);
      // soma dos quesitos - rigor - desconto por música = nota
      pontos[k] = { ganhou: +(teto * W[k] * p[k]).toFixed(1), max: +(teto * W[k]).toFixed(1) };
    }
    /* canto = 0..1: isto foi canto mesmo? Falar não segura nota nem varia o volume; repetir uma nota só não é melodia.
       Só serve para os níveis Fácil e Médio não darem de presente a nota de quem não cantou. */
    dados.canto = +(rampaSobe(partes.firmeza + partes.expressao, 85, 120) * rampaSobe(dados.variedade ?? 1, 0.35, 0.8)).toFixed(2);
    return { nota: Math.round(nota * 10) / 10, partes, pontos, dados };
  }
  const rampaSobe = (x, a, b) => limita((x - a) / (b - a));

  /* ---- Nível da nota ----
     As medidas são sempre as mesmas; o nível só muda a régua no fim. Difícil = a nota pura.
     A curva nunca troca a ordem (quem canta melhor continua na frente), zero continua zero e 100 continua 100. */
  const EXPO = { facil: 2.8, medio: 1.7, dificil: 1 };
  const nivelar = (n, nivel, canto = 1) => 100 * (1 - Math.pow(1 - limita(n / 100), 1 + ((EXPO[nivel] || 1) - 1) * canto));
  const desnivelar = (n, nivel) => 100 * (1 - Math.pow(1 - limita(n / 100), 1 / (EXPO[nivel] || 1))); // de volta à régua do Difícil

  raiz.Motor = { nivelar, desnivelar, detectar, croma, avaliar, dobra, mediana, percentil };
})(typeof globalThis !== 'undefined' ? globalThis : window);
