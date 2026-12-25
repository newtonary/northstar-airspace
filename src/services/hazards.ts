import { useSyncExternalStore } from 'react'
import { fetchJson, layered, onDrill } from './health'
import { getSettings } from '@/lib/settings'

export type HazardKind = 'storm' | 'turbulence' | 'icing' | 'ash' | 'cyclone' | 'other'
/** Chart colours, with red kept for ash because no aircraft may fly through it. */
export const HAZARDS: Record<HazardKind, { label: string; color: string; why: string }> = {
  storm: { label: 'Thunderstorms', color: '#cc7d2a', why: 'Hail, lightning and up- and downdraughts stronger than a wing should meet. Crews go around, usually by 20 nautical miles.' },
  turbulence: { label: 'Turbulence', color: '#b566d2', why: 'Severe turbulence can throw anyone who is not strapped in. Near jet streams it comes without a cloud to warn of it.' },
  icing: { label: 'Icing', color: '#3a93dc', why: 'Supercooled droplets freeze on contact. Ice adds weight, but the bigger harm is to the shape of the wing.' },
  ash: { label: 'Volcanic ash', color: '#ff6b66', why: 'Ash melts in the combustor and sets as glass on the turbine. In 1982 it stopped all four engines of a 747 over Java.' },
  cyclone: { label: 'Tropical cyclone', color: '#1fa088', why: 'The eyewall holds the worst wind and rain. Routes bend around the whole system.' },
  other: { label: 'Other', color: '#9db2cf', why: 'Dust, sand, radioactive cloud or anything else a met office judges dangerous.' },
}
export interface Hazard { id: string; kind: HazardKind; severe: boolean; what: string; fir: string; low: number; top: number; from: number; to: number; rings: [number, number][][]; move: string; raw: string }

const KIND: Record<string, HazardKind> = { TS: 'storm', TSGR: 'storm', CONVECTIVE: 'storm', CB: 'storm', TURB: 'turbulence', MTW: 'turbulence', ICE: 'icing', ICING: 'icing', VA: 'ash', TC: 'cyclone' }
/** Longitudes continue past 180 when a shape crosses the date line, so that it is drawn in one piece. */
function ring(c: any[]): [number, number][] {
  const out: [number, number][] = []
  for (const p of c) { let x = +p.lon; const last = out.at(-1); if (last) { while (x - last[0] > 180) x -= 360; while (x - last[0] < -180) x += 360 } if (Number.isFinite(x) && Number.isFinite(+p.lat)) out.push([x, +p.lat]) }
  if (out.length > 2) { const [a, b] = [out[0], out.at(-1)!]; if (a[0] !== b[0] || a[1] !== b[1]) out.push([a[0], a[1]]) }
  return out
}
export function readHazards(j: any, now = Date.now() / 1000): Hazard[] {
  const one = (x: any, us: boolean): Hazard[] => {
    if (!Array.isArray(x.coords) || !(x.validTimeTo > now) || x.validTimeFrom > now + 3600) return []
    const rings = (Array.isArray(x.coords[0]) ? x.coords : [x.coords]).map(ring).filter((r: unknown[]) => r.length > 3)
    if (!rings.length) return []
    const kind = KIND[x.hazard] ?? 'other', raw = String(x.rawSigmet ?? x.rawAirSigmet ?? '')
    if (us && x.airSigmetType !== 'SIGMET') return []
    const quiet = !x.spd || x.spd === '0' || x.dir === '-'
    return [{ id: `${x.icaoId}-${x.seriesId}-${x.validTimeFrom}-${x.hazard}`, kind, severe: us || /SEV|FRQ|SQL|ERUPTION|VA/.test(`${x.qualifier} ${x.hazard}`), what: x.hazard === 'MTW' ? 'Mountain waves' : HAZARDS[kind].label, fir: String(x.firName ?? 'United States').replace(/^[A-Z]{4} /, ''),
      low: (us ? x.altitudeLow1 : x.base) ?? 0, top: (us ? x.altitudeHi2 ?? x.altitudeHi1 : x.top) ?? NaN, from: x.validTimeFrom, to: x.validTimeTo, rings, move: us || quiet ? '' : `${x.dir} at ${x.spd} kt`, raw }]
  }
  return [...(j.isigmet ?? []).flatMap((x: any) => one(x, false)), ...(j.airsigmet ?? []).flatMap((x: any) => one(x, true))].filter((h, i, all) => all.findIndex((o) => o.id === h.id) === i)
}
/** Whether a point lies inside a hazard, by counting edge crossings. */
export const inside = (h: Hazard, lat: number, lon: number) => h.rings.some((r) => [0, 360, -360].some((o) => { let c = false; const x = lon + o; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > lat !== r[j][1] > lat && x < ((r[j][0] - r[i][0]) * (lat - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c }))

interface State { list: Hazard[] | null; updated: number; error: string | null; via: string }
let state: State = { list: null, updated: 0, error: null, via: '' }
const subs = new Set<() => void>()
const set = (s: State) => { state = s; subs.forEach((f) => f()) }
export async function loadHazards() {
  const r = (getSettings().relay || import.meta.env.VITE_RELAY_URL || '').replace(/\/$/, '')
  try {
    const j = await layered('sigmet', r ? { id: 'relay-sigmet', get: () => fetchJson('relay-sigmet', `${r}/sigmet`, { timeout: 15000 }) } : null, 4 * 3600)
    set({ list: readHazards(j), updated: j.fetched, error: null, via: j.via })
  } catch { set({ ...state, list: null, error: 'Hazard areas could not be reached.' }) }
}
let started = false
export const useHazards = () => useSyncExternalStore((f) => {
  subs.add(f)
  if (!started) { started = true; loadHazards(); onDrill(loadHazards); setInterval(() => { if (!document.hidden) loadHazards() }, 600_000) }
  return () => { subs.delete(f) }
}, () => state)
