import { useState } from 'react'
import { Notice, Page, Panel, To } from '@/components/ui'
import { Chart } from '@/components/Chart'
import { RunwayDiagram } from '@/components/RunwayDiagram'
import { AIRPORTS } from '@/data/airports'
import { RUNWAYS } from '@/data/runways'
import { AIRCRAFT } from '@/data/aircraft'
import { DAYS } from '@/data/days'
import { isa } from '@/lib/aero'
import { FT_M } from '@/lib/geo'
import { compass, fix, int } from '@/lib/format'
import { dayIndex, useAsync } from '@/services/archive'
import { latest, useOfficial } from '@/services/official'
import { useWeather, wmo } from '@/services/weather'

export default function Compare() {
  const wx = useWeather(), off = useOfficial()
  const [idx, setIdx] = useState(true)
  const { data } = useAsync(() => Promise.all(DAYS.map(dayIndex)), [])
  const med = (x: number[]) => (x.length ? [...x].sort((a, b) => a - b)[x.length >> 1] : NaN)
  const land = (ap: string) => (data ?? []).flatMap((d) => d.approaches.filter((r) => r.ap === ap))
  const long = (ap: string) => Math.max(...RUNWAYS.filter((r) => r.airport === ap).map((r) => r.lengthFt)) * FT_M
  const row = (l: string, f: (a: (typeof AIRPORTS)[0]) => React.ReactNode) => <tr key={l}><td className="text-mute">{l}</td>{AIRPORTS.map((a) => <td key={a.icao}>{f(a)}</td>)}</tr>
  // Typical maximum-weight landing distance from 50 ft, dry, before margin.
  const need = AIRCRAFT.map((x) => { const V = Math.sqrt((2 * x.mlw * 9.81) / (1.2 * x.area * (x.engines.powerKW ? 2.7 : 2.6))) * 1.23; return { x, d: 300 + (V * V) / (2 * 9.81 * (x.engines.powerKW ? 0.36 : 0.3)), k: x.engines.powerKW ? 0.7 : 0.6 } })
  return (
    <Page wide title="Airport Comparison" deck="Three airports within 70 km of each other, built for three different jobs.">
      <div className="grid gap-5 md:grid-cols-3">{AIRPORTS.map((a) => <Panel key={a.icao} title={<To to={`/airports/${a.icao.toLowerCase()}`}>{a.short}</To>} aside={a.icao}><RunwayDiagram icao={a.icao} widthKm={6.6} /></Panel>)}</div>
      <p className="mt-2 text-[14px] text-dim">All three are drawn at the same scale.</p>
      <Panel title="Side by side" className="mt-5"><div className="overflow-x-auto"><table className="data min-w-[640px]"><thead><tr><th></th>{AIRPORTS.map((a) => <th key={a.icao}>{a.short}</th>)}</tr></thead><tbody>
        {row('Longest runway', (a) => `${int(long(a.icao))} m`)}{row('Runways', (a) => RUNWAYS.filter((r) => r.airport === a.icao).map((r) => r.ids.join('/')).join(', '))}{row('Elevation', (a) => `${a.elev} ft`)}{row('Standard air density', (a) => `${isa(a.elev * FT_M).rho.toFixed(3)} kg/m³`)}
        {row('Passengers, 2025', (a) => (a.pax.at(-1)![1] >= 1 ? `${a.pax.at(-1)![1].toFixed(1)} million` : `${int(a.pax.at(-1)![1] * 1000)} thousand`))}
        {row('Landings in the three recorded days', (a) => int(land(a.icao).length))}{row('Median final approach angle', (a) => `${fix(med(land(a.icao).filter((r) => r.finalNm >= 3 && r.ang > 1 && r.ang < 8).map((r) => r.ang)), 2)}°`)}{row('Median speed on final', (a) => `${int(med(land(a.icao).map((r) => r.gs)))} kt`)}
        {row('Most common type landing', (a) => { const m = land(a.icao).reduce<Record<string, number>>((o, r) => { if (r.type) o[r.type] = (o[r.type] ?? 0) + 1; return o }, {}); return Object.entries(m).sort((p, q) => q[1] - p[1])[0]?.[0] ?? '…' })}
        {row('Weather now', (a) => { const o = latest(off, a.icao); if (o) return `${o.temp.toFixed(0)} °C, wind ${compass(o.wd)} ${int(o.ws)} kt, ${o.category ?? 'category n/a'}`; const c = wx.places[a.icao]?.current; return c ? `${Math.round(c.temperature_2m)} °C, ${wmo(c.weather_code)[0].toLowerCase()}, wind ${Math.round(c.wind_speed_10m)} km/h` : 'not available' })}
      </tbody></table></div></Panel>
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
        <Panel title="Passengers" aside={<button className="link" onClick={() => setIdx(!idx)}>{idx ? 'Show millions' : 'Show 2019 = 100'}</button>}><Chart label="Passengers by year at the three airports" height={280} xFmt={(v) => v.toFixed(0)} yLabel={idx ? '2019 = 100' : 'Million'} series={AIRPORTS.map((a) => ({ name: a.short, data: a.pax.map(([y, v]) => [y, idx ? (v / a.pax.find((p) => p[0] === 2019)![1]) * 100 : v] as [number, number]) }))} /></Panel>
        <Panel title="What could land there?" aside="estimated">
          <table className="data"><thead><tr><th>Aircraft</th><th>Runway needed</th>{AIRPORTS.map((a) => <th key={a.icao}>{a.iata}</th>)}</tr></thead><tbody>{need.sort((p, q) => p.d / p.k - q.d / q.k).map(({ x, d, k }) => <tr key={x.id}><td>{x.name}</td><td>{int(Math.round(d / k / 50) * 50)} m</td>{AIRPORTS.map((a) => <td key={a.icao} className={long(a.icao) >= d / k ? 'text-good' : 'text-dim'}>{long(a.icao) >= d / k ? 'Yes' : 'No'}</td>)}</tr>)}</tbody></table>
        </Panel>
      </div>
      <Notice>The runway estimate uses maximum landing weight, a dry surface, a braking estimate and the 60% (jet) or 70% (turboprop) planning rule. It is a first-year engineering calculation, not certified data. At Billy Bishop the Tripartite Agreement also rules out jets of any size. See <To to="/articles/runway-length">How Runway Length Influences Aircraft Operations</To>.</Notice>
    </Page>
  )
}
