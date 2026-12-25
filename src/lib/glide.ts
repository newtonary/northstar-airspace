import { typeOf } from '@/data/aircraft'
import { SIZE, type Shape } from './planform'
import type { Klass } from '@/data/fleet'
import type { Field } from '@/services/routes'
import { isa, RHO0 } from './aero'
import { typicalMass } from './fuel'
import { bearing, distNm, FT_M, G0, KT_MS, project } from './geo'

/** What a gliding aircraft needs: its best lift-to-drag ratio with the engines stopped, and the airspeed that gives it. */
export interface Glider { ld: number; eas: number; how: 'polar' | 'typical'; need: number; hard: boolean }
/** Stopped engines are dead weight in the airflow. Airliner accident reports put real glides near 15 to 1 to 17 to 1, below the clean polar. */
const WINDMILL = 0.86
const TYPICAL: Record<Klass, [ld: number, eas: number, need: number, hard: boolean]> = {
  airliner: [16, 215, 6000, true], regional: [14, 190, 5000, true], business: [14, 170, 4500, true], light: [9, 75, 2000, false], helicopter: [4, 75, 0, false], other: [10, 120, 4000, true], unknown: [10, 120, 4000, true],
}
export function gliderOf(type: string, klass: Klass, shape?: Shape): Glider {
  const t = typeOf(type), [ld, eas, need, hard] = TYPICAL[klass]
  if (t) {
    const m = typicalMass(t), v = Math.sqrt((2 * m * G0) / (RHO0 * t.area)) * (t.k / t.cd0) ** 0.25
    return { ld: (0.5 / Math.sqrt(t.cd0 * t.k)) * WINDMILL, eas: v / KT_MS, how: 'polar', need: Math.round((t.category === 'Turboprop' ? 4000 : t.category === 'Regional jet' ? 5000 : 4800 + (t.mlw / 250000) * 2200) / 100) * 100, hard: true }
  }
  // A big aircraft without a model needs a big runway.
  return { ld, eas, how: 'typical', need: need && shape && SIZE[shape] > 45 ? Math.max(need, 7500) : need, hard }
}

export interface Glide { still: number; minutes: number; drift: [east: number, north: number] }
/**
 * An engine-out glide at constant equivalent airspeed from `alt` to `floor` (feet). Distance through the air is height times L/D;
 * the wind then carries the whole circle with it for as long as the glide lasts. `wind` is where it blows from, in degrees and knots at a height.
 */
export function glide(g: Glider, alt: number, floor: number, wind: (ft: number) => { ws: number; wd: number } | null): Glide {
  let nm = 0, min = 0, e = 0, n = 0
  const step = 500
  for (let h = Math.max(alt, floor); h > floor; h -= step) {
    const dh = Math.min(step, h - floor), mid = h - dh / 2, tas = g.eas / Math.sqrt(isa(mid * FT_M).rho / RHO0)
    const d = (dh * FT_M * g.ld) / 1852, dt = d / (tas * Math.cos(Math.atan(1 / g.ld)))
    const w = wind(mid)
    nm += d; min += dt * 60
    if (w) { const to = ((w.wd + 180) * Math.PI) / 180; e += w.ws * Math.sin(to) * dt; n += w.ws * Math.cos(to) * dt }
  }
  return { still: nm, minutes: min, drift: [e, n] }
}
/** How far the glide reaches on one bearing: the edge of a circle that has drifted downwind. */
export function reachOn(g: Glide, brg: number) {
  const a = (brg * Math.PI) / 180, along = g.drift[0] * Math.sin(a) + g.drift[1] * Math.cos(a), off = g.drift[0] * Math.cos(a) - g.drift[1] * Math.sin(a)
  return g.still ** 2 > off ** 2 ? Math.max(0, along + Math.sqrt(g.still ** 2 - off ** 2)) : 0
}
export function ringOf(g: Glide, lat: number, lon: number): [number, number][] {
  return Array.from({ length: 73 }, (_, i) => { const b = i * 5, [la, lo] = project(lat, lon, b, reachOn(g, b)); return [lo, la] })
}
export interface Option { f: Field; nm: number; brg: number; /** Height above the field on arrival in a glide, feet. */ over: number; fits: boolean; minutes: number }
/** Fields worth looking at, nearest first, with the height a glide would have left over each one. */
export function options(a: { lat: number; lon: number; alt: number; gs: number }, g: Glider, to: Glide, fields: Iterable<Field>, max = 250): Option[] {
  const out: Option[] = []
  for (const f of fields) {
    if (Math.abs(f.lat - a.lat) > max / 60) continue
    const nm = distNm(a.lat, a.lon, f.lat, f.lon)
    if (nm > max) continue
    const brg = bearing(a.lat, a.lon, f.lat, f.lon), r = reachOn(to, brg)
    // With engines running: the present speed, eased toward 210 kt for the last 30 miles.
    const v = Math.max(110, a.gs), minutes = nm > 30 ? ((nm - 30) / v + 30 / Math.min(v, 210)) * 60 : (nm / Math.min(v, 210)) * 60
    out.push({ f, nm, brg, over: r ? a.alt * (1 - nm / r) - f.elev * (1 - nm / r) : -Infinity, fits: !g.need || (g.hard ? f.rwy >= g.need : Math.abs(f.rwy) >= g.need), minutes })
  }
  return out.sort((x, y) => x.nm - y.nm)
}
/** Minutes of oxygen the drop-down masks must supply, and the level where people can breathe without them. */
export const SAFE_FT = 10000
/** Time of useful consciousness without oxygen, seconds: middle of the published range for a slow loss of pressure. */
export const TUC: [ft: number, s: number][] = [[18000, 1500], [22000, 450], [25000, 240], [28000, 165], [30000, 90], [35000, 45], [40000, 18], [43000, 11]]
export function usefulTime(ft: number) {
  if (ft < TUC[0][0]) return Infinity
  let i = 0
  while (i < TUC.length - 2 && ft > TUC[i + 1][0]) i++
  const [a, x] = TUC[i], [b, y] = TUC[i + 1], k = Math.min(1, (ft - a) / (b - a))
  return Math.exp(Math.log(x) + (Math.log(y) - Math.log(x)) * k)
}
