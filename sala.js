/* =====================================================================
   SALA.JS — liga os celulares dos jurados à tela do campeonato
   O site não tem servidor. As mensagens passam por retransmissores MQTT
   públicos e gratuitos (os dois ao mesmo tempo: se um cair, o outro segura).
   Como são públicos, tudo vai criptografado (AES-GCM) com uma chave que só
   existe no QR code: o retransmissor vê apenas bytes embaralhados.
   Também gera o QR code, sem biblioteca de fora.
   ===================================================================== */
(function (raiz) {
  'use strict';
  const CORREIOS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
  const te = new TextEncoder(), td = new TextDecoder(), cr = raiz.crypto;
  const b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const hash = async s => new Uint8Array(await cr.subtle.digest('SHA-256', te.encode(s)));
  const novaChave = () => b64(cr.getRandomValues(new Uint8Array(16))); // 128 bits, 22 letras

  /* ---------- MQTT 3.1.1 mínimo sobre WebSocket: entrar, assinar, publicar, manter vivo ---------- */
  const texto = s => { const b = te.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
  function pacote(tipo, corpo) { const t = []; let n = corpo.length; do { let b = n % 128; n = n >> 7; if (n) b |= 128; t.push(b); } while (n); return new Uint8Array([tipo, ...t, ...corpo]); }
  function correio(url, assina, chegou, mudou) {
    let ws, ok = false, fim = false, espera = 1000, vivo = 0, timer = 0, buf = new Uint8Array(0);
    const muda = v => { if (ok !== v) { ok = v; mudou(); } };
    function liga() {
      clearTimeout(timer); if (fim || (ws && ws.readyState < 2)) return;
      let w; try { w = new WebSocket(url, 'mqtt'); } catch { return; }
      ws = w; w.binaryType = 'arraybuffer'; vivo = Date.now(); buf = new Uint8Array(0); let caiu = false;
      w.onopen = () => w.send(pacote(0x10, [...texto('MQTT'), 4, 2, 0, 40, ...texto('g' + b64(cr.getRandomValues(new Uint8Array(12))).replace(/[-_]/g, 'x'))]));
      w.onmessage = e => { vivo = Date.now(); const n = new Uint8Array(e.data), j = new Uint8Array(buf.length + n.length); j.set(buf); j.set(n, buf.length); buf = j; le(w); };
      w.onclose = w.onerror = () => { if (caiu) return; caiu = true; if (ws === w) { ws = null; muda(false); if (!fim) { timer = setTimeout(liga, espera); espera = Math.min(15000, espera * 1.7); } } try { w.close(); } catch { } };
    }
    function le(w) { // separa os pacotes que chegaram juntos ou pela metade
      for (;;) {
        let i = 1, n = 0, m = 0, b; if (buf.length < 2) return;
        do { if (i >= buf.length) return; b = buf[i++]; n += (b & 127) << m; m += 7; } while (b & 128 && i < 5);
        if (buf.length < i + n) return;
        const tipo = buf[0] >> 4, c = buf.slice(i, i + n); buf = buf.slice(i + n);
        if (tipo === 2) { if (c[1]) return w.close(); w.send(pacote(0x82, [0, 1, ...texto(assina), 0])); }
        else if (tipo === 9) { if (c[2] === 128) return w.close(); espera = 1000; muda(true); }
        else if (tipo === 3) { const t = (c[0] << 8) + c[1]; chegou(c.slice(2 + t)); } // só assinamos com QoS 0
      }
    }
    const bate = setInterval(() => { if (!ws) return; if (Date.now() - vivo > 45000) return ws.close(); if (ws.readyState === 1) ws.send(new Uint8Array([0xc0, 0])); }, 15000);
    liga();
    return { publica(topico, corpo) { if (ok && ws?.readyState === 1) ws.send(pacote(0x30, [...texto(topico), ...corpo])); }, get ok() { return ok; },
      acorda() { if (!ok) { espera = 1000; liga(); } else if (Date.now() - vivo > 20000) ws?.close(); }, fecha() { fim = true; clearInterval(bate); clearTimeout(timer); try { ws?.close(); } catch { } } };
  }

  /* papel: 'tela' (quem conduz o campeonato) ou 'jurado'. Cada lado escuta o canal do outro. */
  function abrir(chave, papel, aoReceber, aoMudar = () => { }) {
    let fechada = false, linhas = [], aes; const vistos = new Set(), fila = [];
    const pronta = (async () => {
      const base = 'gogo/' + [...(await hash('gogo-sala:' + chave)).slice(0, 12)].map(x => x.toString(16).padStart(2, '0')).join('');
      aes = await cr.subtle.importKey('raw', await hash('gogo-chave:' + chave), 'AES-GCM', false, ['encrypt', 'decrypt']);
      if (fechada) return base;
      const ouve = async b => {
        if (b.length < 29 || b.length > 60000) return; const iv = b.slice(0, 12), id = b64(iv); if (vistos.has(id)) return; // o mesmo recado chega pelos dois correios
        vistos.add(id); if (vistos.size > 3000) vistos.delete(vistos.values().next().value);
        let m; try { m = JSON.parse(td.decode(await cr.subtle.decrypt({ name: 'AES-GCM', iv }, aes, b.slice(12)))); } catch { return; } // sem a chave do QR code, é lixo
        if (!fechada && m && m.de !== papel) aoReceber(m);
      };
      linhas = CORREIOS.map(u => correio(u, `${base}/${papel === 'tela' ? 'j' : 't'}`, ouve, () => aoMudar(ligada())));
      return base;
    })();
    const ligada = () => linhas.some(l => l.ok), acorda = () => linhas.forEach(l => l.acorda());
    const visivel = () => { if (raiz.document?.visibilityState === 'visible') acorda(); };
    raiz.document?.addEventListener('visibilitychange', visivel); raiz.addEventListener?.('online', acorda);
    return {
      chave, get ligada() { return ligada(); }, pronta,
      async envia(m) {
        const base = await pronta; if (fechada || !ligada()) return false;
        const iv = cr.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await cr.subtle.encrypt({ name: 'AES-GCM', iv }, aes, te.encode(JSON.stringify({ ...m, de: papel })))), b = new Uint8Array(12 + c.length); b.set(iv); b.set(c, 12);
        linhas.forEach(l => l.publica(`${base}/${papel === 'tela' ? 't' : 'j'}`, b)); return true;
      },
      fecha() { fechada = true; linhas.forEach(l => l.fecha()); raiz.document?.removeEventListener('visibilitychange', visivel); raiz.removeEventListener?.('online', acorda); }
    };
  }

  /* ---------- QR code: texto em bytes, correção de erro M, versões 1 a 10 ---------- */
  const TOTAL = [26, 44, 70, 100, 134, 172, 196, 242, 292, 346], CORR = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26], BLOCOS = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
  const ALINHA = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
  const mult = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z & 255; };
  function corrige(dados, grau) { // Reed-Solomon
    const g = Array(grau).fill(0); g[grau - 1] = 1; let r = 1;
    for (let i = 0; i < grau; i++) { for (let j = 0; j < grau; j++) { g[j] = mult(g[j], r); if (j + 1 < grau) g[j] ^= g[j + 1]; } r = mult(r, 2); }
    const s = Array(grau).fill(0); for (const b of dados) { const f = b ^ s.shift(); s.push(0); g.forEach((c, i) => { s[i] ^= mult(c, f); }); }
    return s;
  }
  const MASC = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
  function qr(txt, mascara) {
    const d = [...te.encode(txt)]; let v = 0; const cabe = v => (TOTAL[v] - CORR[v] * BLOCOS[v]) * 8 >= 4 + (v < 9 ? 8 : 16) + d.length * 8;
    while (v < 10 && !cabe(v)) v++; if (v > 9) throw new Error('texto grande demais para o QR code');
    const bits = [], poe = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push(x >>> i & 1); }, cap = (TOTAL[v] - CORR[v] * BLOCOS[v]) * 8;
    poe(4, 4); poe(d.length, v < 9 ? 8 : 16); d.forEach(b => poe(b, 8)); poe(0, Math.min(4, cap - bits.length)); poe(0, (8 - bits.length % 8) % 8); for (let p = 0xec; bits.length < cap; p ^= 0xec ^ 0x11) poe(p, 8);
    const cod = []; for (let i = 0; i < bits.length; i += 8) cod.push(parseInt(bits.slice(i, i + 8).join(''), 2));
    // blocos intercalados
    const nb = BLOCOS[v], curto = Math.floor(TOTAL[v] / nb), curtos = nb - TOTAL[v] % nb, bl = []; for (let i = 0, k = 0; i < nb; i++) { const n = curto - CORR[v] + (i < curtos ? 0 : 1), x = cod.slice(k, k += n); bl.push([x, corrige(x, CORR[v])]); }
    const seq = []; for (let i = 0; i <= curto - CORR[v]; i++) bl.forEach(b => { if (i < b[0].length) seq.push(b[0][i]); }); for (let i = 0; i < CORR[v]; i++) bl.forEach(b => seq.push(b[1][i]));
    const n = 21 + v * 4, M = Array.from({ length: n }, () => Array(n).fill(false)), X = Array.from({ length: n }, () => Array(n).fill(false)); // X = partes fixas
    const fixa = (x, y, p) => { if (x >= 0 && y >= 0 && x < n && y < n) { M[y][x] = !!p; X[y][x] = true; } };
    for (let i = 0; i < n; i++) { fixa(6, i, i % 2 === 0); fixa(i, 6, i % 2 === 0); }
    for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const k = Math.max(Math.abs(x), Math.abs(y)); fixa(cx + x, cy + y, k !== 2 && k !== 4); }
    const al = ALINHA[v]; al.forEach((ax, i) => al.forEach((ay, j) => { if ((!i && !j) || (!i && j === al.length - 1) || (i === al.length - 1 && !j)) return; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) fixa(ax + x, ay + y, Math.max(Math.abs(x), Math.abs(y)) !== 1); }));
    const formato = m => { let r = m; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); const b = (m << 10 | r) ^ 0x5412, q = i => b >>> i & 1; // nível M = 00
      for (let i = 0; i < 6; i++) fixa(8, i, q(i)); fixa(8, 7, q(6)); fixa(8, 8, q(7)); fixa(7, 8, q(8)); for (let i = 9; i < 15; i++) fixa(14 - i, 8, q(i));
      for (let i = 0; i < 8; i++) fixa(n - 1 - i, 8, q(i)); for (let i = 8; i < 15; i++) fixa(8, n - 15 + i, q(i)); fixa(8, n - 8, true); };
    formato(0);
    if (v >= 6) { let r = v + 1; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25); const b = (v + 1) << 12 | r; for (let i = 0; i < 18; i++) { const a = n - 11 + i % 3, c = Math.floor(i / 3), q = b >>> i & 1; fixa(a, c, q); fixa(c, a, q); } }
    let i = 0; for (let dir = n - 1; dir >= 1; dir -= 2) { if (dir === 6) dir = 5; for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) { const x = dir - j, y = (dir + 1) & 2 ? k : n - 1 - k; if (!X[y][x] && i < seq.length * 8) { M[y][x] = !!(seq[i >> 3] >>> (7 - (i & 7)) & 1); i++; } } }
    const vira = m => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!X[y][x] && MASC[m](x, y) === 0) M[y][x] = !M[y][x]; };
    // a máscara com menos manchas é a mais fácil de ler
    const pena = () => { let p = 0, esc = 0; const lin = f => { for (let a = 0; a < n; a++) { let c = null, k = 0, s = ''; for (let b = 0; b < n; b++) { const q = f(a, b); s += q ? 1 : 0; if (q === c) { k++; if (k === 5) p += 3; else if (k > 5) p++; } else { c = q; k = 1; } } for (let b = 0; b <= n - 11; b++) { const t = s.substr(b, 11); if (t === '10111010000' || t === '00001011101') p += 40; } } };
      lin((a, b) => M[a][b]); lin((a, b) => M[b][a]); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (M[y][x]) esc++; if (x && y && M[y][x] === M[y - 1][x] && M[y][x] === M[y][x - 1] && M[y][x] === M[y - 1][x - 1]) p += 3; } return p + Math.floor(Math.abs(esc / (n * n) * 20 - 10)) * 10; };
    let melhor = mascara ?? 0; if (mascara == null) { let min = 1e9; for (let m = 0; m < 8; m++) { vira(m); formato(m); const p = pena(); if (p < min) { min = p; melhor = m; } vira(m); } }
    vira(melhor); formato(melhor); return M;
  }
  // Margem de 4 quadradinhos: sem ela muitas câmeras não acham o código
  function qrSvg(txt, rotulo) { const M = qr(txt), n = M.length + 8; let p = ''; M.forEach((l, y) => l.forEach((c, x) => { if (c) p += `M${x + 4} ${y + 4}h1v1h-1z`; })); return `<svg viewBox="0 0 ${n} ${n}" role="img" aria-label="${rotulo}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="#fff"/><path d="${p}" fill="#000"/></svg>`; }

  raiz.Sala = { novaChave, abrir, qr, qrSvg, valida: c => /^[\w-]{22}$/.test(c) };
})(typeof globalThis !== 'undefined' ? globalThis : window);
