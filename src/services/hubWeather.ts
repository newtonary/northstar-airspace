import { fetchJson } from './health'
import { useAsync } from './archive'

export interface HubWx { time: string; temp: number; wd: number; kt: number; gust: number; qnh: number; code: number; vis: number | null; source: string; offset: number }
const kept = new Map<string, { at: number; p: Promise<HubWx> }>()

/** Model weather at an airport now: Open-Meteo, then MET Norway. Kept for ten minutes. Times are local to the airport. */
export function hubWeather(id: string, lat: number, lon: number): Promise<HubWx> {
  const old = kept.get(id)
  if (old && Date.now() - old.at < 600_000) return old.p
  const p = (async () => {
    try {
      const j = await fetchJson('open-meteo', 'https://api.open-meteo.com/v1/forecast?' + new URLSearchParams({ latitude: String(lat), longitude: String(lon), current: 'temperature_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl,weather_code,visibility', wind_speed_unit: 'kn', timezone: 'auto' }))
      const c = j.current
      return { time: c.time as string, temp: c.temperature_2m, wd: c.wind_direction_10m, kt: c.wind_speed_10m, gust: c.wind_gusts_10m, qnh: c.pressure_msl, code: c.weather_code, vis: c.visibility ?? null, source: 'Open-Meteo', offset: j.utc_offset_seconds }
    } catch {
      const j = await fetchJson('met-norway', `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${lat.toFixed(2)}&lon=${lon.toFixed(2)}`)
      const t = j.properties.timeseries[0], d = t.data.instant.details
      return { time: t.time as string, temp: d.air_temperature, wd: d.wind_from_direction, kt: d.wind_speed * 1.94384, gust: NaN, qnh: d.air_pressure_at_sea_level, code: -1, vis: null, source: 'MET Norway', offset: NaN }
    }
  })()
  kept.set(id, { at: Date.now(), p })
  p.catch(() => kept.delete(id))
  return p
}
export const useHubWeather = (h: { icao: string; lat: number; lon: number } | undefined) => useAsync(() => (h ? hubWeather(h.icao, h.lat, h.lon) : Promise.reject(new Error('No airport'))), [h?.icao])
