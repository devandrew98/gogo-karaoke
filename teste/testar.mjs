// Testes do motor com cantores simulados.  Rodar:  node teste/testar.mjs
import '../motor.js';
import '../musicas.js';
const { detectar, avaliar, croma } = globalThis.Motor, { LISTA, montar } = globalThis.Musicas;
let falhas = 0;
const ok = (c, msg) => { console.log((c ? '  ok   ' : '  FALHA ') + msg); if (!c) falhas++; };
// Sorteio com semente: o teste dá sempre o mesmo resultado
let sem = 7; const rnd = () => (sem = (sem * 16807) % 2147483647) / 2147483647;
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.283 * rnd());

console.log('\n1) Detector de nota (áudio sintético com harmônicos e ruído)');
for (const sr of [44100, 48000]) for (const m of [43, 50, 57, 64, 72, 79]) {
  const hz = 440 * 2 ** ((m - 69) / 12), b = new Float32Array(3072);
  for (let i = 0; i < b.length; i++) { for (let h = 1; h < 7; h++) b[i] += Math.sin(6.28318 * hz * h * i / sr + h) * (h === 1 ? .35 : .5) / h * .3; b[i] += gauss() * .01; }
  const r = detectar(b, sr); ok(Math.abs(r.m - m) < 0.12 && r.c > .8, `${sr} Hz, nota ${m}: leu ${r.m.toFixed(2)} (clareza ${r.c.toFixed(2)})`);
}
{ const b = new Float32Array(3072).map(() => gauss() * .1); ok(detectar(b, 48000).c < .7, 'chiado não vira nota'); }

console.log('\n2) Músicas do app: acordes e notas com a mesma duração');
for (const m of LISTA) { const x = montar(m); ok(Math.abs(x.dur - x.durAcordes) < .01, `${m.nome}: ${x.dur.toFixed(1)}s, acordes ${x.durAcordes.toFixed(1)}s`); }

// Cantor simulado: des = desvio por nota (semitons), tre = tremor, atr = atraso variável (s), pula = chance de não cantar
function cantar(ref, { des = 0, tre = 0, atr = 0, pula = 0, vib = 0, fixo = 0, oit = 0, din = 4 }) {
  const f = [], plano = ref.notas.map(n => ({ n, e: gauss() * des + fixo, a: Math.abs(gauss()) * atr + .1, p: rnd() < pula }));
  let passeio = 0;
  for (let t = -1; t < ref.dur + .5; t += .02) {
    passeio = passeio * .9 + gauss() * tre * .45;
    const x = plano.find(y => t >= y.n.t + y.a && t < y.n.t + y.a + y.n.d * .93);
    if (x && !x.p) f.push({ t, m: x.n.m + oit + x.e + passeio + (x.n.d > .7 ? vib * Math.sin(6.28 * 5.5 * t) : 0), c: .93, r: -24 + din * Math.sin(t * .7) + gauss(), q: 0 });
    else f.push({ t, m: 60 + gauss() * 9, c: .3, r: -62, q: 0 });
  }
  return f;
}
const fala = dur => { const f = []; let m = 50; for (let t = 0; t < dur; t += .02) { m += gauss() * .35 + (50 - m) * .03; const v = Math.sin(t * 9) > -.5; f.push({ t, m, c: v ? .88 : .4, r: v ? -26 : -58, q: 0 }); } return f; };
const PERFIL = {
  profissional: { des: .07, tre: .04, atr: .03, vib: .3, din: 6 }, bom: { des: .2, tre: .1, atr: .06, vib: .1, din: 5 },
  amador: { des: .38, tre: .16, atr: .1, pula: .03 }, fraco: { des: .8, tre: .25, atr: .18, pula: .1 }, desafinado: { des: 2.5, tre: .3, atr: .25, pula: .15 }
};
const linhasSo = r => r.linhas.map(l => ({ t: l.t, f: l.f, txt: l.txt }));
// Croma de teste: o áudio da música é o acorde + melodia
async function cromaDe(r) {
  const sr = 11025, s = new Float32Array(Math.ceil(r.dur * sr));
  const poe = (t, d, m, g) => { const w = 6.28318 * 440 * 2 ** ((m - 69) / 12) / sr; for (let i = Math.floor(t * sr); i < Math.min(s.length, (t + d) * sr); i++) s[i] += g * Math.sin(w * i); };
  r.acordes.forEach(a => [0, 4, 7].forEach(i => poe(a.t, a.d, 60 + a.r + i, .15))); r.notas.forEach(n => poe(n.t, n.d, n.m, .3));
  return croma(s, sr);
}
console.log('\n3) Notas por perfil (média das 6 músicas)');
const refs = []; for (const m of LISTA) { const x = montar(m); x.cr = await cromaDe(x); refs.push(x); }
const tab = {};
for (const [nome, cfg] of Object.entries(PERFIL)) {
  const s = { melodia: [], arquivo: [], letra: [], livre: [] };
  for (const r of refs) for (let k = 0; k < 4; k++) {
    const q = cantar(r, cfg);
    s.melodia.push(avaliar(q, { notas: r.notas, linhas: r.linhas }).nota);
    s.arquivo.push(avaliar(q, { linhas: linhasSo(r), croma: r.cr }).nota);
    s.letra.push(avaliar(q, { linhas: linhasSo(r) }).nota);
    s.livre.push(avaliar(q, {}).nota);
  }
  tab[nome] = Object.fromEntries(Object.entries(s).map(([k, v]) => [k, +(v.reduce((a, b) => a + b) / v.length).toFixed(1)]));
}
const r0 = refs[2], fl = fala(35);
tab['só falando'] = { melodia: avaliar(fl, { notas: r0.notas, linhas: r0.linhas }).nota, arquivo: avaliar(fl, { linhas: linhasSo(r0), croma: r0.cr }).nota, letra: avaliar(fl, { linhas: linhasSo(r0) }).nota, livre: avaliar(fl, {}).nota };
const mono = cantar({ ...r0, notas: r0.notas.map(n => ({ ...n, m: 60 })) }, PERFIL.bom);
tab['uma nota só'] = { melodia: avaliar(mono, { notas: r0.notas }).nota, arquivo: avaliar(mono, { linhas: linhasSo(r0), croma: r0.cr }).nota, letra: avaliar(mono, { linhas: linhasSo(r0) }).nota, livre: avaliar(mono, {}).nota };
console.table(tab);
if (process.argv[2]) for (const c of ['profissional', 'bom', 'amador']) console.log(c, avaliar(cantar(r0, PERFIL[c]), { notas: r0.notas }), avaliar(cantar(r0, PERFIL[c]), {}));
for (const k of ['melodia', 'arquivo', 'letra', 'livre']) {
  const v = n => tab[n][k];
  ok(v('profissional') > v('bom') && v('bom') > v('amador') && v('amador') > v('fraco') && v('fraco') > v('desafinado'), `${k}: melhor cantor sempre na frente`);
  ok(v('profissional') >= 80 && v('profissional') < 98.5, `${k}: profissional alto, mas sem 100 fácil`);
  ok(v('bom') >= 60, `${k}: bom cantor passa dos 60`);
  ok(v('desafinado') < 40 && v('só falando') < 40 && v('uma nota só') < 60, `${k}: desafinar, falar ou repetir uma nota não passa`);
}
console.log('\n3b) Letra de outra gravação: atrasada e em outra velocidade');
for (const [desl, vel] of [[1, 0], [-1, 0], [0, .025], [-.6, .025], [.5, -.02]]) {
  const r = refs[0], ls = linhasSo(r), certo = [], torto = [];
  for (let k = 0; k < 6; k++) { const q = cantar(r, PERFIL.bom); certo.push(avaliar(q, { linhas: ls }).partes.ritmo); torto.push(avaliar(q.map(f => ({ ...f, t: f.t * (1 + vel) + desl })).filter(f => f.t > 0), { linhas: ls }).partes.ritmo); }
  const m = l => l.reduce((a, b) => a + b) / l.length; ok(m(torto) > m(certo) - 8, `${desl} s, ${vel * 100}%: ritmo ${m(torto).toFixed(0)} (com a letra certa, ${m(certo).toFixed(0)})`);
}
{ // quem entra em hora aleatória continua perdendo ritmo (música com respiro de 1,8 s entre as frases, como as de verdade)
  // três voltas da mesma música: 18 frases, tamanho de uma música comum
  const um = refs[0], voltas = [0, 1, 2], base = { dur: um.dur * 3, notas: voltas.flatMap(v => um.notas.map(n => ({ ...n, t: n.t + v * um.dur }))), linhas: voltas.flatMap(v => um.linhas.map(l => ({ ...l, t: l.t + v * um.dur, f: l.f + v * um.dur }))) }, ls = linhasSo(base).map((l, i) => ({ ...l, t: l.t + 1.8 * i, f: l.f + 1.8 * i }));
  const nota = erro => { const s = []; for (let k = 0; k < 8; k++) {
    const q = cantar(base, PERFIL.bom), z = []; for (let t = 0; t < ls[ls.length - 1].f + 2; t += .02) z.push({ t, m: 60, c: .3, r: -62, q: 0 });
    linhasSo(base).forEach((l, i) => { const d = 1.8 * i + gauss() * erro; for (const f of q) if (f.c > .8 && f.t >= l.t && f.t < l.f) { const g = z[Math.round((f.t + d) / .02)]; if (g) Object.assign(g, { m: f.m, c: f.c, r: f.r }); } });
    s.push(avaliar(z, { linhas: ls }).partes.ritmo); } return s.reduce((a, b) => a + b) / s.length; };
  const [certo, pouco, medio, muito] = [0, .15, .6, 1.1].map(nota);
  ok(certo > 90 && pouco > 85, `entrou na hora: ritmo ${certo.toFixed(0)}; erro de 0,15 s: ${pouco.toFixed(0)}`);
  ok(medio < pouco - 12 && muito < medio - 8 && muito < 70, `erro de 0,6 s: ${medio.toFixed(0)}; de 1,1 s: ${muito.toFixed(0)}`);
}
for (const cfg of [PERFIL.bom, PERFIL.fraco]) for (const ref of [{ notas: refs[1].notas }, { linhas: linhasSo(refs[1]) }, {}]) { const r = avaliar(cantar(refs[1], cfg), ref), s = Object.values(r.pontos).reduce((a, x) => a + x.ganhou, 0) - r.dados.rigor - r.dados.desconto; ok(Math.abs(s - r.nota) < .4 && r.dados.rigor >= 0, `extrato fecha com a nota: ${s.toFixed(1)} = ${r.nota}`); }
console.log('\n4) Casos especiais');
const mudo = []; for (let t = 0; t < 30; t += .02) mudo.push({ t, m: 0, c: .1, r: -70, q: 0 });
ok(avaliar(mudo, { notas: r0.notas }).nota === 0, 'silêncio = 0');
const oi = avaliar(cantar(r0, { ...PERFIL.profissional, oit: -12 }), { notas: r0.notas }).nota; ok(oi > 80, `uma oitava abaixo vale igual (${oi})`);
const ft = avaliar(cantar(r0, { ...PERFIL.profissional, fixo: 2 }), { notas: r0.notas }).nota; ok(ft < 40, `cantar em outro tom é punido (${ft})`);
const t0 = performance.now(); avaliar(cantar({ notas: Array.from({ length: 500 }, (_, i) => ({ t: i * .5, d: .45, m: 60 + i % 7 })), dur: 250 }, PERFIL.bom), { notas: Array.from({ length: 500 }, (_, i) => ({ t: i * .5, d: .45, m: 60 + i % 7 })) }); console.log('  música de 4 min avaliada em', (performance.now() - t0).toFixed(0), 'ms');
console.log('\n5) Níveis: Fácil e Médio ajudam quem canta mal, sem premiar quem não cantou');
{
  const { nivelar, desnivelar } = globalThis.Motor, NV = ['dificil', 'medio', 'facil'], med = v => v.reduce((a, b) => a + b) / v.length, t5 = {};
  for (const n of NV) { let ant = -1, sobe = true; for (let x = 0; x <= 100; x += .5) { const y = nivelar(x, n); if (y <= ant || y < x - 1e-9 || Math.abs(desnivelar(y, n) - x) > 1e-6) sobe = false; ant = y; } ok(sobe && nivelar(0, n) === 0 && nivelar(100, n) === 100, `${n}: nunca troca a ordem, 0 continua 0 e 100 continua 100`); }
  const monotono = r => ({ ...r, notas: r.notas.map(n => ({ ...n, m: 57 })) });
  const quem = { ...Object.fromEntries(Object.entries(PERFIL).map(([n, c]) => [n, r => cantar(r, c)])), 'só falando': r => fala(r.dur), 'uma nota só': r => cantar(monotono(r), PERFIL.bom) };
  for (const [n, faz] of Object.entries(quem)) for (const r of refs) for (let k = 0; k < 6; k++) {
    const q = faz(r); for (const [modo, ref] of [['melodia', { notas: r.notas, linhas: r.linhas }], ['letra', { linhas: linhasSo(r) }], ['capela', {}]]) { const a = avaliar(q, ref); for (const nv of NV) ((t5[n] ??= {})[modo + ' ' + nv] ??= []).push(nivelar(a.nota, nv, a.dados.canto)); }
  }
  console.table(Object.fromEntries(Object.entries(t5).map(([n, x]) => [n, Object.fromEntries(Object.entries(x).map(([k, v]) => [k, +med(v).toFixed(1)]))])));
  for (const modo of ['melodia', 'letra', 'capela']) {
    const g = (n, nv) => med(t5[n][modo + ' ' + nv]);
    ok(['profissional', 'bom', 'amador', 'fraco'].every((n, i, l) => !i || NV.every(nv => g(l[i - 1], nv) > g(n, nv))), `${modo}: quem canta melhor fica na frente nos três níveis`);
    ok(g('fraco', 'facil') >= 60 && g('amador', 'facil') >= 80, `${modo}: no Fácil, o fraco passa dos 60 (${g('fraco', 'facil').toFixed(0)}) e o amador dos 80 (${g('amador', 'facil').toFixed(0)})`);
    ok(NV.every(nv => g('só falando', nv) < 50 && g('uma nota só', nv) < 60), `${modo}: falar ou repetir uma nota não passa nem no Fácil`);
  }
  { const q = cantar(refs[0], PERFIL.bom), corta = s => q.filter(f => f.t < s), n = s => avaliar(corta(s), { minimo: 8 }).nota; ok(n(4) < n(20) * .6 && n(20) > 60, `a capela: 4 s valem bem menos que 20 s (${n(4)} e ${n(20)})`); }
  ok(avaliar(Array.from({ length: 2000 }, (_, i) => ({ t: i * .02, m: 0, c: .1, r: -70, q: 0 })), {}).nota === 0, 'silêncio continua zero em qualquer nível');
}
console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo'); process.exit(falhas ? 1 : 0);
