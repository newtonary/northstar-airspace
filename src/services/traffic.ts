import { copy, drilled, fetchJson, onDrill, report, wakeAll } from './health'
import { useSyncExternalStore } from 'react'
import { angDiff, bearing, clamp, distNm, lerp, lerpAngle, project } from '@/lib/geo'
import { unpack, type PackedFlight } from '@/lib/codec'
import type { Flight, Pt } from '@/lib/flight'
import { AIRPORTS, type Icao } from '@/data/airports'
import { getSettings } from '@/lib/settings'
import { asset } from '@/lib/format'
import { record } from './recorder'
import { DAYS } from '@/data/days'
import { EMERGENCY, isCargo, isMilitary, look, type Klass } from '@/data/fleet'
import type { Shape } from '@/lib/planform'
import { unpackHour, type WorldTrack } from '@/lib/worldcodec'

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
  /** `ap` is set near the GTHA airports only. Elsewhere the kind says climbing, descending or level. */
  flow: { kind: 'arrival' | 'departure' | 'overflight' | 'ground'; ap?: Icao }
  shape: Shape
  klass: Klass
  cargo: boolean
  mil: boolean
  alert: boolean
  owner?: string
  year?: string
  /** Where it came from: the feed around the map centre, the slower worldwide feed, a saved copy of it, or a recording. */
  from: 'near' | 'world' | 'copy' | 'day' | 'archive'
}
export const identify = (hex: string, cs: string, type: string, category = '', squawk = '', flag = false) => ({ ...look(type, category), cargo: isCargo(cs, type), mil: isMilitary(hex, type, flag), alert: EMERGENCY.has(squawk) })

export interface TrafficState {
  mode: 'live' | 'recorded'
  status: 'connecting' | 'ok' | 'down'
  /** Aircraft in and around the GTHA. */
  aircraft: Aircraft[]
  /** Every aircraft known, worldwide. */
  fleet: Aircraft[]
  /** The worldwide feed or recording. */
  world: { status: 'off' | 'connecting' | 'ok' | 'down'; updated: number; message: string }
  /** Display time, unix seconds. In recorded mode this is the replay clock. */
  t: number
  updated: number
  provider: string
  /** Set while live positions come from the copy on GitHub: the time they were true. */
  copyOf: number
  message: string
  speed: number
  playing: boolean
  day: string
}

export const RADIUS_NM = 50
const HOME = { lat: 43.55, lon: -79.65 }
const POLL_MS = 30_000
const TRAIL_S = 900
/** Days with a worldwide recording. */
export const WORLD_DAYS = ['2026-12-22']
/** How long an aircraft may go unreported before it is dropped, and how far it is moved along its last track. The worldwide feed comes every three minutes. */
const LIFE = { near: 105, world: 780, copy: 3600, day: 90, archive: 900 }
const AHEAD = { near: 40, world: 300, copy: 0, day: 25, archive: 0 }
export const isHome = (lat: number, lon: number) => Math.abs(lat - HOME.lat) < 1.1 && Math.abs(lon - HOME.lon) < 1.5

/** Rough intent from altitude, vertical rate and motion toward or away from each airport. An inference, not a flight plan. */
export function inferFlow(p: Pt): Aircraft['flow'] {
  if (p.ground) return { kind: 'ground', ap: nearest(p, 3) }
  if (p.alt > 16000) return { kind: 'overflight' }
  if (!isHome(p.lat, p.lon)) return { kind: p.vr > 350 ? 'departure' : p.vr < -350 ? 'arrival' : 'overflight' }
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

/** adsb.lol serves the readsb "v2" JSON shape. */
export function parseV2(j: any, from: 'near' | 'world' | 'copy' = 'near'): { now: number; list: Aircraft[] } {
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
    const hex = String(a.hex), cs = String(a.flight ?? '').trim()
    return [{ ...p, ...identify(hex, cs, a.t ?? '', a.category, a.squawk, !!((a.dbFlags ?? 0) & 1)), alert: EMERGENCY.has(a.squawk) || (!!a.emergency && a.emergency !== 'none'), from, owner: a.ownOp, year: a.year, hex, cs, reg: a.r ?? '', type: a.t ?? '', desc: a.desc, squawk: a.squawk,
      tas: num(a.tas), mach: num(a.mach), wd: num(a.wd), ws: num(a.ws), oat: num(a.oat), category: a.category, source: a.type, trail: [], flow: inferFlow(p) }]
  })
  return { now, list }
}

const relay = () => (getSettings().relay || import.meta.env.VITE_RELAY_URL || '').replace(/\/$/, '')

const blank = { status: 'off' as const, updated: 0, message: '' }
let state: TrafficState = {
  mode: 'live', status: 'connecting', aircraft: [], fleet: [], world: blank, t: Date.now() / 1000, updated: 0, provider: '', copyOf: 0, message: 'Connecting to the live feed', speed: 1, playing: true, day: DAYS[0],
}
const subs = new Set<() => void>()
const emit = (p: Partial<TrafficState>) => { state = { ...state, ...p, ...(p.fleet && { aircraft: p.fleet.filter((a) => isHome(a.lat, a.lon)) }) }; subs.forEach((f) => f()) }

const hist = new Map<string, Aircraft>()
let timer: ReturnType<typeof setTimeout> | undefined
let worldTimer: ReturnType<typeof setTimeout> | undefined
let misses = 0
let chosen = false
/** Where the map is looking. The detailed feed covers 50 nm around the GTHA, or 150 nm around any other place once zoomed in. */
let focus: { lat: number; lon: number; near: boolean } | null = null
export function setFocus(f: { lat: number; lon: number; zoom: number } | null) {
  const was = path()
  focus = f && { lat: f.lat, lon: ((f.lon + 540) % 360) - 180, near: f.zoom >= 5.6 }
  if (state.mode === 'live' && path() !== was) { clearTimeout(timer); timer = setTimeout(poll, 1200) }
}
/** The relay takes whole degrees, so that people looking at the same place share one request. */
const path = () => !focus || isHome(focus.lat, focus.lon) ? '/aircraft' : focus.near ? `/aircraft?lat=${2 * Math.round(focus.lat / 2)}&lon=${2 * Math.round(focus.lon / 2)}` : ''

async function poll() {
  clearTimeout(timer)
  if (state.mode !== 'live') return
  if (document.hidden) { timer = setTimeout(poll, 2000); return }
  const p = path()
  if (!p) { timer = setTimeout(poll, 4000); return }
  if (relay()) try {
    const { now, list } = parseV2(await fetchJson('relay-aircraft', relay() + p, { timeout: 12000, retry: false }))
    if (state.mode !== 'live') return
    misses = 0
    ingest(now, list)
    emit({ status: 'ok', provider: 'adsb.lol', copyOf: 0, updated: now, t: now, message: 'Live from adsb.lol' })
    timer = setTimeout(poll, p === '/aircraft' ? POLL_MS : 30000)
    return
  } catch { /* handled below */ }
  misses++
  if (state.mode !== 'live') return
  // Old positions must not linger as if they were current.
  prune(Date.now() / 1000)
  // Nothing answered: use the copy that a scheduled job saves on GitHub, if it is recent.
  if (state.world.status !== 'connecting' && state.world.status !== 'ok' && await useCopy()) { timer = setTimeout(poll, 60000); return }
  if (state.mode !== 'live') return
  // Failing that, show real recorded traffic instead, clearly labelled, and keep the map useful.
  if (!hist.size && !chosen && state.world.status !== 'connecting') {
    startRecorded(DAYS[0], relay() ? 'The live feed did not answer, so this is recorded traffic.' : 'The live feed is not connected, so this is recorded traffic.')
    return
  }
  if (!relay()) { emit({ status: 'down', message: 'Live aircraft are not connected yet. They need the relay described under Settings.' }); return }
  if (state.world.status === 'ok') emit({ status: 'ok', provider: 'adsb.lol', message: 'Live from adsb.lol, worldwide feed only' })
  else emit({ status: 'down', message: 'The live feed is not answering. Trying again' })
  timer = setTimeout(poll, state.world.status === 'connecting' ? 4000 : Math.min(60000, POLL_MS * 2 ** Math.min(misses, 4)))
}

let copied = 0
/** Aircraft from the saved copy stay where they were reported, because minutes-old speeds cannot be trusted to move them. */
async function useCopy() {
  if (Date.now() - copied < 240_000 && state.copyOf) return true
  try {
    const j = await copy('fleet-snap', 'fleet')
    if (Date.now() / 1000 - j.now > LIFE.copy) throw new Error('the copy is too old')
    if (state.mode !== 'live' || state.world.status === 'ok') return false
    ingest(j.now, fromCopy(j))
    copied = Date.now()
    emit({ status: 'ok', provider: 'adsb.lol, saved copy', copyOf: j.now, updated: j.now, t: Date.now() / 1000, message: 'The live feed is not answering. Showing the last saved copy of the world' })
    return true
  } catch { if (state.copyOf) emit({ copyOf: 0 }); return false }
}
/** Rows written by scripts/snapshot.mjs. */
export const fromCopy = (j: { now: number; ac: any[][] }) => parseV2({ now: j.now, ac: j.ac.map(([hex, flight, r, t, lat, lon, alt, gs, track, baro_rate, mil, squawk, category, at]) => ({ hex, flight, r, t, lat, lon, alt_baro: alt === -1 ? 'ground' : alt, gs, track, baro_rate, dbFlags: mil, squawk: squawk || undefined, category, seen_pos: j.now - at })) }, 'copy').list

const WORLD = [['/world', 300], ['/world/other', 900], ['/mil', 900]] as const
const due: Record<string, number> = {}
/** Every aircraft in the world, in three large and slow requests. Between them aircraft are moved along their last track. */
async function pollWorld() {
  clearTimeout(worldTimer)
  if (state.mode !== 'live' || !relay()) return
  if (!document.hidden) for (const [p, every] of WORLD) {
    if ((due[p] ?? 0) > Date.now()) continue
    try {
      const { now, list } = parseV2(await fetchJson('relay-world', relay() + p, { timeout: 40000, retry: false }), 'world')
      if (state.mode !== 'live') return
      due[p] = Date.now() + every * 1000
      ingest(now, list)
      if (state.copyOf) emit({ copyOf: 0, status: 'connecting' })
      emit({ world: { status: 'ok', updated: p === '/world' ? now : state.world.updated || now, message: '' }, ...(state.status !== 'ok' && { status: 'ok', provider: 'adsb.lol', updated: now, t: Date.now() / 1000, message: 'Live from adsb.lol' }) })
    } catch (e) {
      due[p] = Date.now() + 60000
      if (state.mode === 'live' && p === '/world') emit({ world: { status: !drilled('relay-world') && state.world.updated > Date.now() / 1000 - LIFE.world ? 'ok' : 'down', updated: state.world.updated, message: e instanceof Error ? e.message : '' } })
      if (p === '/world') break
    }
  }
  worldTimer = setTimeout(pollWorld, 5000)
}

function ingest(now: number, list: Aircraft[]) {
  for (const a of list) {
    const old = hist.get(a.hex)
    if (old && old.t > a.t + 1) continue
    const last = old?.trail.at(-1)
    a.trail = old ? old.trail.filter((p) => p.t > now - TRAIL_S) : []
    if (!last || a.t - last.t > 1) a.trail.push({ t: a.t, lat: a.lat, lon: a.lon, alt: a.alt, msl: a.msl, ground: a.ground, gs: a.gs, trk: a.trk, vr: a.vr, ias: a.ias, roll: a.roll })
    a.cs ||= old?.cs ?? ''
    if (old?.from === 'near' && a.from === 'world' && now - old.t < 60) a.from = 'near'
    hist.set(a.hex, a)
  }
  prune(Date.now() / 1000)
  record(state.aircraft)
}
function prune(now: number) {
  for (const [k, a] of hist) if (now - a.t > LIFE[a.from]) hist.delete(k)
  emit({ fleet: [...hist.values()] })
}

/* ---------- Recorded traffic ---------- */
const hours = new Map<string, Promise<Flight[]>>()
let loaded: Flight[] = []
let loadedKey = ''
let day0 = 0

export function loadHour(day: string, h: number) {
  const k = `${day}/h${String(h).padStart(2, '0')}`
  if (drilled('archive')) return Promise.reject(new Error('switched off for a drill'))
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
  clearTimeout(timer); clearTimeout(worldTimer)
  hist.clear()
  day0 = Date.parse(day + 'T00:00:00Z') / 1000
  const sod = at ?? 19.5 * 3600 // mid-afternoon in Toronto, when the airports are busy
  anchor = { real: Date.now() / 1000, sim: day0 + sod }
  loadedKey = ''; loaded = []; globe = []; globeKey = ''
  emit({ mode: 'recorded', status: 'connecting', copyOf: 0, day, message, provider: 'adsb.lol archive', t: day0 + sod, fleet: [], world: WORLD_DAYS.includes(day) ? { ...blank, status: 'connecting' } : blank })
  tick()
}

export function startLive() {
  wakeAll()
  chosen = true; misses = 0; copied = 0
  clearTimeout(timer)
  hist.clear(); globe = []; globeKey = ''
  for (const k of Object.keys(due)) delete due[k]
  emit({ mode: 'live', status: 'connecting', copyOf: 0, fleet: [], world: { ...blank, status: relay() ? 'connecting' : 'off' }, message: 'Connecting to the live feed', t: Date.now() / 1000 })
  poll(); pollWorld()
}

export function setPlayback(p: { speed?: number; playing?: boolean; at?: number }) {
  const t = p.at === undefined ? simNow() : day0 + p.at
  anchor = { real: Date.now() / 1000, sim: t }
  emit({ ...(p.speed && { speed: p.speed }), ...(p.playing !== undefined && { playing: p.playing }), t })
  if (state.mode === 'recorded') tick()
}
export const secondOfDay = () => simNow() - day0

/* ---------- Worldwide recording ---------- */
const wrapLon = (d: number) => (d > 180 ? d - 360 : d < -180 ? d + 360 : d)
/** One recorded path. Its fields are moved along in place, because there can be ten thousand of them. */
class Replay implements Aircraft {
  hex; cs; reg; type; category; shape; klass; cargo; mil; alert = false; squawk: string | undefined = undefined
  from = 'archive' as const
  t = 0; lat = 0; lon = 0; alt = 0; gs = 0; trk = 0; vr = 0
  flow: Aircraft['flow'] = { kind: 'overflight' }
  next: Pt | undefined
  private i = -1
  constructor(private k: WorldTrack) {
    this.hex = k.hex; this.cs = k.cs; this.reg = k.reg; this.type = k.type; this.category = k.cat
    const d = identify(k.hex, k.cs, k.type, k.cat, '', k.mil)
    this.shape = d.shape; this.klass = d.klass; this.cargo = d.cargo; this.mil = d.mil
  }
  /** False when the path does not cover this moment. */
  seek(time: number) {
    const { t, lat, lon, alt } = this.k, n = t.length
    if (time < t[0] || time >= t[n - 1]) return false
    let i = this.i
    if (i < 0 || time < t[i]) i = 0
    while (t[i + 1] <= time) i++
    if (i !== this.i) {
      this.i = i
      const dt = Math.max(1, t[i + 1] - t[i])
      this.t = t[i]; this.lat = lat[i]; this.lon = lon[i]; this.alt = alt[i]
      this.gs = (distNm(lat[i], lon[i], lat[i + 1], lon[i + 1]) / dt) * 3600; this.trk = bearing(lat[i], lon[i], lat[i + 1], lon[i + 1]); this.vr = ((alt[i + 1] - alt[i]) / dt) * 60
      this.next = { t: t[i + 1], lat: lat[i + 1], lon: lon[i + 1], alt: alt[i + 1], gs: this.gs, trk: this.trk, vr: this.vr }
      this.flow = inferFlow(this)
    }
    return true
  }
  get trail(): Pt[] {
    const { t, lat, lon, alt } = this.k, out: Pt[] = []
    for (let i = this.i; i >= 0; i--) { out.push({ t: t[i], lat: lat[i], lon: lon[i], alt: alt[i], gs: this.gs, trk: this.trk, vr: 0 }); if (this.t - t[i] > TRAIL_S) break }
    return out.reverse()
  }
  /** The whole path in this hour, for the details panel. */
  get path(): Pt[] { const { t, lat, lon, alt } = this.k; return Array.from(t, (x, i) => ({ t: x, lat: lat[i], lon: lon[i], alt: alt[i], gs: 0, trk: 0, vr: 0 })) }
}
let globe: Replay[] = [], globeKey = ''
export interface SquawkEvent { code: string; t0: number; t1: number; lat: number; lon: number; alt: number; cs: string; hex: string; type: string; reg: string; mil: boolean }
export interface WorldSummary { day: string; d0: number; aircraft: number; tracks: number; nm: number; hours: number; step: number; air: Record<string, number[]>; alt: number[]; types: [string, string, number][]; airlines: [string, number][]; cargo: [string, number][]; events: SquawkEvent[] }
const summaries = new Map<string, Promise<WorldSummary>>()
export function worldSummary(day = WORLD_DAYS[0]) {
  if (!summaries.has(day)) { const p = fetch(asset(`world/${day}/summary.json`)).then((r) => { if (!r.ok) throw new Error('missing'); return r.json() }); p.catch(() => summaries.delete(day)); summaries.set(day, p) }
  return summaries.get(day)!
}
let codes: SquawkEvent[] = []
const worldHours = new Map<string, Promise<Replay[]>>()
function loadWorld(day: string, h: number) {
  const k = `${day}/h${String(h).padStart(2, '0')}`
  if (drilled('archive')) return Promise.reject(new Error('switched off for a drill'))
  if (!worldHours.has(k)) {
    // Two hours are plenty to keep: each is about ten thousand paths.
    for (const old of [...worldHours.keys()].slice(0, -2)) worldHours.delete(old)
    const d0 = Date.parse(day + 'T00:00:00Z') / 1000
    const p = fetch(asset(`world/${k}.nsw`)).then(async (r) => {
      if (!r.ok) throw new Error('missing hour')
      const raw = await r.arrayBuffer(), b = new Uint8Array(raw)
      // Some servers undo the compression themselves.
      const buf = b[0] === 0x1f && b[1] === 0x8b ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : raw
      return unpackHour(buf, d0 + h * 3600).map((k) => new Replay(k))
    })
    p.catch(() => worldHours.delete(k))
    worldHours.set(k, p)
  }
  return worldHours.get(k)!
}

/** One recorded track in full detail, which takes the place of the coarse one during an emergency replay. */
let fine: (Flight & { alerts: { code: string; t0: number; t1: number }[] }) | null = null
export const setFine = (f: typeof fine) => { fine = f; if (state.mode === 'recorded') tick() }

async function tick() {
  clearTimeout(timer)
  if (state.mode !== 'recorded') return
  let t = simNow()
  if (t >= day0 + 86390) { anchor = { real: Date.now() / 1000, sim: day0 + 60 }; t = day0 + 60 }
  const h = Math.floor((t - day0) / 3600)
  const day = state.day, key = `${day}/${h}`
  if (key !== globeKey && WORLD_DAYS.includes(day)) {
    globeKey = key
    worldSummary(day).then((s) => { codes = s.events }, () => {})
    loadWorld(day, h).then((r) => { if (globeKey === key) { globe = r; emit({ world: { status: 'ok', updated: day0, message: '' } }); if (h < 23) loadWorld(day, h + 1).catch(() => {}) } }, () => emit({ world: { ...blank, status: 'down', message: 'The worldwide recording could not be loaded.' } }))
  }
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
    list.push({ ...a, ...identify(f.hex, f.cs, f.type), from: 'day', hex: f.hex, cs: f.cs, reg: f.reg, type: f.type, trail: p.slice(0, i).filter((q) => q.t > t - TRAIL_S), flow: inferFlow(a), next: p[i] } as Aircraft & { next?: Pt })
  }
  if (fine && t >= fine.pts[0].t && t <= fine.pts.at(-1)!.t) {
    const p = fine.pts, i = Math.max(1, p.findIndex((q) => q.t > t)), a = p[i - 1], c = fine.alerts.find((x) => t >= x.t0 && t <= x.t1)
    list.push({ ...a, ...identify(fine.hex, fine.cs, fine.type), from: 'day', hex: fine.hex, cs: fine.cs, reg: fine.reg, type: fine.type, trail: p.slice(0, i), flow: inferFlow(a), next: p[i], fine: true, alert: !!c, squawk: c?.code } as Aircraft & { next?: Pt })
  }
  // The GTHA recording is finer, so it wins where both have the same aircraft.
  if (globe.length) { const near = new Set(list.map((a) => a.hex)); for (const g of globe) if (g.seek(t) && !near.has(g.hex)) list.push(g) }
  // Emergency codes seen that day are marked while they lasted.
  const sod = t - day0
  for (const a of list) if (a.from === 'archive') { a.alert = false; a.squawk = undefined }
  if (WORLD_DAYS.includes(day)) for (const e of codes) if (sod >= e.t0 - 30 && sod <= e.t1 + 60) { const a = list.find((x) => x.hex === e.hex); if (a) { a.alert = true; a.squawk = e.code } }
  emit({ fleet: list, status: 'ok', t, updated: t })
  timer = setTimeout(tick, state.speed > 5 ? 400 : 1000)
}

/**
 * Drawing position. Live: advanced from the last report along its track for a limited time.
 * Recorded: interpolated between the reports before and after.
 */
export function positionAt(a: Aircraft, t: number, smooth: boolean) {
  const dt = t - a.t
  const next = (a as { next?: Pt }).next
  if (a.from === 'archive' && next) {
    const k = clamp(dt / (next.t - a.t), 0, 1)
    return { lat: lerp(a.lat, next.lat, k), lon: a.lon + wrapLon(next.lon - a.lon) * k, trk: a.trk, alt: lerp(a.alt, next.alt, k), projected: true }
  }
  if (dt <= 0.5 || (!smooth && a.from !== 'world')) return { lat: a.lat, lon: a.lon, trk: a.trk, alt: a.alt, projected: false }
  if (next && (next.t - a.t < 120 || 'fine' in a)) {
    const k = Math.min(1, dt / (next.t - a.t))
    return { lat: lerp(a.lat, next.lat, k), lon: lerp(a.lon, next.lon, k), trk: lerpAngle(a.trk, next.trk, k), alt: lerp(a.alt, next.alt, k), projected: true }
  }
  if (a.ground || a.gs < 20) return { lat: a.lat, lon: a.lon, trk: a.trk, alt: a.alt, projected: false }
  const s = Math.min(dt, AHEAD[a.from])
  const [lat, lon] = project(a.lat, a.lon, a.trk, (a.gs * s) / 3600)
  return { lat, lon, trk: a.trk, alt: Math.max(0, a.alt + (a.vr / 60) * Math.min(s, 40)), projected: true }
}

let started = false
function subscribe(f: () => void) {
  subs.add(f)
  if (!started) { started = true; onDrill(() => { startLive(); chosen = false }); if (relay()) state = { ...state, world: { ...blank, status: 'connecting' } }; poll(); worldTimer = setTimeout(pollWorld, 1500) }
  return () => { subs.delete(f) }
}
export const useTraffic = () => useSyncExternalStore(subscribe, () => state)
export const getTraffic = () => state
export function reconnect() { wakeAll(); if (state.mode === 'live') { poll(); pollWorld() } else startLive() }
