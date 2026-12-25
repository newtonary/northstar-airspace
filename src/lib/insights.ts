import type { Aircraft, TrafficState } from '@/services/traffic'
import type { AeroState, WindLevel, Wx } from '@/services/weather'
import type { DayIndex } from '@/services/archive'
import { findHolds } from './flight'
import { compass, clock } from './format'
import { angDiff } from './geo'

/**
 * The insight layer. Everything here is computed locally from data already on the page, so it works with no
 * AI service. Each insight carries its source, the time of its data and whether it is observed or inferred.
 *
 * To add a language model later, implement InsightProvider against your own backend and return the same shape.
 * Keep the key on the server, call it on request or on a slow schedule, and pass it only the `facts` below so
 * that it cannot cite numbers the page does not have.
 */
export interface Insight {
  id: string
  title: string
  body: string
  kind: 'observed' | 'inferred'
  confidence: 'high' | 'medium' | 'low'
  source: string
  time: number
}
export interface Facts { traffic: TrafficState; wx?: Wx; aloft: WindLevel[]; aero: AeroState; day?: DayIndex | null }
export interface InsightProvider { name: string; run(f: Facts): Promise<Insight[]> }

const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length

export function localInsights({ traffic, wx, aloft, aero }: Facts): Insight[] {
  const out: Insight[] = []
  const air = traffic.aircraft.filter((a) => !a.ground)
  const src = traffic.mode === 'live' ? traffic.provider : `adsb.lol archive, ${traffic.day}`
  const t = traffic.t
  if (air.length) {
    const arr = air.filter((a) => a.flow.kind === 'arrival')
    const dep = air.filter((a) => a.flow.kind === 'departure')
    const by = (ap: string) => arr.filter((a) => a.flow.ap === ap).length
    out.push({ id: 'mix', title: `${air.length} aircraft airborne within 50 nm`, kind: 'inferred', confidence: 'medium', source: src, time: t,
      body: `${arr.length} look like arrivals (${by('CYYZ')} for Pearson, ${by('CYTZ')} for Billy Bishop, ${by('CYHM')} for Hamilton) and ${dep.length} like departures. Direction is inferred from altitude, climb or descent and track, because ADS-B does not carry a flight plan.` })
    // Runway flow from low arrivals near Pearson.
    const low = arr.filter((a) => a.flow.ap === 'CYYZ' && a.alt < 4500 && a.gs > 90)
    if (low.length >= 2) {
      // True courses; the painted runway numbers are magnetic.
      const rw = [[47, 'an easterly flow, runways 05 and 06L/R'], [227, 'a westerly flow, runways 23 and 24L/R'], [137, 'runways 15L/R'], [317, 'runways 33L/R']] as const
      const n = rw.map(([h, l]) => [low.filter((a) => Math.abs(angDiff(a.trk, h)) < 15).length, l] as const).sort((a, b) => b[0] - a[0])[0]
      if (n[0] >= 2) out.push({ id: 'flow', title: 'Pearson landing direction', kind: 'inferred', confidence: n[0] >= 4 ? 'high' : 'medium', source: src, time: t, body: `${n[0]} of ${low.length} low arrivals are lined up with ${n[1]}.` })
    }
    // Reported wind effect: aircraft that send both true airspeed and ground speed.
    const ws = air.filter((a) => a.tas && a.gs > 150 && a.alt > 5000)
    if (ws.length >= 3) {
      const d = mean(ws.map((a) => a.gs - a.tas!))
      out.push({ id: 'gs', title: 'Wind component on aircraft now', kind: 'observed', confidence: 'high', source: `${src}, Mode S airspeed reports`, time: t, body: `${ws.length} aircraft are reporting true airspeed. On average their ground speed is ${Math.abs(d).toFixed(0)} kt ${d >= 0 ? 'above' : 'below'} it, which is the along-track wind.` })
    } else if (aloft.length) {
      const w = aloft.reduce((a, b) => (Math.abs(b.alt - 10000) < Math.abs(a.alt - 10000) ? b : a))
      out.push({ id: 'gs', title: 'Wind may be shaping ground speeds', kind: 'inferred', confidence: 'medium', source: 'Open-Meteo pressure-level forecast', time: t, body: `Near ${Math.round(w.alt / 1000)},000 ft the forecast wind is ${Math.round(w.ws)} kt from the ${compass(w.wd)}. Aircraft flying with it show higher ground speed than airspeed. True airspeed is not available from these aircraft, so this is a likely contributor, not a measurement.` })
    }
    for (const a of holdsNow(air).slice(0, 2)) out.push({ id: 'hold-' + a.a.hex, title: `${a.a.cs || a.a.reg || a.a.hex} is turning in place`, kind: 'inferred', confidence: a.h.laps > 1 ? 'medium' : 'low', source: src, time: t, body: `${a.h.laps} full ${a.h.dir} turn${a.h.laps > 1 ? 's' : ''} at about ${Math.round(a.h.altMin / 100) * 100} ft, ${Math.round(a.h.lapS / 60)} min per lap. This fits a hold, a delaying orbit or training. The tracks alone cannot say which.` })
  }
  if (wx) {
    const c = wx.current
    const spread = c.temperature_2m - c.apparent_temperature
    out.push({ id: 'wx', title: 'Surface weather at Pearson', kind: 'observed', confidence: 'high', source: 'Open-Meteo model analysis', time: Date.parse(wx.time + 'Z') / 1000 || t, body: `${c.temperature_2m.toFixed(0)} °C${spread > 2 ? `, feeling like ${c.apparent_temperature.toFixed(0)} °C` : ''}, wind from the ${compass(c.wind_direction_10m)} at ${Math.round(c.wind_speed_10m)} km/h with gusts to ${Math.round(c.wind_gusts_10m)} km/h.` })
    const now = wx.hourly.time.findIndex((h) => h >= wx.time)
    const snow = wx.hourly.snowfall.slice(now, now + 12).reduce((a, b) => a + (b ?? 0), 0)
    if (snow >= 0.5) out.push({ id: 'snow', title: `About ${snow.toFixed(1)} cm of snow in the next 12 hours`, kind: 'inferred', confidence: 'medium', source: 'Open-Meteo forecast', time: t, body: 'Expect lower arrival rates while runways are cleared, and de-icing before departure.' })
  }
  const m = aero.stations.CYYZ?.metar
  if (m?.category && m.category !== 'VFR') out.push({ id: 'cat', title: `Pearson is ${m.category}`, kind: 'observed', confidence: 'high', source: aero.source, time: aero.stations.CYYZ.metarTime ?? t, body: `Ceiling ${m.ceilingFt ? m.ceilingFt.toLocaleString('en-CA') + ' ft' : 'unlimited'}, visibility ${m.visSm} SM. Low cloud means instrument approaches and wider spacing between arrivals.` })
  return out
}

const seen = new WeakMap<Aircraft['trail'], ReturnType<typeof findHolds>>()
function holdsNow(air: Aircraft[]) {
  return air.flatMap((a) => {
    if (a.trail.length < 20) return []
    if (!seen.has(a.trail)) seen.set(a.trail, findHolds(a.trail))
    const h = seen.get(a.trail)!.filter((x) => x.kind !== 'circuit' && a.trail.at(-1)!.t - a.trail[x.i1].t < 180)
    return h.length ? [{ a, h: h.at(-1)! }] : []
  })
}

/** Daily summary written from a recorded day's index. */
export function daySummary(d: DayIndex): string[] {
  const at = (ap: string) => d.approaches.filter((a) => a.ap === ap)
  const y = at('CYYZ')
  const count = (l: typeof y) => Object.entries(l.reduce<Record<string, number>>((m, a) => ((m[a.rwy] = (m[a.rwy] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1])
  const peak = d.hourly.indexOf(Math.max(...d.hourly))
  const med = (x: number[]) => [...x].sort((a, b) => a - b)[x.length >> 1]
  const jets = y.filter((a) => a.finalNm >= 4 && Number.isFinite(a.ang))
  return [
    `${d.flights.toLocaleString('en-CA')} flights were recorded in the area. The busiest hour began at ${clock(d.day0 + peak * 3600)} Toronto time.`,
    `${d.approaches.length} landings were identified: ${y.length} at Pearson, ${at('CYTZ').length} at Billy Bishop and ${at('CYHM').length} at Hamilton.`,
    `Pearson used ${count(y).map(([r, n]) => `runway ${r} (${n})`).join(', ')}.`,
    `The median Pearson final approach angle was ${med(jets.map((a) => a.ang)).toFixed(2)}°, flown at a median ground speed of ${med(jets.map((a) => a.gs))} kt.`,
  ]
}
