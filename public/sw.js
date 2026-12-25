/* Northstar offline layer. Pages come from the network first, so a new version shows at once; the copy is used only when
   the network fails. Built files have unique names and never change, so those come from the copy first. Live data is never stored here. */
const V = 'northstar-1', TILES = 'northstar-tiles', KEEP = 900
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.add('./')).then(() => self.skipWaiting())) })
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('northstar-') && x !== V && x !== TILES).map((x) => caches.delete(x)))).then(() => self.clients.claim())) })
const save = async (req, r) => { if (r.ok && r.status === 200) { const c = await caches.open(V); await c.put(req, r.clone()) } return r }
let puts = 0
const keep = async (r, x) => { const c = await caches.open(TILES); await c.put(r, x); if (++puts % 60 === 0) { const k = await c.keys(); await Promise.all(k.slice(0, Math.max(0, k.length - KEEP)).map((q) => c.delete(q))) } }
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url)
  // Map tiles and letters already seen are used again, which saves the free tile service work and keeps the map alive without it.
  if (r.method === 'GET' && u.origin === 'https://tiles.openfreemap.org') {
    if (/\.pbf$/.test(u.pathname)) e.respondWith(caches.match(r).then((hit) => hit ?? fetch(r).then((x) => { if (x.ok) e.waitUntil(keep(r, x.clone())); return x })))
    else e.respondWith(fetch(r).then((x) => { if (x.ok) e.waitUntil(keep(r, x.clone())); return x }).catch(async () => (await caches.match(r)) ?? Response.error()))
    return
  }
  if (r.method !== 'GET' || u.origin !== location.origin || r.headers.has('range')) return
  const base = new URL('./', location.href).pathname
  if (!u.pathname.startsWith(base)) return
  const p = u.pathname.slice(base.length)
  if (r.mode === 'navigate') {
    const page = fetch(r).then((x) => save(r, x))
    e.waitUntil(page.catch(() => {}))
    e.respondWith(page.catch(async () => (await caches.match(r)) ?? (await caches.match(new URL('./', location.href).href)) ?? Response.error()))
  } else if (/^(assets|docs|photos)\//.test(p)) e.respondWith(caches.match(r).then((hit) => hit ?? fetch(r).then((x) => save(r, x))))
  else if (/^(archive|world|map)\//.test(p)) {
    const net = fetch(r).then((x) => save(r, x))
    e.waitUntil(net.catch(() => {}))
    e.respondWith(caches.match(r).then((hit) => hit ?? net))
  }
})
