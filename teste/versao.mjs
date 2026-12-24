// Confere se o número da versão é o mesmo no sw.js e em todos os arquivos do index.html.  Rodar: node teste/versao.mjs
import fs from 'node:fs'; import assert from 'node:assert';
const le = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), v = le('sw.js').match(/'gogo-(\d+)'/)[1];
const arq = [...le('index.html').matchAll(/(?:src|href)="([\w-]+\.(?:js|css))(?:\?v=(\d+))?"/g)]; assert.equal(arq.length, 9);
arq.forEach(a => assert.equal(a[2], v, `${a[1]} está sem a versão ${v}`)); console.log('versão', v, 'ok');

// Comentário no meio da linha apaga o código que vem depois dele, sem dar erro nenhum. Já aconteceu com o voto no aparelho.
{
  const { readFileSync, readdirSync } = await import('node:fs'), raiz = new URL('../', import.meta.url), ruins = [];
  for (const f of readdirSync(raiz).filter(x => x.endsWith('.js'))) readFileSync(new URL(f, raiz), 'utf8').split('\n').forEach((l, i) => {
    const c = l.match(/(?:^|[\s;{}])\/\/ (.*)$/); if (c && /\)\s*;\s*\S|=\s*[^;]+;\s*\w+[.(]/.test(c[1])) ruins.push(`${f}:${i + 1}: ${c[1].slice(0, 120)}`);
  });
  if (ruins.length) { console.error('código engolido por comentário:\n' + ruins.join('\n')); process.exit(1); }
  console.log('nenhum código engolido por comentário');
}
