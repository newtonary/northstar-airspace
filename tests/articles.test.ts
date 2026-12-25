import { describe, expect, it } from 'vitest'
import { AIRCRAFT } from '@/data/aircraft'
import { ARTICLES, SUBJECTS } from '@/data/articles'
import { below, burnRate, flyMass, moments, sample, solveField, solvePlan, solvePlume, solveTank } from '@/lib/fuelpde'
import { AIR_PER_KG, CO2_PER_KG, contrail, flameTemp, H2O_PER_KG, satIce, satWater, sensible } from '@/lib/chem'
import { crackLife, touchdown } from '@/lib/mech'

const jet = AIRCRAFT.find((a) => a.id === 'b789')!
const L = 3e7 // m, constant range factor for the exact Breguet case

describe('fuel transport equation', () => {
  const err = (cells: number, scheme: 'upwind' | 'lax') => { const f = solveField((m) => m / L, 6e4, 26e4, 1e7, cells, 0.8, scheme); return Math.abs(sample(f, 1e7, 22e4) - 22e4 * Math.exp(-1 / 3)) }
  it('recovers the Breguet equation', () => { expect(err(200, 'lax')).toBeLessThan(5); expect(flyMass((m) => m / L, 22e4, 1e7)).toBeCloseTo(22e4 * Math.exp(-1 / 3), 3) })
  it('converges at first order with upwind and second with Lax–Wendroff', () => {
    expect(Math.log2(err(100, 'upwind') / err(200, 'upwind'))).toBeCloseTo(1, 0)
    expect(Math.log2(err(100, 'lax') / err(200, 'lax'))).toBeGreaterThan(1.8)
  })
  it('agrees with a flight integrated on its own for a real aircraft', () => {
    const b = (m: number) => burnRate(jet, m)
    const f = solveField(b, jet.oew * 0.5, jet.mtow, 9e6, 160, 0.8, 'lax')
    expect(Math.abs(sample(f, 9e6, 24e4) - flyMass(b, 24e4, 9e6))).toBeLessThan(20)
  })
})

describe('fuel uncertainty equation', () => {
  it('conserves probability and matches the exact mean and spread', () => {
    const X = 8e6, m0 = 22e4, eps = 0.05, ell = 4e5
    const p = solvePlume((m) => m / L, m0, 500, X, eps, ell, 13e4)
    const g = moments(p), k = X / L, mean = m0 * Math.exp(-k)
    // For b = m/L both terms scale with m, so ln m spreads with variance 2 eps² ell X / L².
    const sd = Math.sqrt((500 * Math.exp(-k)) ** 2 + mean ** 2 * ((2 * eps * eps * ell * X) / L / L))
    expect(p.total).toBeCloseTo(1, 6)
    expect(Math.abs(g.mean - mean)).toBeLessThan(40)
    expect(Math.abs(g.sd / sd - 1)).toBeLessThan(0.03)
    expect(below(p, g.mean)).toBeCloseTo(0.5, 1)
  })
})

describe('optimal cruise', () => {
  const calm = solvePlan(jet, 235000, 9e6, () => 0)!
  it('steps up as fuel burns off and beats every constant level', () => {
    expect(calm.path.at(-1)!.alt).toBeGreaterThan(calm.path[0].alt)
    expect(calm.fuel).toBeLessThanOrEqual(calm.best!.fuel + 1)
    expect(Math.abs(calm.value / calm.fuel - 1)).toBeLessThan(0.003)
  })
  it('burns more into a jet stream', () => { expect(solvePlan(jet, 235000, 9e6, (_, h) => 80 * Math.exp(-(((h - 37000) / 4000) ** 2)))!.fuel).toBeGreaterThan(calm.fuel) })
  it('puts a price on weight close to the exact 1 − e^(−x/L)', () => { expect(calm.price).toBeGreaterThan(0.15); expect(calm.price).toBeLessThan(0.45) })
  it('runs for every type at a typical mass', () => { for (const a of AIRCRAFT.filter((x) => !x.engines.powerKW)) expect(solvePlan(a, a.oew + 0.7 * (a.mtow - a.oew), 2e6, () => 0), a.id).not.toBeNull() })
})

describe('heat in a wing tank', () => {
  it('matches the lumped cooling law when the fuel is well mixed', () => {
    const { rows } = solveTank({ depth: 0.4, T0: 10, skin: -40, mix: 1e5, hours: 3 })
    const T = -40 + 50 * Math.exp((-2 * 60 * 3 * 3600) / (800 * 1850 * 0.4))
    expect(rows.at(-1)![20]).toBeCloseTo(T, 0)
  })
  it('cools without ringing', () => { const c = solveTank({ depth: 0.4, T0: 12, skin: -42, mix: 32, hours: 12, cells: 80 }).rows.map((r) => Math.min(...r)); c.forEach((v, i) => { if (i) expect(v).toBeLessThanOrEqual(c[i - 1] + 1e-6) }) })
  it('never passes the skin temperature', () => { for (const mix of [1, 30, 300]) expect(Math.min(...solveTank({ depth: 0.3, T0: 15, skin: -45, mix, hours: 14 }).rows.at(-1)!)).toBeGreaterThanOrEqual(-45.01) })
})

describe('chemistry', () => {
  it('balances the fuel', () => { expect(CO2_PER_KG).toBeCloseTo(3.16, 2); expect(H2O_PER_KG).toBeCloseTo(1.24, 2); expect(AIR_PER_KG).toBeCloseTo(14.6, 1) })
  it('has enthalpies that start at zero and join up', () => {
    for (const [g, T] of [['N2', 2000], ['O2', 2000], ['CO2', 1200], ['H2O', 1700]] as const) expect(Math.abs(sensible(g, T - 0.01) - sensible(g, T + 0.01)), g).toBeLessThan(0.6)
    expect(sensible('CO2', 298.15)).toBeCloseTo(0, 1)
    expect(sensible('N2', 1000)).toBeCloseTo(21.5, 0)
    expect(sensible('H2O', 1000)).toBeCloseTo(26, 0)
  })
  it('gives a plausible flame temperature', () => { expect(flameTemp(1, 298.15)).toBeGreaterThan(2330); expect(flameTemp(1, 298.15)).toBeLessThan(2480); expect(flameTemp(0.4, 850)).toBeLessThan(flameTemp(0.6, 850)) })
  it('matches the published contrail threshold fit', () => {
    expect(satWater(273.16)).toBeCloseTo(611.7, 0); expect(satIce(273.16)).toBeCloseTo(611.7, 0)
    const c = contrail(23840, 218, 1.1, 0.35), l = Math.log(c.G - 0.053)
    expect(c.Tm).toBeCloseTo(226.69 + 9.43 * l + 0.72 * l * l, 0)
    expect(c.persists).toBe(true)
    expect(contrail(23840, 240, 1.1, 0.35).forms).toBe(false)
  })
})

describe('mechanics', () => {
  it('absorbs the touchdown energy within the strut and tyres', () => {
    const r = touchdown(31000, 3.05, 42000)
    expect(r.bottomed).toBe(false); expect(r.nz).toBeGreaterThan(1); expect(r.nz).toBeLessThan(2.6)
    expect(touchdown(31000, 1, 42000).peak).toBeLessThan(r.peak)
  })
  it('shortens crack life with the cube of stress', () => { expect(crackLife(80, 1e-3).cycles(0.01) / crackLife(160, 1e-3).cycles(0.01)).toBeCloseTo(8, 5) })
})

describe('article sections', () => {
  it('puts every article in a section and leaves none empty', () => { for (const s of SUBJECTS) expect(ARTICLES.filter((a) => a.subject === s.id).length, s.id).toBeGreaterThan(1) })
})
