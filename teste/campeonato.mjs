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
let votados = 0; for (let k = 0; k < 3000; k++) { // 1ª fase por jurados: 2 a 9 cantores, jurados de fora, os próprios cantores ou os dois
  const n = 2 + k % 8, nomes = Array.from({ length: n }, (_, i) => 'P' + i), regra = ['todos', 'maioria', 'um'][k % 3], de = [['J1', 'J2', 'J3'], nomes.slice(0, 8), ['J1', ' p0 ', 'P1']][(k >> 2) % 3];
  const F = C.criar(nomes, ['a', 'b', 'c'], { juri: { nomes: de, regra }, equilibrio: k % 2 > 0 }); let passos = 0;
  while (F.fase !== 'fim') {
    assert(++passos < 600, 'laço infinito');
    if (F.fase === 'repescagem') { assert(C.aprovados(F).length < 2); C.repescagem(F, passos > 300 || k % 2 ? 'melhores' : 'refazer'); continue; }
    const p = C.proximo(F), nota = () => ({ nota: 20 + Math.floor(Math.random() * 76), afinacao: 1 });
    if (p.tipo !== 'class') { C.registrar(F, p.quem.map(nota)); continue; }
    const i = p.quem[0], cad = C.cadeiras(F, i); assert(cad.length && !cad.some(x => x.trim().toLowerCase() === nomes[i].toLowerCase()), 'votou em si mesmo');
    const virou = cad.filter(() => Math.random() < .7), quer = regra === 'um' ? virou.length > 0 : regra === 'todos' ? virou.length === cad.length : virou.length > cad.length / 2;
    const antes = F.fase; C.registrar(F, [{ ...nota(), nota: k % 9 ? 5 : 0, virou, de: cad.length }]); if (F.fase === antes) assert.equal(C.passou(F, i), quer); votados++; // nota baixa ou zero não elimina quem os jurados aprovaram
    if (k % 11 === 0) Object.assign(F, JSON.parse(JSON.stringify(F)));
  }
  const ap = C.aprovados(F); if (ap.length >= 2) assert.deepEqual(F.rodadas[0].flatMap(d => d.folga ? [d.a] : [d.a, d.b]).sort(), ap.sort());
}
console.log('3000 com jurados ok —', votados, 'votações');
{ // média dos jurados: com 5 votos ou mais, um voto de birra ou de amizade não decide sozinho
  const m = (...v) => C.mediaJurados(v); assert.equal(m(8, 8, 8, 8, 1).media, 8); assert.equal(m(5, 5, 5, 5, 10).media, 5); assert.deepEqual(m(9, 7, 8, 10, 1).fora, [10, 1]); assert.equal(m(8, 7).media, 7.5); assert.equal(m(7).media, 7); assert.equal(m(), null);
}
let celular = 0; for (let k = 0; k < 4000; k++) { // jurados com nota no celular: decidem a 1ª fase e os duelos
  const n = 2 + k % 11, F = C.criar(Array.from({ length: n }, (_, i) => 'P' + i), ['a', 'b', 'c'], { juri: { tipo: 'notas', corte: 6, sala: 'x' }, duetos: k % 3 > 0 }); let passos = 0;
  while (F.fase !== 'fim') {
    assert(++passos < 600, 'laço infinito'); if (F.fase === 'repescagem') { assert(C.aprovados(F).length < 2); C.repescagem(F, passos > 300 || k % 2 ? 'melhores' : 'refazer'); continue; }
    const p = C.proximo(F), fora = C.impedidos(F, p), d = C.duelo(F), res = p.quem.map(() => ({ nota: Math.floor(Math.random() * 100), afinacao: Math.floor(Math.random() * 3), media: Math.round(50 + Math.random() * 50) / 10 })); celular++;
    assert(p.quem.every(q => fora.includes(q))); if (d) assert(fora.includes(d.a) && fora.includes(d.b) && fora.length === 2, 'adversário não vota no duelo');
    C.registrar(F, res); if (p.tipo === 'class' && F.notas[p.quem[0]]) assert.equal(C.passou(F, p.quem[0]), res[0].media >= 6);
    if (d?.v != null) { const [x, y] = d.dueto || d.res; if (x.media !== y.media) assert.equal(d.v, x.media > y.media ? d.a : d.b, 'a nota do Gogó não pode decidir'); else if (x.nota !== y.nota) assert.equal(d.v, x.nota > y.nota ? d.a : d.b); assert(x.bonus == null); }
    if (k % 11 === 0) Object.assign(F, JSON.parse(JSON.stringify(F)));
  }
}
console.log('4000 com nota no celular ok —', celular, 'votações');
console.log('6000 campeonatos ok —', { duetos, desempates, repescagens: repes });
