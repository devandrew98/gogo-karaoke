/* Service worker: guarda o app no aparelho para abrir sem internet.
   Rede primeiro, cópia guardada se cair: quem está online sempre recebe a versão nova.
   Ao publicar: suba o número aqui E o ?v= do index.html (teste/versao.mjs confere). Sem isso o navegador
   pode misturar um arquivo novo com outro antigo, guardado por até 10 minutos. */
const CACHE = 'gogo-10';
const ARQ = ['./', 'index.html', 'estilo.css', 'motor.js', 'musicas.js', 'campeonato.js', 'som.js', 'repertorio.js', 'transcrever.js', 'sala.js', 'jurado.js', 'app.js', 'manifest.webmanifest', 'icone-192.png', 'icone-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQ.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('gogo-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || !(u.origin === location.origin || /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))) return;
  e.respondWith(fetch(e.request, u.origin === location.origin ? { cache: 'no-cache' } : undefined).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
