import { describe, expect, it } from 'vitest'
import { parseV2 } from '@/services/traffic'
import { getWeather, readAero, reloadWeather } from '@/services/weather'
import worker from '../worker/index'

/** Calls the real sources through the relay code. Off by default: LIVE=1 npx vitest run tests/live.test.ts */
const get = async (p: string) => (await worker.fetch(new Request(`https://relay.test${p}`), {}, { waitUntil() {} })).json() as Promise<any>
describe.skipIf(!process.env.LIVE)('live sources', () => {
  it('returns aircraft near Toronto', async () => {
    const j = await get('/aircraft'), { now, list } = parseV2(j)
    console.log(`${j.source ?? j.error}: ${list.length} aircraft, data ${Math.round(Date.now() / 1000 - now)} s old, ${list.filter((a) => a.roll !== undefined).length} with roll`)
    expect(list.length).toBeGreaterThan(0)
    expect(Math.abs(Date.now() / 1000 - now)).toBeLessThan(60)
  }, 25000)
  it('returns forecasts and winds aloft', async () => {
    await reloadWeather()
    const w = getWeather(), c = w.places.CYYZ?.current
    console.log(w.error ?? `CYYZ ${c?.temperature_2m} C, wind ${c?.wind_speed_10m} km/h from ${c?.wind_direction_10m}; ${w.aloft.map((l) => `${Math.round(l.alt / 100)}00 ft ${Math.round(l.ws)} kt`).join(', ')}`)
    expect(w.error).toBeNull(); expect(Object.keys(w.places).length).toBeGreaterThanOrEqual(3); expect(w.aloft.length).toBeGreaterThan(6)
  }, 35000)
  it('returns METAR and TAF for the three airports', async () => {
    const j = await get('/aero'), s = readAero(j.metar, j.taf)
    console.log(Object.entries(s).map(([k, v]) => `${k} ${v.metar?.category} ${v.taf ? 'TAF' : 'no TAF'}`).join(', '))
    expect(Object.keys(s).sort()).toEqual(['CYHM', 'CYTZ', 'CYYZ'])
  }, 25000)
})
