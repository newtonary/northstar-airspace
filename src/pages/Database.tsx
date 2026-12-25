import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { Ext, Notice, Page, Panel, Photo, Stat, To } from '@/components/ui'
import { Chart } from '@/components/Chart'
import { AIRCRAFT, typeOf, type AircraftType } from '@/data/aircraft'
import { DAYS } from '@/data/days'
import { G0 } from '@/lib/geo'
import { fix, int } from '@/lib/format'
import { fuelPoint, typicalMass, uncertainty } from '@/lib/fuel'
import { climbRate } from '@/widgets/power'
import { dayIndex, useAsync } from '@/services/archive'

const ld = (a: AircraftType) => 1 / (2 * Math.sqrt(a.cd0 * a.k))
const ar = (a: AircraftType) => a.span ** 2 / a.area
const SPEC: [string, (a: AircraftType) => string, ((a: AircraftType) => number)?][] = [
  ['Wingspan', (a) => `${a.span} m`, (a) => a.span], ['Length', (a) => `${a.length} m`, (a) => a.length], ['Wing area', (a) => `${a.area} m²`, (a) => a.area], ['Aspect ratio', (a) => ar(a).toFixed(1), ar], ['Quarter-chord sweep', (a) => `${a.sweep}°`, (a) => a.sweep],
  ['Maximum take-off mass', (a) => `${(a.mtow / 1000).toFixed(1)} t`, (a) => a.mtow], ['Operating empty mass', (a) => `${(a.oew / 1000).toFixed(1)} t`, (a) => a.oew], ['Fuel capacity', (a) => `${(a.fuel / 1000).toFixed(1)} t`, (a) => a.fuel], ['Wing loading at take-off', (a) => `${Math.round(a.mtow / a.area)} kg/m²`, (a) => a.mtow / a.area],
  ['Engines', (a) => `${a.engines.n} × ${a.engines.model}`], ['Thrust or power, each', (a) => (a.engines.powerKW ? `${int(a.engines.powerKW)} kW` : `${a.engines.thrustKN} kN`)], ['Thrust to weight', (a) => (a.engines.thrustKN ? ((a.engines.thrustKN * 1000 * a.engines.n) / (a.mtow * G0)).toFixed(2) : 'n/a')], ['Bypass ratio', (a) => (a.engines.bpr ? `${a.engines.bpr} : 1` : 'propeller')],
  ['Cruise Mach', (a) => String(a.cruiseMach), (a) => a.cruiseMach], ['Ceiling', (a) => `${int(a.ceilingFt)} ft`, (a) => a.ceilingFt], ['Typical range', (a) => `${int(a.rangeNm)} nm`, (a) => a.rangeNm],
  ['Best L/D (model)', (a) => ld(a).toFixed(1), ld], ['Cruise fuel flow (model)', (a) => `${int(Math.round((fuelPoint(a, typicalMass(a), a.engines.powerKW ? 290 : a.cruiseMach * 573.6, a.engines.powerKW ? 24000 : 36000).ff * 3600) / 10) * 10)} kg/h`], ['Climb at 5,000 ft (model)', (a) => `${int(Math.round(climbRate(a, typicalMass(a), 5000) / 50) * 50)} ft/min`],
]

export default function Database() {
  const { id } = useParams()
  const a = id ? AIRCRAFT.find((x) => x.id === id) : undefined
  if (id && !a) return <Navigate to="/database" replace />
  return a ? <Detail key={a.id} a={a} /> : <List />
}

function List() {
  const [q, setQ] = useState(''), [cat, setCat] = useState(''), [pick, setPick] = useState<string[]>([])
  const cats = [...new Set(AIRCRAFT.map((a) => a.category))]
  const list = AIRCRAFT.filter((a) => (!cat || a.category === cat) && [a.name, a.maker, a.engines.model, ...a.icao].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
  const sel = pick.map((p) => AIRCRAFT.find((a) => a.id === p)!)
  return (
    <Page wide title="Aircraft Database" deck="The airliners and freighters you are most likely to see over the region. Tick two or three to compare them.">
      <div className="mb-6 flex flex-wrap gap-2"><input className="field w-64" aria-label="Search aircraft" placeholder="Name, maker, engine or type code" value={q} onChange={(e) => setQ(e.target.value)} /><button className="btn" aria-pressed={!cat} onClick={() => setCat('')}>All</button>{cats.map((c) => <button key={c} className="btn" aria-pressed={cat === c} onClick={() => setCat(cat === c ? '' : c)}>{c}s</button>)}</div>
      {sel.length > 0 && <Panel title="Comparison" aside={<button className="link" onClick={() => setPick([])}>Clear</button>} className="mb-7">
        <div className="overflow-x-auto"><table className="data min-w-[560px]"><thead><tr><th></th>{sel.map((a) => <th key={a.id}><To to={`/database/${a.id}`}>{a.name}</To></th>)}</tr></thead><tbody>{SPEC.map(([l, f, n]) => { const m = n ? Math.max(...sel.map(n)) : 0; return <tr key={l}><td className="text-mute">{l}</td>{sel.map((a) => <td key={a.id}>{f(a)}{n && <i className="mt-1 block h-[3px] rounded bg-accent/70" style={{ width: `${(n(a) / m) * 100}%`, maxWidth: 180 }} />}</td>)}</tr> })}</tbody></table></div>
        {sel.length === 1 && <p className="mt-3 text-[14px] text-mute">Tick another aircraft below to compare.</p>}</Panel>}
      <div className="grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{list.map((a) => (
        <div key={a.id}><Link to={`/database/${a.id}`} className="group block"><Photo id={a.photo ?? a.id} alt={a.name} ratio="16/10" credit={false} />{!a.photo && <div className="grid aspect-[16/10] place-items-center rounded-xl bg-[#0b1a30] text-[14px] text-dim">No photo chosen yet</div>}<span className="mt-2.5 block font-serif text-[20px] group-hover:text-ice">{a.name}</span></Link>
          <p className="text-[14px] text-mute">{a.category}, {a.icao[0]}, {a.span} m span</p>
          <label className="mt-1 inline-flex cursor-pointer items-center gap-2 text-[14px]"><input type="checkbox" className="h-4 w-4 accent-[#4aa8f0]" checked={pick.includes(a.id)} onChange={(e) => setPick(e.target.checked ? [...pick, a.id].slice(-3) : pick.filter((x) => x !== a.id))} />Compare</label></div>))}</div>
      {!list.length && <p className="text-mute">No aircraft matches.</p>}
      <p className="mt-9 text-[14px] text-dim">Rounded, representative figures for one variant of each type. Airlines’ own aircraft differ. Photographs: Wikimedia Commons, credited on each aircraft’s page.</p>
    </Page>
  )
}

function Detail({ a }: { a: AircraftType }) {
  const { data } = useAsync(() => Promise.all(DAYS.map(dayIndex)), [])
  const rows = (data ?? []).flatMap((d) => d.approaches).filter((r) => typeOf(r.type)?.id === a.id)
  const med = (x: number[]) => (x.length ? [...x].sort((p, q) => p - q)[x.length >> 1] : NaN)
  const alts = Array.from({ length: Math.floor(a.ceilingFt / 1000) + 1 }, (_, i) => i * 1000)
  return (
    <Page wide title={a.name} deck={a.note} actions={<><Link className="btn" to="/database">All aircraft</Link><Link className="btn" to={`/hub/fuel?type=${a.id}`}>Fuel analysis</Link></>}>
      <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <div><Photo id={a.photo ?? a.id} alt={a.name} ratio="16/9" caption={a.photoNote} /><p className="mt-4 text-[17px] text-[#d5e2f3]">{a.local}</p>
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            <Panel title="Rate of climb" aside="model, typical mass"><Chart label="Rate of climb against altitude" height={210} xLabel="Altitude (ft)" yLabel="ft/min" xFmt={(v) => int(v)} yFmt={(v) => int(v)} series={[{ name: a.name, data: alts.map((h) => [h, Math.max(0, climbRate(a, typicalMass(a), h))]) }]} /></Panel>
            <Panel title="Seen on the recorded days" aside={`${rows.length} landings`}>{rows.length ? <div className="grid grid-cols-2 gap-4"><Stat label="Median speed on final" value={int(med(rows.map((r) => r.gs)))} unit="kt" /><Stat est label="Median path angle" value={fix(med(rows.filter((r) => r.finalNm >= 3 && r.ang > 1 && r.ang < 8).map((r) => r.ang)), 2)} unit="°" /><Stat label="At Pearson" value={rows.filter((r) => r.ap === 'CYYZ').length} /><Stat label="At Billy Bishop, Hamilton" value={`${rows.filter((r) => r.ap === 'CYTZ').length}, ${rows.filter((r) => r.ap === 'CYHM').length}`} /></div> : <p className="text-mute">{data ? 'None landed here on the recorded days.' : 'Loading…'}</p>}</Panel>
          </div>
        </div>
        <Panel title="Specification" aside={`${a.maker}, ${a.icao.join(', ')}`}><table className="data"><tbody>{SPEC.map(([l, f]) => <tr key={l}><td className="text-mute">{l}</td><td>{f(a)}</td></tr>)}</tbody></table>
          <p className="mt-3 text-[13px] text-dim">Reference: <Ext href={a.source.url}>{a.source.label}</Ext>. Model rows use C<sub>D0</sub> = {a.cd0}, K = {a.k} and carry about ±{uncertainty(a)}%.{a.proxy && ` ${a.proxy}`}</p></Panel>
      </div>
      {a.icao.length > 1 && <div className="mt-6"><Notice>This entry also stands in for the related type codes {a.icao.slice(1).join(', ')} on the map, whose size and weight differ.</Notice></div>}
    </Page>
  )
}
