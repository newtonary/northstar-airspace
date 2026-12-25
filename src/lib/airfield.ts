/** Airport geometry and mechanics, computed from runway coordinates and textbook relations. SI units unless a name says otherwise. */
import { isa } from './aero'
import { angDiff, bearing, D2R, FT_M, G0, NM_M } from './geo'

export interface Strip { ids: [string, string]; a: [number, number] | null; b: [number, number] | null; ft: number; w: number; s: string; d: [number, number] }

export const stripHdg = (r: Strip) => (r.a && r.b ? bearing(r.a[0], r.a[1], r.b[0], r.b[1]) : null)
const flat = (r: Strip, lat0: number) => [r.a!, r.b!].map(([la, lo]) => [lo * 111_320 * Math.cos(lat0 * D2R), la * 110_950] as const)

export type Mode = 'independent' | 'dependent' | 'segregated' | 'single'
/** The most that ICAO's spacing for parallel runways allows, before radar, terrain and local rules. */
export const modeFor = (m: number): Mode => (m >= 1035 ? 'independent' : m >= 915 ? 'dependent' : m >= 760 ? 'segregated' : 'single')
export const MODE_TEXT: Record<Mode, string> = {
  independent: 'Independent parallel approaches', dependent: 'Dependent approaches, staggered', segregated: 'One for landing, one for take-off', single: 'Share one stream in cloud',
}

export interface Pair { a: Strip; b: Strip; sep: number; mode: Mode }
/** Every pair of parallel runways with the distance between their centrelines, widest first. */
export function parallels(rs: Strip[]): Pair[] {
  const s = rs.filter((r) => r.a && r.b), out: Pair[] = []
  for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) {
    if (Math.abs(((angDiff(stripHdg(s[i])!, stripHdg(s[j])!) + 270) % 180) - 90) > 3) continue
    const [p, q] = flat(s[i], s[i].a![0]), [u, v] = flat(s[j], s[i].a![0])
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]), mx = (u[0] + v[0]) / 2, my = (u[1] + v[1]) / 2
    const sep = Math.abs((q[0] - p[0]) * (my - p[1]) - (q[1] - p[1]) * (mx - p[0])) / L
    out.push({ a: s[i], b: s[j], sep, mode: modeFor(sep) })
  }
  return out.sort((x, y) => y.sep - x.sep)
}

/** Runways whose pavements cross each other. */
export function crossings(rs: Strip[]): [Strip, Strip][] {
  const s = rs.filter((r) => r.a && r.b), out: [Strip, Strip][] = []
  const side = (p: readonly number[], q: readonly number[], r: readonly number[]) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]))
  for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) {
    const [p, q] = flat(s[i], s[i].a![0]), [u, v] = flat(s[j], s[i].a![0])
    if (side(p, q, u) * side(p, q, v) < 0 && side(u, v, p) * side(u, v, q) < 0) out.push([s[i], s[j]])
  }
  return out
}

/** Wind along and across a runway end, kt. Positive head is a headwind, positive cross comes from the right. */
export const windOn = (hdg: number, from: number, kt: number) => ({ head: kt * Math.cos((from - hdg) * D2R), cross: kt * Math.sin((from - hdg) * D2R) })

/** Altitude in the standard atmosphere (ft) with the same density as air at this elevation, temperature and sea-level pressure (hPa). */
export function densityAltitude(elevFt: number, tempC: number, qnh = 1013.25) {
  const p = isa(elevFt * FT_M).p * (qnh / 1013.25), rho = p / (287.05287 * (tempC + 273.15))
  return ((288.15 / 0.0065) * (1 - (rho / 1.225) ** (1 / 4.25588))) / FT_M
}
/** Take-off run relative to sea level on a standard day: true speed squared grows as 1/ρ, and thrust falls roughly with ρ. */
export const takeoffFactor = (densAltFt: number) => (1.225 / isa(densAltFt * FT_M).rho) ** 2

/** Height above the threshold (ft) at a distance (nm) on a glide path that crosses it at 50 ft. */
export const pathHeight = (nm: number, deg: number) => 50 + (nm * NM_M * Math.tan(deg * D2R)) / FT_M
/** Sink rate (ft/min) that holds a glide path at a ground speed (kt). */
export const sinkRate = (gs: number, deg: number) => ((gs * NM_M) / 60 / FT_M) * Math.tan(deg * D2R)

/** Steady flow of jet fuel in a pipe. Friction factor from Swamee and Jain, valid for turbulent flow. */
export function pipe(flow: number, d: number, length: number, { rho = 804, nu = 1.6e-6, rough = 4.5e-5 } = {}) {
  const v = flow / ((Math.PI * d * d) / 4), re = (v * d) / nu
  const f = re < 2300 ? 64 / re : 0.25 / Math.log10(rough / d / 3.7 + 5.74 / re ** 0.9) ** 2
  return { v, re, f, dp: ((f * length) / d) * 0.5 * rho * v * v }
}
/** Joukowsky pressure rise (Pa) when a valve stops a column of fuel at once. */
export const surge = (v: number, rho = 804, c = 1100) => rho * c * v

/** Distance (m) to stop from a speed (kt) at a constant deceleration (g). */
export const stopDistance = (kt: number, g: number) => ((kt * 1852) / 3600) ** 2 / (2 * g * G0)

/** Landings an hour on one runway: the larger of the time for spacing on final and the time on the runway, plus a buffer. */
export function landingRate(spacingNm: number, gsKt: number, occupancy: number, buffer = 10) {
  const gap = (spacingNm / gsKt) * 3600
  return { gap, rate: 3600 / (Math.max(gap, occupancy) + buffer) }
}
