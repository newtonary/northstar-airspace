import { useEffect, useState, useSyncExternalStore } from 'react'
import { PLACES } from '@/data/airports'
import { getSettings } from '@/lib/settings'
import { parseMetar, type Metar } from '@/lib/metar'
import { fromNorway } from '@/lib/norway'
import { fromCity } from '@/lib/citypage'
import { copy, drilled, fetchJson, layered, onDrill, report } from './health'

/** Forecast: Open-Meteo (CC BY 4.0) first, then MET Norway (CC BY 4.0), then Environment Canada, then a scheduled copy on GitHub, then the last one saved in this browser. */
const CUR = 'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,snowfall,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m,is_day,visibility'
const HR = 'temperature_2m,apparent_temperature,precipitation_probability,precipitation,snowfall,weather_code,cloud_cover,visibility,wind_speed_10m,wind_direction_10m,wind_gusts_10m,is_day'
const LV = [975, 925, 850, 700, 600, 500, 400, 300, 250]
const DAY = 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_sum,snowfall_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant'

export interface Wx {
  id: string
  time: string
  current: Record<string, number>
  hourly: { time: string[] } & Record<string, number[]>
  daily: { time: string[]; sunrise: string[]; sunset: string[] } & Record<string, number[]>
}
export interface WindLevel { alt: number; ws: number; wd: number; t: number }
interface State { places: Record<string, Wx>; aloft: WindLevel[]; updated: number; source: string; aloftAt: number; error: string | null; loading: boolean }

let state: State = { places: {}, aloft: [], updated: 0, source: '', aloftAt: 0, error: null, loading: true }
const subs = new Set<() => void>()
const emit = (p: Partial<State>) => { state = { ...state, ...p }; subs.forEach((f) => f()) }
const KEY = 'northstar.wx'

const q = (o: Record<string, string>) => 'https://api.open-meteo.com/v1/forecast?' + new URLSearchParams(o)
async function openMeteo() {
  const [j, b] = await Promise.all([
    fetchJson('open-meteo', q({ latitude: PLACES.map((p) => p.lat).join(), longitude: PLACES.map((p) => p.lon).join(), current: CUR, hourly: HR, daily: DAY, timezone: 'America/Toronto', forecast_days: '7' }), { timeout: 15000 }) as Promise<any[]>,
    fetchJson('open-meteo', q({ latitude: '43.68', longitude: '-79.63', hourly: LV.flatMap((l) => [`wind_speed_${l}hPa`, `wind_direction_${l}hPa`, `geopotential_height_${l}hPa`, `temperature_${l}hPa`]).join(), wind_speed_unit: 'kn', forecast_days: '1', past_hours: '1', forecast_hours: '1', timezone: 'UTC' }), { timeout: 15000 }).catch(() => null),
  ])
  const places = Object.fromEntries(PLACES.map((p, i) => [p.id, { id: p.id, time: j[i].current.time, current: j[i].current, hourly: j[i].hourly, daily: j[i].daily }]))
  let up = {}
  if (b?.hourly) {
    const h = b.hourly, k = h.time.length - 1
    up = { aloftAt: Date.now() / 1000, aloft: LV.map((l) => ({ alt: h[`geopotential_height_${l}hPa`][k] / 0.3048, ws: h[`wind_speed_${l}hPa`][k], wd: h[`wind_direction_${l}hPa`][k], t: h[`temperature_${l}hPa`][k] })).filter((x) => Number.isFinite(x.alt) && x.ws !== null) }
  }
  return { places, source: 'Open-Meteo', ...up }
}
async function norway() {
  const all = await Promise.all(PLACES.map(async (p) => [p.id, fromNorway(p.id, await fetchJson('met-norway', `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${p.lat.toFixed(2)}&lon=${p.lon.toFixed(2)}`), p.lat, p.lon)] as const))
  return { places: Object.fromEntries(all), source: 'MET Norway' }
}
/** Environment Canada's city pages: one bulletin for the whole area, matched to each place by distance. */
async function city() {
  const j = await fetchJson('eccc-city', 'https://api.weather.gc.ca/collections/citypageweather-realtime/items?f=json&bbox=-80.3,43.1,-79.0,43.95&limit=30')
  return { places: Object.fromEntries(PLACES.map((p) => [p.id, fromCity(p.id, j, p.lat, p.lon)])), source: 'Environment Canada' }
}
/** Open-Meteo's answer as the scheduled workflow last saved it. */
async function saved() {
  const j = await copy('wx-snap', 'wx')
  if (Date.now() / 1000 - j.fetched > 12 * 3600) throw new Error('the copy is too old')
  return { places: Object.fromEntries(PLACES.map((p, i) => [p.id, { ...j.wx[i], id: p.id, time: j.wx[i].current.time }])) as Record<string, Wx>, source: 'Open-Meteo, saved copy', updated: j.fetched as number }
}
async function load() {
  let why = ''
  for (const get of [openMeteo, norway, city, saved]) {
    try {
      const got = await get()
      emit({ updated: Date.now() / 1000, ...got, error: null, loading: false })
      // Winds aloft older than six hours no longer describe the air.
      if (Date.now() / 1000 - state.aloftAt > 6 * 3600) emit({ aloft: [] })
      try { localStorage.setItem(KEY, JSON.stringify({ places: state.places, aloft: state.aloft, aloftAt: state.aloftAt, source: state.source, updated: state.updated })) } catch { /* full */ }
      return
    } catch (e) { why ||= e instanceof Error ? e.message : String(e) }
  }
  if (drilled('wx-cache')) emit({ places: {}, aloft: [], updated: 0, source: '' })
  else report('wx-cache', !!state.updated, 0, state.updated ? '' : 'nothing saved yet')
  emit({ error: why, loading: false })
}

let started = false
function start() {
  if (started) return
  started = true
  try {
    const c = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (c?.source && Date.now() / 1000 - c.updated < 24 * 3600) emit({ ...c, loading: false })
  } catch { /* ignore a damaged cache */ }
  if (Date.now() / 1000 - state.updated > 600) load()
  setInterval(() => { if (!document.hidden) load() }, 600_000)
  addEventListener('online', load)
  onDrill(load)
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() / 1000 - state.updated > 600) load() })
}
export const useWeather = () => useSyncExternalStore((f) => { subs.add(f); start(); return () => { subs.delete(f) } }, () => state)
export const getWeather = () => state
export const reloadWeather = () => { emit({ loading: true }); return load() }

/** Vector interpolation of forecast wind to an altitude in feet. */
export function windAt(alt: number, levels = state.aloft): { ws: number; wd: number } | null {
  if (levels.length < 2) return null
  const v = (l: WindLevel) => [l.ws * Math.sin((l.wd * Math.PI) / 180), l.ws * Math.cos((l.wd * Math.PI) / 180)]
  let i = levels.findIndex((l) => l.alt > alt)
  if (i < 0) i = levels.length - 1
  i = Math.max(1, i)
  const [a, b] = [levels[i - 1], levels[i]]
  const k = Math.max(0, Math.min(1, (alt - a.alt) / (b.alt - a.alt)))
  const [p, q] = [v(a), v(b)]
  const x = p[0] + (q[0] - p[0]) * k, y = p[1] + (q[1] - p[1]) * k
  return { ws: Math.hypot(x, y), wd: ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360 }
}

const WMO: Record<number, [string, string]> = {
  0: ['Clear', 'clear'], 1: ['Mainly clear', 'clear'], 2: ['Partly cloudy', 'partly'], 3: ['Overcast', 'cloud'], 45: ['Fog', 'fog'], 48: ['Freezing fog', 'fog'],
  51: ['Light drizzle', 'rain'], 53: ['Drizzle', 'rain'], 55: ['Heavy drizzle', 'rain'], 56: ['Light freezing drizzle', 'ice'], 57: ['Freezing drizzle', 'ice'],
  61: ['Light rain', 'rain'], 63: ['Rain', 'rain'], 65: ['Heavy rain', 'rain'], 66: ['Light freezing rain', 'ice'], 67: ['Freezing rain', 'ice'],
  71: ['Light snow', 'snow'], 73: ['Snow', 'snow'], 75: ['Heavy snow', 'snow'], 77: ['Snow grains', 'snow'], 80: ['Light showers', 'rain'], 81: ['Showers', 'rain'], 82: ['Heavy showers', 'rain'],
  85: ['Light snow showers', 'snow'], 86: ['Heavy snow showers', 'snow'], 95: ['Thunderstorm', 'storm'], 96: ['Thunderstorm with hail', 'storm'], 99: ['Severe thunderstorm with hail', 'storm'],
}
export const wmo = (c: number) => WMO[c] ?? ['Unknown', 'cloud']

/* ---------- METAR and TAF ---------- */
export interface Aero { metar?: Metar; metarTime?: number; taf?: string; tafTime?: number }
export interface AeroState { stations: Record<string, Aero>; source: string; updated: number; error: string | null }
let aero: AeroState = { stations: {}, source: '', updated: 0, error: null }
const aSubs = new Set<() => void>()

/** Accepts the aviationweather.gov JSON shape, either straight from the relay or from the scheduled snapshot. */
export function readAero(m: any[], t: any[]): Record<string, Aero> {
  const out: Record<string, Aero> = {}
  for (const x of m ?? []) out[x.icaoId] = { ...out[x.icaoId], metar: parseMetar(x.rawOb), metarTime: x.obsTime }
  for (const x of t ?? []) out[x.icaoId] = { ...out[x.icaoId], taf: x.rawTAF, tafTime: Date.parse(x.issueTime) / 1000 || undefined }
  return out
}

export async function loadAero() {
  const r = (getSettings().relay || import.meta.env.VITE_RELAY_URL || '').replace(/\/$/, '')
  try {
    const j = await layered('aero', r ? { id: 'relay-aero', get: () => fetchJson('relay-aero', `${r}/aero`, { timeout: 9000 }) } : null, 86400)
    aero = { stations: readAero(j.metar, j.taf), source: 'aviationweather.gov' + ({ copy: ', scheduled copy', saved: ', saved in this browser' }[j.via as string] ?? ''), updated: j.fetched, error: null }
  } catch { aero = { stations: {}, source: '', updated: 0, error: 'METAR and TAF reports could not be reached from this browser.' } }
  aSubs.forEach((f) => f())
}
let aStarted = false
export const useAero = () => useSyncExternalStore((f) => {
  aSubs.add(f)
  if (!aStarted) { aStarted = true; loadAero(); onDrill(loadAero); setInterval(() => { if (!document.hidden) loadAero() }, 300_000) }
  return () => { aSubs.delete(f) }
}, () => aero)

export function useNow(ms = 30000) {
  const [n, set] = useState(() => Date.now() / 1000)
  useEffect(() => { const i = setInterval(() => set(Date.now() / 1000), ms); return () => clearInterval(i) }, [ms])
  return n
}
