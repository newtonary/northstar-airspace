import { useMemo, useState } from 'react'
import { Notice, Page, Panel, Tabs, To } from '@/components/ui'
import { Chart } from '@/components/Chart'
import { fc, GeoLayer, line, MapView, Marker } from '@/components/MapView'
import { AIRPORTS } from '@/data/airports'
import { endsFor, runwayEnd } from '@/data/runways'
import { DAYS } from '@/data/days'
import { project } from '@/lib/geo'
import { deg3, int } from '@/lib/format'
import { approachTracks, useAsync } from '@/services/archive'

type Kind = 'sid' | 'star' | 'approach'
interface Wp { n: string; lat: number; lon: number; alt: string; h: number; note: string; spd?: string; d: number }
/** Example paths built from runway geometry alone. Fix names are descriptive on purpose, so that they cannot be taken for published ones. */
function build(kind: Kind, icao: string, id: string, side: 1 | -1): Wp[] {
  const r = runwayEnd(icao, id), out = r.hdg + 180, e = r.elev
  const at = (brg: number, d: number, from: [number, number] = [r.lat, r.lon]) => project(from[0], from[1], brg, d)
  const W = (n: string, p: [number, number], h: number, alt: string, note: string, d: number, spd?: string): Wp => ({ n, lat: p[0], lon: p[1], h, alt, note, d, spd })
  const hd = (x: number) => Math.round((e + x) / 100) * 100
  if (kind === 'approach') return [
    W('Initial fix', at(out + 0, 14, at(r.hdg + 90 * side, 5)), hd(4000), `at ${int(hd(4000))} ft`, 'Leaves the arrival route. Speed is reduced and the first flaps are set.', 19, '210 kt'),
    W('Intermediate fix', at(out, 10), hd(3180), `at or above ${int(hd(3180))} ft`, 'Aligned with the runway. The aircraft slows and stays level to meet the glide path from below.', 10, '180 kt'),
    W('Final approach fix', at(out, 6), hd(1910), `glide path at ${int(hd(1910))} ft`, 'Glide path crossed. Gear down, landing flap, descent at 3°.', 6, '160 kt'),
    W('Decision point', at(out, 0.63), hd(200), `${int(hd(200))} ft, 200 ft above the runway`, 'The runway must be in sight here for a basic Category I approach. If not, go around.', 0.63, 'final speed'),
    W('Threshold', [r.lat, r.lon], e + 50, '50 ft above the surface', 'Flare begins a few seconds later.', 0),
  ]
  if (kind === 'star') {
    const abeam = (d: number) => at(out, d, at(r.hdg + 90 * side, 6))
    return [
      W('Terminal entry', at(out + 65 * side * -1, 42), 11000, 'at 11,000 ft', 'Handed from the area control centre to the terminal controller. 250 kt applies below 10,000 ft.', 62, '250 kt'),
      W('Feeder', at(out + 40 * side * -1, 24), 8000, 'at or above 8,000 ft', 'Traffic from several directions is merged and spaced here.', 40, '230 kt'),
      W('Downwind entry', abeam(-4), 5000, 'at 5,000 ft', 'Parallel to the runway, opposite to the landing direction.', 28, '210 kt'),
      W('End of downwind', abeam(10), hd(3180), `at ${int(hd(3180))} ft`, 'Expect radar vectors toward final, or a published link to the approach.', 14, '200 kt'),
      W('Intermediate fix', at(out, 10), hd(3180), `at ${int(hd(3180))} ft`, 'The approach procedure takes over.', 10, '180 kt'),
    ]
  }
  const end = at(r.hdg, r.lengthFt / 6076)
  const p2 = at(r.hdg, 4, end), p3 = at(r.hdg + 40 * side, 9, p2), p4 = at(r.hdg + 75 * side, 18, p3)
  return [
    W('Lift-off', end, e, 'runway', 'Climb straight ahead. Nobody turns below 400 ft above the ground.', 0, 'V2 + 10 to 20 kt'),
    W('First turn', p2, hd(3000), `above ${int(hd(3000))} ft`, 'Noise abatement ends and flaps are retracted.', 5, '220 kt'),
    W('Outbound fix', p3, 7000, 'at or below 7,000 ft', 'A ceiling here keeps departures under crossing arrivals.', 14, '250 kt'),
    W('Terminal exit', p4, 15000, 'climb to assigned level', 'Handed to the area control centre, then on course.', 32, '290 kt'),
  ]
}
const TEXT: Record<Kind, [string, string]> = {
  sid: ['Standard instrument departure', 'A SID carries aircraft from the runway to the en-route network on a known path. It guarantees clearance from obstacles, keeps departures away from arrivals, and replaces a long spoken clearance with one name.'],
  star: ['Standard terminal arrival', 'A STAR is the reverse: from the airways to a point where the approach can begin. It lists altitudes and speeds so that crews can plan an efficient descent and controllers can merge several streams.'],
  approach: ['Instrument approach', 'The final part is a chain of fixes with minimum altitudes. It ends either with the runway in sight at the minimum, or with a missed approach that climbs away to safety.'],
}

export default function Procedures() {
  const [kind, setKind] = useState<Kind>('approach')
  const [ap, setAp] = useState('CYYZ')
  const [rw, setRw] = useState('24L')
  const [side, setSide] = useState<1 | -1>(1)
  const [real, setReal] = useState(true)
  const ends = endsFor(ap).map((e) => e.id)
  const id = ends.includes(rw) ? rw : ends[0]
  const wps = useMemo(() => build(kind, ap, id, side), [kind, ap, id, side])
  const tr = useAsync(async () => {
    for (const d of DAYS) { const t = await approachTracks(d, ap, id).catch(() => null); if (t && Object.keys(t).length > 5) return Object.values(t).slice(0, 60) }
    return []
  }, [ap, id])
  const geo = useMemo(() => fc((tr.data ?? []).map((f) => line(f.pts.map((p) => [p.lon, p.lat])))), [tr.data])
  const lons = wps.map((w) => w.lon), lats = wps.map((w) => w.lat)
  const showReal = kind !== 'sid' && real
  return (
    <Page wide title="Flight Plans & Procedures" deck="How a flight is described on paper, and the shape of the paths it follows near an airport.">
      <Notice tone="warn">The routes drawn here are teaching examples made from runway geometry. They are not published procedures and not anybody’s filed flight plan. For the real plates see <To to="/airports/charts">Charts & Documents</To>.</Notice>
      <div className="my-5 flex flex-wrap items-end gap-3 text-[14px]">
        <Tabs tabs={[{ id: 'sid', label: 'Departure (SID)' }, { id: 'star', label: 'Arrival (STAR)' }, { id: 'approach', label: 'Approach' }] as const} value={kind} onChange={setKind} />
        <select aria-label="Airport" className="field" value={ap} onChange={(e) => setAp(e.target.value)}>{AIRPORTS.map((a) => <option key={a.icao} value={a.icao}>{a.short}</option>)}</select>
        <select aria-label="Runway" className="field" value={id} onChange={(e) => setRw(e.target.value)}>{ends.map((e) => <option key={e} value={e}>Runway {e}</option>)}</select>
        <button className="btn" onClick={() => setSide(side === 1 ? -1 : 1)}>{side === 1 ? 'Right side' : 'Left side'}</button>
        {kind !== 'sid' && <button className="btn" aria-pressed={real} onClick={() => setReal(!real)}>Recorded arrivals</button>}
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="panel h-[480px] overflow-hidden">
          <MapView key={kind + ap + id + side} bounds={[[Math.min(...lons) - 0.03, Math.min(...lats) - 0.03], [Math.max(...lons) + 0.03, Math.max(...lats) + 0.03]]} padding={50} label={`Example ${TEXT[kind][0].toLowerCase()} for runway ${id}`}>
            <GeoLayer id="real" data={showReal ? geo : fc([])} layers={[{ id: 'real', type: 'line', paint: { 'line-color': '#5f9fe0', 'line-opacity': 0.25, 'line-width': 1.2 } }]} />
            <GeoLayer id="proc" data={line(wps.map((w) => [w.lon, w.lat]))} layers={[{ id: 'proc', type: 'line', paint: { 'line-color': '#ffd28a', 'line-width': 2.5, 'line-dasharray': [3, 2] } }]} />
            {wps.map((w, i) => <Marker key={w.n} lat={w.lat} lon={w.lon} anchor="left" z={4}><div className="place flex -translate-x-[8px] items-center gap-1.5 text-[13px]"><span className="grid h-[17px] w-[17px] place-items-center rounded-full bg-[#ffd28a] text-[12px] font-semibold text-[#0b1a30]">{i + 1}</span>{w.n}</div></Marker>)}
          </MapView>
        </div>
        <Panel title={TEXT[kind][0]} aside="example">
          <p className="mb-4 text-[15px] text-mute">{TEXT[kind][1]}</p>
          <ol className="space-y-3">{wps.map((w, i) => <li key={w.n} className="grid grid-cols-[24px_1fr] gap-2"><span className="font-serif text-[18px] text-[#ffd28a]">{i + 1}</span><div><div className="flex flex-wrap justify-between gap-x-3"><span>{w.n}</span><span className="text-[14px] text-mute">{w.alt}{w.spd && `, ${w.spd}`}</span></div><p className="text-[14px] text-dim">{w.note}</p></div></li>)}</ol>
          <p className="mt-4 text-[14px] text-mute">Runway {id}: true heading {deg3(runwayEnd(ap, id).hdg)}{showReal && tr.data?.length ? `. Blue lines are ${tr.data.length} recorded arrivals.` : kind !== 'sid' && !tr.loading && !tr.data?.length ? '. No arrivals to this runway were recorded.' : '.'}</p>
        </Panel>
      </div>
      <Panel title="Vertical profile" className="mt-5"><Chart label="Altitude along the example path" height={220} x={kind === 'sid' ? [0, wps.at(-1)!.d] : [wps[0].d, 0]} xLabel={kind === 'sid' ? 'Distance from lift-off (nm)' : 'Distance to threshold along the path (nm)'} yLabel="Altitude (ft)" yFmt={(v) => int(v)} series={[{ name: 'Example', data: wps.map((w) => [w.d, w.h]), color: '#cc7d2a' }]} marks={wps.slice(1, -1).filter((_, i) => i % 2 === 0).map((w) => ({ x: w.d, y: w.h, label: w.n }))} /></Panel>
      <FlightPlan />
    </Page>
  )
}

const FPL: [string, string, string][] = [
  ['Message type and callsign', '(FPL-NSA101-IS', 'A filed flight plan for callsign NSA101. I means instrument rules throughout and S means scheduled service.'],
  ['Aircraft and wake category', '-DH8D/M', 'A Dash 8-400, medium wake turbulence. Controllers use the category to space the aircraft behind it.'],
  ['Equipment', '-SDFGRWY/LB1', 'What is on board: radios, satellite navigation, reduced vertical separation approval, and after the slash the transponder, including ADS-B.'],
  ['Departure and time', '-CYTZ1430', 'Off the blocks at Billy Bishop at 14:30 UTC, which is 9:30 a.m. in Toronto in winter.'],
  ['Speed, level and route', '-N0350F240 DCT ALPHA DCT BRAVO DCT', '350 kt true airspeed at flight level 240, then the points in order. DCT means direct. Real plans name published fixes and airways here.'],
  ['Destination, time, alternate', '-CYOW0052 CYUL', 'Ottawa after 52 minutes in the air, with Montréal as the alternate.'],
  ['Other information', '-PBN/A1B2 DOF/261225)', 'Navigation performance the aircraft and crew are approved for, and the date of flight.'],
]
function FlightPlan() {
  const [i, setI] = useState(4)
  return (
    <Panel title="Read a flight plan" aside="invented example" className="mt-5">
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <p className="rounded-xl bg-[#050c1a]/60 p-4 text-[17px] leading-[2.1]">{FPL.map(([k, v], j) => <button key={k} onMouseEnter={() => setI(j)} onFocus={() => setI(j)} onClick={() => setI(j)} className={'mr-1 rounded px-1.5 text-left ' + (i === j ? 'bg-accent/40 text-white' : 'text-[#cfe3f8] hover:bg-accent/20')}>{v}</button>)}</p>
        <div><h3 className="text-[19px]">{FPL[i][0]}</h3><p className="mt-1.5 text-[#d5e2f3]">{FPL[i][2]}</p><p className="mt-4 text-[14px] text-mute">Crews and dispatchers file this message with NAV CANADA before departure. It is not public, so Northstar never shows a filed route. What you see on the live map is only where the aircraft has been.</p></div>
      </div>
    </Panel>
  )
}
