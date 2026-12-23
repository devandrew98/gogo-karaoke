// Confere se o número da versão é o mesmo no sw.js e em todos os arquivos do index.html.  Rodar: node teste/versao.mjs
import fs from 'node:fs'; import assert from 'node:assert';
const le = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), v = le('sw.js').match(/'gogo-(\d+)'/)[1];
const arq = [...le('index.html').matchAll(/(?:src|href)="([\w-]+\.(?:js|css))(?:\?v=(\d+))?"/g)]; assert.equal(arq.length, 7);
arq.forEach(a => assert.equal(a[2], v, `${a[1]} está sem a versão ${v}`)); console.log('versão', v, 'ok');
