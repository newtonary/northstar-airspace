/** Mechanical models behind the landing gear and fuselage figures. */
import { G0 } from './geo'

/**
 * One main gear leg at touchdown: an oleo-pneumatic strut in series with its tyres. The unsprung mass is neglected.
 * Gas force follows a polytropic law and oil through the orifice resists with the square of closing speed.
 */
export const GEAR = { stroke: 0.47, gasLength: 0.52, preload: 60e3, n: 1.1, tyre: 3.2e6 }
export const gasForce = (s: number) => GEAR.preload * (1 - Math.min(s, GEAR.stroke) / GEAR.gasLength) ** -GEAR.n
export function touchdown(mass: number, sink: number, damping: number, lift = 1, T = 1.6) {
  const dt = 2e-4, pts: { t: number; s: number; F: number }[] = []
  let y = 0, v = sink, s = 0, peak = 0, sMax = 0, bottomed = false, work = 0
  for (let i = 0; i * dt < T; i++) {
    // y is how far the aircraft has sunk since the tyres touched; tyres take what the strut does not.
    const F = Math.max(0, GEAR.tyre * (y - s)), d = F - gasForce(s)
    const c = d > 0 ? damping : damping * 6
    let ds = Math.sign(d) * Math.sqrt(Math.abs(d) / c)
    if (s <= 0 && ds < 0) ds = 0
    const s1 = Math.min(GEAR.stroke, Math.max(0, s + ds * dt))
    if (s1 >= GEAR.stroke) bottomed = true
    v += (G0 * (1 - lift) - F / mass) * dt
    y += v * dt; s = s1
    work += F * v * dt
    peak = Math.max(peak, F); sMax = Math.max(sMax, s)
    if (i % 25 === 0) pts.push({ t: i * dt, s, F })
  }
  return { pts, peak, stroke: sMax, bottomed, energy: 0.5 * mass * sink * sink, nz: peak / (mass * G0), work }
}

/** Hoop stress in a thin pressurised cylinder, Pa. */
export const hoop = (dp: number, r: number, t: number) => (dp * r) / t
/** Paris law growth of a through crack of half-length a (m) under stress range S (MPa). C for da/dN in m/cycle, ΔK in MPa√m. */
export const PARIS = { C: 1e-10, m: 3, Kc: 100 }
export function crackLife(S: number, a0: number) {
  const ac = (PARIS.Kc / S) ** 2 / Math.PI, k = 1 - PARIS.m / 2
  const cycles = (a: number) => (a ** k - a0 ** k) / (k * PARIS.C * (S * Math.sqrt(Math.PI)) ** PARIS.m)
  return { ac, life: cycles(ac), cycles }
}
