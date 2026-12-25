import { typeOf, type AircraftType } from '@/data/aircraft'
import { isa } from './aero'
import { fuelPoint, uncertainty } from './fuel'
import { FT_M, KT_MS } from './geo'

/** CO2 made by burning a kilogram of jet fuel (ICAO). */
export const CO2 = 3.16
export interface Trip { total: number; burned: number; left: number; band: number; how: 'model' | 'average' }

/** Take-off mass for a trip: empty aircraft, a typical load, fuel for the distance and a reserve. */
export function takeoffMass(a: AircraftType, nm: number) {
  const load = 0.62 * Math.max(0, Math.min(a.mlw - a.oew, a.mtow - a.oew)) * 0.8
  const need = Math.min(a.fuel, a.fuel * 0.9 * Math.min(1.05, nm / a.rangeNm) + a.fuel * 0.08)
  return Math.min(a.mtow, a.oew + load + need)
}

/**
 * Fuel along a whole trip, by stepping climb, cruise and descent through the same drag and engine model the fuel page uses.
 * Mass falls as fuel burns. Returns the running total at each step.
 */
export function flyTrip(a: AircraftType, nm: number, cruiseFt: number) {
  const top = Math.max(6000, Math.min(cruiseFt, a.ceilingFt, 4000 + nm * 90)), out: { nm: number; kg: number }[] = [{ nm: 0, kg: 0 }]
  let m = takeoffMass(a, nm), kg = 0, d = 0, h = 1500
  const tas = (ft: number) => Math.min((a.cruiseMach * isa(ft * FT_M).a) / KT_MS, 250 + ft * 0.0085)
  const jet = !a.engines.powerKW, down = (top / 1000) * 3.1, step = 30
  const use = (ff: number, dt: number) => { kg += ff * dt; m -= ff * dt }
  use(a.engines.ffTo * a.engines.n * 0.85, 75)
  while (h < top && d < nm / 2) { const vs = (jet ? 2300 : 1500) * (1 - 0.68 * (h / a.ceilingFt)), v = Math.min(tas(h), jet ? 999 : 300); use(fuelPoint(a, m, v, h, vs).ff, step); h += (vs * step) / 60; d += (v * step) / 3600; out.push({ nm: d, kg }) }
  const v = Math.min(tas(top), jet ? 999 : 360)
  while (d < nm - down) { const s = Math.min(20, nm - down - d); use(fuelPoint(a, m, v, top).ff, (s / v) * 3600); d += s; out.push({ nm: d, kg }) }
  const left = Math.max(1, nm - d), n = 12
  for (let i = 0; i < n; i++) { const f = 1 - (i + 0.5) / n, w = Math.max(150, tas(top * f)); use(Math.max(a.engines.ffIdle * a.engines.n * 1.15, f < 0.25 ? fuelPoint(a, m, 180, 3000, -500).ff : 0), ((left / n) / w) * 3600); d += left / n; out.push({ nm: d, kg }) }
  return { total: kg, at: (x: number) => { const i = out.findIndex((p) => p.nm >= x); if (i <= 0) return i < 0 ? kg : 0; const p = out[i - 1], q = out[i]; return p.kg + ((q.kg - p.kg) * (x - p.nm)) / Math.max(1e-6, q.nm - p.nm) }, steps: out, mass: m + kg }
}

/** Rough cruise averages, kg per nautical mile, for types the physical model does not cover. Typical figures, not measured here. */
const PER_NM: Record<string, number> = {
  A388: 24, B744: 22, B748: 21, B742: 25, B741: 25, A343: 14, A342: 14, A345: 17, A346: 17, MD11: 16, DC10: 18, A306: 11.5, A30B: 12, A310: 10, B752: 8, B753: 8.8, B733: 5.8, B734: 6, B735: 5.6, B732: 7.5, MD82: 7, MD83: 7, MD88: 7, MD90: 6.4, B712: 5.2, F100: 5.5, F70: 5,
  E135: 2.5, E145: 2.6, E45X: 2.6, SU95: 4.6, AJ27: 5.4, AT43: 2.1, AT45: 2.1, AT46: 2.1, AT72: 2.6, AT75: 2.6, AT76: 2.6, SF34: 1.6, B190: 1.3, C208: 1, PC12: 0.7, BE20: 1.1, B350: 1.2, BE9L: 0.9,
  GLF4: 3.2, GLF5: 3, GLF6: 3, GLEX: 3.1, GL5T: 3.1, GL7T: 3.3, CL60: 2.3, CL30: 1.9, CL35: 1.9, C68A: 1.6, C700: 1.8, C56X: 1.5, E55P: 1.05, E50P: 0.8, C25A: 0.9, C25B: 1, F2TH: 1.9, F900: 2.3, FA7X: 2.4, FA8X: 2.4, H25B: 1.6, LJ45: 1.3, C172: 0.22, C182: 0.3, SR22: 0.27, P28A: 0.23,
  C17: 20, C5M: 26, C130: 7, C30J: 6.3, K35R: 14, A400: 10, IL76: 20, A124: 30, C919: 5.4,
}
export function tripFuel(code: string, nm: number, flown: number, cruiseFt: number): Trip | null {
  const a = typeOf(code), f = Math.max(0, Math.min(1, flown / nm))
  if (nm < 30) return null
  // These types share a library entry with a close relative, so they are scaled by size through the averages instead when listed.
  if (a && !PER_NM[code]) { const t = flyTrip(a, nm, cruiseFt), b = t.at(nm * f); return { total: t.total, burned: b, left: t.total - b, band: uncertainty(a) + 5, how: 'model' } }
  const r = PER_NM[code]
  if (!r) return null
  // Climb costs extra early on, about as much as eight more minutes of cruise.
  const total = r * nm + r * 60, burned = Math.min(total, f <= 0 ? 0 : r * nm * f + r * 60 * Math.min(1, flown / 120))
  return { total, burned, left: total - burned, band: 25, how: 'average' }
}
