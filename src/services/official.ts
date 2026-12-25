import { useSyncExternalStore } from 'react'
import { fetchJson, layered, onDrill } from './health'
import { FIELDS, parseObs, type Obs } from '@/lib/swob'

/** Current airport readings, public weather alerts and air quality, all from Environment and Climate Change Canada. */
const API = 'https://api.weather.gc.ca/collections'
export const STATIONS = ['CYYZ', 'CYTZ', 'CYHM'] as const
export interface Alert { name: string; type: string; colour: string; text: string; areas: string[]; until: number; issued: number }
export interface Official { obs: Record<string, Obs[]>; alerts: Alert[] | null; aqhi: Record<string, number>; updated: number; error: string | null }
let state: Official = { obs: {}, alerts: null, aqhi: {}, updated: 0, error: null }
const subs = new Set<() => void>()
const emit = (p: Partial<Official>) => { state = { ...state, ...p }; subs.forEach((f) => f()) }

const rows = (j: any): Obs[] => (j.features as any[]).map((f) => parseObs(f.properties)).filter((o) => Number.isFinite(o.t) && Number.isFinite(o.temp)).sort((a, b) => a.t - b.t)
/** Newest readings, oldest first. */
async function loadObs() {
  const got = await Promise.allSettled(STATIONS.map((s) => fetchJson('eccc-obs', `${API}/swob-realtime/items?f=json&icao_stn_id-value=${s}&limit=60&sortby=-date_tm-value&skipGeometry=true&properties=${FIELDS}`).then(rows)))
  const obs = { ...state.obs }
  got.forEach((g, i) => { if (g.status === 'fulfilled' && g.value.length) obs[STATIONS[i]] = g.value })
  const bad = got.find((g) => g.status === 'rejected') as PromiseRejectedResult | undefined
  emit({ obs, ...(bad ? { error: String(bad.reason?.message ?? bad.reason) } : { error: null, updated: Date.now() / 1000 }) })
}

export function parseAlerts(j: any, now = Date.now()): Alert[] {
  const m = new Map<string, Alert>()
  for (const { properties: p } of j.features as any[]) {
    const until = Date.parse(p.event_end_datetime ?? p.expiration_datetime)
    if (p.status_en === 'ended' || Date.parse(p.expiration_datetime) < now || until < now) continue
    const k = p.alert_name_en, area = String(p.feature_name_en), o = m.get(k)
    if (o) { if (!o.areas.includes(area)) o.areas.push(area); o.until = Math.max(o.until, until / 1000) }
    else m.set(k, { name: k[0].toUpperCase() + k.slice(1), type: p.alert_type, colour: p.risk_colour_en, text: String(p.alert_text_en ?? '').trim(), areas: [area], until: until / 1000, issued: Date.parse(p.publication_datetime) / 1000 })
  }
  const rank: Record<string, number> = { warning: 0, watch: 1, advisory: 2, statement: 3 }
  return [...m.values()].sort((a, b) => (rank[a.type] ?? 4) - (rank[b.type] ?? 4))
}
const loadAlerts = () => layered('alerts', { id: 'eccc-alerts', get: () => fetchJson('eccc-alerts', `${API}/weather-alerts/items?f=json&bbox=-80.1,43.1,-79.15,43.95&limit=100&skipGeometry=true`) }, 6 * 3600).then((j) => emit({ alerts: parseAlerts(j) }), () => emit({ alerts: null }))
const loadAir = () => fetchJson('eccc-aqhi', `${API}/aqhi-observations-realtime/items?f=json&bbox=-80.1,43.1,-79.1,43.95&limit=60&sortby=-observation_datetime&skipGeometry=true`).then((j) => {
  const aqhi: Record<string, number> = {}
  for (const { properties: p } of j.features) if (typeof p.aqhi === 'number' && Date.now() - Date.parse(p.observation_datetime) < 4 * 3600e3) aqhi[p.location_name_en] ??= p.aqhi
  emit({ aqhi })
}, () => {})
export const reloadOfficial = () => Promise.all([loadObs(), loadAlerts(), loadAir()])

/** Thirty days of readings for one airport, about 900 rows. Loaded only by the analytics page. */
const months = new Map<string, Promise<Obs[]>>()
export function month(s: string) {
  if (!months.has(s)) {
    const p = fetchJson('eccc-obs', `${API}/swob-realtime/items?f=json&icao_stn_id-value=${s}&limit=2000&sortby=-date_tm-value&skipGeometry=true&properties=date_tm-value,air_temp,vis,avg_vis_pst10mts,avg_wnd_dir_10m_pst2mts,avg_wnd_spd_10m_pst2mts,max_wnd_gst_spd_10m_pst10mts,cld_amt_code_1,cld_bas_hgt_1,cld_amt_code_2,cld_bas_hgt_2,cld_amt_code_3,cld_bas_hgt_3`, { timeout: 30000 }).then(rows)
    p.catch(() => months.delete(s)); months.set(s, p)
  }
  return months.get(s)!
}

let started = false
export const useOfficial = () => useSyncExternalStore((f) => {
  subs.add(f)
  if (!started) {
    started = true; reloadOfficial(); onDrill(reloadOfficial)
    const every = (ms: number, g: () => unknown) => setInterval(() => { if (!document.hidden) g() }, ms)
    every(180_000, loadObs); every(300_000, loadAlerts); every(900_000, loadAir)
    addEventListener('online', reloadOfficial)
    let away = 0
    document.addEventListener('visibilitychange', () => { if (document.hidden) away = Date.now(); else if (Date.now() - away > 180_000) { loadObs(); loadAlerts() } })
  }
  return () => { subs.delete(f) }
}, () => state)
export const latest = (o: Official, s: string) => o.obs[s]?.at(-1)
