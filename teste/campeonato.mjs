// Simula milhares de campeonatos e confere as regras.  Rodar:  node teste/campeonato.mjs
import '../campeonato.js';
import assert from 'node:assert';
const C = globalThis.Campeonato; let desempates = 0, duetos = 0, repes = 0;
for (let k = 0; k < 6000; k++) {
  const n = 2 + k % 15, F = C.criar(Array.from({ length: n }, (_, i) => 'P' + i), ['a', 'b', 'c'].slice(0, 1 + k % 3), { duetos: k % 5 > 0, equilibrio: k % 2 > 0 });
  let p, passos = 0;
  while (F.fase !== 'fim') {
    assert(++passos < 400, 'laço infinito');
    if (F.fase === 'repescagem') { assert(C.aprovados(F).length < 2); repes++; C.repescagem(F, k % 2 ? 'melhores' : 'refazer'); continue; }
    p = C.proximo(F); assert(p && p.mus && p.quem.every(i => i >= 0 && i < n));
    if (p.tipo === 'dueto') { assert(F.duetos); assert(p.quem[0] !== p.quem[1]); p.desempate ? desempates++ : duetos++; }
    if (k % 7 === 0) C.trocarMusica(F);
    // notas arredondadas de propósito, para provocar empates
    C.registrar(F, p.quem.map(() => ({ nota: 40 + Math.floor(Math.random() * 56), afinacao: Math.floor(Math.random() * 3) })));
    if (k % 11 === 0) Object.assign(F, JSON.parse(JSON.stringify(F))); // salvar/continuar não muda nada
  }
  assert(F.campeao != null);
  F.rodadas.forEach((r, i) => { const v = r.map(d => d.v); assert(new Set(v).size === v.length); if (F.rodadas[i + 1]) assert.deepEqual(F.rodadas[i + 1].flatMap(d => d.folga ? [d.a] : [d.a, d.b]).sort(), v.sort()); });
}
{ // equilíbrio: 60 → 70 ganha +5 e empata com quem fez 75 e não evoluiu; nunca passa de +8, e some aos 90
  const F = C.criar(['a', 'b'], ['x'], { duetos: false, equilibrio: true }); for (let i = 0; i < 2; i++) { const q = C.proximo(F).quem[0]; C.registrar(F, [{ nota: q ? 85 : 60, afinacao: 1 }]); }
  while (F.fase === 'mata') { const q = C.proximo(F).quem[0]; C.registrar(F, [{ nota: q ? 74 : 70, afinacao: 1 }]); }
  assert.equal(F.campeao, 0); assert.equal(F.rodadas[0][0].res[F.rodadas[0][0].a === 0 ? 0 : 1].nota, 75);
}
console.log('6000 campeonatos ok —', { duetos, desempates, repescagens: repes });
