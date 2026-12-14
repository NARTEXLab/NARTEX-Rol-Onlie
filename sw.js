/* Guarda en el dispositivo lo que pesa (voces, cartas, sonidos) para no bajarlo en cada visita.
   Si cambias un archivo de voz/, sube el número de VOZ. */
const VOZ = 'nartex-voz-v1', MEDIA = 'nartex-media-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('nartex-') && k !== VOZ && k !== MEDIA) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || req.headers.has('range') || url.origin !== location.origin) return;
  const path = url.pathname.slice(new URL(self.registration.scope).pathname.length);
  const voz = path.startsWith('voz/');
  if (!voz && !path.startsWith('cartas/') && !path.startsWith('sfx/')) return;
  e.respondWith((async () => {
    const cache = await caches.open(voz ? VOZ : MEDIA);
    const hit = await cache.match(req);
    if (hit && voz) return hit;
    const net = fetch(req, { cache: 'no-cache' }).then(res => {
      if (res.status === 200) e.waitUntil(cache.put(req, res.clone()).catch(() => {}));
      return res;
    });
    if (!hit) return net;
    /* cartas y sonidos: se usa la copia y se comprueba por detrás si ha cambiado */
    e.waitUntil(net.catch(() => {}));
    return hit;
  })());
});
