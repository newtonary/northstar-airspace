import type { AircraftType } from '@/data/aircraft'
import { isa } from './aero'
import { FT_M, G0 } from './geo'

/* ---------- Loss of cabin pressure ---------- */
const GAM = 1.4, RAIR = 287.05
/** Standard-atmosphere height (feet) for a pressure in pascals, by bisection. */
export function heightOf(p: number) { let lo = -1000, hi = 60000; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (isa(m * FT_M).p > p) lo = m; else hi = m } return (lo + hi) / 2 }
/** Mass flow per unit area and per unit cabin pressure through a hole, divided by the choked value. */
const flow = (r: number) => (r <= 0.5283 ? 1 : r >= 1 ? 0 : Math.sqrt((r ** (2 / GAM) - r ** ((GAM + 1) / GAM)) * (2 / (GAM - 1)) * ((GAM + 1) / 2) ** ((GAM + 1) / (GAM - 1))))
export interface Cabin { t: number; plane: number; cabin: number }
/**
 * Cabin height after a hole opens at cruise. Air leaves through `hole` (m², with a discharge coefficient of 0.75) from `volume` (m³) held
 * at `temp` K, while `pump` m³/s of cabin air still flows in. The crew starts down after `react` seconds at `rate` ft/min.
 */
export function decompress({ alt, hole, volume, react = 20, rate = 6000, pump = 0, cabin0 = 7000, temp = 293 }: { alt: number; hole: number; volume: number; react?: number; rate?: number; pump?: number; cabin0?: number; temp?: number }): Cabin[] {
  const k = 0.75 * hole * Math.sqrt(GAM * RAIR * temp) * (2 / (GAM + 1)) ** ((GAM + 1) / (2 * (GAM - 1))), out: Cabin[] = [], dt = 0.1
  let p = isa(cabin0 * FT_M).p
  for (let i = 0; i <= 6000; i++) {
    const t = i * dt, plane = Math.max(10000, alt - Math.max(0, t - react) * (rate / 60)), pa = isa(plane * FT_M).p
    if (i % 10 === 0) out.push({ t, plane, cabin: heightOf(p) })
    const f = pa <= p ? -k * p * flow(pa / p) : k * pa * flow(p / pa), into = pump * isa(cabin0 * FT_M).p
    // Implicit in the linear part, so a very large hole cannot overshoot.
    const next = p + ((f + into) * dt) / volume
    p = (p - pa) * (next - pa) < 0 ? pa : next
  }
  return out
}

/* ---------- Engine failure on take-off ---------- */
export interface Field { v1: number; stop: number; go: number }
/**
 * Point-mass take-off with one engine failing just before V1. Returns the distance to stop and the distance to reach 35 ft for each V1.
 * Thrust falls 20% from standstill to rotation; a 2 s reaction follows V1; brakes and spoilers give `brake` g, with no credit for reverse thrust.
 */
export function takeoffField(a: AircraftType, mass: number, { elev = 0, hot = 0, brake = 0.36, cl = 2.15 }: { elev?: number; hot?: number; brake?: number; cl?: number } = {}) {
  const { rho } = isa(elev * FT_M, hot), W = mass * G0, n = a.engines.n, full = (a.engines.thrustKN ?? 0) * 1000 * n * (rho / 1.225) ** 0.8
  const vs = Math.sqrt((2 * W) / (rho * a.area * cl)), v2 = 1.15 * vs, vr = 1.09 * vs
  const T = (v: number, k: number) => full * k * (1 - 0.2 * Math.min(1, v / v2)), D = (v: number, c: number) => 0.5 * rho * v * v * a.area * c
  const acc = (v: number, k: number) => (T(v, k) - D(v, a.cd0 + 0.045) - 0.02 * (W - D(v, 0.4))) / mass, left = (n - 1) / n
  const run = (from: number, to: number, f: (v: number) => number) => { let s = 0; const N = 160, h = (to - from) / N; for (let i = 0; i < N; i++) { const v = from + (i + 0.5) * h; s += (v / f(v)) * h } return s }
  // Climb-out on the remaining engines: gradient at V2 with gear down and the drag of a windmilling engine.
  const cl2 = W / (0.5 * rho * v2 * v2 * a.area), climb = (k: number) => T(v2, k) / W - (a.cd0 + 0.028 + (k < 1 ? 0.008 : 0) + a.k * cl2 * cl2) / cl2
  const rows: Field[] = []
  for (let v = 0.5 * vr; v <= vr + 1e-6; v += vr / 60) {
    const roll = run(0, v, (x) => acc(x, 1)), stop = roll + v * 2 + (v * v) / (2 * brake * G0)
    const go = acc(vr, left) > 0 && climb(left) > 0 ? roll + run(v, v2, (x) => Math.max(0.02, acc(x, left))) + (35 * FT_M) / climb(left) : Infinity
    rows.push({ v1: v / (1852 / 3600), stop, go })
  }
  const all = 1.15 * (run(0, v2, (x) => acc(x, 1)) + (35 * FT_M) / climb(1)), i = rows.findIndex((r) => r.stop >= r.go)
  // Where the two curves cross, both choices need the same runway.
  let balanced: { v1: number; d: number } | null = null
  if (i > 0) { const p = rows[i - 1], q = rows[i], k = (p.go - p.stop) / (p.go - p.stop + q.stop - q.go); balanced = { v1: p.v1 + (q.v1 - p.v1) * k, d: p.stop + (q.stop - p.stop) * k } }
  // Still easier to stop at rotation speed: V1 may not be later than that.
  else if (i < 0 && Number.isFinite(rows.at(-1)!.go)) balanced = { v1: rows.at(-1)!.v1, d: rows.at(-1)!.go }
  return { rows, vr: vr / (1852 / 3600), v2: v2 / (1852 / 3600), all, balanced, gradient: climb(left) }
}

/* ---------- Redundancy and chance ---------- */
/** Chance that all `n` layers are down together, when a share `beta` of each layer's failures comes from a cause they all have in common. */
export const allFail = (n: number, p: number, beta: number) => (n < 2 ? p : 1 - (1 - beta * p) * (1 - ((1 - beta) * p) ** n))
/** Chance that at least `k` of `n` independent parts work, each with reliability `r`. */
export function kOfN(k: number, n: number, r: number) { let s = 0, c = 1; for (let i = 0; i <= n; i++) { if (i >= k) s += c * r ** i * (1 - r) ** (n - i); c = (c * (n - i)) / (i + 1) } return s }
/** Two engines, constant failure rate per hour: the chance of losing one in cruise and then the other before landing. */
export const bothEngines = (rate: number, cruise: number, divert: number) => { const one = 1 - Math.exp(-2 * rate * cruise); return { one, both: one * (1 - Math.exp(-rate * divert)) } }
