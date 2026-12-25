import { Link, Navigate, useParams } from 'react-router-dom'
import { Ext, Page, Panel, Photo, Stat, To } from '@/components/ui'
import { Chart } from '@/components/Chart'
import { MapView } from '@/components/MapView'
import { AircraftLayer } from '@/components/AircraftLayer'
import { MetarCard } from '@/components/MetarCard'
import { RunwayDiagram } from '@/components/RunwayDiagram'
import { airport } from '@/data/airports'
import { AIRPORT_FACTS } from '@/data/history'
import { RUNWAYS } from '@/data/runways'
import { D2R } from '@/lib/geo'
import { compass, int } from '@/lib/format'
import { useTraffic } from '@/services/traffic'
import { latest, useOfficial } from '@/services/official'
import { useWeather } from '@/services/weather'
import { Alerts, ObsCard } from '@/components/Official'

const PHOTOS: Record<string, [string, string][]> = { CYYZ: [['yyz-t1', 'Terminal 1 from Highway 401.'], ['yyz-infield', 'The Infield Concourse.'], ['yyz-landing', 'Arrival over the airport boundary.']], CYTZ: [['ytz-aerial', 'The airport from the air.'], ['ytz-runway', 'Runway 08/26.'], ['dh8d', 'A Porter Dash 8-400 and the skyline.']], CYHM: [['yhm-dc3', 'A Douglas DC-3 of the Canadian Warplane Heritage Museum.']] }

export default function Airport() {
  const { icao = '' } = useParams()
  const a = airport(icao)
  const t = useTraffic()
  const wx = useWeather()
  if (!a) return <Navigate to="/airports/cyyz" replace />
  const o = latest(useOfficial(), a.icao), f = wx.places[a.icao]?.current
  // The station's own reading first, the forecast model if the station is not available.
  const c = o ? { wind_direction_10m: o.wd } : f
  const kt = o ? o.ws : f ? f.wind_speed_10m / 1.852 : 0
  const rs = RUNWAYS.filter((r) => r.airport === a.icao).sort((p, q) => q.lengthFt - p.lengthFt)
  const flow = t.aircraft.filter((x) => x.flow.ap === a.icao)
  const L = rs[0].ids.join('/')
  return (
    <Page key={a.icao} wide title={a.name} deck={a.blurb} actions={<><Link className="btn" to={`/hub/approach?ap=${a.icao}`}>Replay arrivals</Link><Link className="btn" to={`/airports/charts?ap=${a.icao}`}>Charts</Link></>}>
      <Alerts />
      <div className="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
        <Photo id={a.photo} alt={a.name} ratio="16/9" />
        <div className="panel relative h-[330px] overflow-hidden xl:h-auto xl:min-h-[330px]"><MapView key={a.icao} center={[a.lon, a.lat]} zoom={a.icao === 'CYTZ' ? 13.6 : 12.2} airports={false} landmarks label={`Map of ${a.name}`}><AircraftLayer filter={() => true} selected={null} onSelect={() => {}} onHover={() => {}} trails /></MapView></div>
      </div>
      <div className="my-6 grid grid-cols-2 gap-5 border-y border-line py-5 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="ICAO and IATA" value={`${a.icao} / ${a.iata}`} /><Stat label="Elevation" value={int(a.elev)} unit={`ft (${Math.round(a.elev * 0.3048)} m)`} /><Stat label="Longest runway" value={int(rs[0].lengthFt * 0.3048)} unit={`m, ${L}`} /><Stat label="Passengers in 2025" value={a.pax.at(-1)![1] >= 1 ? a.pax.at(-1)![1].toFixed(1) : int(a.pax.at(-1)![1] * 1000)} unit={a.pax.at(-1)![1] >= 1 ? 'million' : 'thousand'} />
        <Stat label={t.mode === 'live' ? 'Arriving now' : 'Arriving (recording)'} value={flow.filter((x) => x.flow.kind === 'arrival').length} est /><Stat label={t.mode === 'live' ? 'Departing now' : 'Departing (recording)'} value={flow.filter((x) => x.flow.kind === 'departure').length} est />
      </div>
      <div className="grid gap-5 lg:grid-cols-[1fr_1.2fr]">
        <Panel title="Runways" aside="drawn to scale"><div className="mx-auto max-w-[400px]"><RunwayDiagram icao={a.icao} wind={c ? { from: c.wind_direction_10m, kt } : undefined} /></div></Panel>
        <Panel title="Dimensions and today’s wind" aside={c ? `wind from ${compass(c.wind_direction_10m)}, ${Math.round(kt)} kt` : undefined}>
          <div className="overflow-x-auto"><table className="data"><thead><tr><th>Runway</th><th>Length</th><th>Width</th><th>Surface</th><th>True heading</th><th>Crosswind now</th></tr></thead><tbody>
            {rs.map((r) => <tr key={r.ids[0]}><td>{r.ids.join('/')}</td><td>{int(r.lengthFt * 0.3048)} m ({int(r.lengthFt)} ft)</td><td>{Math.round(r.widthFt * 0.3048)} m</td><td>{r.surface}</td><td>{Math.round(r.hdg)}° / {Math.round((r.hdg + 180) % 360)}°</td><td>{c ? `${Math.abs(kt * Math.sin((c.wind_direction_10m - r.hdg) * D2R)).toFixed(0)} kt` : 'n/a'}</td></tr>)}
          </tbody></table></div>
          <h3 className="mb-2 mt-6 text-[18px]">How it works here</h3>
          <ul className="space-y-2 text-[15px] text-mute">{a.ops.map((o) => <li key={o}>{o}</li>)}</ul>
        </Panel>
        <div className="grid content-start gap-5"><ObsCard icao={a.icao} /><MetarCard icao={a.icao} /></div>
        <div className="grid content-start gap-5">
          <Panel title="Passengers by year" aside="millions"><Chart label={`Passengers at ${a.short} by year`} height={240} series={[{ name: 'Passengers', data: a.pax, bars: true }]} xFmt={(v) => v.toFixed(0)} yFmt={(v) => String(+v.toFixed(2))} x={[2009.4, 2025.6]} xTicks={[2010, 2013, 2016, 2019, 2022, 2025]} />{a.paxNote && <p className="mt-2 text-[14px] text-mute">{a.paxNote}</p>}</Panel>
        <Panel title="Terminals"><dl className="space-y-3">{a.terminals.map((x) => <div key={x.name}><dt>{x.name}</dt><dd className="text-[15px] text-mute">{x.text}</dd></div>)}</dl><p className="mt-4 text-[14px]"><Ext href={a.site}>Airport website</Ext></p></Panel>
        <Panel title="Radio frequencies" aside="MHz"><table className="data"><tbody>{a.freqs.map((f) => <tr key={f.use}><td>{f.use}</td><td>{f.mhz}</td></tr>)}</tbody></table><p className="mt-3 text-[13px] text-dim">From OurAirports, a volunteer-maintained public-domain list. Not checked against the Canada Flight Supplement. <To to="/atc">Listening guide</To></p></Panel>
        </div>
      </div>
      <h2 className="mb-3 mt-9 text-[26px]">Worth knowing</h2>
      <ul className="grid gap-x-10 gap-y-3 text-[16px] text-[#d5e2f3] md:grid-cols-2">{AIRPORT_FACTS[a.icao].map((f) => <li key={f} className="border-t border-line pt-3">{f}</li>)}</ul>
      <p className="mt-4"><To to={`/airports/history?ap=${a.icao}`}>Read the airport’s history and sources</To></p>
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{PHOTOS[a.icao].map(([id, cap]) => <Photo key={id} id={id} alt={cap} caption={cap} ratio="3/2" />)}</div>
    </Page>
  )
}
