import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { AIRCRAFT } from '@/data/aircraft'
import { PLACES } from '@/data/airports'
import { ARTICLES } from '@/data/articles'
import { fromCity, wordsCode } from '@/lib/citypage'
import { glide, gliderOf, options, reachOn, ringOf, usefulTime } from '@/lib/glide'
import { distNm } from '@/lib/geo'
import { look, passBy } from '@/lib/overhead'
import { allFail, bothEngines, decompress, heightOf, kOfN, takeoffField } from '@/lib/safety'
import { readCommons, readPlanespotters } from '@/services/photos'
import { inside, readHazards } from '@/services/hazards'
import { fromCopy } from '@/services/traffic'
import { setDrill, SOURCES } from '@/services/health'
import { safety, standing } from '@/pages/Status'
import { matches, clean } from '@/services/watch'
import { moments, type Incident } from '@/services/events'

const read = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'))
const none = new Set<never>()

describe('layers of backup', () => {
  it('gives every important feed at least five layers, and more than one network', () => {
    for (const g of ['Live aircraft', 'Forecast', 'Airport observations', 'Public warnings', 'Hazards aloft', 'Base map', 'Aircraft photos', 'Usual routes']) { const s = safety(g, {}, none); expect(s.of, g).toBeGreaterThanOrEqual(5); expect(s.paths, g).toBeGreaterThan(1) }
  })
  it('counts a layer out when it fails or is switched off', () => {
    const bad = { ok: 1, fail: 2, streak: 2, lastOk: 0, lastTry: 0, ms: [], note: '', until: 0 }
    expect(standing('open-meteo', { 'open-meteo': bad }, none)).toBe('down')
    expect(safety('Forecast', { 'open-meteo': bad }, new Set(['met-norway'])).factor).toBe(3)
    expect(standing('relay-aircraft', {}, none, false)).toBe('off')
  })
  it('names each layer once', () => { const ids = SOURCES.map((s) => s.id); expect(new Set(ids).size).toBe(ids.length) })
  it('forgets a drill when it ends', () => { setDrill(['routes']); setDrill([]); expect(standing('routes', {}, none)).toBe('ready') })
  it('asks the scheduled forecast for the same places as the site', () => { const p = read('scripts/places.json'); expect(p).toEqual(PLACES.map((x) => [x.lat, x.lon])) })
  it('reads the saved copy of the world', () => {
    const [a, b] = fromCopy({ now: 1000, ac: [['c01234', 'ACA1', 'C-GABC', 'A320', 43.6, -79.6, 12000, 300, 90, -1200, 0, '7700', 'A3', 940], ['ae0001', '', '', 'C17', 10, 10, -1, 0, 0, 0, 1, 0, 'A5', 990]] })
    expect(a).toMatchObject({ cs: 'ACA1', t: 940, alt: 12000, alert: true, from: 'copy' }); expect(b).toMatchObject({ ground: true, mil: true })
  })
  it('reads an Environment Canada city bulletin', () => {
    const v = (x: unknown) => ({ value: { en: x } }), h = (t: string, c: string, d: number) => ({ timestamp: t, condition: { en: c }, temperature: v(d), lop: v(40), wind: { speed: v(30), gust: v(60), direction: v('SW') } })
    const j = { features: [{ geometry: { coordinates: [-79.6, 43.7] }, properties: { currentConditions: { temperature: v(-0.5), pressure: v(101.1), relativeHumidity: v(60), wind: { speed: v(48), gust: v(63), bearing: v(240) } }, hourlyForecastGroup: { hourlyForecasts: [h('2026-12-25T23:00:00Z', 'Chance of flurries', 0), h('2026-12-26T00:00:00Z', 'Mainly cloudy', -2)] } } }] }
    const w = fromCity('CYYZ', j, 43.68, -79.63)
    expect(w.current).toMatchObject({ temperature_2m: -0.5, pressure_msl: 1011, wind_direction_10m: 240 }); expect(w.hourly.time[0]).toBe('2026-12-25T18:00'); expect(w.hourly.wind_direction_10m[0]).toBe(225); expect(w.daily.temperature_2m_min[0]).toBe(-2)
    expect(() => fromCity('X', j, 50, -100)).toThrow()
    expect([wordsCode('Sunny'), wordsCode('Heavy snow'), wordsCode('Risk of thunderstorms'), wordsCode('Cloudy')]).toEqual([0, 75, 95, 3])
  })
})

describe('photos of the exact aircraft', () => {
  const p = { photos: [{ thumbnail_large: { src: 'https://t.plnspttrs.net/1.jpg' }, link: 'https://www.planespotters.net/photo/1', photographer: 'A. Person' }] }
  it('keeps the credit and the link', () => { expect(readPlanespotters(p)).toMatchObject({ by: 'A. Person', link: 'https://www.planespotters.net/photo/1' }); expect(readPlanespotters({ photos: [] })).toBeNull() })
  it('refuses a photo with no photographer or an unsafe link', () => { expect(readPlanespotters({ photos: [{ ...p.photos[0], photographer: '' }] })).toBeNull(); expect(readPlanespotters({ photos: [{ ...p.photos[0], link: 'javascript:1' }] })).toBeNull() })
  it('accepts a Commons file only when its name holds the registration', () => {
    const f = (title: string) => ({ query: { pages: { 1: { index: 1, title, imageinfo: [{ width: 900, height: 600, thumburl: 'https://upload.wikimedia.org/x.jpg', descriptionurl: 'https://commons.wikimedia.org/x', extmetadata: { Artist: { value: 'B' }, LicenseShortName: { value: 'CC BY 4.0' } } }] } } } })
    expect(readCommons(f('File:SAS A320 OY-KAL.jpg'), 'OY-KAL')).toMatchObject({ licence: 'CC BY 4.0' }); expect(readCommons(f('File:SAS A320 OY-KALX.jpg'), 'OY-KAL')).toBeNull()
  })
})

describe('gliding', () => {
  const g = gliderOf('A333', 'airliner'), calm = glide(g, 34500, 0, () => null)
  it('comes close to the real A330 glide of 2001, about 19 minutes from the mid 30,000s', () => { expect(calm.minutes).toBeGreaterThan(16); expect(calm.minutes).toBeLessThan(23); expect(calm.still).toBeGreaterThan(75); expect(calm.still).toBeLessThan(115) })
  it('covers height times glide ratio in still air', () => { expect(calm.still).toBeCloseTo((34500 * 0.3048 * g.ld) / 1852, 6) })
  it('is carried downwind', () => {
    const w = glide(g, 34500, 0, () => ({ ws: 60, wd: 270 }))
    expect(reachOn(w, 90) - calm.still).toBeCloseTo((60 * w.minutes) / 60, 4); expect(calm.still - reachOn(w, 270)).toBeCloseTo((60 * w.minutes) / 60, 4)
    for (const [lo, la] of ringOf(calm, 45, -30)) expect(distNm(45, -30, la, lo)).toBeCloseTo(calm.still, 3)
  })
  it('separates fields in reach from fields out of reach', () => {
    const f = (icao: string, lat: number, rwy: number) => ({ icao, iata: '', name: '', city: '', country: '', lat, lon: 0, elev: 0, size: 2 as const, rwy })
    const o = options({ lat: 0, lon: 0, alt: 34500, gs: 450 }, g, calm, [f('FAR', 3, 9000), f('NEAR', 0.5, 9000), f('DIRT', 0.6, -9000), f('GONE', 20, 9000)])
    expect(o.map((x) => x.f.icao)).toEqual(['NEAR', 'DIRT', 'FAR']); expect(o[0].over).toBeGreaterThan(20000); expect(o[2].over).toBeLessThan(0); expect(o[1].fits).toBe(false)
  })
  it('gives less useful time higher up', () => { expect(usefulTime(12000)).toBe(Infinity); expect(usefulTime(35000)).toBeCloseTo(45, 5); expect(usefulTime(38000)).toBeLessThan(45) })
})

describe('the sums in the safety articles', () => {
  it('follows the exponential while the hole is choked', () => {
    const r = decompress({ alt: 40000, hole: 0.05, volume: 330, react: 1e6 }), p = (ft: number) => 101325 * (1 - (0.0065 * ft * 0.3048) / 288.15) ** 5.2559
    expect(p(r[20].cabin) / p(r[0].cabin)).toBeCloseTo(Math.exp((-20 * 0.75 * 0.05 * 198.6) / 330), 2)
    expect(r.at(-1)!.cabin).toBeCloseTo(40000, -2); expect(heightOf(101325)).toBeCloseTo(0, 0)
  })
  it('only lets the cabin climb while it is below the aircraft', () => {
    for (const hole of [0.002, 0.05, 2]) { const r = decompress({ alt: 37000, hole, volume: 330 }); expect(Math.max(...r.map((x) => x.cabin))).toBeLessThanOrEqual(37000.01); for (let i = 1; i < r.length; i++) if (r[i - 1].cabin > Math.max(r[i - 1].plane, r[i].plane) + 300) expect(r[i].cabin, `hole ${hole}, ${r[i].t} s`).toBeLessThanOrEqual(r[i - 1].cabin + 1) }
  })
  it('finds a balanced field for every jet at 60% load, shorter when light', () => {
    for (const a of AIRCRAFT.filter((x) => !x.engines.powerKW)) {
      const m = a.oew + 0.6 * (a.mtow - a.oew), f = takeoffField(a, m)
      expect(f.balanced, a.id).not.toBeNull(); expect(f.balanced!.v1).toBeLessThanOrEqual(f.vr + 0.01); expect(f.balanced!.d).toBeGreaterThan(800); expect(f.balanced!.d).toBeLessThan(3600)
      expect(takeoffField(a, a.oew).balanced!.d).toBeLessThan(f.balanced!.d)
    }
  })
  it('stops redundancy at the shared cause', () => { expect(allFail(3, 0.02, 0)).toBeCloseTo(8e-6, 9); expect(allFail(7, 0.02, 0.1)).toBeCloseTo(0.002, 5); expect(allFail(1, 0.02, 0.1)).toBe(0.02) })
  it('votes and multiplies', () => { expect(kOfN(2, 3, 0.95)).toBeCloseTo(3 * 0.95 ** 2 - 2 * 0.95 ** 3, 12); expect(kOfN(1, 3, 0.95)).toBeCloseTo(1 - 0.05 ** 3, 12); expect(bothEngines(5e-6, 8, 3).both).toBeCloseTo(2 * 5e-6 ** 2 * 24, 12) })
})

describe('hazard areas', () => {
  const at = (c: [number, number][]) => c.map(([lon, lat]) => ({ lon, lat })), sq = at([[170, 0], [-170, 0], [-170, 10], [170, 10]])
  const x = { icaoId: 'A', seriesId: '1', firName: 'KZAK OAKLAND', validTimeFrom: 0, validTimeTo: 2000, hazard: 'TURB', qualifier: 'SEV', base: 31000, top: 39000, dir: 'NE', spd: '5', rawSigmet: '' }
  it('keeps a shape across the date line in one piece', () => {
    const [h] = readHazards({ isigmet: [{ ...x, coords: sq }] }, 1000)
    expect(h.kind).toBe('turbulence'); expect(Math.max(...h.rings[0].map((p) => p[0]))).toBe(190); expect([inside(h, 5, 175), inside(h, 5, -175), inside(h, 5, 0)]).toEqual([true, true, false])
  })
  it('drops what has ended or has no shape', () => { expect(readHazards({ isigmet: [{ ...x, coords: sq, validTimeTo: 10 }, { ...x, coords: [] }, x] }, 1000)).toEqual([]) })
})

describe('looking up', () => {
  it('puts something above you straight up, and hides what is below the horizon', () => { expect(look(43, -79, 43, -79, 30000).el).toBeCloseTo(90, 3); expect(look(43, -79, 46, -79, 1000).el).toBeLessThan(0); expect(look(43, -79, 43.2, -79, 30000).az).toBeCloseTo(0, 3) })
  it('finds the closest point ahead', () => { const p = passBy(0, 0, -1, 0, 0, 600); expect(p.minutes).toBeCloseTo(6, 1); expect(p.nm).toBeCloseTo(0, 3); expect(passBy(0, 0, 1, 0, 0, 600).minutes).toBeLessThan(0) })
})

describe('watchlist and replays', () => {
  it('matches registrations with or without the dash', () => { const a = { reg: 'C-GKWJ', hex: 'c06b4c', cs: 'ACA100' }; for (const key of ['CGKWJ', 'C-GKWJ', 'C06B4C', 'ACA100']) expect(matches({ key, added: 0 }, a), key).toBe(true); expect(matches({ key: 'C-GKW', added: 0 }, a)).toBe(false); expect(clean(' c-gkwj; ')).toBe('C-GKWJ') })
  it('has full tracks for the recorded emergencies, in time order', () => {
    const e = read('public/world/2026-12-22/events.json') as { p: number[][]; t0: number }[]
    expect(e.length).toBe(8); for (const x of e) for (let i = 1; i < x.p.length; i++) expect(x.p[i][0]).toBeGreaterThanOrEqual(x.p[i - 1][0])
  })
  it('describes a track from its numbers', () => {
    const pts = Array.from({ length: 60 }, (_, i) => ({ t: i * 10, lat: 0, lon: 0, alt: 30000 - Math.max(0, i - 20) * 600, gs: 400, trk: 0, vr: 0 }))
    const m = moments({ pts, alerts: [{ code: '7700', t0: 200, t1: 400 }], d0: 0 } as unknown as Incident)
    expect(m.find((x) => x.label === 'Fastest descent')!.body).toContain('3,600 ft/min'); expect(m[0].label).toBe('The track begins')
  })
  it('knows most runway lengths', () => { const a = read('public/world/airports.json') as unknown[][]; expect(a.filter((x) => x[9]).length / a.length).toBeGreaterThan(0.9) })
  it('has a page for every new article', () => { for (const a of ARTICLES.filter((x) => x.subject === 'safety')) expect(existsSync(new URL(`../src/content/${a.slug}.md`, import.meta.url)), a.slug).toBe(true) })
})
