import { useEffect, useMemo, useState } from 'react'
import { Notice, Page, Panel, Slider, Stat, To } from '@/components/ui'
import { Chart, SERIES } from '@/components/Chart'
import { AIRCRAFT, typeOf } from '@/data/aircraft'
import { AIRPORTS } from '@/data/airports'
import { DAYS } from '@/data/days'
import { fuelPoint, integrateFuel, typicalMass, uncertainty } from '@/lib/fuel'
import { airVector, casToTas } from '@/lib/aero'
import { distNm } from '@/lib/geo'
import { clock, int } from '@/lib/format'
import { approachTracks, dayIndex, useAsync } from '@/services/archive'
import { byId, TypeSelect } from '@/widgets/Lab'

const RHO = 0.8 // kg/L, Jet A-1
const Band = ({ u }: { u: number }) => (
  <div className="mt-4"><div className="flex justify-between text-[13px] text-mute"><span>Model uncertainty</span><span>±{u}%</span></div>
    <div className="relative mt-1 h-2 rounded bg-[#1a3050]"><i className="absolute inset-y-0 rounded bg-est/50" style={{ left: `${50 - u}%`, right: `${50 - u}%` }} /><i className="absolute inset-y-[-3px] left-1/2 w-[2px] bg-white" /></div>
  </div>
)

export default function Fuel() {
  const [a, setA] = useState(() => { const t = new URLSearchParams(location.search).get('type'); return AIRCRAFT.find((x) => x.id === t) ?? byId('a320') })
  const prop = !!a.engines.powerKW
  const [mass, setMass] = useState(typicalMass(a) / 1000), [alt, setAlt] = useState(36000), [cas, setCas] = useState(260), [vs, setVs] = useState(0), [min, setMin] = useState(60)
  useEffect(() => { setMass(typicalMass(a) / 1000); setAlt(prop ? 24000 : Math.min(36000, a.ceilingFt)); setCas(prop ? 200 : 260); setVs(0) }, [a, prop])
  const tas = casToTas(cas, alt), p = fuelPoint(a, mass * 1000, tas, alt, vs), kg = p.ff * min * 60, u = uncertainty(a)
  const cmp = AIRCRAFT.map((x) => { const h = x.engines.powerKW ? 24000 : 36000; const v = x.engines.powerKW ? 290 : x.cruiseMach * 573.6; const f = fuelPoint(x, typicalMass(x), v, h).ff * 3600; return { x, f, nm: f / v } }).sort((m, n) => n.f - m.f)
  return (
    <Page title="Fuel Consumption Analysis" deck="From weight to fuel flow in four steps, for the aircraft that fly here. Every number on this page is an estimate.">
      <div className="grid gap-5 lg:grid-cols-[300px_1fr]">
        <Panel title="Flight condition">
          <div className="space-y-3">
            <TypeSelect value={a} set={setA} />
            <Slider label="Mass" value={mass} set={setMass} min={Math.round(a.oew / 1000)} max={Math.round(a.mtow / 1000)} step={0.5} unit="t" />
            <Slider label="Altitude" value={alt} set={setAlt} min={0} max={a.ceilingFt} step={500} unit="ft" />
            <Slider label="Airspeed (calibrated)" value={cas} set={setCas} min={130} max={prop ? 250 : 340} step={5} unit="kt" />
            <Slider label="Vertical speed" value={vs} set={setVs} min={-3000} max={3000} step={100} unit="ft/min" />
            <Slider label="Duration" value={min} set={setMin} min={1} max={600} unit="min" />
          </div>
        </Panel>
        <Panel title={a.name} aside={a.engines.n + ' × ' + a.engines.model}>
          <div className="flex flex-wrap items-baseline gap-x-8 gap-y-2"><span className="font-serif text-[38px] leading-none text-[#ffdcae]">{int(Math.round(kg / 10) * 10)} kg</span><span className="text-mute">in {min} min, about {int(kg / RHO)} litres</span></div>
          <p className="mt-3 text-mute">m<sub>f</sub> = ṁ<sub>f</sub> × t = {p.ff.toFixed(3)} kg/s × {int(min * 60)} s</p>
          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Stat est label="Fuel flow" value={int(p.ff * 3600)} unit="kg/h" /><Stat est label="Lift coefficient" value={p.cl.toFixed(2)} /><Stat est label="Lift to drag" value={p.ld.toFixed(1)} /><Stat est label="Net thrust" value={(p.thrust / 1000).toFixed(0)} unit="kN" />
            <Stat est label="True airspeed" value={int(tas)} unit="kt" /><Stat est label="Mach" value={p.mach.toFixed(2)} /><Stat est label="Per nautical mile" value={((p.ff * 3600) / tas).toFixed(1)} unit="kg" /><Stat est label="CO₂" value={int(Math.round((kg * 3.16) / 10) * 10)} unit="kg" />
          </div>
          {!p.feasible && <p className="mt-4 text-est">The wing would need a lift coefficient of {p.cl.toFixed(2)} here, more than it can make with flaps up. Fly faster or lower.</p>}
          {p.mach > a.mmo && <p className="mt-4 text-est">Mach {p.mach.toFixed(2)} is above this type’s limit of {a.mmo}. The model has no wave drag, so the real figure would be much higher.</p>}
          <Band u={u} />
          <div className="mt-5"><Chart label="Fuel flow against airspeed" height={200} xLabel="Calibrated airspeed (kt)" yLabel="Fuel flow (kg/h)" yFmt={(v) => int(v)} series={[{ name: a.name, data: Array.from({ length: 40 }, (_, i) => { const c = 150 + i * (prop ? 2.5 : 4.5); return [c, fuelPoint(a, mass * 1000, casToTas(c, alt), alt, vs).ff * 3600] as [number, number] }) }]} marks={[{ x: cas, y: p.ff * 3600, label: `${int(p.ff * 3600)}` }]} /></div>
        </Panel>
      </div>
      <Trajectory />
      <Panel title="Types compared" aside="cruise at typical mass" className="mt-5">
        <div className="overflow-x-auto"><table className="data"><thead><tr><th>Aircraft</th><th className="w-[38%]">Fuel flow</th><th>kg/h</th><th>kg per nm</th><th>L/D</th><th>Band</th></tr></thead><tbody>
          {cmp.map(({ x, f, nm }) => <tr key={x.id} data-click onClick={() => { setA(x); document.getElementById('main')?.scrollTo(0, 0) }}><td className="whitespace-nowrap">{x.name}</td><td><i className="block h-3 rounded-r-[4px]" style={{ width: `${(f / cmp[0].f) * 100}%`, background: x.id === a.id ? '#8ecbff' : SERIES[0] }} /></td><td>{int(f)}</td><td>{nm.toFixed(1)}</td><td>{(1 / (2 * Math.sqrt(x.cd0 * x.k))).toFixed(1)}</td><td>±{uncertainty(x)}%</td></tr>)}
        </tbody></table></div>
      </Panel>
      <Panel title="Method and limits" className="mt-5">
        <div className="grid gap-x-10 gap-y-3 text-[15px] text-mute md:grid-cols-2">
          <p><b className="text-ink">Lift from weight.</b> L = W cos γ gives the lift coefficient at the chosen speed and density.</p>
          <p><b className="text-ink">Drag from lift.</b> C<sub>D</sub> = C<sub>D0</sub> + K C<sub>L</sub>², with landing gear and flap increments below 3,500 ft on approach.</p>
          <p><b className="text-ink">Thrust from drag.</b> T = D + W sin γ. In an idle descent the model stops at idle fuel flow.</p>
          <p><b className="text-ink">Fuel from thrust.</b> A curve through each engine’s certification points in the ICAO databank, as used by OpenAP. Turboprops use shaft power at 0.28 kg/kWh.</p>
          <p>The biggest unknown is weight, which aircraft do not broadcast. Engine ageing, bleed air, wave drag and altitude effects on engine efficiency are not modelled.</p>
          <p>For the A320 and 737-800 the result was checked against OpenAP 2.6 and agreed within about 3%. OpenAP is a model too, so this shows consistency, not accuracy. See <To to="/hub/propulsion">Aircraft Propulsion</To>.</p>
        </div>
      </Panel>
    </Page>
  )
}

function Trajectory() {
  const [day, setDay] = useState(DAYS[0]), [ap, setAp] = useState('CYYZ'), [id, setId] = useState(''), [m, setM] = useState(50)
  const ix = useAsync(() => dayIndex(day), [day])
  const rows = (ix.data?.approaches ?? []).filter((r) => r.ap === ap && typeOf(r.type) && r.turn)
  const row = rows.find((r) => r.id === id) ?? rows[Math.floor(rows.length / 2)]
  const tr = useAsync(async () => (row ? approachTracks(day, row.ap, row.rwy) : null), [day, row?.rwy, row?.ap])
  const f = row && tr.data?.[row.id], T = row && typeOf(row.type)
  const mass = T ? T.oew + (m / 100) * (T.mlw - T.oew) : 0
  const r = useMemo(() => {
    if (!f || !T || !ix.data) return null
    const legs = f.pts.filter((p) => !p.ground).map((p) => {
      const h = Math.floor(((p.t - ix.data!.day0) / 3600) % 24)
      const w = ix.data!.winds.filter((x) => x.h === h).sort((a, b) => Math.abs(a.alt - p.alt) - Math.abs(b.alt - p.alt))[0]
      return { t: p.t, alt: p.alt, vs: p.vr, tas: p.ias ? casToTas(p.ias, p.alt) : w ? airVector(p.gs, p.trk, w.ws, w.wd).tas : p.gs }
    })
    let d = 0; const X = legs.map((_, i) => (i ? (d += distNm(f.pts[i - 1].lat, f.pts[i - 1].lon, f.pts[i].lat, f.pts[i].lon)) : 0))
    return { ...integrateFuel(T, mass, legs), legs, X, d }
  }, [f, T, mass, ix.data])
  return (
    <Panel title="Fuel over a recorded arrival" className="mt-5">
      <div className="mb-4 flex flex-wrap items-end gap-3 text-[14px]">
        <label><span className="lab block">Day</span><select className="field" value={day} onChange={(e) => { setDay(e.target.value); setId('') }}>{DAYS.map((d) => <option key={d}>{d}</option>)}</select></label>
        <label><span className="lab block">Airport</span><select className="field" value={ap} onChange={(e) => { setAp(e.target.value); setId('') }}>{AIRPORTS.map((x) => <option key={x.icao} value={x.icao}>{x.short}</option>)}</select></label>
        <label><span className="lab block">Flight</span><select className="field" value={row?.id ?? ''} onChange={(e) => setId(e.target.value)}>{rows.map((x) => <option key={x.id} value={x.id}>{clock(x.t)} {x.cs || x.reg}, {x.type}, runway {x.rwy}</option>)}</select></label>
        <div className="w-60"><Slider label="Assumed load" value={m} set={setM} min={0} max={100} unit="%" /></div>
      </div>
      {ix.error && <Notice tone="warn">{ix.error}</Notice>}
      {r && T && r.legs.length > 3 ? (
        <div className="grid gap-6 lg:grid-cols-[220px_1fr_1fr]">
          <div className="space-y-3"><Stat est label="Fuel for this arrival" value={int(r.kg)} unit={`kg ±${uncertainty(T)}%`} /><Stat label="Track flown" value={r.d.toFixed(0)} unit="nm" /><Stat label="Time" value={((r.legs.at(-1)!.t - r.legs[0].t) / 60).toFixed(0)} unit="min" /><Stat est label="Between empty and max weight" value={`${int(integrateFuel(T, T.oew, r.legs).kg)} to ${int(integrateFuel(T, T.mlw, r.legs).kg)}`} unit="kg" /></div>
          <Chart label="Estimated fuel flow over the arrival" height={210} yLabel="Fuel flow (kg/h)" xLabel="Distance flown (nm)" yFmt={(v) => int(v)} series={[{ name: 'Fuel flow', color: SERIES[1], data: r.legs.map((l, i) => { const low = l.alt < 3500 && l.vs < -200; return [r.X[i], fuelPoint(T, mass, l.tas, l.alt, l.vs, low, low ? 1 : 0).ff * 3600] }) }]} />
          <Chart label="Altitude over the arrival" height={210} yLabel="Altitude (ft)" xLabel="Distance flown (nm)" yFmt={(v) => int(v)} series={[{ name: 'Altitude', data: r.legs.map((l, i) => [r.X[i], l.alt]) }]} />
        </div>
      ) : <p className="text-mute">{ix.loading || tr.loading ? 'Loading the recording…' : 'No modelled aircraft landed here that day.'}</p>}
      <p className="mt-3 text-[14px] text-dim">A load of 100% means maximum landing weight. Airspeed is taken from the aircraft where reported, or from ground speed and the average wind at that hour and height.</p>
    </Panel>
  )
}
