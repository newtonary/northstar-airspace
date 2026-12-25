/**
 * Northstar relay. A small Cloudflare Worker that lets a static site read public feeds that do not send CORS headers.
 *   GET /aircraft  aircraft around the GTA (OpenSky Network, then adsb.lol), cached for 22 s
 *   GET /aero      METAR and TAF for CYYZ, CYTZ and CYHM (aviationweather.gov), cached for 5 min
 * The area and stations are fixed so that it cannot be used as an open proxy. It stores nothing. Keys are optional Worker
 * secrets: OPENSKY_ID and OPENSKY_SECRET (free account, 4,000 requests a day), ADSBLOL_KEY.
 */
/** Sites that may read the relay unless ALLOWED_ORIGINS says otherwise. */
const ORIGINS = 'https://newtonary.github.io,http://localhost:5173,http://localhost:4173'

interface Env { ALLOWED_ORIGINS?: string; OPENSKY_ID?: string; OPENSKY_SECRET?: string; ADSBLOL_KEY?: string }
interface Ctx { waitUntil(p: Promise<unknown>): void }

const LOL = 'https://api.adsb.lol/v2/point/43.55/-79.65/50'
const SKY = 'https://opensky-network.org/api/states/all?lamin=42.72&lomin=-80.8&lamax=44.38&lomax=-78.5&extended=1'
const SKY_TOKEN = 'https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token'
const AWC = 'https://aviationweather.gov/api/data'
const IDS = 'CYYZ,CYTZ,CYHM'
const UA = { 'User-Agent': 'northstar-relay/1.0' }

const get = async (u: string, headers: Record<string, string> = {}): Promise<any> => {
  const r = await fetch(u, { headers: { ...UA, ...headers }, signal: AbortSignal.timeout(9000) })
  if (r.status === 204) return []
  if (!r.ok) throw new Error(`${new URL(u).hostname} answered ${r.status}`)
  return r.json()
}

let token = { value: '', until: 0 }
async function skyToken(env: Env) {
  if (token.until > Date.now()) return token.value
  const r = await fetch(SKY_TOKEN, { method: 'POST', headers: UA, signal: AbortSignal.timeout(9000), body: new URLSearchParams({ grant_type: 'client_credentials', client_id: env.OPENSKY_ID!, client_secret: env.OPENSKY_SECRET! }) })
  if (!r.ok) throw new Error(`OpenSky sign-in answered ${r.status}`)
  const j = await r.json() as { access_token: string; expires_in: number }
  token = { value: j.access_token, until: Date.now() + (j.expires_in - 60) * 1000 }
  return token.value
}
const CATEGORY = [, , 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'B1', 'B2', 'B3', 'B4', , 'B6', 'B7', 'C1', 'C2']
/** OpenSky state vectors (metres, metres per second) in the readsb shape and units that the site reads. */
export function fromSky(j: { time: number; states: any[][] | null }) {
  const by = (v: unknown, k: number) => (typeof v === 'number' ? Math.round(v * k * 10) / 10 : undefined)
  return {
    now: j.time * 1000,
    ac: (j.states ?? []).filter((s) => typeof s[5] === 'number' && typeof s[6] === 'number').map((s) => ({
      hex: s[0], flight: s[1] ?? '', lon: s[5], lat: s[6], alt_baro: s[8] ? 'ground' : by(s[7], 3.28084), alt_geom: by(s[13], 3.28084),
      gs: by(s[9], 1.943844), track: s[10] ?? undefined, baro_rate: by(s[11], 196.8504), squawk: s[14] ?? undefined, seen_pos: Math.max(0, j.time - (s[3] ?? j.time)), category: CATEGORY[s[17]], type: ['adsb_icao', 'asterix', 'mlat', 'flarm'][s[16]],
    })),
  }
}
async function aircraft(env: Env) {
  const sky = async () => ({ ...fromSky(await get(SKY, env.OPENSKY_ID && env.OPENSKY_SECRET ? { Authorization: `Bearer ${await skyToken(env)}` } : {})), source: 'OpenSky Network' })
  const lol = async () => ({ ...(await get(LOL, env.ADSBLOL_KEY ? { 'x-api-key': env.ADSBLOL_KEY } : {})), source: 'adsb.lol' })
  const why: string[] = []
  for (const f of [sky, lol]) try { return await f() } catch (e) { why.push(e instanceof Error ? e.message : String(e)) }
  throw new Error(why.join('; '))
}
const ROUTES: Record<string, { ttl: number; keep: number; load: (env: Env) => Promise<unknown> }> = {
  '/aircraft': { ttl: 22, keep: 60, load: aircraft },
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
