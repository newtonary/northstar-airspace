import { describe, expect, it } from 'vitest'
import { AIRCRAFT } from '@/data/aircraft'
import { step, trim } from '@/lib/sim'
import { typicalMass } from '@/lib/fuel'
import { D2R, FT_M, KT_MS } from '@/lib/geo'

const ctl = { flaps: 0, gear: false, brakes: false, ws: 0, wd: 0 }
describe('flight simulator', () => {
  it.each(AIRCRAFT.map((a) => [a.id, a] as const))('%s stays level when trimmed', (_, a) => {
    const t = trim(a, typicalMass(a), 270, 10000, 0, ctl)
    let s = t.s
    for (let i = 0; i < 2400; i++) s = step(a, s, { ...ctl, throttle: t.throttle, alpha: t.alpha, bank: 0 }, 0.05)
    expect(Math.abs(s.h / FT_M - 10000)).toBeLessThan(60)
  })
  it('has a phugoid close to the Lanchester period', () => {
    const a = AIRCRAFT.find((x) => x.id === 'a320')!, t = trim(a, typicalMass(a), 290, 10000, 0, ctl)
    let s = { ...t.s, V: t.s.V + 12 }
    const cross: number[] = []
    for (let i = 0; i < 6000; i++) { const n = step(a, s, { ...ctl, throttle: t.throttle, alpha: t.alpha, bank: 0 }, 0.05); if (s.gam > 0 && n.gam <= 0) cross.push(n.t); s = n }
    const T = cross[1] - cross[0], L = (Math.PI * Math.SQRT2 * 290 * KT_MS) / 9.80665
    expect(T / L).toBeGreaterThan(0.85); expect(T / L).toBeLessThan(1.15)
  })
  it('turns at g tan(phi) / V', () => {
    const a = AIRCRAFT.find((x) => x.id === 'a320')!, t = trim(a, typicalMass(a), 240, 6000, 0, ctl, 25)
    let s = t.s
    for (let i = 0; i < 200; i++) s = step(a, s, { ...ctl, throttle: t.throttle, alpha: t.alpha, bank: 25 }, 0.05)
    expect(s.chi / 10).toBeCloseTo((9.80665 * Math.tan(25 * D2R)) / (240 * KT_MS), 3)
  })
})
