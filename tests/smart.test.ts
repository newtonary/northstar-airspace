import fs from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { envelope, gaps, GRID, peakHour, profile, quality, quantile, rose, unusual, usability, weights } from '@/lib/analytics'
import { endsFor, runwayEnd } from '@/data/runways'
import { unpack } from '@/lib/codec'
import { project } from '@/lib/geo'
import type { Obs } from '@/lib/swob'
import type { Flight } from '@/lib/flight'

const end = runwayEnd('CYYZ', '24L')
/** A textbook three-degree approach at constant speed. */
function straight(lift = 0, gs = 140): Flight {
  const pts = Array.from({ length: 121 }, (_, i) => {
    const d = 12 - i * 0.1, [lat, lon] = project(end.lat, end.lon, (end.hdg + 180) % 360, d)
    const h = d * 6076.12 * Math.tan(Math.PI / 60) + 50 + lift
    return { t: i * (360 / gs), lat, lon, alt: end.elev + h, msl: end.elev + h, gs, trk: end.hdg, vr: -740 }
  })
  return { hex: 'a', cs: 'T', reg: '', type: 'A320', pts }
}
const obs = (t: number, ws: number, wd: number, gust = NaN) => ({ t, ws, wd, gust }) as Obs

describe('analytics', () => {
  it('interpolates quantiles', () => { expect(quantile([1, 2, 3, 4], 0.5)).toBe(2.5); expect(quantile([5], 0.9)).toBe(5); expect(quantile([], 0.5)).toBeNaN() })
  it('samples a profile by distance to go', () => {
    const p = profile('x', straight(), end)!
    expect(p.v.height[GRID.indexOf(5)]).toBeCloseTo(5 * 318.4 + 50, -1.5)
    expect(p.v.speed[GRID.indexOf(5)]).toBeCloseTo(140, 3)
    expect(p.v.energy[GRID.indexOf(5)] - p.v.height[GRID.indexOf(5)]).toBeCloseTo((140 * 0.514444) ** 2 / 2 / 9.80665 / 0.3048, 0)
    expect(p.v.height[GRID.indexOf(15)]).toBeNaN()
  })
  it('orders the bands and finds the odd one out', () => {
    const ps = [...Array.from({ length: 20 }, (_, i) => profile(`n${i}`, straight(i * 5), end)!), profile('odd', straight(1500), end)!]
    for (const b of envelope(ps, 'height')) { expect(b.p10).toBeLessThanOrEqual(b.p25); expect(b.p25).toBeLessThanOrEqual(b.p50); expect(b.p50).toBeLessThanOrEqual(b.p75); expect(b.p75).toBeLessThanOrEqual(b.p90) }
    const u = unusual(ps)
    expect(u[0]).toMatchObject({ id: 'odd', metric: 'height', high: true })
  })
  it('needs eight tracks before drawing a band', () => expect(envelope([profile('a', straight(), end)!], 'height')).toEqual([]))
  it('judges approach quality', () => {
    expect(quality(straight(), end)).toEqual({ line: true, path: true, sink: true, speed: true })
    const f = straight(); f.pts.forEach((p) => { p.vr = -1500 })
    expect(quality(f, end)!.sink).toBe(false)
  })
  it('measures spacing per runway and the busiest hour', () => {
    expect(gaps([{ t: 0, rwy: 'A' }, { t: 50, rwy: 'B' }, { t: 90, rwy: 'A' }, { t: 5000, rwy: 'A' }])).toEqual([{ rwy: 'A', gap: 90, t: 90 }])
    expect(peakHour([0, 100, 3599, 3600, 9000])).toEqual({ n: 3, t: 0 })
    expect(peakHour([])).toMatchObject({ n: 0 })
  })
  it('weights readings by time so special reports do not count double', () => {
    const o = [obs(0, 10, 270), obs(600, 10, 270), obs(3600, 10, 90), obs(20000, 0, 0)]
    expect(weights(o).map((x) => +x.toFixed(3))).toEqual([0.167, 0.833, 1, 1])
    const r = rose(o)
    expect(r.bins[12].reduce((a, b) => a + b)).toBeCloseTo(1 / 3); expect(r.bins[4].reduce((a, b) => a + b)).toBeCloseTo(1 / 3); expect(r.calm).toBeCloseTo(1 / 3)
  })
  it('works out which runway the wind favours', () => {
    const u = usability([obs(0, 25, 226), obs(3600, 25, 226)], endsFor('CYYZ'))
    const w = u.rows.find((r) => r.ids.includes('24L'))!, x = u.rows.find((r) => r.ids.includes('33L'))!
    expect(w.best).toBeCloseTo(1); expect(w.over).toBe(0); expect(x.over).toBeCloseTo(1); expect(u.none).toBe(0)
  })
  it('gives sensible answers on the recorded day', () => {
    const tr = JSON.parse(fs.readFileSync('public/archive/2026-12-22/trk-CYYZ-24L.json', 'utf8'))
    const list = Object.entries(tr) as [string, any][]
    const ps = list.map(([id, f]) => profile(id, unpack(f.f ?? f, 0), end)).filter((p) => p !== null)
    expect(ps.length).toBeGreaterThan(100)
    const five = envelope(ps, 'height').find((b) => b.x === 5)!
    expect(five.p50).toBeGreaterThan(1300); expect(five.p50).toBeLessThan(2000)
  })
})

describe('day paths', () => {
  it('stay inside the region and in time order', () => {
    const all = JSON.parse(fs.readFileSync('public/archive/2026-12-22/paths.json', 'utf8')) as number[][]
    expect(all.length).toBeGreaterThan(1000)
    for (const p of all) {
      expect(p.length % 4).toBe(0)
      let [t, a, o, z] = p
      for (let i = 4; i < p.length; i += 4) { expect(p[i]).toBeGreaterThanOrEqual(0); t += p[i]; a += p[i + 1]; o += p[i + 2]; z += p[i + 3] }
      expect(t).toBeLessThanOrEqual(8640); expect(a / 1e4).toBeGreaterThan(42); expect(a / 1e4).toBeLessThan(45.2); expect(o / 1e4).toBeLessThan(-77); expect(z).toBeLessThan(600)
    }
  })
})
