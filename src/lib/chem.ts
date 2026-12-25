/** Combustion and contrail relations used by the chemistry articles. */

/** Jet A-1 represented as C12H23, a common average formula. */
export const FUEL = { C: 12, H: 23, M: 12 * 12.011 + 23 * 1.008, LHV: 43.2e6 }
const O2 = FUEL.C + FUEL.H / 4
export const CO2_PER_KG = (FUEL.C * 44.009) / FUEL.M
export const H2O_PER_KG = ((FUEL.H / 2) * 18.015) / FUEL.M
export const AIR_PER_KG = (O2 * (31.998 + 3.76 * 28.013)) / FUEL.M

// NIST Shomate coefficients A to F and H; sensible enthalpy in kJ/mol above 298.15 K.
type S = [number, number, number, number, number, number, number]
const SH: Record<string, [number, S, S]> = {
  N2: [2000, [19.50583, 19.88705, -8.598535, 1.369784, 0.527601, -4.935202, 0], [35.51872, 1.128728, -0.196103, 0.014662, -4.55376, -18.97091, 0]],
  O2: [2000, [30.03235, 8.772972, -3.988133, 0.788313, -0.741599, -11.32468, 0], [20.91111, 10.72071, -2.020498, 0.146449, 9.245722, 5.337651, 0]],
  CO2: [1200, [24.99735, 55.18696, -33.69137, 7.948387, -0.136638, -403.6075, -393.5224], [58.16639, 2.720074, -0.492289, 0.038844, -6.447293, -425.9186, -393.5224]],
  H2O: [1700, [30.092, 6.832514, 6.793435, -2.53448, 0.082139, -250.881, -241.8264], [41.96426, 8.622053, -1.49978, 0.098119, -11.15764, -272.1797, -241.8264]],
}
export function sensible(gas: keyof typeof SH, T: number) {
  const [split, lo, hi] = SH[gas], c = T < split ? lo : hi, t = T / 1000
  return c[0] * t + (c[1] * t * t) / 2 + (c[2] * t ** 3) / 3 + (c[3] * t ** 4) / 4 - c[4] / t + c[5] - c[6]
}

/** Lean adiabatic flame temperature, K, for complete combustion without dissociation. phi is at most 1. */
export function flameTemp(phi: number, T3: number) {
  const o = O2 / phi, n = 3.76 * o
  const need = (FUEL.LHV * FUEL.M) / 1e6 + o * sensible('O2', T3) + n * sensible('N2', T3)
  let lo = T3, hi = 3600
  for (let i = 0; i < 50; i++) {
    const T = (lo + hi) / 2
    const has = FUEL.C * sensible('CO2', T) + (FUEL.H / 2) * sensible('H2O', T) + (o - O2) * sensible('O2', T) + n * sensible('N2', T)
    if (has < need) lo = T; else hi = T
  }
  return lo
}
/** Thermal NO formation rate relative to a reference temperature, Zeldovich mechanism with equilibrium O atoms. */
export const noRate = (T: number, ref = 1900) => Math.sqrt(ref / T) * Math.exp(69090 / ref - 69090 / T)

/** Saturation vapour pressure, Pa, over supercooled water and over ice (Murphy and Koop, 2005). T in K. */
export const satWater = (T: number) => Math.exp(54.842763 - 6763.22 / T - 4.21 * Math.log(T) + 0.000367 * T + Math.tanh(0.0415 * (T - 218.8)) * (53.878 - 1331.22 / T - 9.44523 * Math.log(T) + 0.014025 * T))
export const satIce = (T: number) => Math.exp(9.550426 - 5723.265 / T + 3.53068 * Math.log(T) - 0.00728332 * T)

/** Schmidt–Appleman criterion. p in Pa, T in K, rhi as a fraction, eta overall propulsion efficiency. */
export function contrail(p: number, T: number, rhi: number, eta: number) {
  const G = (1004 * p * H2O_PER_KG) / (0.622 * FUEL.LHV * (1 - eta))
  // Warmest point where the mixing line can touch water saturation: slope of the curve equals G.
  let lo = 200, hi = 280
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if ((satWater(m + 0.05) - satWater(m - 0.05)) / 0.1 < G) lo = m; else hi = m }
  const Tm = lo, e = rhi * satIce(T)
  const forms = T <= Tm && e >= satWater(Tm) - G * (Tm - T)
  // Threshold ambient temperature at this humidity.
  let a = 180, b = Tm
  for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (rhi * satIce(m) >= satWater(Tm) - G * (Tm - m)) a = m; else b = m }
  return { G, Tm, e, forms, persists: forms && rhi >= 1, limit: a }
}
