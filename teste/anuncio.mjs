// O relógio da música não pode andar com o anúncio do YouTube.  Rodar: node teste/anuncio.mjs
// Player falso que repete o que o YouTube informou de verdade: anúncio = estado -1 com o tempo do próprio anúncio.
import assert from 'node:assert';
const p = { e: 5, t: 0 }; globalThis.window = globalThis;
globalThis.YT = { Player: class { constructor(el, o) { setTimeout(() => o.events.onReady()); } getPlayerState() { return p.e; } getCurrentTime() { return p.t; } getDuration() { return 213; } destroy() { } } };
await import('../som.js'); const S = globalThis.Som; await S.prepararYoutube('x', 'y');
const ve = (e, t, tempo, anuncio, msg) => { p.e = e; p.t = t; const x = S.tempo(); assert.ok(Math.abs(x - tempo) < .05, `${msg}: relógio em ${x}, esperado ${tempo}`); assert.equal(S.anuncio(), anuncio, msg); };
ve(5, 0, 0, false, 'pronto'); ve(-1, 0, 0, false, 'carregando'); ve(3, 0, 0, false, 'carregando');
for (const t of [.2, 12, 35.06, .48, 30.04]) ve(-1, t, 0, true, 'dois anúncios antes da música');
ve(1, .003, .003, false, 'a música começou'); ve(1, 41.2, 41.2, false, 'tocando'); ve(3, 41.2, 41.2, false, 'travou'); ve(2, 41.2, 41.2, false, 'pausa'); ve(2, 60, 60, false, 'pulou pausado'); ve(1, 60, 60, false, 'voltou');
for (const t of [0.3, 9, 15]) ve(-1, t, 60, true, 'anúncio no meio: o relógio espera');
ve(1, 60.1, 60.1, false, 'a música continua'); assert.equal(S.duracao(), 213);
console.log('anúncio ok'); process.exit(0);
