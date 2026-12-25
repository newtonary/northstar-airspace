import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { bankFromRate, casToTas, isa, tasToCas, turnRadius, turnRate } from '@/lib/aero'
import { angDiff, bearing, distNm, project, runwayFrame } from '@/lib/geo'
import { parseMetar, parseTaf } from '@/lib/metar'
import { approachStats, findHolds, findLanding, type Flight, type Pt } from '@/lib/flight'
import { pack, unpack, type PackedFlight } from '@/lib/codec'
import { entry, flyHold } from '@/lib/hold'
import { fuelPoint, integrateFuel, typicalMass } from '@/lib/fuel'
import { AIRCRAFT } from '@/data/aircraft'
import { endsFor } from '@/data/runways'
import { parseV2 } from '@/services/traffic'

const a320 = AIRCRAFT.find((a) => a.id === 'a320')!

describe('geodesy', () => {
  it('inverts project with distance and bearing', () => {
    const [la, lo] = project(43.68, -79.63, 237, 12)
    expect(distNm(43.68, -79.63, la, lo)).toBeCloseTo(12, 2)
    expect(bearing(43.68, -79.63, la, lo)).toBeCloseTo(237, 1)
  })
  it('wraps angle differences', () => { expect(angDiff(350, 10)).toBeCloseTo(-20); expect(angDiff(10, 350)).toBeCloseTo(20) })
  it('places a point on the extended centreline', () => {
    const thr = { lat: 43.68, lon: -79.63, hdg: 47 }, [la, lo] = project(43.68, -79.63, 227, 5)
    const f = runwayFrame(la, lo, thr)
    expect(f.along).toBeCloseTo(5, 1); expect(Math.abs(f.cross)).toBeLessThan(0.02)
  })
})

describe('aerodynamics', () => {
  it('matches the standard atmosphere tables', () => {
    expect(isa(0).rho).toBeCloseTo(1.225, 3)
    expect(isa(11000).T).toBeCloseTo(216.65, 1)
    expect(isa(11000).rho).toBeCloseTo(0.3639, 3)
  })
  it('converts airspeed there and back', () => {
    expect(casToTas(270, 35000)).toBeGreaterThan(440); expect(casToTas(270, 35000)).toBeLessThan(470)
    expect(tasToCas(casToTas(250, 20000), 20000)).toBeCloseTo(250, 1)
  })
  it('computes a coordinated turn', () => {
    expect(turnRadius(100, 25)).toBeCloseTo(2187, -1)
    expect(bankFromRate(100, turnRate(100, 25))).toBeCloseTo(25, 6)
  })
})

describe('METAR and TAF', () => {
  it('decodes a winter report', () => {
    const m = parseMetar('METAR CYYZ 251500Z 24015G25KT 1 1/2SM -SN BLSN BKN008 OVC020 M05/M07 A2978 RMK SN4SC4 SLP094')
    expect(m).toMatchObject({ station: 'CYYZ', windDir: 240, windKt: 15, gustKt: 25, visSm: 1.5, ceilingFt: 800, tempC: -5, dewC: -7, category: 'IFR' })
    expect(m.wx.join(' ')).toMatch(/light snow.*blowing snow/)
    expect(m.tokens.some((t) => t.text === 'Not decoded')).toBe(false)
  })
  it('handles calm, clear and automated reports', () => {
    expect(parseMetar('CYHM 250800Z AUTO 00000KT 9SM CLR 02/M01 A3012')).toMatchObject({ auto: true, windKt: 0, category: 'VFR' })
  })
  it('splits a TAF into periods', () => {
    expect(parseTaf('TAF CYYZ 251140Z 2512/2618 24012KT P6SM SCT030 TEMPO 2512/2516 2SM -SN FM251800 27015G25KT P6SM BKN040').length).toBeGreaterThanOrEqual(3)
  })
})

/** A synthetic 3 degree approach at 140 kt, used only in tests. */
function ils(id: string): Pt[] {
  const r = endsFor('CYYZ').find((x) => x.id === id)!
  return Array.from({ length: 80 }, (_, i) => {
    const d = 10 - (i * 5 * 140) / 3600, [lat, lon] = project(r.lat, r.lon, r.hdg + 180, Math.max(d, 0))
    const h = Math.max(0, d) * 6076 * Math.tan((3 * Math.PI) / 180) + 50
    return { t: i * 5, lat, lon, alt: r.elev + h, msl: r.elev + h, gs: 140, trk: r.hdg, vr: -743 }
  })
}
describe('trajectory analysis', () => {
  it.each(['24L', '24R', '23', '05', '33R'])('identifies a landing on %s', (id) => {
    const pts = ils(id), l = findLanding(pts, endsFor('CYYZ'))
    expect(l?.runway.id).toBe(id)
    expect(approachStats(pts, l!).angle).toBeCloseTo(3, 1)
  })
  it('does not call an overflight a landing', () => {
    expect(findLanding(ils('24L').map((p) => ({ ...p, alt: 9000, msl: 9000 })), endsFor('CYYZ'))).toBeNull()
  })
  it('finds the real holding pattern in the archive, and none in a straight approach', () => {
    const rows = JSON.parse(readFileSync('public/archive/2026-12-05/holds.json', 'utf8')) as { track: PackedFlight; laps: number }[]
    const best = rows.sort((a, b) => b.laps - a.laps)[0]
    const h = findHolds(unpack(best.track, 0).pts)
    expect(Math.max(...h.map((x) => x.laps))).toBeGreaterThanOrEqual(7)
    expect(findHolds(ils('05'))).toHaveLength(0)
  })
  it('survives packing', () => {
    const f: Flight = { hex: 'c00001', cs: 'TEST1', reg: 'C-TEST', type: 'A320', pts: ils('24L').map((p) => ({ ...p, t: p.t + 1000 })) }
    const g = unpack(pack(f, 1000), 1000)
    f.pts.forEach((p, i) => { expect(g.pts[i].t).toBe(p.t); expect(Math.abs(g.pts[i].lat - p.lat)).toBeLessThan(6e-5); expect(Math.abs(g.pts[i].alt - p.alt)).toBeLessThan(13) })
  })
})

describe('holding', () => {
  it('uses the standard entry sectors', () => {
    expect(entry(150, 360, 1)).toBe('Teardrop'); expect(entry(230, 360, 1)).toBe('Parallel')
    expect(entry(20, 360, 1)).toBe('Direct'); expect(entry(210, 360, -1)).toBe('Teardrop')
  })
  it('takes four minutes in still air and corrects for wind', () => {
    const base = { tas: 180, ws: 0, wd: 0, inbound: 360, dir: 1 as const, legS: 60, bank: 25, correct: true }
    expect(flyHold(base).total).toBeGreaterThan(225); expect(flyHold(base).total).toBeLessThan(255)
    expect(Math.abs(flyHold({ ...base, ws: 30, wd: 180 }).inS - 60)).toBeLessThan(4)
  })
})

describe('fuel', () => {
  it('gives a believable A320 cruise', () => {
    const p = fuelPoint(a320, 65000, 450, 36000)
    expect(p.feasible).toBe(true); expect(p.ff * 3600).toBeGreaterThan(2000); expect(p.ff * 3600).toBeLessThan(3000)
  })
  it.each(AIRCRAFT.map((a) => [a.id, a] as const))('%s burns more in a climb than a descent', (_, a) => {
    const m = typicalMass(a), v = a.engines.powerKW ? 210 : 300
    expect(fuelPoint(a, m, v, 12000, 1000).ff).toBeGreaterThan(fuelPoint(a, m, v, 12000, -1000).ff)
  })
  it('accumulates over time', () => {
    expect(integrateFuel(a320, 65000, [0, 600, 1200].map((t) => ({ t, tas: 450, alt: 36000, vs: 0 })))).toBeTruthy()
  })
})

describe('live feed parser', () => {
  it('keeps reported positions, times them by age and skips aircraft without one', () => {
    const { list } = parseV2({ now: 1797897600000, ac: [
      { hex: 'c0', flight: 'ACA1  ', lat: 43.6, lon: -79.6, alt_baro: 3000, gs: 160, track: 57, baro_rate: -700, seen_pos: 4 }, { hex: 'c1', alt_baro: 1000 }, { hex: 'c2', lat: 43.7, lon: -79.6, alt_baro: 'ground' }] })
    expect(list).toHaveLength(2)
    expect(list[0]).toMatchObject({ cs: 'ACA1', t: 1797897596, alt: 3000 })
    expect(list[1].ground).toBe(true)
  })
})
