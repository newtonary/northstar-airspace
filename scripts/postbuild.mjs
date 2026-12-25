// GitHub Pages serves files only. Give every known route its own index.html, so that deep links answer 200 and carry
// the right title and description, and keep 404.html as the fallback for anything else.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'vite'

const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } })
const { ARTICLES, articlePath } = await vite.ssrLoadModule('/src/data/articles.ts')
const { TOP, GROUPS } = await vite.ssrLoadModule('/src/data/nav.ts')
const { AIRCRAFT } = await vite.ssrLoadModule('/src/data/aircraft.ts')
const { HUBS, hubPath } = await vite.ssrLoadModule('/src/data/hubs.ts')
const { NOTES } = await vite.ssrLoadModule('/src/data/hubNotes.ts')
await vite.close()

const html = readFileSync('dist/index.html', 'utf8')
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
const routes = new Map()
for (const i of [...TOP, ...GROUPS.flatMap((g) => g.items)]) routes.set(i.to, [i.label])
routes.set('/emergencies/replay', ['Emergency Replay', 'Real flights that sent an emergency code, flown again in three dimensions with synced charts.'])
for (const a of ARTICLES) routes.set(articlePath(a), [a.title, a.deck])
for (const a of AIRCRAFT) routes.set(`/database/${a.id}`, [a.name, a.note])
for (const h of HUBS) if (NOTES[h.iata]) routes.set(hubPath(h), [h.name, `Runways, approach systems, fuel and engineering at ${h.name}. ${NOTES[h.iata].use}`])
let n = 0
for (const [path, [title, deck]] of routes) {
  if (path === '/') continue
  let h = html.replace(/<title>.*?<\/title>/, `<title>${esc(title)} | Northstar Airspace</title>`)
  if (deck) h = h.replace(/(<meta name="description" content=").*?(")/, (_, a, b) => a + esc(deck) + b)
  mkdirSync('dist' + path, { recursive: true }); writeFileSync(`dist${path}/index.html`, h); n++
}
writeFileSync('dist/404.html', html)
writeFileSync('dist/.nojekyll', '')
console.log(`postbuild: ${n} route pages and 404.html`)
