/* Service worker «Клеточки»: оффлайн-кэш приложения.
   Стратегия: оболочка отдаётся из кэша сразу и тихо обновляется в фоне (новая версия — при следующем открытии).
   Чтобы выпустить обновление, поменяйте VERSION. */
const VERSION = 'kletki-v4';
const SHELL = ['./', './index.html', './manifest.json'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  /* Переходы по страницам: кэш → сеть, всегда доступен index.html */
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      const cache = await caches.open(VERSION);
      const hit = (await cache.match('./index.html')) || (await cache.match('./'));
      const refresh = fetch('./index.html', { cache: 'no-cache' })
        .then(r => { if (r && r.ok) cache.put('./index.html', r.clone()); return r; })
        .catch(() => null);
      if (hit) { e.waitUntil(refresh); return hit; }
      return (await refresh) || new Response('Нет сети и нет сохранённой копии приложения.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    })());
    return;
  }

  /* Остальное (manifest и т.п.): из кэша, обновляем в фоне */
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const hit = await cache.match(req, { ignoreSearch: true });
    const refresh = fetch(req).then(r => { if (r && r.ok) cache.put(req, r.clone()); return r; }).catch(() => hit);
    if (hit) { e.waitUntil(refresh); return hit; }
    return refresh;
  })());
});
