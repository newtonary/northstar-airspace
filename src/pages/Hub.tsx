import { Link, Navigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Estimated, Ext, Notice, Page, Panel, Reported, Stat, To } from '@/components/ui'
import { Chart } from '@/components/Chart'
import { HubDiagram, ILS_TEXT, ilsAt } from '@/components/HubDiagram'
import { HUBS, hub, hubPath, REGIONS } from '@/data/hubs'
import { NOTES } from '@/data/hubNotes'
import { comms, FEED_TEXT } from '@/data/hubComms'
import { landmarksNear } from '@/data/landmarks'
import raw from '@/data/hubRunways.json'
import { crossings, densityAltitude, MODE_TEXT, parallels, pathHeight, sinkRate, stripHdg, takeoffFactor, windOn, type Strip } from '@/lib/airfield'
import { isa } from '@/lib/aero'
import { FT_M, distNm } from '@/lib/geo'
import { compass, int } from '@/lib/format'
import { useHubWeather } from '@/services/hubWeather'
import { wmo } from '@/services/weather'

const RW = raw as unknown as Record<string, Strip[]>
const STEEP: Record<string, [string, number]> = { SAW: ['06L, 24R and 24L', 3.5], PEK: ['19', 3.2], HKG: ['25R', 3.1] }

export default function Hub() {
  const { iata = '' } = useParams()
  const h = hub(iata)
  const wx = useHubWeather(h && NOTES[h.iata] ? h : undefined)
  if (!h) return <Navigate to="/airports/world" replace />
  const n = NOTES[h.iata]
  if (!n) return <Navigate to={hubPath(h)} replace />
  const rs = RW[h.icao], par = parallels(rs).sort((a, b) => a.sep - b.sep), cross = crossings(rs), c = wx.data
  const missing = rs.filter((r) => !r.a || !r.b)
  const da = c ? densityAltitude(h.elev, c.temp, c.qnh) : null
  const radio = comms(h.iata), marks = landmarksNear(h.iata)
  const i = HUBS.indexOf(h), prev = HUBS[(i + 49) % 50], next = HUBS[(i + 1) % 50]
  const best = c ? rs.flatMap((r) => { const d = stripHdg(r); return d === null ? [] : [d, (d + 180) % 360].map((x, k) => ({ id: r.ids[k], ...windOn(x, c.wd, c.kt) })) }).sort((a, b) => b.head - a.head)[0] : null
  const steep = STEEP[h.iata]
  const dist = Array.from({ length: 21 }, (_, k) => k / 2)
  return (
    <Page key={h.icao} wide title={h.name} deck={n.use} actions={<div className="flex flex-wrap gap-2"><Link className="btn" to={`/?at=${h.lat},${h.lon},10.5`}>Live map here</Link><Link className="btn" to="/airports/world">All 50 airports</Link></div>}>
      <div className="mb-6 grid grid-cols-2 gap-5 border-y border-line py-5 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="ICAO and IATA" value={`${h.icao} / ${h.iata}`} /><Stat label="Passengers in 2025" value={h.pax.toFixed(1)} unit={`million, no. ${h.rank}`} /><Stat label="Elevation" value={int(h.elev)} unit={`ft (${Math.round(h.elev * FT_M)} m)`} />
        <Stat label="Longest runway" value={int(rs[0].ft * FT_M)} unit={`m, ${rs[0].ids.join('/')}`} /><Stat label="Site" value={n.area ? int(n.area) : 'n/a'} unit={n.area ? 'ha' : undefined} /><Stat label="Control tower" value={n.tower ?? 'n/a'} unit={n.tower ? 'm high' : undefined} />
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[1fr_1.3fr]">
        <Panel title="Runway plan" aside="north up, to scale">
          <div className="mx-auto max-w-[520px]"><HubDiagram name={h.name} runways={rs} note={n} wind={c ? { from: c.wd, kt: c.kt } : undefined} /></div>
          {missing.length > 0 && <p className="mt-2 text-[14px] text-dim">Not drawn, because the source has no coordinates: {missing.map((r) => r.ids.join('/')).join(', ')}.</p>}
        </Panel>
        <div className="grid content-start gap-5">
          <Panel title="Runways" aside="OurAirports">
            <div className="overflow-x-auto"><table className="data"><thead><tr><th>Runway</th><th>Length</th><th>Width</th><th>Surface</th><th>ILS</th><th>Crosswind</th></tr></thead><tbody>
              {rs.map((r) => { const d = stripHdg(r), il = r.ids.map((e) => ilsAt(n, e)); return <tr key={r.ids[0]}><td className="whitespace-nowrap">{r.ids.join('/')}</td><td className="whitespace-nowrap">{int(r.ft * FT_M)} m<div className="text-[13px] text-dim">{int(r.ft)} ft</div></td><td>{Math.round(r.w * FT_M)} m</td><td>{r.s}</td>
                <td>{il.some(Boolean) ? r.ids.map((e, k) => <div key={e} className="whitespace-nowrap">{e}: {il[k] ? (il[k] === 'ILS' ? 'Yes, category unknown' : ILS_TEXT[il[k]!]) : n.ilsPartial ? 'not confirmed' : 'none listed'}</div>) : Object.keys(n.ils).length && !n.ilsPartial ? 'None listed' : 'Not confirmed'}</td>
                <td>{c && d !== null ? `${Math.abs(windOn(d, c.wd, c.kt).cross).toFixed(0)} kt` : 'n/a'}</td></tr> })}
            </tbody></table></div>
            <p className="mt-3 text-[13px] text-dim">ILS from: {n.ilsFrom}.</p>
          </Panel>
          <Panel title="Conditions now" aside={c ? <Estimated>{`Model value, ${c.source}`}</Estimated> : undefined}>
            {c ? <>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <Stat label="Weather" value={`${Math.round(c.temp)} °C`} unit={c.code >= 0 ? wmo(c.code)[0].toLowerCase() : undefined} /><Stat label="Wind" value={`${compass(c.wd)} ${Math.round(c.kt)} kt`} unit={c.gust > c.kt + 8 ? `gusts ${Math.round(c.gust)}` : undefined} />
                <Stat label="Density altitude" value={int(Math.round(da! / 10) * 10)} unit="ft" est /><Stat label="Take-off run" value={`${takeoffFactor(da!) >= 1 ? '+' : '−'}${Math.abs((takeoffFactor(da!) - 1) * 100).toFixed(0)}%`} unit="vs sea level" est />
              </div>
              {best && c.kt >= 3 && <p className="mt-4 text-[15px] text-mute">The best headwind is on runway {best.id}: {Math.round(best.head)} kt, with {Math.abs(best.cross) < 1 ? 'no crosswind' : `${Math.abs(best.cross).toFixed(0)} kt from the ${best.cross > 0 ? 'right' : 'left'}`}. Controllers also weigh noise, traffic and the airports nearby.</p>}
              <p className="mt-2 text-[13px] text-dim">Local time of the values: {c.source === 'Open-Meteo' ? c.time.slice(11, 16) : `${c.time.slice(11, 16)} UTC`}. Not an airport report.</p>
            </> : <p className="text-mute">{wx.loading ? 'Loading the weather…' : 'Weather is not available right now. The rest of the page does not need it.'}</p>}
          </Panel>
        </div>
      </div>

      <h2 className="mb-4 mt-10 text-[28px]">Approaches</h2>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="How aircraft arrive"><ul className="space-y-3 text-[16px] text-[#d5e2f3]">{n.approach.map((t) => <li key={t}>{t}</li>)}</ul></Panel>
        <Panel title="The final ten miles" aside={<Estimated>Calculated</Estimated>}>
          <Chart label="Height above the threshold against distance" height={230} xLabel="Distance to threshold, nm" yLabel="Height above threshold, ft" x={[10, 0]} xFmt={(v) => `${v}`} yFmt={(v) => int(v)}
            series={[{ name: 'Standard 3° path', data: dist.map((d) => [d, pathHeight(d, 3)]) }, ...(steep ? [{ name: `${steep[1]}° path to ${steep[0]}`, data: dist.map((d) => [d, pathHeight(d, steep[1])] as [number, number]) }] : [])]} />
          <p className="mt-3 text-[15px] text-mute">At 140 kt over the ground, a 3° path needs {int(Math.round(sinkRate(140, 3) / 10) * 10)} ft/min.{steep && ` At ${steep[1]}°, it needs ${int(Math.round(sinkRate(140, steep[1]) / 10) * 10)} ft/min.`} {h.elev > 1900 && `Thin air at this elevation makes true airspeed ${((1 / Math.sqrt(isa(h.elev * FT_M).rho / 1.225) - 1) * 100).toFixed(0)}% higher than indicated, so everything happens faster.`}</p>
        </Panel>
        <Panel title="What the layout allows" aside={<Estimated>From geometry</Estimated>} className="lg:col-span-2">
          {par.length ? <div className="overflow-x-auto"><table className="data"><thead><tr><th>Parallel pair</th><th>Between centrelines</th><th>Most the spacing allows in cloud</th></tr></thead><tbody>{par.slice(0, 8).map((p) => <tr key={p.a.ids[0] + p.b.ids[0]}><td>{p.a.ids.join('/')} and {p.b.ids.join('/')}</td><td>{int(Math.round(p.sep / 5) * 5)} m</td><td>{MODE_TEXT[p.mode]}</td></tr>)}</tbody></table></div> : <p className="text-mute">No parallel runways.</p>}
          {par.length > 8 && <p className="mt-2 text-[14px] text-dim">{par.length === 9 ? 'One wider pair is' : `${par.length - 8} wider pairs are`} left out.</p>}
          <p className="mt-3 text-[15px] text-mute">{cross.length ? `${cross.length === 1 ? 'One pair of runways crosses' : `${cross.length} pairs of runways cross`}: ${cross.map(([a, b]) => `${a.ids.join('/')} with ${b.ids.join('/')}`).join(', ')}.` : 'No two runways cross each other.'} ICAO’s basic limits are 1,035 m for independent approaches, 915 m for staggered ones and 760 m for separate landing and take-off. Special radar and procedures allow less in some countries. <To to="/airports/engineering#capacity">How spacing sets capacity</To></p>
        </Panel>
      </div>

      <h2 className="mb-4 mt-10 text-[28px]">The machinery</h2>
      <div className="grid gap-x-10 gap-y-6 md:grid-cols-2 xl:grid-cols-3">{n.mech.map(([t, d]) => <section key={t} className="border-t border-line pt-3"><h3 className="text-[20px]">{t}</h3><p className="mt-1.5 text-[16px] text-[#d5e2f3]">{d}</p></section>)}</div>

      <div className="mt-10 grid items-start gap-5 lg:grid-cols-2">
        <Panel title="Facilities"><dl className="space-y-3 text-[15px]">
          {([['Opened', n.open + '.'], ['Terminals', n.terminals], ['Main airlines', n.base + '.'], ['Fuel', n.fuel], ['De-icing', n.ice], ['What is next', n.next]] as [string, string | undefined][]).filter((x) => x[1]).map(([k, v]) => <div key={k}><dt className="lab">{k}</dt><dd>{v}</dd></div>)}
        </dl></Panel>
        <Panel title="Worth knowing"><ul className="space-y-3 text-[16px] text-[#d5e2f3]">{n.facts.map((f) => <li key={f}>{f}</li>)}</ul>
          <h3 className="mb-2 mt-6 text-[18px]">Landmarks nearby</h3>
          <ul className="grid gap-x-6 gap-y-1.5 text-[15px] sm:grid-cols-2">{marks.map((l) => <li key={l.name} className="flex justify-between gap-3"><span>{l.name}</span><span className="text-dim">{int(distNm(h.lat, h.lon, l.lat, l.lon) * 1.852)} km</span></li>)}</ul>
        </Panel>
        {radio && <Panel title="Radio frequencies" aside="MHz"><table className="data"><tbody>{radio.freqs.map(([u, f]) => <tr key={u}><td>{u}</td><td>{f}</td></tr>)}</tbody></table><p className="mt-3 text-[13px] text-dim">{radio.from}. Not for operational use. Listening: {FEED_TEXT[radio.feed].toLowerCase()}. <To to={`/atc?world=${h.iata}`}>ATC Communications</To></p></Panel>}
        <Panel title="Sources" aside={<Reported>Read in December 2026</Reported>}><ul className="space-y-1.5 text-[15px]">{n.src.map(([l, u]) => <li key={u}><Ext href={u}>{l}</Ext></li>)}</ul></Panel>
      </div>
      <div className="mt-6"><Notice>For learning only. Procedures, frequencies and runway status change every 28 days. Pilots use the current AIP and NOTAMs.</Notice></div>
      <nav aria-label="Other airports" className="mt-8 flex flex-wrap justify-between gap-4 border-t border-line pt-5"><Link className="link flex items-center gap-2" to={hubPath(prev)}><ArrowLeft size={16} />{prev.short}</Link><span className="text-[14px] text-dim">{REGIONS[h.region]}, no. {h.rank} of 50</span><Link className="link flex items-center gap-2" to={hubPath(next)}>{next.short}<ArrowRight size={16} /></Link></nav>
    </Page>
  )
}
