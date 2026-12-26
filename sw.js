// Network first: when you are online you always get the newest files you uploaded; offline, the last saved copy is used.
const CACHE = 'docket-v3';
const SHELL = ['./index.html', './manifest.json', './icon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(()=>{}));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  // Only same-origin GET requests; API calls (Deepgram, Anthropic, GitHub, model CDN) pass straight through.
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;

  const saved = () => caches.match(e.request, { ignoreSearch: true }).then(c => c || (e.request.mode === 'navigate' ? caches.match('./index.html') : undefined));
  const net = fetch(e.request, { cache: 'no-cache' }).then(resp => {
    if (resp && resp.ok) { const clone = resp.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, clone))); }
    return resp;
  });
  // On a weak signal, open the saved copy after 4 seconds instead of leaving a blank screen; the new one is saved for next time.
  const slow = new Promise(r => setTimeout(r, 4000)).then(saved).then(c => c || net);
  e.respondWith(Promise.race([net.catch(() => saved().then(c => c || Response.error())), slow.catch(() => saved().then(c => c || Response.error()))]));
});
