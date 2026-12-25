import type { Wx } from '@/services/weather'

/** MET Norway symbol codes to WMO weather codes. */
export function symbolCode(s = ''): number {
  const k = s.replace(/_(day|night|polartwilight)$/, '')
  if (/thunder/.test(k)) return 95
  const sleet = /sleet/.test(k), snow = /snow/.test(k), sh = /showers/.test(k), w = /^light/.test(k) ? 0 : /^heavy/.test(k) ? 2 : 1
  if (sleet) return w === 2 ? 67 : 66
  if (snow) return sh ? [85, 85, 86][w] : [71, 73, 75][w]
  if (/rain/.test(k)) return sh ? [80, 81, 82][w] : [61, 63, 65][w]
  return { clearsky: 0, fair: 1, partlycloudy: 2, cloudy: 3, fog: 45 }[k] ?? 3
}
/** Canadian wind chill, used as "feels like" when the source has none. */
export const chill = (t: number, kmh: number) => (t <= 10 && kmh >= 5 ? 13.12 + 0.6215 * t - 11.37 * kmh ** 0.16 + 0.3965 * t * kmh ** 0.16 : t)

/** Sunrise and sunset as minutes after midnight UTC (NOAA approximation, good to a couple of minutes). */
export function sun(date: Date, lat: number, lon: number): [number, number] {
  const n = Math.floor((date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 0)) / 864e5), g = (2 * Math.PI * (n - 1)) / 365
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g))
  const d = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g)
  const r = Math.PI / 180, ha = Math.acos(Math.cos(90.833 * r) / (Math.cos(lat * r) * Math.cos(d)) - Math.tan(lat * r) * Math.tan(d)) / r
  return [720 - 4 * (lon + ha) - eq, 720 - 4 * (lon - ha) - eq]
}
/** Local Toronto time as Open-Meteo writes it: 2026-12-25T11:00 */
export function localIso(d: Date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(d).map((x) => [x.type, x.value]))
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`
}

/** Turn a MET Norway "compact" forecast into the shape the site uses. Values it does not give stay NaN and show as n/a. */
export function fromNorway(id: string, j: any, lat: number, lon: number, at = new Date()): Wx {
  // Hourly for about two days, then six-hourly; only steps with a period forecast are usable.
  const ts = (j.properties.timeseries as any[]).filter((x) => x.data.next_1_hours || x.data.next_6_hours).map((x) => {
    const i = x.data.instant.details, one = x.data.next_1_hours, p = one ?? x.data.next_6_hours, h = one ? 1 : 6
    const kmh = i.wind_speed * 3.6, code = symbolCode(p.summary.symbol_code), mm = p.details.precipitation_amount ?? 0
    const snow = [71, 73, 75, 85, 86].includes(code) ? mm : 0 // about 1 cm of snow per mm of water
    const d = new Date(x.time), up = sun(d, lat, lon), m = d.getUTCHours() * 60 + d.getUTCMinutes()
    return { d, h, code, t: i.air_temperature, feels: chill(i.air_temperature, kmh), rh: i.relative_humidity, cloud: i.cloud_area_fraction, p: i.air_pressure_at_sea_level, ws: kmh, wd: i.wind_from_direction, mm, snow, day: +(m > up[0] && m < up[1]), iso: localIso(d) }
  })
  const hourly = ts.filter((x) => x.h === 1)
  const now = hourly.reduce((a, b) => (Math.abs(+b.d - +at) < Math.abs(+a.d - +at) ? b : a))
  const days = [...new Set(ts.map((x) => x.iso.slice(0, 10)))].slice(0, 7)
  const by = days.map((d) => ts.filter((x) => x.iso.startsWith(d)))
  const hh = (d: string, k: 0 | 1) => { const noon = new Date(d + 'T17:00Z'); return localIso(new Date(Date.UTC(noon.getUTCFullYear(), noon.getUTCMonth(), noon.getUTCDate()) + Math.round(sun(noon, lat, lon)[k]) * 60000)) }
  const col = (f: (x: (typeof ts)[0]) => number) => hourly.map(f), sum = (x: typeof ts, f: (q: (typeof ts)[0]) => number) => x.reduce((a, q) => a + f(q), 0)
  return {
    id, time: localIso(at),
    current: { temperature_2m: now.t, apparent_temperature: now.feels, relative_humidity_2m: now.rh, precipitation: now.mm, snowfall: now.snow, weather_code: now.code, cloud_cover: now.cloud, pressure_msl: now.p, wind_speed_10m: now.ws, wind_direction_10m: now.wd, wind_gusts_10m: NaN, is_day: now.day, visibility: NaN },
    hourly: { time: hourly.map((x) => x.iso), temperature_2m: col((x) => x.t), apparent_temperature: col((x) => x.feels), precipitation_probability: col(() => NaN), precipitation: col((x) => x.mm), snowfall: col((x) => x.snow), weather_code: col((x) => x.code), cloud_cover: col((x) => x.cloud), visibility: col(() => NaN), wind_speed_10m: col((x) => x.ws), wind_direction_10m: col((x) => x.wd), wind_gusts_10m: col(() => NaN), is_day: col((x) => x.day) } as any,
    daily: { time: days, sunrise: days.map((d) => hh(d, 0)), sunset: days.map((d) => hh(d, 1)), weather_code: by.map((x) => Math.max(...x.filter((q) => q.day || x.length < 3).map((q) => q.code), 0)), temperature_2m_max: by.map((x) => Math.max(...x.map((q) => q.t))), temperature_2m_min: by.map((x) => Math.min(...x.map((q) => q.t))),
      precipitation_sum: by.map((x) => sum(x, (q) => q.mm)), snowfall_sum: by.map((x) => sum(x, (q) => q.snow)), precipitation_probability_max: days.map(() => NaN), wind_speed_10m_max: by.map((x) => Math.max(...x.map((q) => q.ws))), wind_gusts_10m_max: days.map(() => NaN), wind_direction_10m_dominant: by.map((x) => x[0].wd) } as any,
  }
}
