/* Tempo da letra: toques nas frases, clipe com cena no começo e no meio.  Rodar: node teste/letra.mjs */
import assert from 'node:assert'; import fs from 'node:fs';
const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8'), i = app.indexOf('const noVideo ='), f = app.indexOf('function ajustarLetra(');
assert(i > 0 && f > i); const { noVideo, ajustada, acertarFrase, vozEntrou } = new Function(app.slice(i, f) + '; return { noVideo, ajustada, acertarFrase, vozEntrou };')();
const base = Array.from({ length: 40 }, (_, n) => ({ t: 10 + n * 4, f: 13.5 + n * 4, txt: 'f' + n, silabas: [{ s: 'a', t: 10 + n * 4, f: 12 + n * 4 }, { s: 'b', t: 12 + n * 4, f: 13.5 + n * 4 }] })), zero = { a: 0, k: 0 };
const toca = (real, quais, tremor = () => 0) => { let r = { j: zero, ancoras: [] }; for (const n of quais) r = acertarFrase(r.j, base, r.ancoras, n, real(base[n].t) + tremor()); return r.j; };
const erro = (j, real, de = 0) => Math.max(...ajustada(base, j).slice(de).map((l, n) => Math.abs(l.t - real(base[n + de].t))));
assert(erro(toca(x => x + 50, [0]), x => x + 50) < .01, 'um toque acerta a abertura falada');
assert(erro(toca(x => x + 50, [7]), x => x + 50) < .01, 'pode tocar em qualquer frase');
const lento = x => 5 + x * 1.025; assert(erro(toca(lento, [0, 12]), lento) < .01, 'o segundo toque acerta a velocidade');
const cena = x => x + 20 + (x >= base[15].t ? 33 : 0); assert(erro(toca(cena, [0, 15]), cena) < .01, 'cena no meio: as frases de antes não mudam');
const j3 = toca(x => x + 20 + (x >= base[15].t ? 33 : 0) + (x >= base[30].t ? 12 : 0), [0, 15, 30]); assert.equal(j3.s.length, 2); assert(erro(j3, x => x + 20 + (x >= base[15].t ? 33 : 0) + (x >= base[30].t ? 12 : 0)) < .01, 'duas cenas');
assert(erro(toca(x => x + 20 - (x >= base[15].t ? 24 : 0), [0, 15]), x => x + 20 - (x >= base[15].t ? 24 : 0)) < .01, 'clipe que corta um pedaço');
{ // tocar de novo na mesma frase só corrige o último toque
  let r = acertarFrase(zero, base, [], 0, 61.2); r = acertarFrase(r.j, base, r.ancoras, 0, 60); assert(erro(r.j, x => x + 50) < .01); r = acertarFrase(r.j, base, r.ancoras, 2, 68.4); assert(!r.j.s && Math.abs(r.j.a - 50.4) < .01, 'diferença pequena e perto só empurra'); }
for (let n = 0; n < 500; n++) { const a = Math.random() * 60, k = Math.random() * .04 - .02, real = x => a + x * (1 + k); const e = erro(toca(real, [0, 10, 20], () => Math.random() * .3 - .15), real); assert(e < 1, 'mão que treme um pouco: ' + e.toFixed(2)); }
for (const j of [toca(cena, [0, 15]), { a: 3, k: .02 }]) { const l = ajustada(base, j); l.forEach((x, n) => { assert(x.f > x.t && (!l[n + 1] || x.f <= l[n + 1].t + .001 || !j.s)); assert(x.silabas[0].t === x.t); }); }
assert.deepEqual(ajustada(base, zero).map(l => [l.t, l.f]), base.map(l => [l.t, l.f])); { // letra esperando: começa quando a voz entra, e não com conversa, tosse ou voz que já vinha de antes
  const q = (...falas) => { const r = []; for (let t = 0; t < 40; t += .02) { const v = falas.some(([a, b]) => t >= a && t < b); r.push({ t, c: v ? .95 : .3, r: v ? -20 : -60, m: v ? 60 : 0 }); } return r; }, ate = (x, t) => x.filter(f => f.t <= t);
  const canta = q([25, 27], [27.3, 30]); assert.equal(vozEntrou(ate(canta, 25.8), -48, 19), null, 'cedo demais para ter certeza'); assert(Math.abs(vozEntrou(ate(canta, 26.4), -48, 19) - 25) < .05); assert(Math.abs(vozEntrou(ate(canta, 28.8), -48, 19) - 25) < .05, 'respiro curto não conta como nova entrada');
  assert.equal(vozEntrou(ate(q([5, 9]), 8), -48, 19), null, 'conversa antes da música'); assert.equal(vozEntrou(ate(q([10, 30]), 22), -48, 19), null, 'voz que já vinha de antes'); assert.equal(vozEntrou(ate(q([22, 22.5]), 23.5), -48, 19), null, 'tosse'); assert.equal(vozEntrou([], -48, 19), null);
}
console.log('tempo da letra ok');
