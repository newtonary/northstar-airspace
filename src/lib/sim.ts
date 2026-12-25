/** Three-degree-of-freedom point-mass flight model with a parabolic drag polar. SI units; angles in radians. */
import type { AircraftType } from '@/data/aircraft'
import { isa } from './aero'
import { fuelAtThrust } from './fuel'
import { clamp, D2R, FT_M, G0, KT_MS } from './geo'

export interface SimState { t: number; V: number; gam: number; chi: number; h: number; x: number; y: number; phi: number; alpha: number; m: number; thr: number }
export interface Controls { throttle: number; alpha: number; bank: number; flaps: number; gear: boolean; brakes: boolean; ws: number; wd: number }
export interface Out { L: number; D: number; T: number; cl: number; cd: number; ff: number; n: number; mach: number; stall: number; q: number }

const CLA = 5.0 // per rad, representative of a swept transport wing
export const CL0 = 0.25
export const clMax = (flaps: number) => 1.45 + 1.15 * flaps
export const clOf = (alpha: number, flaps: number) => {
  const lin = CL0 + 0.75 * flaps + CLA * alpha, max = clMax(flaps)
  return lin <= max ? lin : Math.max(0.6, max - 2.2 * (lin - max)) // lift falls away past the stall
}

export function maxThrust(a: AircraftType, h: number, V: number) {
  const s = isa(h), sig = s.rho / 1.225, M = V / s.a
  if (a.engines.powerKW) return Math.min(a.engines.powerKW * a.engines.n * 1000 * 0.82 * Math.min(1, (sig / 0.63) ** 0.8) / Math.max(V, 45), a.mtow * 3.4)
  return a.engines.thrustKN! * a.engines.n * 1000 * (0.568 + 0.25 * Math.max(0, 1.2 - M) ** 3) * sig ** 0.6
}

export function forces(a: AircraftType, s: SimState, c: Controls): Out {
  const { rho, a: snd } = isa(s.h)
  const q = 0.5 * rho * s.V * s.V, cl = clOf(s.alpha, c.flaps)
  const over = Math.max(0, CL0 + 0.75 * c.flaps + CLA * s.alpha - clMax(c.flaps))
  const cd = a.cd0 + (c.gear ? 0.017 : 0) + 0.03 * c.flaps + (c.brakes ? 0.03 : 0) + a.k * cl * cl + 0.5 * over + (s.V / snd > a.mmo ? 20 * (s.V / snd - a.mmo) ** 2 : 0)
  const L = q * a.area * cl * (c.brakes ? 0.9 : 1), D = q * a.area * cd, T = s.thr * maxThrust(a, s.h, s.V)
  const ff = a.engines.powerKW ? Math.max(a.engines.ffIdle * a.engines.n, (T * s.V) / 0.82 / 1000 * 0.28 / 3600) : fuelAtThrust(a, T)
  return { L, D, T, cl, cd, ff, n: L / (s.m * G0), mach: s.V / snd, stall: Math.sqrt((2 * s.m * G0) / (rho * a.area * clMax(c.flaps))), q }
}

function deriv(a: AircraftType, s: SimState, c: Controls) {
  const f = forces(a, s, c), W = s.m * G0
  const wn = -c.ws * KT_MS * Math.cos(c.wd * D2R), we = -c.ws * KT_MS * Math.sin(c.wd * D2R)
  return {
    V: (f.T - f.D) / s.m - G0 * Math.sin(s.gam),
    gam: (f.L * Math.cos(s.phi) - W * Math.cos(s.gam)) / (s.m * s.V),
    chi: (f.L * Math.sin(s.phi)) / (s.m * s.V * Math.max(0.2, Math.cos(s.gam))),
    h: s.V * Math.sin(s.gam),
    x: s.V * Math.cos(s.gam) * Math.sin(s.chi) + we, y: s.V * Math.cos(s.gam) * Math.cos(s.chi) + wn,
    phi: clamp(c.bank * D2R - s.phi, -0.09, 0.09) * 1.2, alpha: (c.alpha * D2R - s.alpha) * 1.6, m: -f.ff,
    thr: (0.04 + 0.96 * c.throttle - s.thr) / 3,
  }
}
type D = ReturnType<typeof deriv>
const add = (s: SimState, d: D, k: number): SimState => ({ ...s, V: Math.max(25, s.V + d.V * k), gam: s.gam + d.gam * k, chi: s.chi + d.chi * k, h: s.h + d.h * k, x: s.x + d.x * k, y: s.y + d.y * k, phi: s.phi + d.phi * k, alpha: s.alpha + d.alpha * k, m: s.m + d.m * k, thr: s.thr + d.thr * k })

/** One fourth-order Runge–Kutta step. */
export function step(a: AircraftType, s: SimState, c: Controls, dt: number): SimState {
  const k1 = deriv(a, s, c), k2 = deriv(a, add(s, k1, dt / 2), c), k3 = deriv(a, add(s, k2, dt / 2), c), k4 = deriv(a, add(s, k3, dt), c)
  const k = Object.fromEntries(Object.keys(k1).map((n) => { const i = n as keyof D; return [n, (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) / 6] })) as D
  const r = add(s, k, dt)
  r.t = s.t + dt; r.gam = clamp(r.gam, -1, 1)
  return r
}

/** Angle of attack (deg) and throttle that hold a steady path. */
export function trim(a: AircraftType, m: number, casTas: number, hFt: number, gamDeg: number, c: Pick<Controls, 'flaps' | 'gear' | 'brakes'>, bankDeg = 0) {
  const V = casTas * KT_MS, h = hFt * FT_M, q = 0.5 * isa(h).rho * V * V, W = m * G0, g = gamDeg * D2R
  const cl = (W * Math.cos(g)) / Math.cos(bankDeg * D2R) / (q * a.area)
  const alpha = (cl - CL0 - 0.75 * c.flaps) / CLA
  const s: SimState = { t: 0, V, gam: g, chi: 0, h, x: 0, y: 0, phi: bankDeg * D2R, alpha, m, thr: 0 }
  const f = forces(a, s, { ...c, throttle: 0, alpha: 0, bank: 0, ws: 0, wd: 0 })
  const thr = clamp((f.D + W * Math.sin(g)) / maxThrust(a, h, V), 0.04, 1)
  return { s: { ...s, thr }, alpha: alpha / D2R, throttle: clamp((thr - 0.04) / 0.96, 0, 1) }
}
