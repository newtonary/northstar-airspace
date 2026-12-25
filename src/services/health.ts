import { useSyncExternalStore } from 'react'

/** Every outside source the site uses, in the order it is tried within its group. */
export const SOURCES = [
  { id: 'relay-aircraft', group: 'Live aircraft', role: 'Main', name: 'adsb.lol through the relay, around the map', every: '20 s' },
  { id: 'relay-world', group: 'Live aircraft', role: 'Worldwide', name: 'adsb.lol worldwide lists through the relay', every: '3 min' },
  { id: 'archive', group: 'Live aircraft', role: 'Backup', name: 'Recorded days stored with the site', every: 'stored' },
  { id: 'bluesky', group: 'Live bar', role: 'Posts', name: 'Bluesky public API', every: '4 min' },
  { id: 'open-meteo', group: 'Forecast', role: 'Main', name: 'Open-Meteo', every: '10 min' },
  { id: 'met-norway', group: 'Forecast', role: 'Backup 1', name: 'MET Norway', every: 'when needed' },
  { id: 'wx-cache', group: 'Forecast', role: 'Backup 2', name: 'Last forecast saved in this browser', every: 'when needed' },
  { id: 'eccc-obs', group: 'Airport observations', role: 'Main', name: 'Environment and Climate Change Canada stations', every: '3 min' },
  { id: 'relay-aero', group: 'Airport observations', role: 'METAR and TAF', name: 'aviationweather.gov through the relay', every: '5 min' },
  { id: 'snapshot', group: 'Airport observations', role: 'METAR and TAF backup', name: 'Scheduled snapshot on GitHub', every: '5 min' },
  { id: 'eccc-alerts', group: 'Warnings and air', role: 'Main', name: 'Environment Canada weather alerts', every: '5 min' },
  { id: 'eccc-aqhi', group: 'Warnings and air', role: 'Main', name: 'Air Quality Health Index', every: '15 min' },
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
export const resting = (id: SourceId) => (state[id]?.until ?? 0) > Date.now()
/** Forget failures, so that a person pressing "try again" always causes a real attempt. */
export function wakeAll() { state = Object.fromEntries(Object.entries(state).map(([k, v]) => [k, { ...v!, until: 0, streak: 0 }])); subs.forEach((f) => f()) }

/** Fetch JSON with a time limit, one retry for dropped connections and server errors, and a health record. */
export async function fetchJson(id: SourceId, url: string, { timeout = 12000, retry = true }: { timeout?: number; retry?: boolean } = {}): Promise<any> {
  if (resting(id)) throw new Error('resting after repeated failures')
  for (let i = 0; ; i++) {
    const t0 = performance.now()
    let again = true
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(timeout) })
      if (!r.ok) { again = r.status >= 500; throw new Error(r.status === 429 ? 'too many requests today' : `answered HTTP ${r.status}`) }
      const j = await r.json()
      report(id, true, performance.now() - t0)
      return j
    } catch (e) {
      const m = e instanceof Error ? (e.name === 'TimeoutError' ? 'no answer in time' : e instanceof TypeError ? 'could not be reached' : e.message) : String(e)
      if (again && retry && i === 0) { await new Promise((f) => setTimeout(f, 600 + Math.random() * 900)); continue }
      report(id, false, 0, m)
      throw new Error(m)
    }
  }
}
