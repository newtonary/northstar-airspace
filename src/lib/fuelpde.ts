/**
 * Fuel burn written as partial differential equations. SI units unless a name says otherwise.
 *   transport   ∂φ/∂x + b(μ) ∂φ/∂μ = 0          mass left after x metres, for every starting mass μ at once
 *   spread      ∂p/∂x = ∂/∂m [ b p + D ∂p/∂m ]   probability of each mass when fuel flow and wind are uncertain
 *   optimal     ∂J/∂s = min over height of the fuel still to burn (Hamilton–Jacobi–Bellman)
 * b is fuel burned per metre of ground distance, from the point-performance model in fuel.ts.
 */
import type { AircraftType } from '@/data/aircraft'
import { isa } from './aero'
import { fuelPoint } from './fuel'
import { FT_M, G0, KT_MS } from './geo'

export const cruiseAlt = (a: AircraftType) => (a.engines.powerKW ? 24000 : 36000)
export const cruiseTas = (a: AircraftType, altFt: number) => ((a.engines.powerKW ? 0.5 : a.cruiseMach) * isa(altFt * FT_M).a) / KT_MS

/** Fuel burned per metre of ground distance, kg/m. A positive wind is a headwind, kt. */
export function burnRate(a: AircraftType, mass: number, altFt = cruiseAlt(a), headwindKt = 0) {
  const v = cruiseTas(a, altFt)
  return fuelPoint(a, mass, v, altFt).ff / ((v - headwindKt) * KT_MS)
}

/** Reference answer for one flight: classical Runge–Kutta on dm/dx = −b(m). */
export function flyMass(b: (m: number) => number, m0: number, x: number, steps = 200) {
  const h = x / steps
  let m = m0
  for (let i = 0; i < steps; i++) {
    const k1 = -b(m), k2 = -b(m + (h * k1) / 2), k3 = -b(m + (h * k2) / 2), k4 = -b(m + h * k3)
    m += (h * (k1 + 2 * k2 + 2 * k3 + k4)) / 6
  }
  return m
}

export type Scheme = 'upwind' | 'lax'
export interface Field { mu: Float64Array; rows: Float64Array[]; dx: number; steps: number; cfl: number; lo: number; dmu: number }

/** March the transport equation in x on a grid of starting masses. The region that matters never depends on the inflow edge. */
export function solveField(b: (m: number) => number, lo: number, hi: number, X: number, cells: number, cfl: number, scheme: Scheme): Field {
  const dmu = (hi - lo) / cells
  const mu = Float64Array.from({ length: cells + 1 }, (_, i) => lo + i * dmu)
  const c = mu.map(b)
  const steps = Math.max(1, Math.ceil((X * Math.max(...c)) / (cfl * dmu) - 1e-9)), dx = X / steps
  let u = mu.slice(), edge = lo
  const rows = [u]
  for (let n = 0; n < steps; n++) {
    const w = u.slice()
    edge = flyMass(b, edge, dx, 1)
    w[0] = edge
    for (let i = 1; i <= cells; i++) {
      const r = (c[i] * dx) / dmu
      if (scheme === 'upwind' || i === cells) w[i] = u[i] - r * (u[i] - u[i - 1])
      else {
        // Lax–Wendroff for a speed that varies with μ: φ_xx = b (b φ_μ)_μ.
        const cp = (c[i] + c[i + 1]) / 2, cm = (c[i] + c[i - 1]) / 2
        w[i] = u[i] - (r / 2) * (u[i + 1] - u[i - 1]) + ((r * dx) / dmu / 2) * (cp * (u[i + 1] - u[i]) - cm * (u[i] - u[i - 1]))
      }
    }
    u = w
    rows.push(u)
  }
  return { mu, rows, dx, steps, cfl: (Math.max(...c) * dx) / dmu, lo, dmu }
}
/** Bilinear value of φ at distance x and starting mass μ. */
export function sample(f: Field, x: number, mu: number) {
  const n = Math.min(f.steps - 1e-9, Math.max(0, x / f.dx)), i = Math.min(f.mu.length - 1 - 1e-9, Math.max(0, (mu - f.lo) / f.dmu))
  const a = Math.floor(n), j = Math.floor(i), s = n - a, t = i - j
  const row = (r: Float64Array) => r[j] * (1 - t) + r[j + 1] * t
  return row(f.rows[a]) * (1 - s) + row(f.rows[a + 1]) * s
}

export interface Plume { m: Float64Array; rows: Float64Array[]; dm: number; X: number; total: number }

/**
 * Conservative finite volumes for the spread equation: van Leer limited advection plus central diffusion.
 * eps is the relative scatter in burn per kilometre and ell its correlation length, so D = eps² ell b².
 */
export function solvePlume(b: (m: number) => number, m0: number, sd0: number, X: number, eps: number, ell: number, lo: number, cells = 900, keep = 160): Plume {
  const hi = m0 + 5 * Math.max(sd0, 300), dm = (hi - lo) / cells
  const m = Float64Array.from({ length: cells }, (_, i) => lo + (i + 0.5) * dm)
  const face = Float64Array.from({ length: cells + 1 }, (_, i) => b(lo + i * dm))
  const D = face.map((v) => eps * eps * ell * v * v)
  const sd = Math.max(sd0, 1.2 * dm)
  let p = m.map((v) => Math.exp(-0.5 * ((v - m0) / sd) ** 2))
  const s0 = p.reduce((s, v) => s + v, 0) * dm
  p = p.map((v) => v / s0)
  const h = Math.min((0.8 * dm) / Math.max(...face), (0.1 * dm * dm) / Math.max(...D, 1e-12))
  const steps = Math.max(keep, Math.ceil(X / h)), dx = X / steps
  const rows = [p.slice()], F = new Float64Array(cells + 1)
  const at = (i: number) => (i < 0 || i >= cells ? 0 : p[i])
  for (let n = 1; n <= steps; n++) {
    for (let i = 0; i <= cells; i++) {
      // Mass only falls, so probability crosses each face from the cell above.
      const up = at(i), d1 = at(i) - at(i - 1), d2 = at(i + 1) - at(i), prod = d1 * d2
      const slope = prod > 0 ? (2 * prod) / (d1 + d2) : 0
      F[i] = face[i] * (up - 0.5 * slope * (1 - (face[i] * dx) / dm)) + (D[i] * d1) / dm
    }
    for (let i = 0; i < cells; i++) p[i] += (dx * (F[i + 1] - F[i])) / dm
    while (rows.length <= Math.floor((n * keep) / steps + 1e-9)) rows.push(p.slice())
  }
  return { m, rows, dm, X, total: p.reduce((s, v) => s + v, 0) * dm }
}
export function moments(pl: Plume, row = pl.rows.length - 1) {
  const p = pl.rows[row]
  let s = 0, a = 0, q = 0
  p.forEach((v, i) => { s += v; a += v * pl.m[i]; q += v * pl.m[i] ** 2 })
  return { mean: a / s, sd: Math.sqrt(Math.max(0, q / s - (a / s) ** 2)) }
}
/** Probability that mass is below a limit, with the cell that straddles it split. */
export function below(pl: Plume, limit: number, row = pl.rows.length - 1) {
  let s = 0
  pl.rows[row].forEach((v, i) => { s += v * pl.dm * Math.max(0, Math.min(1, (limit - (pl.m[i] - pl.dm / 2)) / pl.dm)) })
  return s
}

/** `burn` is fuel used in cruise. `fuel` also counts height gained before the start and still in hand at the end, for fair comparison. */
export interface Plan { levels: number[]; path: { x: number; alt: number; mass: number }[]; burn: number; fuel: number; value: number; price: number; best: { alt: number; fuel: number } | null }
const LHV = 43.2e6
/** Highest lift coefficient allowed in cruise, leaving a margin for a 1.3 g manoeuvre before buffet. Assumed for every type. */
export const CL_CAP = 0.65
/** Share of the climb energy that a later descent gives back. */
const BACK = 0.7

/** Dynamic programming on distance, flight level and mass. wind(x, altFt) is a headwind in kt. */
export function solvePlan(a: AircraftType, m0: number, X: number, wind: (x: number, altFt: number) => number, stages = 120, masses = 48): Plan | null {
  const levels = Array.from({ length: 9 }, (_, i) => 27000 + i * 2000).filter((h) => h <= a.ceilingFt)
  const lo = a.oew * 0.8, dm = (m0 - lo) / (masses - 1), ds = X / stages
  const M = Array.from({ length: masses }, (_, i) => lo + i * dm)
  // Fuel flow and speed do not depend on place; only the wind does.
  const V = levels.map((h) => cruiseTas(a, h) * KT_MS)
  const point = (m: number, l: number) => { const p = fuelPoint(a, m, V[l] / KT_MS, levels[l]); return p.cl <= CL_CAP ? p.ff : Infinity }
  const ff = levels.map((_, l) => M.map((m) => point(m, l)))
  // Climbing buys height with fuel at a typical overall efficiency. Descending gives most of it back.
  const shift = (m: number, from: number, to: number) => { const e = (m * G0 * (levels[to] - levels[from]) * FT_M) / (0.36 * LHV); return e > 0 ? e : e * BACK }
  const look = (J: Float64Array, m: number) => { const i = Math.max(0, Math.min(masses - 1.000001, (m - lo) / dm)), j = Math.floor(i); return J[j] + (J[j + 1] - J[j]) * (i - j) }
  const L = levels.length
  // Height left at the end of cruise is worth fuel too, because the descent uses it. Without this the best plan dives at the end.
  const credit = (l: number, m: number) => -shift(m, l, 0)
  let J = levels.map((_, l) => Float64Array.from(M, (m) => -credit(l, m)))
  const tables = [J]
  for (let n = 1; n <= stages; n++) {
    const x = X - (n - 0.5) * ds
    const g = levels.map((h) => (wind(x, h) * KT_MS))
    const stay = levels.map((_, l) => Float64Array.from(M, (m, i) => { const burn = (ff[l][i] * ds) / (V[l] - g[l]); return Number.isFinite(burn) ? burn + look(J[l], m - burn) : 1e9 }))
    const next = levels.map((_, l) => Float64Array.from(M, (m, i) => {
      let best = stay[l][i]
      for (let t = Math.max(0, l - 1); t <= Math.min(L - 1, l + 1); t++) if (t !== l) { const c = shift(m, l, t); best = Math.min(best, c + look(stay[t], m - c)) }
      return best
    }))
    J = next
    tables.push(J)
  }
  // The first level is not free either. A climb now also makes the rest of the flight lighter, so its net cost is about
  // three-quarters of its fuel, and a descent returns about half. A charge between the two leaves no gain in starting
  // too high and diving, or too low and climbing at once.
  const charge = (l: number) => 0.62 * shift(m0, 0, l)
  const start = levels.map((_, l) => look(J[l], m0))
  const entry = start.map((v, l) => v + charge(l)), first = entry.indexOf(Math.min(...entry))
  if (start[first] > 1e8) return null
  const run = (pick: (n: number, l: number, m: number) => number) => {
    let l = first, m = m0
    const path = [{ x: 0, alt: levels[l], mass: m }]
    for (let n = stages; n > 0; n--) {
      const x = X - (n - 0.5) * ds, t = pick(n, l, m)
      m -= t === l ? 0 : shift(m, l, t)
      l = t
      const f = point(m, l)
      if (!Number.isFinite(f)) return null
      m -= (f * ds) / (V[l] - wind(x, levels[l]) * KT_MS)
      path.push({ x: X - (n - 1) * ds, alt: levels[l], mass: m })
    }
    return path
  }
  const cost = (n: number, l: number, m: number, t: number) => {
    const x = X - (n - 0.5) * ds, c = t === l ? 0 : shift(m, l, t), f = point(m - c, t)
    if (!Number.isFinite(f)) return Infinity
    const burn = (f * ds) / (V[t] - wind(x, levels[t]) * KT_MS)
    return c + burn + look(tables[n - 1][t], m - c - burn)
  }
  const path = run((n, l, m) => [l - 1, l, l + 1].filter((t) => t >= 0 && t < L).reduce((b, t) => (cost(n, l, m, t) < cost(n, l, m, b) - 1e-6 ? t : b), l))
  if (!path) return null
  let best: Plan['best'] = null
  levels.forEach((alt, l) => {
    let m = m0
    for (let n = stages; n > 0; n--) m -= (point(m, l) * ds) / (V[l] - wind(X - (n - 0.5) * ds, alt) * KT_MS)
    const fuel = m0 - m - credit(l, m) + charge(l)
    if (Number.isFinite(fuel) && (!best || fuel < best.fuel)) best = { alt, fuel }
  })
  const e = 0.01 * m0
  const end = path.at(-1)!
  return { levels, path, burn: m0 - end.mass, fuel: m0 - end.mass - credit(levels.indexOf(end.alt), end.mass) + charge(first), value: entry[first], price: (look(J[first], m0) - look(J[first], m0 - e)) / e, best }
}

/** Heat through a layer of fuel, ρc ∂T/∂t = k ∂²T/∂z², with skin at both faces. Crank–Nicolson, so any time step is stable,
 * after a few fully implicit steps that damp the sudden start. */
export function solveTank(o: { depth: number; T0: number; skin: number; mix: number; hours: number; cells?: number; steps?: number; h?: number }) {
  const N = o.cells ?? 40, S = o.steps ?? 240, dz = o.depth / N, dt = (o.hours * 3600) / S
  const k = 0.12 * o.mix, rc = 800 * 1850, h = o.h ?? 60
  const r = (k * dt) / (rc * dz * dz), U = 1 / (1 / h + dz / 2 / k), q = (U * dt) / (rc * dz)
  let T = new Float64Array(N).fill(o.T0)
  const rows = [T]
  const diag = (i: number) => (i > 0 ? r : 0) + (i < N - 1 ? r : 0) + (i === 0 ? q : 0) + (i === N - 1 ? q : 0)
  for (let n = 0; n < S; n++) {
    const w = n < 6 ? 1 : 0.5
    const d = new Float64Array(N), cp = new Float64Array(N), out = new Float64Array(N)
    for (let i = 0; i < N; i++) {
      const src = (i === 0 ? q : 0) + (i === N - 1 ? q : 0)
      d[i] = T[i] * (1 - diag(i) * (1 - w)) + (1 - w) * r * ((i > 0 ? T[i - 1] : 0) + (i < N - 1 ? T[i + 1] : 0)) + src * o.skin
    }
    for (let i = 0; i < N; i++) {
      const lo = i > 0 ? -r * w : 0, up = i < N - 1 ? -r * w : 0, den = 1 + diag(i) * w - (i ? lo * cp[i - 1] : 0)
      cp[i] = up / den
      d[i] = (d[i] - (i ? lo * d[i - 1] : 0)) / den
    }
    for (let i = N - 1; i >= 0; i--) out[i] = d[i] - (i < N - 1 ? cp[i] * out[i + 1] : 0)
    T = out
    rows.push(T)
  }
  return { rows, dt, dz, r }
}
