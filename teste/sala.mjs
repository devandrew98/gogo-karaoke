/* QR code e conexão dos jurados.  Rodar: node teste/sala.mjs          (só o QR code)
                                          node teste/sala.mjs --rede   (também liga uma tela e 6 jurados pelos retransmissores de verdade) */
import '../sala.js'; import assert from 'node:assert'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { execSync } from 'node:child_process';
const S = globalThis.Sala, W = ms => new Promise(r => setTimeout(r, ms));
// Confere quadradinho por quadradinho com outro gerador, o que já vem dentro do npm
let QR; try { for (const d of [path.join(path.dirname(process.execPath), 'node_modules'), execSync('npm root -g').toString().trim()]) { const r = path.join(d, 'npm/node_modules/qrcode-terminal/vendor/QRCode/index.js'); if (!QR && fs.existsSync(r)) QR = createRequire(import.meta.url)(r); } } catch { }
if (!QR) console.log('QR code: sem outro gerador para comparar'); else {
  let n = 0; for (const t of ['a', 'https://devandrew98.github.io/gogo-karaoke/#j=' + S.novaChave(), 'x'.repeat(14), 'x'.repeat(15), 'ção'.repeat(9), ...[40, 60, 62, 63, 84, 85, 106, 107, 122, 123, 152, 153, 180, 181, 213].map(k => 'q'.repeat(k))]) for (let m = 0; m < 8; m++) {
    const a = S.qr(t, m), q = new QR((a.length - 17) / 4, 0); q.addData(Buffer.from(t, 'utf8').toString('latin1')); q.makeImpl(false, m); // nível M = 0
    assert.equal(q.getModuleCount(), a.length); a.forEach((l, y) => l.forEach((c, x) => assert.equal(!!q.modules[y][x], c, `diferente em ${x},${y} (${t.length} letras, máscara ${m})`))); n++;
  }
  assert.throws(() => S.qr('x'.repeat(214))); console.log('QR code ok —', n, 'códigos iguais aos do outro gerador');
}
if (process.argv.includes('--rede')) {
  const chave = S.novaChave(), votos = {}, erros = [], t0 = Date.now();
  const tela = S.abrir(chave, 'tela', m => { if (m.t === 'v') votos[m.id] = (votos[m.id] || 0) + 1; }), intruso = S.abrir(S.novaChave(), 'jurado', () => erros.push('ouviu outra sala'));
  const js = Array.from({ length: 6 }, (_, i) => { const j = { viu: 0 }; j.s = S.abrir(chave, 'jurado', m => { if (m.t === 'e') { j.viu++; j.demora ??= Date.now() - m.n; } }); return j; });
  for (let i = 0; i < 100 && !(tela.ligada && js.every(j => j.s.ligada)); i++) await W(100); assert(tela.ligada, 'tela não ligou'); console.log('ligados em', Date.now() - t0, 'ms');
  await W(800); await tela.envia({ t: 'e', n: Date.now(), quem: ['Teste'] }); await W(1500); assert(js.every(j => j.viu === 1), 'cada jurado vê o recado uma vez: ' + js.map(j => j.viu));
  await Promise.all(js.map((j, i) => j.s.envia({ t: 'v', id: 'j' + i, notas: [i + 4] }))); await W(1500); assert.deepEqual(Object.values(votos), Array(6).fill(1), JSON.stringify(votos)); assert.deepEqual(erros, []);
  console.log('conexão ok — 6 votos, sem repetição; recado levou', Math.max(...js.map(j => j.demora)), 'ms'); [tela, intruso, ...js.map(j => j.s)].forEach(x => x.fecha()); setTimeout(() => process.exit(0), 300);
}
