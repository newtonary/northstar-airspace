import { useEffect, useState, useSyncExternalStore } from 'react'
import { PLACES } from '@/data/airports'
import { getSettings } from '@/lib/settings'
import { parseMetar, type Metar } from '@/lib/metar'

/** Open-Meteo forecast API (CC BY 4.0). One request covers every location. */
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
interface State { places: Record<string, Wx>; aloft: WindLevel[]; updated: number; error: string | null; loading: boolean }

let state: State = { places: {}, aloft: [], updated: 0, error: null, loading: true }
const subs = new Set<() => void>()
const emit = (p: Partial<State>) => { state = { ...state, ...p }; subs.forEach((f) => f()) }
const KEY = 'northstar.wx'

async function load() {
  const q = (o: Record<string, string>) => 'https://api.open-meteo.com/v1/forecast?' + new URLSearchParams(o)
  try {
    const [a, b] = await Promise.all([
      fetch(q({ latitude: PLACES.map((p) => p.lat).join(), longitude: PLACES.map((p) => p.lon).join(), current: CUR, hourly: HR, daily: DAY, timezone: 'America/Toronto', forecast_days: '7' }), { signal: AbortSignal.timeout(15000) }),
      fetch(q({ latitude: '43.68', longitude: '-79.63', hourly: LV.flatMap((l) => [`wind_speed_${l}hPa`, `wind_direction_${l}hPa`, `geopotential_height_${l}hPa`, `temperature_${l}hPa`]).join(), wind_speed_unit: 'kn', forecast_days: '1', past_hours: '1', forecast_hours: '1', timezone: 'UTC' }), { signal: AbortSignal.timeout(15000) }),
    ])
    if (!a.ok) throw new Error(`Open-Meteo answered HTTP ${a.status}`)
    const j = (await a.json()) as any[]
    const places = Object.fromEntries(PLACES.map((p, i) => [p.id, { id: p.id, time: j[i].current.time, current: j[i].current, hourly: j[i].hourly, daily: j[i].daily }]))
    let aloft = state.aloft
    if (b.ok) {
      const h = (await b.json()).hourly
      const k = h.time.length - 1
      aloft = LV.map((l) => ({ alt: h[`geopotential_height_${l}hPa`][k] / 0.3048, ws: h[`wind_speed_${l}hPa`][k], wd: h[`wind_direction_${l}hPa`][k], t: h[`temperature_${l}hPa`][k] })).filter((x) => Number.isFinite(x.alt) && x.ws !== null)
    }
    emit({ places, aloft, updated: Date.now() / 1000, error: null, loading: false })
    try { localStorage.setItem(KEY, JSON.stringify({ places, aloft, updated: state.updated })) } catch { /* full */ }
  } catch (e) {
    emit({ error: e instanceof Error ? e.message : String(e), loading: false })
  }
}

let started = false
function start() {
  if (started) return
  started = true
  try {
    const c = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (c && Date.now() / 1000 - c.updated < 3 * 3600) emit({ ...c, loading: false })
  } catch { /* ignore a damaged cache */ }
  if (Date.now() / 1000 - state.updated > 600) load()
  setInterval(() => { if (!document.hidden) load() }, 600_000)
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

async function loadAero() {
  const r = (getSettings().relay || import.meta.env.VITE_RELAY_URL || '').replace(/\/$/, '')
  const snap = import.meta.env.VITE_SNAPSHOT_URL
  const tries = [
    ...(r ? [{ name: 'aviationweather.gov', url: `${r}/aero` }] : []),
    ...(snap ? [{ name: 'aviationweather.gov, scheduled snapshot', url: `${snap}?${Math.floor(Date.now() / 300000)}` }] : []),
  ]
  for (const s of tries) {
    try {
      const q = await fetch(s.url, { signal: AbortSignal.timeout(9000) })
      if (!q.ok) throw 0
      const j = await q.json()
      aero = { stations: readAero(j.metar, j.taf), source: s.name, updated: j.fetched ?? Date.now() / 1000, error: null }
      aSubs.forEach((f) => f())
      return
    } catch { /* next source */ }
  }
  aero = { ...aero, error: 'METAR and TAF reports could not be reached from this browser.' }
  aSubs.forEach((f) => f())
}
let aStarted = false
export const useAero = () => useSyncExternalStore((f) => {
  aSubs.add(f)
  if (!aStarted) { aStarted = true; loadAero(); setInterval(() => { if (!document.hidden) loadAero() }, 300_000) }
  return () => { aSubs.delete(f) }
}, () => aero)

export function useNow(ms = 30000) {
  const [n, set] = useState(() => Date.now() / 1000)
  useEffect(() => { const i = setInterval(() => set(Date.now() / 1000), ms); return () => clearInterval(i) }, [ms])
  return n
}
