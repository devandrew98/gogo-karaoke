/* =====================================================================
   REPERTORIO.JS — descobre qual é a música e traz a letra
   Entrada: nome digitado OU link (Spotify, YouTube, Apple Music) OU texto
   compartilhado por outro app. Letras: LRCLIB (aberta e gratuita).
   Também lê/escreve .lrc e guarda os áudios da pessoa no próprio aparelho.
   ===================================================================== */
(function (raiz) {
  'use strict';
  // Tira do título o que não é nome de música: (Official Video), [4K], | Canal, karaokê…
  function limparTitulo(t) {
    const lixo = /official|oficial|v[ií]deo|clipe|lyrics?|letra|legendado|karaok[eê]|playback|instrumental|[aá]udio|visuali[sz]er|\bhd\b|\bhq\b|\b4k\b|remaster|ao vivo|en vivo|\blive\b|\bdvd\b|\bmv\b|m\/v|with lyrics|com letra/i;
    return t.replace(/[([{【][^)\]}】]*[)\]}】]/g, x => lixo.test(x) || /^\W*(feat|ft)\b/i.test(x) ? ' ' : x).split(/\s[|•]\s|\s\/\/\s/)[0]
      .split(/\s+-\s+/).filter((p, i) => i === 0 || !(lixo.test(p) && p.split(' ').length < 5)).join(' - ')
      .replace(/\b(karaok[eê]( version)?|official (music )?video|clipe oficial|lyric video|com letra)\b/gi, ' ').replace(/\b(feat|ft)\.? .*$/i, '').replace(/["“”]/g, '').replace(/\s+/g, ' ').replace(/^[\s-]+|[\s-]+$/g, '');
  }
  // De que serviço é o link?  { tipo, id, url } ou null
  function lerLink(txt) {
    const u = (String(txt).match(/https?:\/\/[^\s<>"]+/) || [])[0]; if (!u) return null;
    let m;
    if (/(youtube\.com|youtu\.be)\//.test(u) && (m = u.match(/(?:[?&]v=|youtu\.be\/|embed\/|shorts\/|live\/)([\w-]{11})/))) return { tipo: 'yt', id: m[1], url: 'https://www.youtube.com/watch?v=' + m[1] };
    if ((m = u.match(/open\.spotify\.com\/(?:intl-[\w-]+\/)?track\/(\w+)/))) return { tipo: 'spotify', id: m[1], url: 'https://open.spotify.com/track/' + m[1] };
    if (/music\.apple\.com|itunes\.apple\.com/.test(u) && (m = u.match(/[?&]i=(\d+)/) || u.match(/\/song\/(?:[^/]+\/)?(\d+)/))) return { tipo: 'apple', id: m[1], pais: (u.match(/apple\.com\/(\w\w)\//) || [])[1], url: u };
    return { tipo: 'outro', url: u };
  }
  const pega = async u => { const r = await fetch(u); if (!r.ok) throw new Error('rede'); return r.json(); };
  // Devolve { busca, titulo, link, yt?, incerto? }.  incerto = o link não diz quem canta
  async function identificar(txt) {
    const l = lerLink(txt); if (!l) return { busca: txt.trim(), titulo: txt.trim() };
    if (l.tipo === 'yt') {
      const j = await pega('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(l.url)).catch(() => pega('https://noembed.com/embed?url=' + encodeURIComponent(l.url)));
      if (!j.title) throw new Error('link');
      const t = limparTitulo(j.title), canal = (j.author_name || '').replace(/ - Topic$|VEVO$|\bOfficial\b|\bOficial\b/gi, '').trim();
      return { busca: / - /.test(t) ? t.replace(/ - /g, ' ') : t + ' ' + canal, titulo: t, soTitulo: t.replace(/ - /g, ' '), link: l.url, yt: l.url };
    }
    if (l.tipo === 'spotify') { const t = limparTitulo((await pega('https://open.spotify.com/oembed?url=' + encodeURIComponent(l.url))).title || ''); if (!t) throw new Error('link'); return { busca: t, titulo: t, link: l.url, incerto: true }; }
    if (l.tipo === 'apple') { const x = (await pega(`https://itunes.apple.com/lookup?id=${l.id}${l.pais ? '&country=' + l.pais : ''}`)).results.find(r => r.trackName); if (!x) throw new Error('link'); return { busca: limparTitulo(x.trackName) + ' ' + x.artistName, titulo: x.trackName, link: l.url }; }
    // Outros serviços não informam o nome: aproveita o texto que veio junto com o link, se houver
    const resto = txt.replace(/https?:\/\/\S+/g, ' ').trim(); if (resto.length > 3) return { busca: limparTitulo(resto), titulo: limparTitulo(resto), link: l.url };
    throw new Error('outro');
  }
  // Nome do vídeo; bloqueado = o dono não deixa tocar em outros sites (o YouTube responde 401 ou 403)
  async function sobreVideo(id) {
    try { const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + id)); return r.ok ? { nome: (await r.json()).title } : { bloqueado: r.status === 401 || r.status === 403 }; } catch { return {}; }
  }
  async function buscarLetras(id) {
    const acha = async q => pega('https://lrclib.net/api/search?q=' + encodeURIComponent(q));
    let a = await acha(id.busca); if (!a.length && id.soTitulo && id.soTitulo !== id.busca) a = await acha(id.soTitulo);
    // melhor primeiro: tempo por palavra, por linha, só texto
    const peso = x => x.syncedLyrics ? (x.hasWordSync ? 0 : 1) : 2, vistos = new Set();
    return a.filter(x => !x.instrumental && (x.syncedLyrics || x.plainLyrics)).map((x, i) => ({ x, i })).sort((p, q) => peso(p.x) - peso(q.x) || p.i - q.i).map(o => o.x)
      .filter(x => { const k = (x.trackName + '|' + x.artistName).toLowerCase(); return !vistos.has(k) && vistos.add(k); }).slice(0, 8);
  }

  // A mesma música tem várias letras publicadas, uma por gravação: devolve a de duração mais próxima
  async function versaoPara(m, dur) {
    const limpo = t => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, ''), nome = limpo(m.nome);
    const a = await pega('https://lrclib.net/api/search?q=' + encodeURIComponent(m.nome + ' ' + m.autor));
    return a.filter(x => x.syncedLyrics && limpo(x.trackName).startsWith(nome)).sort((x, y) => Math.abs(x.duration - dur) - Math.abs(y.duration - dur) || !!y.hasWordSync - !!x.hasWordSync)[0];
  }

  /* ---------- Formatos de letra ---------- */
  // Arquivo da LRCLIB com tempo por palavra (um YAML simples) → linhas com "sílabas"
  function lerPalavras(y) {
    const ls = []; let l = null, p = null;
    const texto = s => { s = s.replace(/\r$/, ''); if (/^'.*'$/.test(s)) return s.slice(1, -1).replace(/''/g, "'"); if (/^".*"$/.test(s)) { try { return JSON.parse(s); } catch { return s.slice(1, -1); } } return s; };
    for (const ln of String(y || '').split('\n')) {
      let m;
      if ((m = ln.match(/^- text: ?(.*)$/))) { l = { txt: texto(m[1]).trim(), silabas: [] }; p = null; ls.push(l); }
      else if (l && (m = ln.match(/^  - text: ?(.*)$/))) { const s = texto(m[1]); p = { s: s.trim(), junta: !/\s$/.test(s) }; l.silabas.push(p); }
      else if (l && (m = ln.match(/^(\s+)(start_ms|end_ms): (\d+)/))) { const alvo = p && m[1].length >= 4 ? p : l; alvo[m[2] === 'start_ms' ? 't' : 'f'] = m[3] / 1000; }
    }
    const ok = ls.filter(x => x.txt && x.t != null);
    ok.forEach((x, i) => {
      x.f = Math.max(x.t + .4, x.f ?? Math.min(ok[i + 1]?.t ?? 1e9, x.t + 1.2 + x.txt.length * .09));
      x.silabas = x.silabas.filter(s => s.s && s.t != null); x.silabas.forEach((s, j) => { s.f = x.silabas[j + 1]?.t ?? x.f; });
      if (x.silabas.length) x.silabas[x.silabas.length - 1].junta = false; else delete x.silabas;
    });
    return turnos(ok);
  }
  // Dueto: duas linhas para cada um, as duas últimas juntos
  const turnos = ls => { ls.forEach((l, i) => { l.q = i >= ls.length - 2 ? 2 : (i >> 1) % 2; }); return ls; };
  function lerLrc(txt, dur) {
    const ls = [];
    for (const l of String(txt).split(/\r?\n/)) {
      const ts = [...l.matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)], s = l.replace(/\[[^\]]*\]|<[^>]*>/g, '').trim();
      ts.forEach(t => ls.push({ t: +t[1] * 60 + parseFloat(t[2].replace(':', '.')), txt: s }));
    }
    ls.sort((a, b) => a.t - b.t);
    // fim estimado: antes da próxima linha e proporcional ao tamanho do texto
    return turnos(ls.map((l, i) => ({ ...l, f: Math.min(ls[i + 1]?.t ?? dur ?? 1e9, l.t + 1.2 + l.txt.length * 0.09) })).filter(l => l.txt && l.f - l.t > 0.3));
  }
  /* Junta as duas letras publicadas. O tempo das LINHAS é o confiável; o das palavras às vezes erra 2 s de uma frase para outra.
     Por isso cada linha começa na hora da linha, e as palavras são encaixadas dentro dela. */
  function casar(palavras, linhas) {
    if (!linhas.length) return palavras;
    const so = t => t.toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]/gu, ''); let i = 0;
    return linhas.map((l, n) => {
      let j = i; while (j < palavras.length && j < i + 6 && so(palavras[j].txt) !== so(l.txt)) j++;
      const p = palavras[j]; if (!p || j >= i + 6 || !p.silabas) return l; i = j + 1;
      const prox = linhas[n + 1]?.t ?? 1e9, dur = Math.max(.4, Math.min(p.f - p.t, prox - l.t)), e = dur / (p.f - p.t), leva = x => l.t + (x - p.t) * e;
      return { ...l, f: l.t + dur, silabas: p.silabas.map(x => ({ ...x, t: leva(x.t), f: leva(x.f) })) };
    });
  }
  const tempoLrc = t => { t = Math.max(0, t); return `[${String(Math.floor(t / 60)).padStart(2, '0')}:${(t % 60).toFixed(2).padStart(5, '0')}]`; };
  const paraLrc = ls => ls.map(l => tempoLrc(l.t) + ' ' + l.txt).join('\n');
  // Quebra trechos longos (transcrição) em linhas de karaokê, dividindo o tempo pelo tamanho do texto
  function quebrar(trechos, max = 42) {
    const s = [];
    for (const x of trechos) {
      const pal = x.txt.trim().split(/\s+/).filter(Boolean); if (!pal.length) continue;
      const ls = ['']; for (const p of pal) (ls[ls.length - 1] + ' ' + p).trim().length > max ? ls.push(p) : ls[ls.length - 1] = (ls[ls.length - 1] + ' ' + p).trim();
      const tot = ls.join('').length || 1; let t = x.t; for (const l of ls) { s.push({ t, txt: l }); t += (x.f - x.t) * l.length / tot; }
    }
    return s;
  }

  /* ---------- Áudios da pessoa, guardados no aparelho (IndexedDB) ---------- */
  const banco = () => new Promise((ok, no) => { const r = indexedDB.open('gogo', 1); r.onupgradeneeded = () => r.result.createObjectStore('audio'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const caixa = async (modo, f) => { const d = await banco(); try { return await new Promise((ok, no) => { const r = f(d.transaction('audio', modo).objectStore('audio')); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); } finally { d.close(); } };
  const audios = { poe: (id, a) => caixa('readwrite', s => s.put(a, id)).catch(() => { }), le: id => caixa('readonly', s => s.get(id)).catch(() => null), tira: id => caixa('readwrite', s => s.delete(id)).catch(() => { }) };

  /* Vídeos que já foram medidos: a letra publicada (mesma duração) começa a segundos depois no vídeo.
     Forte Abraço (GR6): a voz entra aos 20,8 s e volta aos 119,7 s; a letra marcava 19,1 e 118,0. */
  const ACERTOS = { f4E7GxpIuNc: { dur: 223, a: 1.74, k: 0 } };
  const acerto = (video, m) => { const x = ACERTOS[video]; return x && !m.mao && Math.abs((m.dur || 0) - x.dur) < 1 ? { a: x.a, k: x.k } : null; };
  raiz.Repertorio = { acerto, limparTitulo, lerLink, identificar, sobreVideo, buscarLetras, versaoPara, lerPalavras, lerLrc, casar, paraLrc, quebrar, tempoLrc, audios };
})(typeof globalThis !== 'undefined' ? globalThis : window);
