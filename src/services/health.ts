import { useSyncExternalStore } from 'react'

/** Every outside source the site uses, in the order it is tried within its group. */
export const SOURCES = [
  { id: 'relay-aircraft', group: 'Live aircraft', name: 'adsb.lol through the relay, around the map', every: '30 s', via: 'Cloudflare' },
  { id: 'relay-world', group: 'Live aircraft', name: 'adsb.lol worldwide lists through the relay', every: '5 min', via: 'Cloudflare' },
  { id: 'relay-stale', group: 'Live aircraft', name: 'The relay’s last good answer', every: 'when needed', via: 'Cloudflare' },
  { id: 'fleet-snap', group: 'Live aircraft', name: 'Worldwide copy saved every few minutes, without the relay', every: 'when needed', via: 'GitHub' },
  { id: 'archive', group: 'Live aircraft', name: 'Recorded days stored with the site', every: 'stored', via: 'This site' },
  { id: 'open-meteo', group: 'Forecast', name: 'Open-Meteo', every: '10 min', via: 'Open-Meteo' },
  { id: 'met-norway', group: 'Forecast', name: 'MET Norway', every: 'when needed', via: 'MET Norway' },
  { id: 'eccc-city', group: 'Forecast', name: 'Environment Canada city forecasts, 24 hours', every: 'when needed', via: 'Environment Canada' },
  { id: 'wx-snap', group: 'Forecast', name: 'Forecast copy on GitHub', every: 'when needed', via: 'GitHub' },
  { id: 'wx-cache', group: 'Forecast', name: 'Last forecast saved in this browser', every: 'when needed', via: 'This browser' },
  { id: 'eccc-obs', group: 'Airport observations', name: 'Environment Canada airport stations', every: '3 min', via: 'Environment Canada' },
  { id: 'relay-aero', group: 'Airport observations', name: 'METAR and TAF from aviationweather.gov, through the relay', every: '5 min', via: 'Cloudflare' },
  { id: 'aero-snap', group: 'Airport observations', name: 'METAR and TAF copy on GitHub', every: 'when needed', via: 'GitHub' },
  { id: 'aero-api', group: 'Airport observations', name: 'The same copy through GitHub’s API', every: 'when needed', via: 'GitHub' },
  { id: 'aero-cdn', group: 'Airport observations', name: 'The same copy on the jsDelivr network', every: 'when needed', via: 'jsDelivr' },
  { id: 'aero-saved', group: 'Airport observations', name: 'Last reports saved in this browser', every: 'when needed', via: 'This browser' },
  { id: 'eccc-alerts', group: 'Public warnings', name: 'Environment Canada weather alerts', every: '5 min', via: 'Environment Canada' },
  { id: 'alerts-snap', group: 'Public warnings', name: 'Warnings copy on GitHub', every: 'when needed', via: 'GitHub' },
  { id: 'alerts-api', group: 'Public warnings', name: 'The same copy through GitHub’s API', every: 'when needed', via: 'GitHub' },
  { id: 'alerts-cdn', group: 'Public warnings', name: 'The same copy on the jsDelivr network', every: 'when needed', via: 'jsDelivr' },
  { id: 'alerts-saved', group: 'Public warnings', name: 'Last warnings saved in this browser', every: 'when needed', via: 'This browser' },
  { id: 'relay-sigmet', group: 'Hazards aloft', name: 'SIGMET areas worldwide, through the relay', every: '10 min', via: 'Cloudflare' },
  { id: 'sigmet-snap', group: 'Hazards aloft', name: 'SIGMET copy on GitHub', every: 'when needed', via: 'GitHub' },
  { id: 'sigmet-api', group: 'Hazards aloft', name: 'The same copy through GitHub’s API', every: 'when needed', via: 'GitHub' },
  { id: 'sigmet-cdn', group: 'Hazards aloft', name: 'The same copy on the jsDelivr network', every: 'when needed', via: 'jsDelivr' },
  { id: 'sigmet-saved', group: 'Hazards aloft', name: 'Last areas saved in this browser', every: 'when needed', via: 'This browser' },
  { id: 'tiles', group: 'Base map', name: 'OpenFreeMap, whole world', every: 'when moved', via: 'OpenFreeMap' },
  { id: 'tiles-saved', group: 'Base map', name: 'Map tiles you have already seen', every: 'stored', via: 'This browser' },
  { id: 'gta-map', group: 'Base map', name: 'Detailed GTHA map stored with the site', every: 'stored', via: 'This site' },
  { id: 'land', group: 'Base map', name: 'World coastlines stored with the site', every: 'stored', via: 'This site' },
  { id: 'plain', group: 'Base map', name: 'Aircraft and airports on a plain background', every: 'stored', via: 'This browser' },
  { id: 'planespotters', group: 'Aircraft photos', name: 'Planespotters.net, this registration', every: 'on click', via: 'Planespotters' },
  { id: 'planespotters-hex', group: 'Aircraft photos', name: 'Planespotters.net, this transponder address', every: 'when needed', via: 'Planespotters' },
  { id: 'commons', group: 'Aircraft photos', name: 'Wikimedia Commons, this registration', every: 'when needed', via: 'Wikimedia' },
  { id: 'type-photo', group: 'Aircraft photos', name: 'A photo of the same type', every: 'when needed', via: 'Wikimedia' },
  { id: 'drawing', group: 'Aircraft photos', name: 'Our own drawing of the type', every: 'stored', via: 'This site' },
  { id: 'routes', group: 'Usual routes', name: 'Virtual Radar Server list on GitHub', every: 'on click', via: 'GitHub' },
  { id: 'routes-api', group: 'Usual routes', name: 'The same list through GitHub’s API', every: 'when needed', via: 'GitHub' },
  { id: 'routes-cdn', group: 'Usual routes', name: 'The same list on the jsDelivr network', every: 'when needed', via: 'jsDelivr' },
  { id: 'routes-lol', group: 'Usual routes', name: 'adsb.lol’s copy of the list', every: 'when needed', via: 'adsb.lol' },
  { id: 'routes-saved', group: 'Usual routes', name: 'Routes you looked up before', every: 'when needed', via: 'This browser' },
  { id: 'bluesky', group: 'Live bar', name: 'Bluesky public address', every: '4 min', via: 'Bluesky' },
  { id: 'bluesky-2', group: 'Live bar', name: 'Bluesky second address', every: 'when needed', via: 'Bluesky' },
  { id: 'posts-saved', group: 'Live bar', name: 'Posts saved in this browser', every: 'when needed', via: 'This browser' },
  { id: 'events', group: 'Live bar', name: 'Events found in our own map data', every: 'always', via: 'This site' },
  { id: 'eccc-aqhi', group: 'Air quality', name: 'Environment Canada Air Quality Health Index', every: '15 min', via: 'Environment Canada' },
] as const
export type SourceId = (typeof SOURCES)[number]['id']
export interface Health { ok: number; fail: number; streak: number; lastOk: number; lastTry: number; ms: number[]; note: string; until: number }

let state: Partial<Record<SourceId, Health>> = {}
const subs = new Set<() => void>()
export const useHealth = () => useSyncExternalStore((f) => (subs.add(f), () => { subs.delete(f) }), () => state)
export const getHealth = () => state

export function report(id: SourceId, ok: boolean, ms = 0, note = '') {
  const o = state[id] ?? { ok: 0, fail: 0, streak: 0, lastOk: 0, lastTry: 0, ms: [], note: '', until: 0 }
  const now = Date.now(), streak = ok ? 0 : o.streak + 1
  // Circuit breaker: after three failures in a row, leave the source alone for 30 s, then 60 s, up to 10 min.
  const until = streak >= 3 ? now + Math.min(600_000, 30_000 * 2 ** (streak - 3)) : 0
  state = { ...state, [id]: { ok: o.ok + +ok, fail: o.fail + +!ok, streak, lastOk: ok ? now / 1000 : o.lastOk, lastTry: now / 1000, ms: ok ? [...o.ms.slice(-29), Math.round(ms)] : o.ms, note, until } }
  subs.forEach((f) => f())
}
export const resting = (id: SourceId) => off.has(id) || (state[id]?.until ?? 0) > Date.now()

/** Sources a person has switched off on the Data Health page, to watch the next one take over. Forgotten when the page is closed. */
let off: ReadonlySet<SourceId> = new Set()
export const useDrill = () => useSyncExternalStore((f) => (subs.add(f), () => { subs.delete(f) }), () => off)
const again = new Set<() => void>()
/** Services register here to be asked again when a drill starts, changes or ends. */
export const onDrill = (f: () => void) => { again.add(f) }
export const drilled = (id: SourceId) => off.has(id)
export function setDrill(ids: Iterable<SourceId>) { off = new Set(ids); wakeAll(); again.forEach((f) => f()) }
/** Try each source in turn and return the first answer. */
export async function firstOf<T>(steps: { id: SourceId; get: () => Promise<T> }[]): Promise<T & {}> {
  let why: unknown
  for (const s of steps) {
    if (off.has(s.id)) continue
    try { return (await s.get()) as T & {} } catch (e) { why ??= e }
  }
  throw why ?? new Error('every source is switched off')
}
/** Forget failures, so that a person pressing "try again" always causes a real attempt. */
export function wakeAll() { state = Object.fromEntries(Object.entries(state).map(([k, v]) => [k, { ...v!, until: 0, streak: 0 }])); subs.forEach((f) => f()) }

/** Fetch JSON with a time limit, one retry for dropped connections and server errors, and a health record. */
export async function fetchJson(id: SourceId, url: string, { timeout = 12000, retry = true, headers }: { timeout?: number; retry?: boolean; headers?: Record<string, string> } = {}): Promise<any> {
  if (resting(id)) throw new Error(off.has(id) ? 'switched off for a drill' : 'resting after repeated failures')
  for (let i = 0; ; i++) {
    const t0 = performance.now()
    let again = true
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(timeout), headers })
      if (!r.ok) { again = r.status >= 500; throw new Error(r.status === 429 ? 'too many requests today' : `answered HTTP ${r.status}`) }
      const old = id.startsWith('relay-') && r.headers.get('X-Stale')
      if (old && off.has('relay-stale')) throw new Error('only an older answer was available')
      const j = await r.json()
      report(id, true, performance.now() - t0)
      if (old) report('relay-stale', true)
      return j
    } catch (e) {
      const m = e instanceof Error ? (e.name === 'TimeoutError' ? 'no answer in time' : e instanceof TypeError ? 'could not be reached' : e.message) : String(e)
      if (again && retry && i === 0) { await new Promise((f) => setTimeout(f, 600 + Math.random() * 900)); continue }
      report(id, false, 0, m)
      throw new Error(m)
    }
  }
}

/** Copies saved by the scheduled workflow, from GitHub and then from a content network that mirrors it. */
const SNAP = (import.meta.env.VITE_SNAPSHOT_URL ?? '').replace(/\/aero\.json$/, '')
type Saved = 'aero' | 'sigmet' | 'alerts'
const RAW = /^https:\/\/raw\.githubusercontent\.com\/([^/]+\/[^/]+)\/(.+)$/
/** One file of the "data" branch, from GitHub itself. */
export async function copy(id: SourceId, name: string) {
  if (!SNAP) throw new Error('no snapshot address is set')
  return fetchJson(id, `${SNAP}/${name}.json?${Math.floor(Date.now() / 300_000)}`, { timeout: 15000 })
}
/**
 * The main source, then the saved copy by three separate paths, then whatever this browser kept. Each answer carries
 * `fetched`, the time it was true, and `via`, where it came from. Copies older than `maxAge` seconds are refused.
 */
export async function layered(name: Saved, main: { id: SourceId; get: () => Promise<any> } | null, maxAge: number): Promise<any> {
  const key = `northstar.copy.${name}`, now = Date.now() / 1000
  const fresh = (j: any) => { if (!(now - j.fetched < maxAge)) throw new Error('the copy is too old'); return j }
  const m = SNAP.match(RAW)
  const got = await firstOf<any>([
    ...(main ? [{ id: main.id, get: async () => ({ fetched: now, ...(await main.get()), via: 'live' }) }] : []),
    { id: `${name}-snap`, get: async () => ({ ...fresh(await copy(`${name}-snap`, name)), via: 'copy' }) },
    ...(m ? [
      { id: `${name}-api` as SourceId, get: async () => ({ ...fresh(await fetchJson(`${name}-api`, `https://api.github.com/repos/${m[1]}/contents/${name}.json?ref=${m[2]}`, { headers: { Accept: 'application/vnd.github.raw+json' } })), via: 'copy' }) },
      { id: `${name}-cdn` as SourceId, get: async () => ({ ...fresh(await fetchJson(`${name}-cdn`, `https://cdn.jsdelivr.net/gh/${m[1]}@${m[2]}/${name}.json`)), via: 'copy' }) },
    ] : []),
    { id: `${name}-saved`, get: async () => { const j = fresh(JSON.parse(localStorage.getItem(key) ?? '{}')); report(`${name}-saved`, true); return { ...j, via: 'saved' } } },
  ])
  if (got.via !== 'saved') try { localStorage.setItem(key, JSON.stringify(got)) } catch { /* storage is off or full */ }
  return got
}
