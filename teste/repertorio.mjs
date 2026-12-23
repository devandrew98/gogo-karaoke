// Testes de link, título e letra.  Rodar: node teste/repertorio.mjs  (com --rede consulta os serviços de verdade)
import '../repertorio.js'; import assert from 'node:assert';
const R = globalThis.Repertorio;
for (const [a, b] of [['Rick Astley - Never Gonna Give You Up (Official Video) (4K Remaster)', 'Rick Astley - Never Gonna Give You Up'], ['Evidências - Chitãozinho & Xororó (KARAOKÊ)', 'Evidências - Chitãozinho & Xororó'], ['Anitta - Envolver [Official Music Video]', 'Anitta - Envolver'], ['Artista - Canção (Clipe Oficial) | Canal X', 'Artista - Canção'], ['Queen – Bohemian Rhapsody', 'Queen – Bohemian Rhapsody'], ['Song (Part II)', 'Song (Part II)'], ['Hoje (feat. Fulano)', 'Hoje'], ['Live Forever', 'Live Forever'], ['Bon Jovi - Livin\' On A Prayer', 'Bon Jovi - Livin\' On A Prayer']]) assert.equal(R.limparTitulo(a), b);
const L = u => { const x = R.lerLink(u); return x && [x.tipo, x.id].join(':'); };
assert.equal(L('https://youtu.be/dQw4w9WgXcQ?si=abc'), 'yt:dQw4w9WgXcQ'); assert.equal(L('ouça https://music.youtube.com/watch?v=dQw4w9WgXcQ&list=x'), 'yt:dQw4w9WgXcQ');
assert.equal(L('https://open.spotify.com/intl-pt/track/4cOdK2wGLETKBW3PvgPWqT?si=1'), 'spotify:4cOdK2wGLETKBW3PvgPWqT'); assert.equal(L('https://music.apple.com/br/album/x/1559523357?i=1559523359'), 'apple:1559523359'); assert.equal(L('evidências'), null);
const w = R.lerPalavras("version: '1.0'\nlines:\n- text: I've been\n  start_ms: 1000\n  end_ms: 2000\n  words:\n  - text: 'I''ve '\n    start_ms: 1100\n  - text: been\n    start_ms: 1500\n- text: 'fim: ok'\n  start_ms: 5000\n");
assert.equal(w.length, 2); assert.deepEqual(w[0].silabas, [{ s: "I've", junta: false, t: 1.1, f: 1.5 }, { s: 'been', junta: false, t: 1.5, f: 2 }]); assert.equal(w[1].txt, 'fim: ok'); assert(!w[1].silabas);
const l = R.lerLrc('[00:10.50] um\n[01:02.00]dois\n[00:20.00][00:30.00] refrão'); assert.deepEqual(l.map(x => x.t), [10.5, 20, 30, 62]); assert.equal(R.paraLrc(l).split('\n')[3], '[01:02.00] dois');
const q = R.quebrar([{ t: 0, f: 10, txt: 'palavra '.repeat(12) }]); assert(q.every(x => x.txt.length <= 42) && q[0].t === 0 && q.at(-1).t < 10);
{ // palavras com tempo bagunçado são encaixadas no tempo das linhas
  const pal = [['Um dois', 11.5], ['Tres quatro', 15.2], ['Cinco seis', 21.9]].map(([txt, t]) => ({ txt, t, f: t + 2, silabas: txt.split(' ').map((s, i) => ({ s, t: t + i, f: t + i + 1 })) }));
  const c = R.casar(pal, R.lerLrc('[00:10.00] Um dois\n[00:15.00] Três, quatro!\n[00:16.00] Linha a mais\n[00:20.00] Cinco seis', 24));
  assert.deepEqual(c.map(l => l.t), [10, 15, 16, 20]); assert.deepEqual(c[0].silabas.map(x => x.t), [10, 11]);
  assert.ok(c[1].f <= 16 && c[1].silabas.every(x => x.t >= 15 && x.f <= 16.001), 'palavras não invadem a linha seguinte'); assert.ok(!c[2].silabas && c[3].silabas[0].t === 20);
}
console.log('formatos ok');
if (process.argv[2] === '--rede') await Promise.all(['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT', 'https://music.apple.com/us/album/x/1559523357?i=1559523359', 'evidências chitãozinho xororó'].map(async u => { const i = await R.identificar(u), a = await R.buscarLetras(i); console.log(u.slice(0, 45).padEnd(46), '→', i.busca, '|', a.length, 'letras |', a[0]?.artistName, '| palavra a palavra:', !!a[0]?.hasWordSync, R.lerPalavras(a[0]?.lyricsfile).length, 'linhas'); assert(a.length); }));
