import type { Wx } from '@/services/weather'
import { distNm } from './geo'
import { chill, localIso, sun } from './norway'

/** Wording in Environment Canada's hourly forecasts to WMO weather codes. */
export function wordsCode(s = ''): number {
  const k = s.toLowerCase(), light = /light|chance|few/.test(k), heavy = /heavy/.test(k)
  if (/thunder/.test(k)) return 95
  if (/freezing (rain|drizzle)|ice pellets/.test(k)) return light ? 66 : 67
  if (/flurr/.test(k)) return 85
  if (/snow|blizzard/.test(k)) return heavy ? 75 : light ? 71 : 73
  if (/drizzle/.test(k)) return 53
  if (/shower/.test(k)) return heavy ? 82 : light ? 80 : 81
  if (/rain/.test(k)) return heavy ? 65 : light ? 61 : 63
  if (/fog|mist|haze/.test(k)) return 45
  if (/mostly cloudy|overcast/.test(k) || k === 'cloudy') return 3
  if (/mix|partly|clearing|increasing/.test(k)) return 2
  if (/mainly|few clouds/.test(k)) return 1
  return /clear|sunny/.test(k) ? 0 : 3
}
const DIRS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW']
const num = (x: any): number => { const v = x?.value?.en; return v === '' || v == null || !Number.isFinite(+v) ? NaN : +v }

/**
 * Environment Canada's city bulletins hold 24 hours of forecast, in words and round numbers. It is enough to keep the
 * weather pages useful when the two gridded forecasts are out of reach. Anything the bulletin leaves out stays NaN.
 */
export function fromCity(id: string, j: any, lat: number, lon: number, at = new Date()): Wx {
  const near = (j.features as any[]).filter((f) => f.properties?.hourlyForecastGroup?.hourlyForecasts?.length)
    .map((f) => ({ p: f.properties, d: distNm(lat, lon, f.geometry.coordinates[1], f.geometry.coordinates[0]) })).sort((a, b) => a.d - b.d)[0]
  if (!near || near.d > 40) throw new Error('no city bulletin near here')
  const p = near.p, c = p.currentConditions ?? {}
  const rows = (p.hourlyForecastGroup.hourlyForecasts as any[]).map((x) => {
    const d = new Date(x.timestamp), up = sun(d, lat, lon), m = d.getUTCHours() * 60 + d.getUTCMinutes(), t = num(x.temperature), ws = num(x.wind?.speed)
    return { iso: localIso(d), t, ws, gust: num(x.wind?.gust), wd: DIRS.indexOf(x.wind?.direction?.value?.en) * 22.5, pop: num(x.lop), code: wordsCode(x.condition?.en), feels: chill(t, ws), day: +(m > up[0] && m < up[1]) }
  })
  if (!rows.length) throw new Error('no hourly forecast')
  const n = rows[0], t = num(c.temperature), ws = num(c.wind?.speed), col = (f: (r: typeof n) => number) => rows.map(f)
  const days = [...new Set(rows.map((r) => r.iso.slice(0, 10)))], by = days.map((d) => rows.filter((r) => r.iso.startsWith(d)))
  const edge = (d: string, k: 0 | 1) => { const noon = new Date(d + 'T17:00Z'); return localIso(new Date(Date.parse(d + 'T00:00Z') + Math.round(sun(noon, lat, lon)[k]) * 60000)) }
  const or = (a: number, b: number) => (Number.isFinite(a) ? a : b)
  return {
    id, time: localIso(at),
    current: { temperature_2m: or(t, n.t), apparent_temperature: chill(or(t, n.t), or(ws, n.ws)), relative_humidity_2m: num(c.relativeHumidity), precipitation: NaN, snowfall: NaN, weather_code: c.condition?.en ? wordsCode(c.condition.en) : n.code, cloud_cover: NaN, pressure_msl: num(c.pressure) * 10, wind_speed_10m: or(ws, n.ws), wind_direction_10m: or(num(c.wind?.bearing), n.wd), wind_gusts_10m: or(num(c.wind?.gust), n.gust), is_day: n.day, visibility: num(c.visibility) * 1000 },
    hourly: { time: rows.map((r) => r.iso), temperature_2m: col((r) => r.t), apparent_temperature: col((r) => r.feels), precipitation_probability: col((r) => r.pop), precipitation: col(() => NaN), snowfall: col(() => NaN), weather_code: col((r) => r.code), cloud_cover: col(() => NaN), visibility: col(() => NaN), wind_speed_10m: col((r) => r.ws), wind_direction_10m: col((r) => r.wd), wind_gusts_10m: col((r) => r.gust), is_day: col((r) => r.day) } as any,
    daily: { time: days, sunrise: days.map((d) => edge(d, 0)), sunset: days.map((d) => edge(d, 1)), weather_code: by.map((r) => Math.max(...r.map((q) => q.code))), temperature_2m_max: by.map((r) => Math.max(...r.map((q) => q.t))), temperature_2m_min: by.map((r) => Math.min(...r.map((q) => q.t))),
      precipitation_sum: days.map(() => NaN), snowfall_sum: days.map(() => NaN), precipitation_probability_max: by.map((r) => Math.max(...r.map((q) => or(q.pop, 0)))), wind_speed_10m_max: by.map((r) => Math.max(...r.map((q) => q.ws))), wind_gusts_10m_max: by.map((r) => Math.max(...r.map((q) => or(q.gust, 0))) || NaN), wind_direction_10m_dominant: by.map((r) => r[0].wd) } as any,
  }
}
