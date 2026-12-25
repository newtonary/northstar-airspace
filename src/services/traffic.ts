import { fetchJson, report, wakeAll } from './health'
import { useSyncExternalStore } from 'react'
import { angDiff, bearing, distNm, lerp, lerpAngle, project } from '@/lib/geo'
import { unpack, type PackedFlight } from '@/lib/codec'
import type { Flight, Pt } from '@/lib/flight'
import { AIRPORTS, type Icao } from '@/data/airports'
import { getSettings } from '@/lib/settings'
import { asset } from '@/lib/format'
import { record } from './recorder'
import { DAYS } from '@/data/days'

export interface Aircraft extends Pt {
  hex: string
  cs: string
  reg: string
  type: string
  desc?: string
  squawk?: string
  tas?: number
  mach?: number
  wd?: number
  ws?: number
  oat?: number
  category?: string
  source?: string
  /** Reported positions, oldest first. */
  trail: Pt[]
  flow: { kind: 'arrival' | 'departure' | 'overflight' | 'ground'; ap?: Icao }
}

export interface TrafficState {
  mode: 'live' | 'recorded'
  status: 'connecting' | 'ok' | 'down'
  aircraft: Aircraft[]
  /** Display time, unix seconds. In recorded mode this is the replay clock. */
  t: number
  updated: number
  provider: string
  message: string
  speed: number
  playing: boolean
  day: string
}

export const RADIUS_NM = 50
const POLL_MS = 8000
const TRAIL_S = 900

/** Rough intent from altitude, vertical rate and motion toward or away from each airport. An inference, not a flight plan. */
export function inferFlow(p: Pt): Aircraft['flow'] {
  if (p.ground) return { kind: 'ground', ap: nearest(p, 3) }
  if (p.alt > 16000) return { kind: 'overflight' }
  let best: { ap: Icao; kind: 'arrival' | 'departure'; s: number } | null = null
  for (const a of AIRPORTS) {
    const d = distNm(p.lat, p.lon, a.lat, a.lon)
    if (d > 45) continue
    const h = p.alt - a.elev
    const toward = Math.abs(angDiff(bearing(p.lat, p.lon, a.lat, a.lon), p.trk))
    const slope = h / Math.max(d, 1)
    const reach = a.icao === 'CYYZ' ? 1 : 1.7 // busier field first when geometry is ambiguous
    if (p.vr < 200 && (toward < 100 || d < 12) && slope < 900 && h < 13000 && h > -400) {
      const s = d * reach + toward / 12
      if (!best || s < best.s) best = { ap: a.icao, kind: 'arrival', s }
    } else if (p.vr > 400 && slope > 120 && (toward > 80 || d < 5)) {
      const s = d * reach
      if (!best || s < best.s) best = { ap: a.icao, kind: 'departure', s }
    }
  }
  return best ? { kind: best.kind, ap: best.ap } : { kind: 'overflight' }
}
const nearest = (p: Pt, max: number) => AIRPORTS.find((a) => distNm(p.lat, p.lon, a.lat, a.lon) < max)?.icao

/** adsb.lol and adsb.fi both serve the readsb "v2" JSON shape. */
export function parseV2(j: any): { now: number; list: Aircraft[] } {
  const now = (j.now ?? Date.now()) / (j.now > 1e11 || !j.now ? 1000 : 1)
  const num = (v: unknown) => (typeof v === 'number' ? v : undefined)
  const list = (j.ac ?? j.aircraft ?? []).flatMap((a: any): Aircraft[] => {
    if (typeof a.lat !== 'number' || typeof a.lon !== 'number') return []
    const ground = a.alt_baro === 'ground'
    const geom = num(a.alt_geom)
    const p: Pt = {
      t: now - (a.seen_pos ?? a.seen ?? 0), lat: a.lat, lon: a.lon, ground: ground || undefined,
      alt: ground ? 0 : num(a.alt_baro) ?? geom ?? 0, msl: geom === undefined || ground ? undefined : geom + 118,
      gs: num(a.gs) ?? 0, trk: num(a.track) ?? num(a.true_heading) ?? 0, vr: num(a.baro_rate) ?? num(a.geom_rate) ?? 0, ias: num(a.ias), roll: num(a.roll),
    }
    return [{ ...p, hex: String(a.hex), cs: String(a.flight ?? '').trim(), reg: a.r ?? '', type: a.t ?? '', desc: a.desc, squawk: a.squawk,
      tas: num(a.tas), mach: num(a.mach), wd: num(a.wd), ws: num(a.ws), oat: num(a.oat), category: a.category, source: a.type, trail: [], flow: inferFlow(p) }]
  })
  return { now, list }
}

const relay = () => (getSettings().relay || import.meta.env.VITE_RELAY_URL || '').replace(/\/$/, '')

const feeds = () => {
  const r = relay()
  return [
    ...(r ? [{ id: 'relay-aircraft' as const, name: 'adsb.lol', url: `${r}/aircraft` }] : []),
  ]
}

let state: TrafficState = {
  mode: 'live', status: 'connecting', aircraft: [], t: Date.now() / 1000, updated: 0, provider: '', message: 'Connecting to the live feed', speed: 1, playing: true, day: DAYS[0],
}
const subs = new Set<() => void>()
const emit = (p: Partial<TrafficState>) => { state = { ...state, ...p }; subs.forEach((f) => f()) }

const hist = new Map<string, Aircraft>()
let timer: ReturnType<typeof setTimeout> | undefined
let good: string | null = null
let misses = 0
let chosen = false

async function poll() {
  clearTimeout(timer)
  if (state.mode !== 'live') return
  if (document.hidden) { timer = setTimeout(poll, 2000); return }
  const list = feeds()
  if (good) list.sort((a, b) => +(b.name === good) - +(a.name === good))
  for (const f of list) {
    try {
      const j = await fetchJson(f.id, f.url, { timeout: 7000, retry: false })
      const { now, list: ac } = parseV2(j)
      if (state.mode !== 'live') return
      ingest(now, ac)
      good = f.name; misses = 0
      const provider = typeof j.source === 'string' ? j.source : f.name
      emit({ status: 'ok', provider, updated: now, t: now, message: `Live from ${provider}` })
      timer = setTimeout(poll, POLL_MS)
      return
    } catch { /* try the next feed */ }
  }
  misses++
  if (state.mode !== 'live') return
  // Old positions must not linger as if they were current.
  prune(Date.now() / 1000)
  // Nothing answered: show real recorded traffic instead, clearly labelled, and keep the map useful.
  if (!hist.size && !chosen) {
    startRecorded(DAYS[0], relay() ? 'The live feed did not answer, so this is recorded traffic.' : 'The live feed is not connected, so this is recorded traffic.')
    return
  }
  if (!relay()) { emit({ status: 'down', message: 'Live aircraft are not connected yet. They need the relay described under Settings.' }); return }
  emit({ status: 'down', message: 'The live feed is not answering. Trying again' })
  timer = setTimeout(poll, Math.min(60000, POLL_MS * 2 ** Math.min(misses, 4)))
}

function ingest(now: number, list: Aircraft[]) {
  for (const a of list) {
    const old = hist.get(a.hex)
    const last = old?.trail.at(-1)
    const pt: Pt = { t: a.t, lat: a.lat, lon: a.lon, alt: a.alt, msl: a.msl, ground: a.ground, gs: a.gs, trk: a.trk, vr: a.vr, ias: a.ias, roll: a.roll }
    a.trail = old ? old.trail.filter((p) => p.t > now - TRAIL_S) : []
    if (!last || a.t - last.t > 1) a.trail.push(pt)
    a.cs ||= old?.cs ?? ''
    hist.set(a.hex, a)
  }
  record(prune(now))
}
function prune(now: number) {
  for (const [k, a] of hist) if (now - a.t > 75) hist.delete(k)
  const all = [...hist.values()]
  emit({ aircraft: all })
  return all
}

/* ---------- Recorded traffic ---------- */
const hours = new Map<string, Promise<Flight[]>>()
let loaded: Flight[] = []
let loadedKey = ''
let day0 = 0

export function loadHour(day: string, h: number) {
  const k = `${day}/h${String(h).padStart(2, '0')}`
  if (!hours.has(k)) {
    const d0 = Date.parse(day + 'T00:00:00Z') / 1000
    const p = fetch(asset(`archive/${k}.json`)).then((r) => { if (!r.ok) throw new Error('missing hour'); return r.json() }).then((j: PackedFlight[]) => j.map((f) => unpack(f, d0)))
    p.then(() => report('archive', true), (e) => { report('archive', false, 0, String(e.message)); hours.delete(k) })
    hours.set(k, p)
  }
  return hours.get(k)!
}

let anchor = { real: 0, sim: 0 }
export const simNow = () => (state.mode === 'live' ? Date.now() / 1000 : state.playing ? anchor.sim + (Date.now() / 1000 - anchor.real) * state.speed : anchor.sim)

export function startRecorded(day = state.day, message = 'Recorded traffic', at?: number) {
  chosen = message === 'Recorded traffic'
  clearTimeout(timer)
  hist.clear()
  day0 = Date.parse(day + 'T00:00:00Z') / 1000
  const sod = at ?? 19.5 * 3600 // mid-afternoon in Toronto, when the airports are busy
  anchor = { real: Date.now() / 1000, sim: day0 + sod }
  loadedKey = ''; loaded = []
  emit({ mode: 'recorded', status: 'connecting', day, message, provider: 'adsb.lol archive', t: day0 + sod, aircraft: [] })
  tick()
}

export function startLive() {
  wakeAll()
  chosen = true; misses = 0
  clearTimeout(timer)
  hist.clear()
  emit({ mode: 'live', status: 'connecting', aircraft: [], message: 'Connecting to the live feed', t: Date.now() / 1000 })
  poll()
}

export function setPlayback(p: { speed?: number; playing?: boolean; at?: number }) {
  const t = p.at === undefined ? simNow() : day0 + p.at
  anchor = { real: Date.now() / 1000, sim: t }
  emit({ ...(p.speed && { speed: p.speed }), ...(p.playing !== undefined && { playing: p.playing }), t })
  if (state.mode === 'recorded') tick()
}
export const secondOfDay = () => simNow() - day0

async function tick() {
  clearTimeout(timer)
  if (state.mode !== 'recorded') return
  let t = simNow()
  if (t >= day0 + 86390) { anchor = { real: Date.now() / 1000, sim: day0 + 60 }; t = day0 + 60 }
  const h = Math.floor((t - day0) / 3600)
  const key = `${state.day}/${h}`
  if (key !== loadedKey) {
    try {
      const f = await loadHour(state.day, h)
      loaded = f; loadedKey = key
      if (h < 23) loadHour(state.day, h + 1).catch(() => {})
    } catch {
      emit({ status: 'down', message: 'The recorded traffic file could not be loaded.' })
      timer = setTimeout(tick, 5000)
      return
    }
  }
  const list: Aircraft[] = []
  for (const f of loaded) {
    const p = f.pts
    if (t < p[0].t || t > p.at(-1)!.t + 5) continue
    let i = p.findIndex((q) => q.t > t)
    if (i < 0) i = p.length
    const a = p[Math.max(0, i - 1)]
    if (t - a.t > 90) continue
    list.push({ ...a, hex: f.hex, cs: f.cs, reg: f.reg, type: f.type, trail: p.slice(0, i).filter((q) => q.t > t - TRAIL_S), flow: inferFlow(a), next: p[i] } as Aircraft & { next?: Pt })
  }
  emit({ aircraft: list, status: 'ok', t, updated: t })
  timer = setTimeout(tick, state.speed > 5 ? 400 : 1000)
}

/**
 * Drawing position. Live: advanced from the last report along its track for at most 25 s.
 * Recorded: interpolated between the reports before and after.
 */
export function positionAt(a: Aircraft, t: number, smooth: boolean) {
  const dt = t - a.t
  const next = (a as { next?: Pt }).next
  if (!smooth || dt <= 0.5) return { lat: a.lat, lon: a.lon, trk: a.trk, projected: false }
  if (next && next.t - a.t < 120) {
    const k = Math.min(1, dt / (next.t - a.t))
    return { lat: lerp(a.lat, next.lat, k), lon: lerp(a.lon, next.lon, k), trk: lerpAngle(a.trk, next.trk, k), projected: true }
  }
  const s = Math.min(dt, 25)
  const [lat, lon] = project(a.lat, a.lon, a.trk, (a.gs * s) / 3600)
  return { lat, lon, trk: a.trk, projected: true }
}

let started = false
function subscribe(f: () => void) {
  subs.add(f)
  if (!started) { started = true; poll() }
  return () => { subs.delete(f) }
}
export const useTraffic = () => useSyncExternalStore(subscribe, () => state)
export const getTraffic = () => state
export function reconnect() { wakeAll(); if (state.mode === 'live') poll(); else startLive() }
