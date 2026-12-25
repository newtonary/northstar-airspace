import { describe, expect, it } from 'vitest'
import { HUBS, hubPath } from '@/data/hubs'
import { NOTES } from '@/data/hubNotes'
import { COMMS } from '@/data/hubComms'
import { WORLD_LANDMARKS } from '@/data/landmarks'
import raw from '@/data/hubRunways.json'
import { crossings, densityAltitude, landingRate, parallels, pathHeight, pipe, sinkRate, stopDistance, stripHdg, windOn, type Strip } from '@/lib/airfield'
import { angDiff, distNm } from '@/lib/geo'

const RW = raw as unknown as Record<string, Strip[]>
const sep = (icao: string, a: string, b: string) => parallels(RW[icao]).find((p) => [p.a, p.b].every((r) => r.ids.includes(a) || r.ids.includes(b)))!.sep

describe('world airports', () => {
  it('has 50 ranked airports, each with runways and either notes or its own page', () => {
    expect(HUBS.map((h) => h.rank)).toEqual(Array.from({ length: 50 }, (_, i) => i + 1))
    expect(HUBS.every((h, i) => !i || h.pax <= HUBS[i - 1].pax + 0.02)).toBe(true)
    for (const h of HUBS) { expect(RW[h.icao].length, h.iata).toBeGreaterThan(1); expect(!!NOTES[h.iata] || hubPath(h) === '/airports/cyyz', h.iata).toBe(true) }
  })
  it('places runways near the airport and in the direction of their numbers', () => {
    for (const h of HUBS) for (const r of RW[h.icao]) {
      const d = stripHdg(r)
      if (d === null) continue
      expect(distNm(h.lat, h.lon, ...r.a!), `${h.iata} ${r.ids}`).toBeLessThan(5)
      expect(Math.abs(angDiff(d, parseInt(r.ids[0]) * 10)), `${h.iata} ${r.ids}`).toBeLessThan(28) // São Paulo has 22° of magnetic variation
    }
  })
  it('names only ILS ends that exist, once each', () => {
    for (const h of HUBS) {
      const n = NOTES[h.iata]; if (!n) continue
      const ends = Object.values(n.ils).flatMap((x) => x!.split(' '))
      expect(new Set(ends).size, h.iata).toBe(ends.length)
      for (const e of ends) expect(RW[h.icao].flatMap((r) => r.ids), h.iata).toContain(e)
      expect(n.src.every(([, u]) => u.startsWith('https://')), h.iata).toBe(true)
    }
  })
  it('puts landmarks within reach of their airport', () => {
    for (const h of HUBS) if (NOTES[h.iata]) expect(WORLD_LANDMARKS.some((l) => l.ap === h.iata), h.iata).toBe(true)
    for (const l of WORLD_LANDMARKS) { const h = HUBS.find((x) => x.iata === l.ap)!; expect(distNm(h.lat, h.lon, l.lat, l.lon), l.name).toBeLessThan(75) }
  })
  it('lists airband frequencies only', () => {
    for (const c of COMMS) for (const [, f] of c.freqs) for (const x of f.split(', ')) { expect(+x, c.iata).toBeGreaterThanOrEqual(108); expect(+x, c.iata).toBeLessThan(137) }
  })
})

describe('airport mechanics', () => {
  it('finds published runway spacings', () => {
    expect(sep('OMDB', '12L', '12R')).toBeGreaterThan(360); expect(sep('OMDB', '12L', '12R')).toBeLessThan(410)
    expect(sep('EGLL', '09L', '09R')).toBeGreaterThan(1380); expect(sep('EGLL', '09L', '09R')).toBeLessThan(1450)
    expect(sep('KSFO', '28L', '28R')).toBeCloseTo(229, -1)
    expect(sep('OTHH', '16L', '16R')).toBeGreaterThan(1900)
  })
  it('knows which runways cross', () => {
    expect(crossings(RW.KSFO)).toHaveLength(4); expect(crossings(RW.VABB)).toHaveLength(1); expect(crossings(RW.KDEN)).toHaveLength(0); expect(crossings(RW.KATL)).toHaveLength(0)
  })
  it('computes glide path, wind and density altitude', () => {
    expect(pathHeight(1, 3)).toBeCloseTo(368, 0); expect(sinkRate(140, 3)).toBeCloseTo(743, 0)
    expect(windOn(270, 300, 20).head).toBeCloseTo(17.32, 1); expect(windOn(270, 300, 20).cross).toBeCloseTo(10, 5)
    expect(densityAltitude(0, 15)).toBeCloseTo(0, 0); expect(densityAltitude(5431, 4.24)).toBeCloseTo(5431, -2); expect(densityAltitude(5431, 35)).toBeGreaterThan(8500)
  })
  it('agrees with the Denver hydrant design figures', () => {
    const r = pipe((800 * 3.78541) / 60000, 0.154, 150)
    expect(r.v / 0.3048).toBeGreaterThan(5); expect(r.v / 0.3048).toBeLessThan(10)
    expect(r.f).toBeGreaterThan(0.014); expect(r.f).toBeLessThan(0.02)
  })
  it('limits landings by the slower of spacing and occupancy', () => {
    expect(landingRate(4, 140, 50).rate).toBeCloseTo(3600 / (102.86 + 10), 1); expect(landingRate(2.5, 160, 90).rate).toBeCloseTo(36, 5)
    expect(stopDistance(70, 0.5)).toBeCloseTo(132, 0)
  })
})
