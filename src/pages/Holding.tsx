import { useMemo, useState } from 'react'
import { Notice, Page, Panel, Stat, To } from '@/components/ui'
import { Chart, SERIES } from '@/components/Chart'
import { fc, GeoLayer, line, MapView, point } from '@/components/MapView'
import { DAYS } from '@/data/days'
import { typeOf } from '@/data/aircraft'
import { dayHolds, useAsync } from '@/services/archive'
import { unpack } from '@/lib/codec'
import { trackRate } from '@/lib/flight'
import { fuelPoint, landingMass } from '@/lib/fuel'
import { clock, dur, int, longDate } from '@/lib/format'
import { HoldLab } from '@/widgets/HoldLab'

const KIND = { hold: 'Holding pattern', orbit: 'Delaying turn', circuit: 'Low-level circuits' } as const
type Kind = keyof typeof KIND
export default function Holding() {
  const { data, error } = useAsync(async () => (await Promise.all(DAYS.map(async (d) => (await dayHolds(d)).map((h, i) => ({ ...h, kind: h.kind === 'hold' && h.laps < 2 ? 'orbit' as const : h.kind, day: d, key: `${d}-${i}`, f: unpack(h.track, Date.parse(d + 'T00:00:00Z') / 1000) }))))).flat(), [])
  const [kind, setKind] = useState<Kind>('hold')
  const [key, setKey] = useState('')
  const [cur, setCur] = useState<number | null>(null)
  const all = data ?? []
  const list = all.filter((h) => h.kind === kind).sort((a, b) => b.laps - a.laps || b.lapS - a.lapS)
  const h = list.find((x) => x.key === key) ?? list[0]
  const T = h && typeOf(h.f.type)
  const pts = h?.f.pts ?? []
  const rate = useMemo(() => trackRate(pts), [h]) // eslint-disable-line react-hooks/exhaustive-deps
  const total = h ? h.t1 - h.t0 : 0
  const alt = h ? (h.altMin + h.altMax) / 2 : 0
  const gs = pts.map((p) => p.gs)
  const kg = T ? (fuelPoint(T, landingMass(T), gs.reduce((a, b) => a + b, 0) / Math.max(1, gs.length), alt).ff * total) : null
  const s = (v: (i: number) => number): [number, number][] => pts.map((p, i) => [(p.t - (h?.t0 ?? 0)) / 60, v(i)])
  return (
    <Page wide title="Holding Pattern Analysis" deck="Every sustained loop found in the recorded days, and a tool to fly one yourself.">
      {error && <Notice tone="warn">The recordings could not be loaded. {error}</Notice>}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(Object.keys(KIND) as Kind[]).map((k) => <button key={k} className="btn" aria-pressed={kind === k} onClick={() => { setKind(k); setKey('') }}>{KIND[k]} ({all.filter((x) => x.kind === k).length})</button>)}
        <select aria-label="Event" className="field" value={h?.key ?? ''} onChange={(e) => setKey(e.target.value)}>{list.map((x) => <option key={x.key} value={x.key}>{x.day.slice(5)} {clock(x.t0)}, {x.f.cs || x.f.reg || 'unidentified'} {x.f.type}, {x.laps} {x.laps === 1 ? 'lap' : 'laps'}</option>)}</select>
      </div>
      {h && (
        <div className="grid gap-5 xl:grid-cols-[1fr_400px]">
          <div className="panel h-[430px] overflow-hidden">
            <MapView key={h.key} label="Track of the holding aircraft" bounds={[[Math.min(...pts.map((p) => p.lon)), Math.min(...pts.map((p) => p.lat))], [Math.max(...pts.map((p) => p.lon)), Math.max(...pts.map((p) => p.lat))]]} padding={50}>
              <GeoLayer id="h" data={line(pts.map((p) => [p.lon, p.lat]))} layers={[{ id: 'hg', type: 'line', paint: { 'line-color': '#4aa8f0', 'line-width': 10, 'line-blur': 9, 'line-opacity': 0.5 } }, { id: 'hl', type: 'line', paint: { 'line-color': '#c7e5ff', 'line-width': 2 } }]} />
              {cur !== null && <GeoLayer id="hc" data={fc([(() => { const p = pts.reduce((a, b) => (Math.abs((b.t - h.t0) / 60 - cur) < Math.abs((a.t - h.t0) / 60 - cur) ? b : a), pts[0]); return point(p.lon, p.lat) })()])} layers={[{ id: 'hc', type: 'circle', paint: { 'circle-radius': 7, 'circle-color': '#fff', 'circle-stroke-width': 3, 'circle-stroke-color': '#0b1a30' } }]} />}
            </MapView>
          </div>
          <Panel title={h.f.cs || h.f.reg || 'Unidentified'} aside={T?.name ?? h.f.type}>
            <p className="-mt-2 mb-4 text-[14px] text-mute">{longDate(h.day + 'T12:00Z')}, from {clock(h.t0)} to {clock(h.t1)} Toronto time.</p>
            <div className="grid grid-cols-2 gap-4"><Stat label="Laps" value={h.laps} unit={h.dir + ' turns'} /><Stat label="Average lap" value={dur(h.lapS)} unit="min" /><Stat label="Time in the loop" value={dur(total)} unit="min" /><Stat label="Altitude" value={`${int(h.altMin)} to ${int(h.altMax)}`} unit="ft" /><Stat label="Straight flight" value={Math.round(h.straight * 100)} unit="% of time" /><Stat est label="Fuel used waiting" value={kg ? `about ${Math.round(kg / 10) * 10}` : 'type not modelled'} unit={kg ? 'kg' : ''} /></div>
            <p className="mt-4 text-[14px] text-mute">{kind === 'hold' ? 'The straight legs and regular timing are the signature of a racetrack hold.' : kind === 'orbit' ? 'A single loop, or mostly continuous turning. Controllers use a 360° turn like this to absorb a few minutes, and training flights fly them too.' : 'Repeated laps at low level, usually a training aircraft practising landings.'} This is inferred from the track. No clearance was seen.</p>
          </Panel>
          <Panel title="Altitude" className="xl:col-auto"><Chart label="Altitude during the hold" height={190} series={[{ name: 'Altitude', data: s((i) => pts[i].alt) }]} yLabel="ft" xLabel="Minutes from the first turn" yFmt={(v) => Math.round(v).toLocaleString('en-CA')} cursor={cur} onCursor={setCur} /></Panel>
          <Panel title="Turn rate" className="xl:row-span-1"><Chart label="Turn rate during the hold" height={190} series={[{ name: 'Rate', data: s((i) => rate[i]), color: SERIES[1] }]} yLabel="°/s, right positive (estimated)" xLabel="Minutes from the first turn" cursor={cur} onCursor={setCur} /></Panel>
        </div>)}
      {!h && data && <Notice>No events of this kind in the recorded days.</Notice>}
      <HoldLab />
      <Panel title="How loops are found">
        <div className="grid gap-x-10 gap-y-3 text-[15px] text-mute md:grid-cols-2">
          <p>A lap is 360° of track change in one direction that brings the aircraft back within 2.5 nm of where it began, in 1.5 to 9 minutes. It counts as a hold when there are at least two laps of about three minutes or more, with near-straight flight for at least 30% of the time.</p>
          <p>On the live map the same test runs on each aircraft's trail, and a banner appears when a loop is under way. Background reading: <To to="/articles/why-holding-patterns">Why Aircraft Fly Holding Patterns</To>.</p>
        </div>
      </Panel>
    </Page>
  )
}
