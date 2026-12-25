/**
 * Backup copies of the live data, saved to the "data" branch by .github/workflows/snapshot.yml.
 * They let the site keep working when the relay, a source or a visitor's route to them is down.
 * usage: node --experimental-strip-types scripts/snapshot.mjs OUT_DIR   (keeps whatever is already there if a source fails)
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { TYPES, isMilitary, EMERGENCY } from '../src/data/fleet.ts'

const out = process.argv[2] ?? 'out'
mkdirSync(out, { recursive: true })
const UA = { 'User-Agent': 'northstar-snapshot/1.0' }
const get = async (u, tries = 3) => {
  for (let i = 1; ; i++) try {
    const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(45000) })
    if (r.status === 429) throw Object.assign(new Error('429'), { stop: true })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return await r.json()
  } catch (e) { if (i >= tries || e.stop) throw e; await new Promise((f) => setTimeout(f, 3000 * i)) }
}
const save = (n, j) => writeFileSync(`${out}/${n}.json`, JSON.stringify(j))
const fetched = () => Math.floor(Date.now() / 1000)
/** In the order of PLACES in src/data/airports.ts; tests/redundancy.test.ts checks that they agree. */
const PLACES = JSON.parse(readFileSync(new URL('./places.json', import.meta.url)))
const AWC = 'https://aviationweather.gov/api/data'

const jobs = {
  async aero() {
    const [metar, taf] = await Promise.all(['metar', 'taf'].map((k) => get(`${AWC}/${k}?ids=CYYZ,CYTZ,CYHM&format=json`)))
    if (!metar.length) throw new Error('empty')
    save('aero', { metar, taf, fetched: fetched() })
  },
  async sigmet() {
    const [i, a] = await Promise.all([get(`${AWC}/isigmet?format=json`), get(`${AWC}/airsigmet?format=json`)])
    save('sigmet', { isigmet: i, airsigmet: a, fetched: fetched() })
  },
  async alerts() {
    const j = await get('https://api.weather.gc.ca/collections/weather-alerts/items?f=json&bbox=-80.1,43.1,-79.15,43.95&limit=100&skipGeometry=true')
    save('alerts', { ...j, fetched: fetched() })
  },
  // The same request the site makes, so that the copy can stand in for it.
  async wx() {
    const q = new URLSearchParams({ latitude: PLACES.map((p) => p[0]).join(), longitude: PLACES.map((p) => p[1]).join(), timezone: 'America/Toronto', forecast_days: '7',
      current: 'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,snowfall,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m,is_day,visibility',
      hourly: 'temperature_2m,apparent_temperature,precipitation_probability,precipitation,snowfall,weather_code,cloud_cover,visibility,wind_speed_10m,wind_direction_10m,wind_gusts_10m,is_day',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_sum,snowfall_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant' })
    const j = await get(`https://api.open-meteo.com/v1/forecast?${q}`)
    if (j.length !== PLACES.length) throw new Error('unexpected answer')
    save('wx', { wx: j.map(({ current, hourly, daily }) => ({ current, hourly, daily })), fetched: fetched() })
  },
  // Every aircraft adsb.lol can see (ODbL 1.0), cut down to what the map needs. Whole columns of short values keep it small.
  async fleet() {
    const rows = new Map(), size = Math.ceil(TYPES.length / 2)
    let now = 0
    for (const list of [TYPES.slice(0, size), TYPES.slice(size)]) {
      const j = await get(`https://api.adsb.lol/v2/type/${list.join()}`)
      now = j.now > 1e11 ? j.now / 1000 : j.now
      for (const a of j.ac ?? []) {
        if (typeof a.lat !== 'number' || (a.seen_pos ?? 0) > 120) continue
        const ground = a.alt_baro === 'ground', mil = isMilitary(a.hex, a.t ?? '', !!((a.dbFlags ?? 0) & 1))
        rows.set(a.hex, [a.hex, (a.flight ?? '').trim(), a.r ?? '', a.t ?? '', +a.lat.toFixed(3), +a.lon.toFixed(3), ground ? -1 : a.alt_baro ?? a.alt_geom ?? 0, Math.round(a.gs ?? 0), Math.round(a.track ?? 0), a.baro_rate ?? 0, +mil, EMERGENCY.has(a.squawk) ? a.squawk : 0, a.category ?? '', Math.round(now - (a.seen_pos ?? 0))])
      }
    }
    if (rows.size < 500) throw new Error(`only ${rows.size} aircraft`)
    save('fleet', { now: Math.round(now), ac: [...rows.values()], source: 'adsb.lol, ODbL 1.0' })
  },
}
let ok = 0
for (const [k, f] of Object.entries(jobs)) try { await f(); ok++; console.log(k, 'saved') } catch (e) { console.log(`::warning::${k}: ${e.message}`) }
if (!ok) process.exit(1)
