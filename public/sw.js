/* Northstar offline layer. Pages come from the network first, so a new version shows at once; the copy is used only when
   the network fails. Built files have unique names and never change, so those come from the copy first. Live data is never stored here. */
const V = 'northstar-1'
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.add('./')).then(() => self.skipWaiting())) })
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('northstar-') && x !== V).map((x) => caches.delete(x)))).then(() => self.clients.claim())) })
const save = async (req, r) => { if (r.ok && r.status === 200) { const c = await caches.open(V); await c.put(req, r.clone()) } return r }
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url)
  if (r.method !== 'GET' || u.origin !== location.origin || r.headers.has('range')) return
  const base = new URL('./', location.href).pathname
  if (!u.pathname.startsWith(base)) return
  const p = u.pathname.slice(base.length)
  if (r.mode === 'navigate') {
    const page = fetch(r).then((x) => save(r, x))
    e.waitUntil(page.catch(() => {}))
    e.respondWith(page.catch(async () => (await caches.match(r)) ?? (await caches.match(new URL('./', location.href).href)) ?? Response.error()))
  } else if (/^(assets|docs|photos)\//.test(p)) e.respondWith(caches.match(r).then((hit) => hit ?? fetch(r).then((x) => save(r, x))))
  else if (/^archive\//.test(p)) {
    const net = fetch(r).then((x) => save(r, x))
    e.waitUntil(net.catch(() => {}))
    e.respondWith(caches.match(r).then((hit) => hit ?? net))
  }
})
