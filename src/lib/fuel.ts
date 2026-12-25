import type { AircraftType } from '@/data/aircraft'
import { isa } from './aero'
import { FT_M, G0, KT_MS } from './geo'

export interface FuelPoint { thrust: number; drag: number; cl: number; cd: number; ld: number; ff: number; mach: number; feasible: boolean }

const DEFAULT: [number, number, number] = [0.93756, 1.97677, 1.39548]

/**
 * Whole-aircraft fuel flow (kg/s) at a net thrust (N). Same form as OpenAP's model: a smooth curve through the
 * ICAO databank points for idle, approach, climb-out and take-off, evaluated at the thrust ratio.
 */
export function fuelAtThrust(a: AircraftType, thrust: number) {
  const e = a.engines
  const max = (e.thrustKN ?? 1) * 1000
  let x = thrust / e.n / max
  // Smooth limits at the idle and maximum thrust ratios.
  x = (Math.log(1 + Math.exp(50 * (x - 0.03))) - Math.log(1 + Math.exp(45 * (x - 1.2)))) / Math.log(1 + Math.exp(50)) + 0.03
  const [c1, c2, c3] = e.c ?? DEFAULT
  const scale = e.c ? 1 : e.ffTo
  return scale * (c1 - Math.exp(-c2 * (x * Math.exp(c3 * x) - Math.log(c1) / c2))) * e.n
}

/** Quasi-steady point performance: lift from weight and path angle, drag from the parabolic polar. */
export function fuelPoint(a: AircraftType, mass: number, tasKt: number, altFt: number, vsFpm = 0, gear = false, flaps = 0): FuelPoint {
  const { rho, a: c } = isa(altFt * FT_M)
  const v = Math.max(tasKt, 40) * KT_MS
  const gamma = Math.atan((vsFpm * FT_M) / 60 / v)
  const qS = 0.5 * rho * v * v * a.area
  const cl = (mass * G0 * Math.cos(gamma)) / qS
  const cd = a.cd0 + (gear ? 0.017 : 0) + flaps * 0.02 + a.k * cl * cl
  const drag = cd * qS
  const thrust = drag + mass * G0 * Math.sin(gamma)
  let ff: number
  if (a.engines.powerKW) {
    // Turboprop: shaft power from thrust power, 0.82 propulsive efficiency, 0.28 kg/kWh, with a ground-idle floor.
    const kW = Math.max(0, (thrust * v) / 0.82 / 1000)
    ff = Math.max(a.engines.ffIdle * a.engines.n, (kW * 0.28) / 3600)
  } else ff = fuelAtThrust(a, thrust)
  return { thrust, drag, cl, cd, ld: cl / cd, ff, mach: v / c, feasible: cl < (flaps ? 2.6 : 1.5) }
}

export interface Leg { t: number; tas: number; alt: number; vs: number }
/** Integrate m_f = ∫ ṁ_f dt along a trajectory (trapezoid). Returns kg. */
export function integrateFuel(a: AircraftType, mass: number, legs: Leg[]) {
  let sum = 0
  const cum = [0]
  let prev = legs.length ? fuelPoint(a, mass, legs[0].tas, legs[0].alt, legs[0].vs).ff : 0
  for (let i = 1; i < legs.length; i++) {
    const low = legs[i].alt < 3500 && legs[i].vs < -200
    const f = fuelPoint(a, mass, legs[i].tas, legs[i].alt, legs[i].vs, low, low ? 1 : 0).ff
    sum += ((f + prev) / 2) * (legs[i].t - legs[i - 1].t)
    prev = f
    cum.push(sum)
  }
  return { kg: sum, cum }
}

/** Honest band for the model. Weight is unknown to us, and that alone moves the answer most. */
export function uncertainty(a: AircraftType) {
  let u = 12
  if (a.proxy) u += 8
  if (!a.engines.c) u += 4
  if (a.engines.powerKW) u += 6
  return u
}
export const typicalMass = (a: AircraftType) => Math.round((a.oew + 0.62 * (a.mtow - a.oew)) / 100) * 100
export const landingMass = (a: AircraftType) => Math.round((a.oew + 0.72 * (a.mlw - a.oew)) / 100) * 100
