import { TYPES, look } from '../src/data/fleet'

/**
 * Northstar relay. A small Cloudflare Worker that lets a static site read public feeds that do not send CORS headers.
 *   GET /aircraft                aircraft within 50 nm of the GTHA (adsb.lol), cached for 30 s
 *   GET /aircraft?lat=51&lon=0   aircraft within 150 nm of a whole-degree point anywhere, cached for 30 s
 *   GET /world                   every airliner and regional aircraft adsb.lol can see, cached for 5 min
 *   GET /world/other             business, light, rotary and military types, cached for 15 min
 *   GET /mil                     aircraft adsb.lol marks as military, cached for 15 min
 *   GET /sigmet               hazard areas for aircraft worldwide (aviationweather.gov), cached for 10 min
 *   GET /aero                    METAR and TAF for CYYZ, CYTZ and CYHM (aviationweather.gov), cached for 5 min
 * Routes are fixed and coordinates are whole numbers, so it cannot be used as an open proxy. It stores nothing.
 * adsb.lol limits each address to 500 requests a day and Workers share addresses, so it needs a free key in the secret ADSBLOL_KEY
 * (1,000 a day for one requested by form; anonymous keys are refused from Workers, 7,200 for people who run a receiver for them). The cache times above are set to stay inside that.
 */
/** Sites that may read the relay unless ALLOWED_ORIGINS says otherwise. */
const ORIGINS = 'https://newtonary.github.io,http://localhost:5173,http://localhost:4173'

interface Env { ALLOWED_ORIGINS?: string; ADSBLOL_KEY?: string }
interface Ctx { waitUntil(p: Promise<unknown>): void }

const LOL = 'https://api.adsb.lol/v2'
const AWC = 'https://aviationweather.gov/api/data'
const IDS = 'CYYZ,CYTZ,CYHM'
const UA = { 'User-Agent': 'northstar-relay/1.0' }

const get = async (u: string, headers: Record<string, string> = {}) => {
  const r = await fetch(u, { headers: { ...UA, ...headers }, signal: AbortSignal.timeout(20000) })
  if (!r.ok) throw Object.assign(new Error(`${new URL(u).hostname} answered ${r.status} ${(await r.text()).replace(/<[^>]*>|\s+/g, ' ').trim().slice(0, 100)}`.trim()), { status: r.status, wait: Number(r.headers.get('Retry-After')) || 0 })
  return r
}
const json = async (u: string): Promise<any> => { const r = await get(u); return r.status === 204 ? [] : r.json() }
/** adsb.lol allows 20 requests in 30 s and 300 an hour, and may withdraw a free key that keeps hitting a limit. This stops short of both. */
let sent: number[] = []
const slow = () => {
  const now = Date.now()
  sent = sent.filter((t) => now - t < 3600e3)
  if (sent.length >= 270 || sent.filter((t) => now - t < 30e3).length >= 15) throw new Error('Waiting, to stay inside the adsb.lol limit')
  sent.push(now)
}
/** Passed on as it arrives: the worldwide answers are several megabytes and a free Worker has little time to read them. */
const lol = (path: string) => async (env: Env) => {
  slow()
  const key = env.ADSBLOL_KEY?.trim()
  if (!key) return (await get(LOL + path)).body!
  try { return (await get(LOL + path, { 'x-api-key': key })).body! } catch (e: any) {
    // A key that has expired is refused. The allowance without a key may still have room.
    if (e.status !== 401 && e.status !== 403) throw e
    return get(LOL + path).then((r) => r.body!, () => { throw Object.assign(new Error('Key refused: ' + e.message), { status: e.status }) })
  }
}

const airline = (c: string) => ['airliner', 'regional'].includes(look(c).klass)
interface Route { ttl: number; keep: number; load: (env: Env) => Promise<BodyInit> }
const ROUTES: Record<string, Route> = {
  '/aircraft': { ttl: 30, keep: 90, load: lol('/point/43.55/-79.65/50') },
  '/world': { ttl: 300, keep: 900, load: lol('/type/' + TYPES.filter(airline).join()) },
  '/world/other': { ttl: 900, keep: 2700, load: lol('/type/' + TYPES.filter((c) => !airline(c)).join()) },
  '/mil': { ttl: 900, keep: 2700, load: lol('/mil') },
  '/sigmet': { ttl: 600, keep: 7200, load: async () => { const [isigmet, airsigmet] = await Promise.all([json(`${AWC}/isigmet?format=json`), json(`${AWC}/airsigmet?format=json`)]); return JSON.stringify({ isigmet, airsigmet, fetched: Math.floor(Date.now() / 1000) }) } },
  '/aero': { ttl: 300, keep: 7200, load: async () => { const [metar, taf] = await Promise.all([json(`${AWC}/metar?ids=${IDS}&format=json`), json(`${AWC}/taf?ids=${IDS}&format=json`)]); return JSON.stringify({ metar, taf, fetched: Math.floor(Date.now() / 1000) }) } },
}
/** The route for an address, and the name its answer is stored under. */
export function pick(url: URL): { route: Route; key: string } | null {
  const route = ROUTES[url.pathname], lat = url.searchParams.get('lat'), lon = url.searchParams.get('lon')
  if (!route) return null
  if (url.pathname !== '/aircraft' || (lat === null && lon === null)) return { route, key: url.pathname }
  if (!/^-?\d{1,2}$/.test(lat ?? '') || !/^-?\d{1,3}$/.test(lon ?? '') || Math.abs(+lat!) > 85 || Math.abs(+lon!) > 180) return null
  return { route: { ttl: 30, keep: 60, load: lol(`/point/${+lat!}/${+lon!}/150`) }, key: `/aircraft/${+lat!}/${+lon!}` }
}

export const allowed = (origin: string | null, list = '') => {
  if (!origin) return null
  const ok = list.split(',').map((s) => s.trim()).filter(Boolean)
  return ok.length === 0 || ok.includes(origin) ? origin : null
}

export default {
  async fetch(req: Request, env: Env, ctx: Ctx): Promise<Response> {
    const url = new URL(req.url), found = pick(url), route = found?.route
    const origin = allowed(req.headers.get('Origin'), env.ALLOWED_ORIGINS ?? ORIGINS)
    const cors: Record<string, string> = { Vary: 'Origin', ...(origin && { 'Access-Control-Allow-Origin': origin, 'Access-Control-Expose-Headers': 'X-Stale' }) }
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'Access-Control-Allow-Methods': 'GET', 'Access-Control-Max-Age': '86400' } })
    if (req.method !== 'GET' || !found || !route) return Response.json({ error: 'Use GET /aircraft, /world, /world/other, /mil, /sigmet or /aero' }, { status: 404, headers: cors })
    if (req.headers.get('Origin') && !origin) return Response.json({ error: 'Origin not allowed' }, { status: 403, headers: cors })
    // One cache entry per route, shared by all visitors, keeps the load on the free sources low.
    const cache = (globalThis as any).caches?.default as Cache | undefined
    const key = new Request(url.origin + found.key)
    const spare = new Request(`${url.origin}${found.key}/last-good`)
    const hit = await cache?.match(key)
    if (hit) return new Response(hit.body, { headers: { ...Object.fromEntries(hit.headers), ...cors } })
    // After adsb.lol says "too many", nothing more is asked until the time it gave. A refused key waits a minute.
    const rest = new Request(url.origin + '/resting'), feed = !['/aero', '/sigmet'].includes(found.key)
    try {
      if (feed && (await cache?.match(rest))) throw new Error('adsb.lol asked for a pause')
      const body = await route.load(env)
      const headers = { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${route.ttl}` }
      const out = new Response(body, { headers: { ...headers, ...cors } })
      if (cache) {
        const a = new Response(out.clone().body, { headers }), b = new Response(out.clone().body, { headers: { ...headers, 'Cache-Control': `public, max-age=${route.keep}` } })
        ctx.waitUntil(Promise.all([cache.put(key, a), cache.put(spare, b)]))
      }
      return out
    } catch (e: any) {
      if (feed && [401, 403, 429].includes(e?.status)) {
        const s = e.status === 429 ? Math.min(6 * 3600, Math.max(120, e.wait)) : 60
        ctx.waitUntil(cache?.put(rest, new Response('', { headers: { 'Cache-Control': `max-age=${s}` } })) ?? Promise.resolve())
      }
      // Every source failed: hand out the last good copy for a short while. It carries its own time, so the site can show its age.
      const last = await cache?.match(spare)
      if (last) return new Response(last.body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Stale': '1', ...cors } })
      return Response.json({ error: e instanceof Error ? e.message : 'Source unavailable' }, { status: 502, headers: cors })
    }
  },
}
