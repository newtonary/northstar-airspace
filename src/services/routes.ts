import { useEffect, useState } from 'react'
import { drilled, fetchJson, firstOf, report, type SourceId } from './health'
import { asset } from '@/lib/format'
import { angDiff, bearing, distNm } from '@/lib/geo'
import type { Aircraft } from './traffic'

/** World airports: OurAirports (public domain). */
export interface Field { icao: string; iata: string; name: string; city: string; country: string; lat: number; lon: number; elev: number; size: 0 | 1 | 2; /** Longest runway in feet; negative when none is paved, 0 when unknown. */ rwy: number }
let fields: Promise<Map<string, Field>> | null = null
export function airports() {
  fields ??= fetch(asset('world/airports.json')).then((r) => { if (!r.ok) throw new Error('missing'); return r.json() }).then((j: any[][]) => new Map(j.map(([icao, iata, name, city, country, lat, lon, elev, size, rwy]) => [icao, { icao, iata, name, city, country, lat, lon, elev, size, rwy: rwy ?? 0 } as Field])))
  fields.catch(() => { fields = null })
  return fields
}
let lines: Promise<Record<string, string>> | null = null
export function airlines() {
  lines ??= fetch(asset('world/airlines.json')).then((r) => { if (!r.ok) throw new Error('missing'); return r.json() })
  lines.catch(() => { lines = null })
  return lines
}
export function useLoad<T>(f: () => Promise<T>, key = ''): T | null {
  const [v, set] = useState<T | null>(null)
  useEffect(() => { let on = true; set(null); f().then((x) => on && set(x), () => {}); return () => { on = false } }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return v
}

/**
 * Usual routes by flight number, from the community list kept for Virtual Radar Server (CC0). An aircraft does not transmit its
 * destination, so this is what the flight number normally does, and it is checked against where the aircraft actually is.
 */
const LISTS: [SourceId, string][] = [
  ['routes', 'https://raw.githubusercontent.com/vradarserver/standing-data/main/routes/schema-01'],
  ['routes-api', 'https://api.github.com/repos/vradarserver/standing-data/contents/routes/schema-01'],
  ['routes-cdn', 'https://cdn.jsdelivr.net/gh/vradarserver/standing-data@main/routes/schema-01'],
]
const files = new Map<string, Promise<string | null>>()
const file = (path: string) => {
  if (!files.has(path)) { const p = firstOf(LISTS.map(([id, base]) => ({ id, get: async () => {
    const t0 = performance.now()
    try { const r = await fetch(`${base}/${path}`, { signal: AbortSignal.timeout(12000), ...(id === 'routes-api' && { headers: { Accept: 'application/vnd.github.raw+json' } }) }), none = r.status === 404; if (!r.ok && !none) throw new Error(`answered HTTP ${r.status}`); report(id, true, performance.now() - t0); return { text: none ? null : await r.text() } } catch (e) { report(id, false, 0, e instanceof Error ? e.message : ''); throw e }
  } }))).then((x) => x.text); p.catch(() => files.delete(path)); files.set(path, p) }
  return files.get(path)!
}
/** Callsigns drop leading zeros before they are looked up. */
export function normal(cs: string) {
  const m = /^([A-Z]{3})0*(\d[A-Z0-9]*)$/.exec(cs.trim())
  return m ? { code: m[1], num: m[2] } : null
}
export function readRoute(csv: string, cs: string): string[] | null {
  const i = csv.indexOf('\n' + cs + ',')
  if (i < 0) return null
  const row = csv.slice(i + 1, csv.indexOf('\n', i + 1) < 0 ? undefined : csv.indexOf('\n', i + 1)).trim().split(',')
  return row[4]?.split('-').filter(Boolean) ?? null
}
export interface Route { from: Field; to: Field; via: Field[]; nm: number; flown: number; fits: boolean }
/** Pick the leg the aircraft is on, and say whether its position and direction agree with it. */
export function matchLeg(stops: Field[], a: { lat: number; lon: number; trk: number; ground?: boolean; alt: number }): Route | null {
  let best: { r: Route; s: number } | null = null
  for (let i = 1; i < stops.length; i++) {
    const from = stops[i - 1], to = stops[i], nm = distNm(from.lat, from.lon, to.lat, to.lon), d0 = distNm(from.lat, from.lon, a.lat, a.lon), d1 = distNm(a.lat, a.lon, to.lat, to.lon)
    const off = d0 + d1 - nm, turn = Math.abs(angDiff(bearing(a.lat, a.lon, to.lat, to.lon), a.trk)), wrong = d0 > 40 && d1 > 40 && turn > 80
    const fits = off < 60 + 0.16 * nm && !wrong, s = off + (wrong ? 1000 : 0) + turn / 4
    if (!best || s < best.s) best = { r: { from, to, via: stops, nm, flown: Math.max(0, nm - d1), fits }, s }
  }
  return best?.r ?? null
}
const KEPT = 'northstar.routes'
const kept = (): Record<string, string[]> => { try { return JSON.parse(localStorage.getItem(KEPT) ?? '{}') } catch { return {} } }
export async function routeStops(cs: string): Promise<Field[] | null> {
  const n = normal(cs)
  if (!n) return null
  const dir = `${n.code[0]}/${n.code}`, name = n.code + n.num
  const codes = await (async () => { const csv = (await file(`${dir}-all.csv`)) ?? (await file(`${dir}-${n.num[0]}.csv`)); return csv && readRoute(csv, name) })()
    .catch(async () => { const j = await fetchJson('routes-lol', `https://vrs-standing-data.adsb.lol/routes/${n.code.slice(0, 2)}/${name}.json`); return String(j.airport_codes).split('-').filter((c) => /^[A-Z0-9]{4}$/.test(c)) })
    .catch((e) => { const old = kept()[name]; if (!old || drilled('routes-saved')) throw e; report('routes-saved', true); return old })
  if (!codes) return null
  try { const k = kept(); delete k[name]; localStorage.setItem(KEPT, JSON.stringify(Object.fromEntries([...Object.entries(k), [name, codes]].slice(-200)))) } catch { /* storage is off or full */ }
  const all = await airports(), stops = codes.map((c) => all.get(c)).filter((x): x is Field => !!x)
  return stops.length > 1 && stops.length === codes.length ? stops : null
}
export type RouteState = { state: 'loading' | 'none' | 'error' } | { state: 'ok'; route: Route }
export function useRoute(a: Aircraft | undefined | null): RouteState {
  const cs = a?.cs ?? '', [s, set] = useState<{ cs: string; stops: Field[] | null | 'error' | undefined }>({ cs: '', stops: undefined })
  useEffect(() => { let on = true; set({ cs, stops: undefined }); routeStops(cs).then((stops) => on && set({ cs, stops }), () => on && set({ cs, stops: 'error' })); return () => { on = false } }, [cs])
  if (!a || s.cs !== cs || s.stops === undefined) return { state: 'loading' }
  if (s.stops === 'error') return { state: 'error' }
  const r = s.stops && matchLeg(s.stops, a)
  return r ? { state: 'ok', route: r } : { state: 'none' }
}
/** Points along the great circle, with longitudes kept continuous across the date line. */
export function arc(a: { lat: number; lon: number }, b: { lat: number; lon: number }, n = 72): [number, number][] {
  const R = Math.PI / 180, v = (p: typeof a) => [Math.cos(p.lat * R) * Math.cos(p.lon * R), Math.cos(p.lat * R) * Math.sin(p.lon * R), Math.sin(p.lat * R)], p = v(a), q = v(b)
  const w = Math.acos(Math.max(-1, Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])))
  if (w < 1e-4) return [[a.lon, a.lat], [b.lon, b.lat]]
  const out: [number, number][] = []
  for (let i = 0; i <= n; i++) {
    const s = Math.sin((1 - i / n) * w) / Math.sin(w), t = Math.sin((i / n) * w) / Math.sin(w), c = [0, 1, 2].map((k) => p[k] * s + q[k] * t)
    let lon = Math.atan2(c[1], c[0]) / R
    if (out.length) lon = out.at(-1)![0] + ((((lon - out.at(-1)![0]) % 360) + 540) % 360) - 180
    out.push([lon, Math.atan2(c[2], Math.hypot(c[0], c[1])) / R])
  }
  return out
}
