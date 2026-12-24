// Banco de notas para o teste de justiça: cantores simulados avaliados pelo motor DE VERDADE, em solo e em dueto.
// Uso interno de teste/justica.mjs (cada processo faz uma parte dos níveis).
import '../motor.js'; import '../musicas.js';
const { avaliar } = globalThis.Motor, { LISTA, montar } = globalThis.Musicas;
let sem = 11 + 7919 * (+process.argv[2] + 1); const rnd = () => (sem = (sem * 16807) % 2147483647) / 2147483647, gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.283 * rnd());
export const NIVEIS = 12; // 0 = muito fraco … 11 = profissional
const mix = (a, b, s) => a + (b - a) * s;
// Cada apresentação varia um pouco: ninguém canta igual duas vezes
function perfil(nivel) { const s = Math.max(0, Math.min(1, nivel / (NIVEIS - 1) + gauss() * .05)); return { des: mix(1, .07, s), tre: mix(.3, .04, s), atr: mix(.22, .03, s), pula: mix(.13, 0, s), vib: mix(0, .3, s), din: mix(3.5, 6, s) }; }
const refs = LISTA.map(m => { const r = montar(m); r.notas.forEach(n => { n.q = r.linhas.find(l => n.t >= l.t - .001 && n.t < l.f)?.q; }); return r; });
function cantar(ref, c) {
  const f = [], plano = ref.notas.map(n => ({ n, e: gauss() * c.des, a: Math.abs(gauss()) * c.atr + .1, p: rnd() < c.pula })); let passeio = 0;
  for (let t = -1; t < ref.dur + .5; t += .02) {
    passeio = passeio * .9 + gauss() * c.tre * .45; const x = plano.find(y => t >= y.n.t + y.a && t < y.n.t + y.a + y.n.d * .93);
    f.push(x && !x.p ? { t, m: x.n.m + x.e + passeio + (x.n.d > .7 ? c.vib * Math.sin(34.5 * t) : 0), c: .93, r: -24 + c.din * Math.sin(t * .7) + gauss() } : { t, m: 60 + gauss() * 9, c: .3, r: -62 });
  }
  return f;
}
const vez = (r, t) => { let q = r.linhas[0].q; for (const l of r.linhas) if (l.t - .25 <= t) q = l.q; return q; };
if (process.argv[2] != null) {
  const [, , eu, total, quantas] = process.argv.map(Number), out = [];
  for (let nv = 0; nv < NIVEIS; nv++) if (nv % total === eu) refs.forEach((r, mus) => {
    const notas = r.notas, linhas = r.linhas, solo = [], lado = [[], []];
    for (let k = 0; k < quantas; k++) {
      const q = cantar(r, perfil(nv)), a = avaliar(q, { notas, linhas }); solo.push([a.nota, a.partes.afinacao]);
      // dueto: cada um é avaliado só nas próprias frases (e nas "juntos")
      for (const i of [0, 1]) { const meu = x => x.q === i || x.q === 2, z = cantar(r, perfil(nv)).map(x => ({ ...x, q: vez(r, x.t) })).filter(meu), b = avaliar(z, { notas: notas.filter(meu), linhas: linhas.filter(meu), tempo: z.length * .02 }); lado[i].push([b.nota, b.partes.afinacao]); }
    }
    // a mesma pessoa numa música que só tem letra (sem melodia para comparar): régua diferente
    const letra = []; for (let k = 0; k < Math.ceil(quantas / 4); k++) { const b = avaliar(cantar(r, perfil(nv)), { linhas }); letra.push([b.nota, b.partes.afinacao]); }
    out.push({ nv, mus, solo, lado, letra });
  });
  process.stdout.write(JSON.stringify(out));
}
