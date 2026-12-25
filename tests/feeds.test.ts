import { afterEach, describe, expect, it, vi } from 'vitest'
import { chill, fromNorway, localIso, sun, symbolCode } from '@/lib/norway'
import { parseObs } from '@/lib/swob'
import { parseAlerts } from '@/services/official'
import { fetchJson, getHealth, resting, wakeAll } from '@/services/health'
import worker from '../worker/index'

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

describe('MET Norway backup forecast', () => {
  it('translates symbols', () => { expect(symbolCode('clearsky_night')).toBe(0); expect(symbolCode('heavysnow')).toBe(75); expect(symbolCode('lightrainshowers_day')).toBe(80); expect(symbolCode('rainandthunder')).toBe(95) })
  it('computes wind chill and sun times', () => {
    expect(chill(-10, 30)).toBeCloseTo(-19.5, 0); expect(chill(20, 30)).toBe(20)
    const [up, down] = sun(new Date('2026-12-25T17:00Z'), 43.68, -79.63) // Toronto: 07:50 and 16:46 EST
    expect(Math.abs(up - (12 * 60 + 50))).toBeLessThan(3); expect(Math.abs(down - (21 * 60 + 46))).toBeLessThan(3)
  })
  it('writes midnight as 00, not 24', () => expect(localIso(new Date('2026-12-25T05:00Z'))).toBe('2026-12-25T00:00'))
  it('keeps unknown values unknown', () => {
    const t0 = Date.parse('2026-12-25T12:00Z')
    const timeseries = Array.from({ length: 60 }, (_, i) => ({ time: new Date(t0 + i * 3600e3).toISOString(), data: { instant: { details: { air_temperature: -3, wind_speed: 10, relative_humidity: 70, cloud_area_fraction: 80, air_pressure_at_sea_level: 1008, wind_from_direction: 250 } }, next_1_hours: { summary: { symbol_code: 'snow' }, details: { precipitation_amount: 0.5 } } } }))
    const w = fromNorway('CYYZ', { properties: { timeseries } }, 43.68, -79.63, new Date(t0 + 2 * 3600e3))
    expect(w.current.wind_speed_10m).toBeCloseTo(36); expect(w.current.weather_code).toBe(73); expect(w.current.wind_gusts_10m).toBeNaN()
    expect(w.hourly.time).toHaveLength(60); expect(w.daily.precipitation_sum[1]).toBeCloseTo(12)
  })
})

describe('official station readings', () => {
  const base = { 'date_tm-value': '2026-12-25T17:00:00.000Z', air_temp: -2, dwpt_temp: -8, avg_wnd_spd_10m_pst2mts: 40.7, avg_wnd_dir_10m_pst2mts: 250, vis: 24.1 }
  it('reads observer cloud codes in eighths', () => {
    const o = parseObs({ ...base, cld_amt_code_1: 33, cld_bas_hgt_1: 600, cld_amt_code_2: 35, cld_bas_hgt_2: 1219 })
    expect(o.ws).toBeCloseTo(22, 0); expect(o.ceilingFt).toBe(4000); expect(o.category).toBe('VFR'); expect(o.layers[0].oktas).toBe('Few')
  })
  it('reads automatic cloud codes and low ceilings', () => { const o = parseObs({ ...base, cld_amt_code_1: 4, cld_bas_hgt_1: 120 }); expect(o.ceilingFt).toBe(400); expect(o.category).toBe('LIFR') })
  it('does not call missing visibility good weather', () => { const { vis: _, ...rest } = base; expect(parseObs(rest).category).toBeNull() })
})

describe('weather alerts', () => {
  const now = Date.parse('2026-12-25T17:00Z')
  const f = (o: object) => ({ properties: { alert_name_en: 'snow squall warning', alert_type: 'warning', risk_colour_en: 'yellow', alert_text_en: 'x', feature_name_en: 'Hamilton', status_en: 'active', publication_datetime: '2026-12-25T15:00Z', expiration_datetime: '2026-12-26T01:00Z', event_end_datetime: '2026-12-26T01:00Z', ...o } })
  it('groups areas, drops ended alerts and puts warnings first', () => {
    const a = parseAlerts({ features: [f({ alert_name_en: 'special weather statement', alert_type: 'statement' }), f({}), f({ feature_name_en: 'Toronto' }), f({ status_en: 'ended', alert_name_en: 'old' }), f({ expiration_datetime: '2026-12-25T16:00Z', alert_name_en: 'late' })] }, now)
    expect(a.map((x) => x.name)).toEqual(['Snow squall warning', 'Special weather statement']); expect(a[0].areas).toEqual(['Hamilton', 'Toronto'])
  })
})

describe('source health', () => {
  it('retries once, rests after three failures and wakes on request', async () => {
    const f = vi.fn(async () => new Response('', { status: 503 })); vi.stubGlobal('fetch', f)
    await expect(fetchJson('eccc-aqhi', 'x')).rejects.toThrow('HTTP 503'); expect(f).toHaveBeenCalledTimes(2)
    for (let i = 0; i < 2; i++) await expect(fetchJson('eccc-aqhi', 'x', { retry: false })).rejects.toThrow()
    expect(resting('eccc-aqhi')).toBe(true)
    await expect(fetchJson('eccc-aqhi', 'x')).rejects.toThrow('resting'); expect(f).toHaveBeenCalledTimes(4)
    wakeAll(); vi.stubGlobal('fetch', async () => Response.json({ a: 1 }))
    expect(await fetchJson('eccc-aqhi', 'x')).toEqual({ a: 1 }); expect(getHealth()['eccc-aqhi']).toMatchObject({ ok: 1, fail: 3, streak: 0 })
  })
  it('does not retry when told to slow down', async () => { const f = vi.fn(async () => new Response('', { status: 429 })); vi.stubGlobal('fetch', f); await expect(fetchJson('open-meteo', 'x')).rejects.toThrow('too many'); expect(f).toHaveBeenCalledTimes(1) })
})

describe('relay', () => {
  it('sends the key, then falls back to its last good copy', async () => {
    const store = new Map<string, Response>(), waits: Promise<unknown>[] = []
    vi.stubGlobal('caches', { default: { match: async (r: Request) => store.get(r.url)?.clone(), put: async (r: Request, x: Response) => { store.set(r.url, x) } } })
    vi.stubGlobal('fetch', async (_: string, o: any) => (o.headers['x-api-key'] === 'k' ? Response.json({ ac: [], now: 5 }) : new Response('', { status: 429 })))
    const go = () => worker.fetch(new Request('https://r.dev/aircraft', { headers: { Origin: 'https://a.b' } }), { ALLOWED_ORIGINS: 'https://a.b', ADSBLOL_KEY: 'k' }, { waitUntil: (p) => { waits.push(p) } })
    const a = await go(); expect(await a.json()).toMatchObject({ ac: [], now: 5 }); await Promise.all(waits)
    store.delete('https://r.dev/aircraft'); vi.stubGlobal('fetch', async () => { throw new Error('down') })
    const b = await go(); expect(b.status).toBe(200); expect(b.headers.get('X-Stale')).toBe('1'); expect(b.headers.get('Access-Control-Allow-Origin')).toBe('https://a.b')
    store.clear(); expect((await go()).status).toBe(502)
  })
})

describe('relay limits', () => {
  it('stops asking after "too many requests" until the time given', async () => {
    const store = new Map<string, Response>(), waits: Promise<unknown>[] = []; let asked = 0
    vi.stubGlobal('caches', { default: { match: async (r: Request) => store.get(r.url)?.clone(), put: async (r: Request, x: Response) => { store.set(r.url, x) } } })
    vi.stubGlobal('fetch', async () => { asked++; return new Response('slow down', { status: 429, headers: { 'Retry-After': '900' } }) })
    const go = async (p: string) => { const r = await worker.fetch(new Request('https://r.dev' + p), { ADSBLOL_KEY: 'k' }, { waitUntil: (w) => { waits.push(w) } }); await Promise.all(waits); return r.status }
    expect(await go('/world')).toBe(502); expect(await go('/aircraft')).toBe(502); expect(await go('/mil')).toBe(502)
    expect(asked).toBe(1); expect(store.get('https://r.dev/resting')?.headers.get('Cache-Control')).toBe('max-age=900')
  })
  it('stays under the burst limit even when every request is new', async () => {
    let asked = 0
    vi.stubGlobal('caches', { default: { match: async () => undefined, put: async () => {} } })
    vi.stubGlobal('fetch', async () => { asked++; return Response.json({ ac: [], now: 5 }) })
    for (let i = 0; i < 30; i++) await worker.fetch(new Request(`https://r.dev/aircraft?lat=${i}&lon=0`), { ADSBLOL_KEY: 'k' }, { waitUntil: () => {} })
    expect(asked).toBeLessThanOrEqual(15)
  })
})
