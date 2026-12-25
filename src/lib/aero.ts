/** Atmosphere, airspeed and flight-mechanics relations in SI units unless a name says otherwise. */
import { D2R, G0, KT_MS, FT_M } from './geo.ts'

const R = 287.05287
const GAMMA = 1.4
const T0 = 288.15
const P0 = 101325
export const RHO0 = 1.225
export const A0 = 340.294

/** International Standard Atmosphere to 20 km, with an optional temperature offset. */
export function isa(h: number, dT = 0) {
  const T = h < 11000 ? T0 - 0.0065 * h : 216.65
  const p = h < 11000 ? P0 * (T / T0) ** 5.25588 : 22632.06 * Math.exp((-G0 * (h - 11000)) / (R * 216.65))
  const Tk = T + dT
  return { T: Tk, p, rho: p / (R * Tk), a: Math.sqrt(GAMMA * R * Tk), mu: sutherland(Tk) }
}

/** Dynamic viscosity of air, Sutherland's law (Pa s). */
export const sutherland = (T: number) => (1.458e-6 * T ** 1.5) / (T + 110.4)

/** Calibrated to true airspeed (kt) at a pressure altitude (ft), compressible relations. */
export function casToTas(casKt: number, altFt: number, dT = 0) {
  const { p, rho } = isa(altFt * FT_M, dT)
  const v = casKt * KT_MS
  const qc = P0 * ((1 + (0.2 * v * v) / (A0 * A0)) ** 3.5 - 1)
  return Math.sqrt(((7 * p) / rho) * ((qc / p + 1) ** (1 / 3.5) - 1)) / KT_MS
}

export function tasToCas(tasKt: number, altFt: number, dT = 0) {
  const { p, rho } = isa(altFt * FT_M, dT)
  const v = tasKt * KT_MS
  const qc = p * ((1 + (rho * v * v) / (7 * p)) ** 3.5 - 1)
  return (A0 * Math.sqrt(5 * ((qc / P0 + 1) ** (1 / 3.5) - 1))) / KT_MS
}

export const dynPressure = (rho: number, v: number) => 0.5 * rho * v * v
export const lift = (rho: number, v: number, S: number, cl: number) => dynPressure(rho, v) * S * cl
export const reynolds = (rho: number, v: number, L: number, mu: number) => (rho * v * L) / mu

/** Coordinated level turn: radius in metres, V in m/s, bank in degrees. */
export const turnRadius = (v: number, bank: number) => (v * v) / (G0 * Math.tan(bank * D2R))
/** Coordinated level turn: rate in deg/s. */
export const turnRate = (v: number, bank: number) => (G0 * Math.tan(bank * D2R)) / v / D2R
/** Bank angle (deg) that a coordinated turn needs for an observed track rate (deg/s). */
export const bankFromRate = (v: number, rateDeg: number) => Math.atan((v * rateDeg * D2R) / G0) / D2R
export const loadFactor = (bank: number) => 1 / Math.cos(bank * D2R)

/** Geometric flight-path angle (deg) over the ground. */
export const pathAngle = (vsFpm: number, gsKt: number) =>
  gsKt > 1 ? Math.atan((vsFpm * FT_M) / 60 / (gsKt * KT_MS)) / D2R : 0

/** Wind triangle. Directions in degrees true, wind given as the direction it blows FROM. */
export function airVector(gsKt: number, trackDeg: number, windKt: number, windFrom: number) {
  const gx = gsKt * Math.sin(trackDeg * D2R)
  const gy = gsKt * Math.cos(trackDeg * D2R)
  const wx = -windKt * Math.sin(windFrom * D2R)
  const wy = -windKt * Math.cos(windFrom * D2R)
  const ax = gx - wx
  const ay = gy - wy
  return {
    tas: Math.hypot(ax, ay),
    heading: (Math.atan2(ax, ay) / D2R + 360) % 360,
    headwind: windKt * Math.cos((windFrom - trackDeg) * D2R),
    crosswind: windKt * Math.sin((windFrom - trackDeg) * D2R),
  }
}
