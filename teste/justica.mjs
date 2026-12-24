/* O campeonato é justo?  Rodar:  node teste/justica.mjs
   1) teste/banco.mjs cria cantores de 12 níveis e tira as notas com o motor de verdade (em vários processos);
   2) aqui, dezenas de milhares de campeonatos sorteiam notas desse banco e medem quem vence.
   Opcional: node teste/justica.mjs pasta-com-versao-antiga   (compara com outro campeonato.js/musicas.js) */
import { execFile } from 'node:child_process'; import { promisify } from 'node:util'; import { fileURLToPath, pathToFileURL } from 'node:url'; import path from 'node:path'; import os from 'node:os'; import assert from 'node:assert';
const aqui = path.dirname(fileURLToPath(import.meta.url)), base = process.argv[2] ? path.resolve(process.argv[2]) : path.join(aqui, '..');
await import(pathToFileURL(path.join(base, 'campeonato.js')));
const C = globalThis.Campeonato, P = Math.max(2, Math.min(6, os.cpus().length - 2)), N = 12000, roda1 = promisify(execFile);
const partes = await Promise.all(Array.from({ length: P }, (_, i) => roda1(process.execPath, [path.join(base, 'teste', 'banco.mjs'), i, P, 40], { maxBuffer: 1e8 })));
const B = {}; partes.flatMap(x => JSON.parse(x.stdout)).forEach(x => { (B[x.nv] ??= [])[x.mus] = x; });
const um = a => a[Math.floor(Math.random() * a.length)], obj = ([nota, afinacao]) => ({ nota, afinacao }), pc = (x, n = N) => +(100 * x / n).toFixed(1);
const GOGO = [0, 1, 2, 3, 4, 5], LETRA = [10, 11, 12, 13, 14, 15]; // 10 a 15: as mesmas músicas, só com a letra
function campeonato(niveis, { mole = null, pool = GOGO, ...op } = {}, olha) {
  const F = C.criar(niveis.map((_, i) => 'P' + i), pool, op);
  while (F.fase !== 'fim') {
    if (F.fase === 'repescagem') { olha?.(F, 'classe'); C.repescagem(F, 'melhores'); continue; }
    const p = C.proximo(F), nota = (nv, k) => { const x = B[nv][p.mus % 10]; return obj(um(p.mus > 9 ? x.letra : p.tipo === 'dueto' ? x.lado[k] : x.solo)); };
    let res = p.quem.map((i, k) => nota(niveis[i], k));
    if (p.tipo === 'class' && p.quem[0] === mole) for (let z = 0; z < 300; z++) { res = [nota(6, 0)]; if (res[0].nota >= F.corte) break; } // canta mal de propósito, só o bastante para passar
    C.registrar(F, res);
  }
  olha?.(F, 'fim'); return F.campeao;
}
const falhas = [], ok = (c, t) => { console.log((c ? '  ok    ' : '  FALHA ') + t); if (!c) falhas.push(t); };

console.log('\n1) Oito pessoas do mesmo nível: cada uma deve vencer 12,5%');
{ const w = Array(8).fill(0); for (let k = 0; k < N; k++) w[campeonato(Array(8).fill(8), { equilibrio: k % 2 > 0 })]++; const x = w.map(v => pc(v)); ok(x.every(v => Math.abs(v - 12.5) < 1.6), x.join('  ')); }

console.log('2) Quem canta primeiro, e cada lado do dueto: perto de 50%');
{ let s1 = 0, s = 0, d1 = 0, d = 0; for (let k = 0; k < N; k++) campeonato(Array(6).fill(5 + k % 5), { corte: 30 }, F => F.rodadas.flat().forEach(x => { if (x.folga) return; if (x.tipo === 'solo') { s++; s1 += x.v === x.a; } else { d++; d1 += x.v === x.a; } }));
  ok(Math.abs(pc(s1, s) - 50) < 2, `solo, quem canta primeiro: ${pc(s1, s)}%`); ok(Math.abs(pc(d1, d) - 50) < 3.5, `dueto, cantor 1: ${pc(d1, d)}%`); }

console.log('3) Níveis diferentes: quem canta melhor vence mais (com e sem "Equilibrar níveis")');
for (const [nome, nv] of [['variados', [2, 3, 4, 5, 6, 7, 8, 9]], ['bons e parecidos', [7, 7, 8, 8, 9, 9, 10, 10]]]) for (const equilibrio of [false, true]) {
  const w = {}; let fin = 0; for (let k = 0; k < N; k++) { const v = nv[campeonato(nv, { equilibrio }, (F, q) => { if (q !== 'fim') return; const f = F.rodadas.at(-1)[0], t = [6, 7]; fin += t.includes(f.a) && t.includes(f.b); })]; w[v] = (w[v] || 0) + 1; }
  const u = [...new Set(nv)], x = u.map(n => pc(w[n] || 0)); ok(x.every((v, i) => !i || v >= x[i - 1] - .6), `${nome}, ${equilibrio ? 'com' : 'sem'} equilíbrio: ` + u.map((n, i) => `nível ${n} ${x[i]}%`).filter((_, i) => x[i] > 0).join(' | ') + ` | final entre os 2 melhores ${pc(fin)}%`); }

console.log('4) Cantar mal de propósito na 1ª fase não pode compensar');
for (const alto of [8, 9, 10]) for (const equilibrio of [false, true]) { const nv = [alto - 3, alto - 3, alto - 2, alto - 2, alto - 1, alto - 1, alto, alto]; let h = 0, m = 0; for (let k = 0; k < N; k++) { h += campeonato(nv, { equilibrio }) === 7; m += campeonato(nv, { equilibrio, mole: 7 }) === 7; } ok(pc(m) <= pc(h) + 1.6, `nível ${alto}, ${equilibrio ? 'com' : 'sem'} equilíbrio: honesto ${pc(h)}% | fingindo ${pc(m)}%`); }

console.log('5) Passar da 1ª fase não pode depender do tipo de música sorteado (músicas do Gogó + músicas só com letra)');
{ const g = [0, 0], t = [0, 0]; for (let k = 0; k < N / 2; k++) campeonato(Array(8).fill(7), { pool: [...GOGO, ...LETRA], pool1: GOGO }, (F, q) => { if (q === 'fim' && !F.visto) F.ordem.forEach(i => { const j = +(F.sorteio[i] > 9); t[j]++; g[j] += F.notas[i].nota >= 60; }); });
  const a = pc(g[0], t[0]), b = t[1] ? pc(g[1], t[1]) : a; ok(Math.abs(a - b) < 5, t[1] ? `passa ${a}% com música do Gogó e ${b}% com música só com letra` : `todos com a mesma régua: ${a}% passam`); }
console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\nCampeonato justo em todos os testes'); process.exitCode = falhas.length ? 1 : 0;
