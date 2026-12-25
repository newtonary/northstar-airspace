/**
 * Northstar relay. A small Cloudflare Worker that lets a static site read two public feeds that do not send CORS headers.
 *   GET /aircraft  aircraft within 50 nm of the GTA (adsb.lol), cached for 20 s
 *   GET /aero      METAR and TAF for CYYZ, CYTZ and CYHM (aviationweather.gov), cached for 5 min
 * The area and stations are fixed so that it cannot be used as an open proxy. It stores nothing.
 * adsb.lol limits each address to 500 requests a day and Workers share addresses, so it needs a free key in the secret ADSBLOL_KEY.
 */
/** Sites that may read the relay unless ALLOWED_ORIGINS says otherwise. */
const ORIGINS = 'https://newtonary.github.io,http://localhost:5173,http://localhost:4173'

interface Env { ALLOWED_ORIGINS?: string; ADSBLOL_KEY?: string }
interface Ctx { waitUntil(p: Promise<unknown>): void }

const LOL = 'https://api.adsb.lol/v2/point/43.55/-79.65/50'
const AWC = 'https://aviationweather.gov/api/data'
const IDS = 'CYYZ,CYTZ,CYHM'
const UA = { 'User-Agent': 'northstar-relay/1.0' }

const get = async (u: string, headers: Record<string, string> = {}): Promise<any> => {
  const r = await fetch(u, { headers: { ...UA, ...headers }, signal: AbortSignal.timeout(9000) })
  if (r.status === 204) return []
  if (!r.ok) throw new Error(`${new URL(u).hostname} answered ${r.status}`)
  return r.json()
}

const aircraft = async (env: Env) => ({ ...(await get(LOL, env.ADSBLOL_KEY ? { 'x-api-key': env.ADSBLOL_KEY } : {})), source: 'adsb.lol' })
const ROUTES: Record<string, { ttl: number; keep: number; load: (env: Env) => Promise<unknown> }> = {
  '/aircraft': { ttl: 20, keep: 60, load: aircraft },
  '/aero': { ttl: 300, keep: 7200, load: async () => { const [metar, taf] = await Promise.all([get(`${AWC}/metar?ids=${IDS}&format=json`), get(`${AWC}/taf?ids=${IDS}&format=json`)]); return { metar, taf, fetched: Math.floor(Date.now() / 1000) } } },
}

export const allowed = (origin: string | null, list = '') => {
  if (!origin) return null
  const ok = list.split(',').map((s) => s.trim()).filter(Boolean)
  return ok.length === 0 || ok.includes(origin) ? origin : null
}

export default {
  async fetch(req: Request, env: Env, ctx: Ctx): Promise<Response> {
    const url = new URL(req.url), route = ROUTES[url.pathname]
    const origin = allowed(req.headers.get('Origin'), env.ALLOWED_ORIGINS ?? ORIGINS)
    const cors: Record<string, string> = { Vary: 'Origin', ...(origin && { 'Access-Control-Allow-Origin': origin }) }
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'Access-Control-Allow-Methods': 'GET', 'Access-Control-Max-Age': '86400' } })
    if (req.method !== 'GET' || !route) return Response.json({ error: 'Use GET /aircraft or GET /aero' }, { status: 404, headers: cors })
    if (req.headers.get('Origin') && !origin) return Response.json({ error: 'Origin not allowed' }, { status: 403, headers: cors })
    // One cache entry per route, shared by all visitors, keeps the load on the free sources low.
    const cache = (globalThis as any).caches?.default as Cache | undefined
    const key = new Request(url.origin + url.pathname)
    const spare = new Request(`${url.origin}${url.pathname}/last-good`)
    const hit = await cache?.match(key)
    if (hit) return new Response(hit.body, { headers: { ...Object.fromEntries(hit.headers), ...cors } })
    try {
      const body = JSON.stringify(await route.load(env))
      const headers = { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${route.ttl}` }
      if (cache) ctx.waitUntil(Promise.all([cache.put(key, new Response(body, { headers })), cache.put(spare, new Response(body, { headers: { ...headers, 'Cache-Control': `public, max-age=${route.keep}` } }))]))
      return new Response(body, { headers: { ...headers, ...cors } })
    } catch (e) {
      // Every source failed: hand out the last good copy for a short while. It carries its own time, so the site can show its age.
      const last = await cache?.match(spare)
      if (last) return new Response(last.body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Stale': '1', ...cors } })
      return Response.json({ error: e instanceof Error ? e.message : 'Source unavailable' }, { status: 502, headers: cors })
    }
  },
}
