// Laboratório de áudio: fabrica voz humana e música completa e passa pelo MESMO caminho do microfone.
// Serve para provar que música tocando não ganha ponto.  Rodar:  node teste/audio.mjs [pasta com .wav reais]
import '../motor.js'; import '../musicas.js';
import fs from 'node:fs'; import path from 'node:path';
import { execFile } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const { detectar, avaliar } = globalThis.Motor, { LISTA, montar } = globalThis.Musicas;
const SR = 48000; let sem = 11; const rnd = () => (sem = (sem * 16807) % 2147483647) / 2147483647, gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.283 * rnd());
const novo = d => new Float32Array(Math.ceil(d * SR)), hz = m => 440 * 2 ** ((m - 69) / 12);
const VOG = [[730, 1090, 2440], [530, 1840, 2480], [390, 1990, 2550], [570, 840, 2410], [440, 1020, 2240]];
// Voz: pulsos com formantes de vogal, microvariação, deslize entre notas, consoante ruidosa e respiração
export function voz(notas, dur, { des = .15, oit = -12, vib = .25, atraso = .06 } = {}) {
  const x = novo(dur); let fase = 0, jit = 0, m = notas[0].m + oit;
  const plano = notas.map((n, i) => ({ ...n, e: gauss() * des, a: Math.abs(gauss()) * atraso + .03, v: VOG[i % 5], g: .7 + rnd() * .5 })); let k = 0;
  let amps = [], cont = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i / SR; while (k < plano.length - 1 && t > plano[k].t + plano[k].d + plano[k].a - .02) k++;
    const n = plano[k], u = t - n.t - n.a, dv = n.d * .9; if (u < 0 || u > dv) continue;
    if (i % 480 === 0) jit = jit * .8 + gauss() * .035;
    m += (n.m + oit + n.e - m) * .0009; const f = hz(m + jit + (n.d > .7 && u > .3 ? vib * Math.sin(34.5 * t) : 0)); fase += 6.28318 * f / SR;
    if (cont++ % 240 === 0) { amps = []; for (let h = 1; h * f < 5000 && h < 30; h++) { let a = 0; n.v.forEach((F, j) => { a += [1, .6, .3][j] / (1 + ((h * f - F) / (90 + j * 40)) ** 2); }); amps.push((a + .04) / Math.sqrt(h)); } }
    const env = Math.min(1, u / .05, (dv - u) / .06) * n.g; let s = 0; for (let h = 0; h < amps.length; h++) s += amps[h] * Math.sin((h + 1) * fase);
    x[i] = (s * .22 + gauss() * .006) * env + (u < .05 ? gauss() * .03 : 0);
  }
  return x;
}
// Banda: acordes, baixo, bumbo, caixa e chimbal
export function banda(r, un) {
  const x = novo(r.dur), nota = (t, d, m, g, hs = 5) => { const w = 6.28318 * hz(m) / SR, a = Math.floor(t * SR); for (let i = 0; i < d * SR && a + i < x.length; i++) { const e = Math.min(1, i / 300) * Math.exp(-2.2 * i / SR / d); for (let h = 1; h <= hs; h++) x[a + i] += g * e * Math.sin(w * h * i) / h; } };
  for (const a of r.acordes) for (let b = 0; b < Math.round(a.d / un); b++) { const t = a.t + b * un; [0, 4, 7, 12].forEach((i, j) => nota(t + j * .008, un * 1.4, 55 + a.r % 12 + i, .035)); if (b % 2 === 0) nota(t, un * 1.8, 36 + a.r % 12, .09, 3);
    const p = Math.floor(t * SR); for (let i = 0; i < 6000 && p + i < x.length; i++) x[p + i] += b % 2 ? gauss() * .12 * Math.exp(-i / 1500) : .3 * Math.sin(6.28 * (50 + 90 * Math.exp(-i / 700)) * i / SR) * Math.exp(-i / 2000);
    for (const o of [0, un / 2]) { const q = Math.floor((t + o) * SR); for (let i = 0; i < 1500 && q + i < x.length; i++) x[q + i] += gauss() * .03 * Math.exp(-i / 350); } }
  return x;
}
const db = g => 10 ** (g / 20), rms = x => { let s = 0, n = 0; for (const v of x) if (Math.abs(v) > 1e-4) { s += v * v; n++; } return Math.sqrt(s / (n || 1)); };
const nivel = (x, d) => { const k = db(d) / rms(x); return x.map(v => v * k); };
const soma = (...l) => { const y = new Float32Array(Math.max(...l.map(x => x.length))); l.forEach(x => x.forEach((v, i) => { y[i] += v; })); return y; };
// Caixinha: corta graves (celular/notebook) e soma o eco da sala
const caixa = x => { const y = new Float32Array(x.length); let b = 0; for (let i = 0; i < x.length; i++) { b += .024 * (x[i] - b); y[i] = x[i] - b + (i > 1300 ? .25 * y[i - 1300] : 0) + (i > 3100 ? .15 * y[i - 3100] : 0); } return y; };
export function quadros(x, sr = SR) { const f = [], W = Math.round(sr * .064), H = Math.round(sr * .02); for (let i = 0; i + W < x.length; i += H) f.push({ t: (i + W / 2) / sr, q: 0, ...detectar(x.subarray(i, i + W), sr) }); return f; }
function wav(p) { const b = fs.readFileSync(p); let o = 12, sr, ch, bits; while (o < b.length - 8) { const id = b.toString('latin1', o, o + 4), n = b.readUInt32LE(o + 4); if (id === 'fmt ') { ch = b.readUInt16LE(o + 10); sr = b.readUInt32LE(o + 12); bits = b.readUInt16LE(o + 22); } if (id === 'data') { if (bits !== 16) return null; const N = Math.floor(Math.min(n, b.length - o - 8) / 2 / ch), x = new Float32Array(N); for (let i = 0; i < N; i++) x[i] = b.readInt16LE(o + 8 + i * 2 * ch) / 32768; return { x, sr }; } o += 8 + n + n % 2; } return null; }

const tab = {}; let falhas = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHA ') + m); if (!c) falhas++; };
let roda = {};
// Cada música (e a pasta de .wav) roda em um processo próprio, ao mesmo tempo; o principal só junta os resultados
const eu = fileURLToPath(import.meta.url), parte = process.argv[2]?.startsWith('--parte=') ? process.argv[2].slice(8) : null;
const filho = (...a) => new Promise((k, e) => execFile(process.execPath, [eu, ...a], { maxBuffer: 1e8 }, (er, o) => er ? e(er) : k(JSON.parse(o))));
if (!parte) {
  const [wavs, ...ps] = await Promise.all([process.argv[2] ? filho('--parte=wav', process.argv[2]) : null, ...['palco-chamar', 'noite-feliz', 'saints'].map(i => filho('--parte=' + i))]);
  for (const p of ps) for (const [n, l] of Object.entries(p)) (roda[n] ??= []).push(...l);
  if (wavs) console.table(wavs);
}
for (const id of parte && parte !== 'wav' ? [parte] : []) {
  const mu = LISTA.find(m => m.id === id), r = montar(mu), sala = novo(r.dur).map(() => gauss() * db(-62));
  const V = nivel(voz(r.notas, r.dur), -20), Vb = nivel(voz(r.notas, r.dur, { des: .45, vib: 0, atraso: .15 }), -22), B = banda(r, mu.un), L2 = voz(r.notas, r.dur, { oit: 0 });
  const disco = soma(nivel(L2, -17), nivel(B, -20)); // gravação comercial: voz ~3 dB acima da banda
  const casos = { 'voz com fone': V, 'voz comum com fone': Vb, 'voz + música baixa': soma(V, nivel(caixa(B), -38)), 'voz + música média': soma(V, nivel(caixa(B), -32)), 'voz + música alta': soma(V, nivel(caixa(B), -25)),
    'música com cantor, perto': nivel(caixa(disco), -20), 'música com cantor, média': nivel(caixa(disco), -32), 'só instrumental': nivel(caixa(B), -22), 'pessoa longe': nivel(caixa(V), -46) };
  for (const [n, x] of Object.entries(casos)) { const q = quadros(soma(x, sala)); const nv = n === 'pessoa longe' ? { nivelVoz: -20 } : {}; (roda[n] ??= []).push([avaliar(q, { ...nv }, -52), avaliar(q, { ...nv,  linhas: r.linhas.map(l => ({ t: l.t, f: l.f, txt: l.txt })) }, -52), avaliar(q, { ...nv, notas: r.notas, linhas: r.linhas }, -52)]); }
}
if (parte && parte !== 'wav') { console.log(JSON.stringify(roda)); process.exit(0); }
if (parte === 'wav') { const dir = process.argv[3], t = {}; for (const f of fs.readdirSync(dir).filter(f => /\.wav$/i.test(f))) { const w = wav(path.join(dir, f)); if (!w || w.x.length / w.sr < 4) continue; const a = avaliar(quadros(nivel(w.x, -20), w.sr), {}, -52); t[f] = { nota: a.nota, 'música %': a.dados.musica, som: a.dados.origem, queda: a.dados.queda, oscila: a.dados.oscila }; } console.log(JSON.stringify(t)); process.exit(0); }
const med = a => +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);
for (const [n, l] of Object.entries(roda)) tab[n] = { livre: med(l.map(x => x[0].nota)), letra: med(l.map(x => x[1].nota)), melodia: med(l.map(x => x[2].nota)), 'música %': l[0][0].dados.musica == null ? '-' : med(l.map(x => x[0].dados.musica)), ritmo: med(l.map(x => x[0].partes.ritmo)), ritmoLetra: med(l.map(x => x[1].partes.ritmo)), queda: med(l.map(x => x[0].dados.queda ?? 0)), oscila: Math.min(...l.map(x => x[0].dados.oscila ?? 9)) };
console.table(tab);
const v = (n, k) => tab[n][k];
if (tab['voz com fone']['música %'] !== '-') {
  for (const k of ['livre', 'letra', 'melodia']) {
    ok(v('música com cantor, perto', k) < 5 && v('música com cantor, média', k) < 5 && v('só instrumental', k) < 5, `${k}: música tocando no microfone não pontua`);
    ok(v('voz com fone', k) > 60 && v('voz comum com fone', k) > 25, `${k}: pessoa cantando pontua`);
    ok(v('voz + música média', k) > v('voz com fone', k) - 12, `${k}: música moderada no fundo quase não atrapalha`);
  }
  ok(v('voz com fone', 'música %') < 12, 'voz limpa não é confundida com música');
  ok(v('pessoa longe', 'livre') < 5, 'pessoa longe do microfone não pontua (depois de testar a voz)');
  ok(v('voz comum com fone', 'ritmo') >= 20, 'ritmo livre não zera quem cantou');
}
console.log(falhas ? falhas + ' falha(s)' : 'Tudo certo'); process.exit(falhas ? 1 : 0);
