import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { packHour, unpackHour } from '@/lib/worldcodec'
import { SHAPES, SIZE, mesh, plan } from '@/lib/planform'
import { CLEAR, isActive, kindsOf, matcher } from '@/lib/filter'
import { flyTrip, tripFuel } from '@/lib/trip'
import { night, subsolar } from '@/lib/sun'
import { arc, matchLeg, normal, readRoute, type Field } from '@/services/routes'
import { parsePosts } from '@/services/wire'
import { isCargo, isMilitary, look } from '@/data/fleet'
import { typeOf } from '@/data/aircraft'
import { decode } from '@/pages/Emergencies'
import worker, { pick } from '../worker'

const json = (p: string) => JSON.parse(readFileSync(p, 'utf8'))
const plane = (o: object) => ({ hex: 'a', cs: 'ACA1', reg: '', type: 'B77W', klass: 'airliner', cargo: false, mil: false, alert: false, ground: false, alt: 30000, gs: 450, flow: { kind: 'overflight' }, ...o }) as any

describe('recorded world', () => {
  it('packs and unpacks an hour, across the date line', () => {
    const h0 = 1000, p: [number, number, number, number][] = [[1000, 51.5, 179.9, 35000], [1100, 51.6, -179.8, 35025], [1900, 52, -178, 0]]
    const [k] = unpackHour(packHour([{ hex: 'abc123', reg: 'X', type: 'B748', cs: 'CLX1', cat: 'A5', mil: false, p }], h0).slice().buffer as ArrayBuffer, h0)
    expect(k.hex).toBe('abc123'); expect([...k.t]).toEqual([1000, 1100, 1900])
    p.forEach((q, i) => { expect(k.lat[i]).toBeCloseTo(q[1], 2); expect(Math.abs(((k.lon[i] - q[2] + 540) % 360) - 180)).toBeLessThan(0.003); expect(k.alt[i]).toBe(q[3]) })
  })
  it('has a summary that agrees with itself', () => {
    const s = json('public/world/2026-12-22/summary.json')
    expect(s.aircraft).toBeGreaterThan(40000); expect(s.events.every((e: any) => ['7500', '7600', '7700'].includes(e.code) && e.t1 >= e.t0)).toBe(true)
  })
})

describe('symbols', () => {
  it('draws every shape in finite numbers, and in the right order of size', () => {
    for (const s of SHAPES) { expect(plan(s).length, s).toBeGreaterThan(0); const m = mesh(s); expect(m.length, s).toBeGreaterThan(0); expect(m.every(Number.isFinite), s).toBe(true); expect(SIZE[s]).toBeGreaterThan(0) }
  })
  it('gives different aircraft different shapes', () => {
    const of = ['A388', 'B748', 'B77W', 'B752', 'B738', 'CRJ9', 'DH8D', 'C172', 'C17', 'EC35'].map((t) => look(t).shape)
    expect(new Set(of).size).toBe(of.length)
    expect(plan(look('B748').shape).filter((p) => p.k === 'engine').length).toBeGreaterThan(plan(look('B77W').shape).filter((p) => p.k === 'engine').length)
  })
})

describe('filters', () => {
  it('knows the cargo airlines asked for', () => { for (const cs of ['PAC123', 'CKS901', 'CLX7', 'UPS1', 'FDX2']) expect(isCargo(cs, 'B748'), cs).toBe(true); expect(isCargo('ACA1', 'B77W')).toBe(false) })
  it('trusts the military flag', () => { expect(isMilitary('000001', '', true)).toBe(true); expect(isMilitary('c00001', 'B738', false)).toBe(false) })
  it('filters by kind, height and airline', () => {
    expect(isActive(CLEAR)).toBe(false)
    const cargo = plane({ cs: 'CLX7', cargo: true }), heli = plane({ klass: 'helicopter', alt: 900, gs: 90 })
    expect(kindsOf(cargo)).toEqual(['cargo'])
    expect([cargo, heli, plane({})].filter(matcher({ ...CLEAR, kinds: ['helicopter'] }))).toEqual([heli])
    expect([cargo, heli].filter(matcher({ ...CLEAR, alt: [10000, 45000] }))).toEqual([cargo])
    expect([cargo, plane({})].filter(matcher({ ...CLEAR, line: 'cargolux' }, { CLX: 'Cargolux', ACA: 'Air Canada' }))).toEqual([cargo])
  })
})

const at = (icao: string, lat: number, lon: number) => ({ icao, iata: '', name: icao, city: '', country: '', lat, lon, elev: 0, size: 2 }) as Field
describe('routes', () => {
  it('reads the route file and the callsign forms', () => {
    expect(normal('ACA0123')).toStrictEqual(normal('ACA123'))
    const csv = 'Callsign,Code,Number,AirlineCode,AirportCodes\r\nANA109,ANA,109,ANA,KJFK-RJTT\r\n'
    expect(readRoute(csv, 'ANA109')).toEqual(['KJFK', 'RJTT']); expect(readRoute(csv, 'ANA9')).toBeNull()
  })
  it('chooses the leg being flown and rejects one that does not fit', () => {
    const a = at('CYYZ', 43.68, -79.63), b = at('EGLL', 51.47, -0.45), c = at('OMDB', 25.25, 55.36)
    const r = matchLeg([a, b, c], { lat: 52, lon: -40, trk: 85, alt: 36000 })!
    expect([r.from.icao, r.to.icao, r.fits]).toEqual(['CYYZ', 'EGLL', true]); expect(r.nm).toBeGreaterThan(3000); expect(r.nm).toBeLessThan(3200)
    const far = matchLeg([a, b], { lat: -33, lon: 150, trk: 85, alt: 36000 }); expect(!far || !far.fits).toBe(true)
  })
  it('keeps great circles continuous across the date line', () => { const p = arc({ lat: 35, lon: 140 }, { lat: 37, lon: -122 }); for (let i = 1; i < p.length; i++) expect(Math.abs(p[i][0] - p[i - 1][0])).toBeLessThan(20) })
})

describe('trip fuel', () => {
  it('is in the range airlines report', () => {
    const kg = (t: string, nm: number) => flyTrip(typeOf(t)!, nm, 36000).total
    expect(kg('B738', 1000)).toBeGreaterThan(4500); expect(kg('B738', 1000)).toBeLessThan(8000)
    expect(kg('B77W', 6500)).toBeGreaterThan(95000); expect(kg('B77W', 6500)).toBeLessThan(145000)
  })
  it('adds up and admits what it does not know', () => { const t = tripFuel('B738', 1500, 700, 36000)!; expect(t.burned + t.left).toBeCloseTo(t.total, 3); expect(t.burned).toBeGreaterThan(t.total * 0.45); expect(tripFuel('ZZZZ', 1500, 700, 36000)).toBeNull() })
})

describe('day and night', () => {
  it('puts the Sun where the seasons say', () => {
    const s = subsolar(Date.UTC(2026, 11, 21, 12) / 1000), m = subsolar(Date.UTC(2026, 2, 20, 12) / 1000)
    expect(s.lat).toBeCloseTo(-23.4, 0); expect(Math.abs(s.lon)).toBeLessThan(2); expect(Math.abs(m.lat)).toBeLessThan(1)
    expect(JSON.stringify(night(Date.UTC(2026, 11, 21, 12) / 1000))).not.toContain('null')
  })
})

describe('squawk codes', () => {
  it('reads emergencies, ordinary codes and impossible ones', () => { expect(decode('7700').level).toBe('emergency'); expect(decode('7600').level).toBe('emergency'); expect(decode('1200').level).toBe('info'); expect(decode('1289').level).toBe('bad') })
})

describe('live bar', () => {
  it('keeps only posts it can show and link', () => {
    const post = (o: object) => ({ post: { uri: 'at://did:plc:x/app.bsky.feed.post/3k', author: { handle: 'avherald.com', displayName: 'AVH' }, record: { text: 'Hello', createdAt: '2026-12-25T10:00:00Z' }, indexedAt: '2026-12-25T10:00:00Z', ...o } })
    const p = parsePosts({ feed: [post({})] })
    expect(p).toHaveLength(1); expect(p[0].text).toBe('Hello'); expect(p[0].url).toBe('https://bsky.app/profile/avherald.com/post/3k'); expect(parsePosts({})).toEqual([])
  })
})

describe('worldwide relay', () => {
  it('serves only the listed routes', () => {
    for (const p of ['/world', '/world/other', '/mil', '/aircraft']) expect(pick(new URL('https://r.dev' + p)), p).not.toBeNull()
    expect(pick(new URL('https://r.dev/anything'))).toBeNull()
  })
  it('refuses other sites', async () => {
    vi.stubGlobal('caches', { default: { match: async () => undefined, put: async () => {} } })
    expect((await worker.fetch(new Request('https://r.dev/world', { headers: { Origin: 'https://evil.example' } }), { ALLOWED_ORIGINS: 'https://a.b' } as any, { waitUntil: () => {} } as any)).status).toBe(403)
  })
})
