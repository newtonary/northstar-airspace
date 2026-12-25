import { useMemo, useState } from 'react'
import { Slider, Stat } from '@/components/ui'
import { Chart, SERIES } from '@/components/Chart'
import { crackLife, gasForce, GEAR, hoop, PARIS, touchdown } from '@/lib/mech'
import { G0 } from '@/lib/geo'
import { int } from '@/lib/format'
import { Lab } from './Lab'

/** Cutaway of an oleo strut at a given stroke (m). */
function Strut({ s, F }: { s: number; F: number }) {
  const y = s * 190, wheel = 268 - y, squash = Math.min(9, (F / GEAR.tyre) * 60)
  return (
    <svg viewBox="0 0 200 330" className="mx-auto w-full max-w-[210px]" role="img" aria-label="Cutaway of the shock strut">
      <rect x="66" y="8" width="68" height="152" rx="8" fill="#2b4a74" /><rect x="74" y="16" width="52" height="144" fill="#0d2342" />
      <rect x="74" y="16" width="52" height={Math.max(8, 100 - y)} fill="#3b6ea6" opacity={0.35 + s} />
      <rect x="74" y={16 + Math.max(8, 100 - y)} width="52" height={44 + y} fill="#cc7d2a" opacity=".85" />
      <path d="M74 104H94V110H74ZM106 104H126V110H106Z" fill="#c9dcf3" /><path d="M97 16H103V104H97Z" fill="#8fb1da" opacity=".5" />
      <g transform={`translate(0 ${-y})`}>
        <path d="M78 122H122V250H78Z" fill="#a9c4e6" /><path d="M85 122H115V242H85Z" fill="#cc7d2a" opacity=".9" />
        <rect x="56" y="250" width="88" height="14" rx="5" fill="#7fa6d6" />
      </g>
      {[38, 162].map((x) => <g key={x}><rect x={x - 17} y={wheel - 40 + squash} width="34" height={80 - squash} rx="12" fill="#1b2b44" stroke="#5b7ba6" strokeWidth="2" /><rect x={x - 17} y={wheel - 15} width="34" height="30" fill="#8fb1da" /></g>)}
      <text x="138" y="60" fontSize="13" fill="#9db2cf">gas</text><path d="M126 56H135" stroke="#9db2cf" />
      <text x="138" y="111" fontSize="13" fill="#9db2cf">orifice</text><path d="M126 107H135" stroke="#9db2cf" />
    </svg>
  )
}
export function Oleo() {
  const [fps, setFps] = useState(10), [m, setM] = useState(62), [c, setC] = useState(42), [t, setT] = useState(0.12)
  const mass = (m * 1000) / 2, r = useMemo(() => touchdown(mass, fps * 0.3048, c * 1000), [mass, fps, c])
  const now = r.pts[Math.min(r.pts.length - 1, Math.round(t / 0.005))]
  const gas = useMemo(() => Array.from({ length: 48 }, (_, i) => [i, gasForce(i / 100) / 1000] as [number, number]), [])
  const loop = r.pts.filter((p) => p.t <= 1).map((p) => [p.s * 100, p.F / 1000] as [number, number])
  return (
    <Lab title="One leg, one landing" controls={<>
      <Slider label="Sink rate at touchdown" value={fps} set={setFps} min={0.5} max={12} step={0.5} unit="ft/s" />
      <Slider label="Aircraft mass" value={m} set={setM} min={45} max={66} unit="t" />
      <Slider label="Oil resistance" value={c} set={setC} min={5} max={150} unit="kN·s²/m²" />
      <Slider label="Time after touchdown" value={t} set={setT} min={0} max={1.5} step={0.005} fmt={(v) => v.toFixed(2)} unit="s" />
      <div className="grid grid-cols-2 gap-3"><Stat est label="Energy per leg" value={(r.energy / 1000).toFixed(0)} unit="kJ" /><Stat est label="Peak load" value={(r.peak / 1000).toFixed(0)} unit="kN" /><Stat est label="Load factor at the leg" value={r.nz.toFixed(2)} unit="× weight" /><Stat est label="Stroke used" value={((r.stroke / GEAR.stroke) * 100).toFixed(0)} unit="%" /></div>
      {r.bottomed && <p className="text-[14px] text-est">The strut hits its stop. What is left of the energy goes into the structure.</p>}
    </>} note="A smaller hole gives a higher oil resistance. A single-aisle jet with representative strut values: 47 cm stroke, polytropic gas spring, square-law oil damping, tyres in series, lift equal to weight. 10 ft/s is the certification case at landing weight. A normal landing is 1 to 3 ft/s.">
      <div className="grid items-center gap-5 sm:grid-cols-[130px_1fr]">
        <Strut s={now.s} F={now.F} />
        <div className="space-y-4">
          <Chart label="Load on the leg against time" height={190} xLabel="Time (s)" yLabel="Load (kN)" x={[0, 1.5]} series={[{ name: 'Load', data: r.pts.filter((p) => p.t <= 1.5).map((p) => [p.t, p.F / 1000]) }]} marks={[{ x: now.t, y: now.F / 1000, label: '' }]} />
          <Chart label="Load against stroke" height={210} xLabel="Stroke (cm)" yLabel="Load (kN)" x={[0, 47]} series={[{ name: 'This landing', data: loop }, { name: 'Gas alone', data: gas.filter((p) => p[1] < Math.max(600, r.peak / 1000)), color: SERIES[1], dash: true }]} />
        </div>
      </div>
    </Lab>
  )
}

type Sys = 'G' | 'B' | 'Y'
const COL: Record<Sys, [string, string]> = { G: ['Green', '#3fbf7f'], B: ['Blue', '#4aa8f0'], Y: ['Yellow', '#e8c14a'] }
// Hydraulic supply on the A320 family. Shapes are drawn for the left side and mirrored.
const SURF: { id: string; name: string; by: [Sys[], Sys[]]; d: string }[] = [
  { id: 'ail', name: 'Ailerons', by: [['B', 'G'], ['G', 'B']], d: 'M62 262L112 243L114 254L65 273Z' },
  { id: 'sp5', name: 'Spoiler 5', by: [['G'], ['G']], d: 'M118 230L140 222L142 231L120 239Z' },
  { id: 'sp4', name: 'Spoiler 4', by: [['Y'], ['Y']], d: 'M143 221L165 213L167 222L145 230Z' },
  { id: 'sp3', name: 'Spoiler 3', by: [['B'], ['B']], d: 'M168 212L190 204L192 213L170 221Z' },
  { id: 'sp2', name: 'Spoiler 2', by: [['Y'], ['Y']], d: 'M193 203L215 195L217 204L195 212Z' },
  { id: 'sp1', name: 'Spoiler 1', by: [['G'], ['G']], d: 'M224 194L250 190L250 199L226 203Z' },
  { id: 'fl', name: 'Flaps', by: [['G', 'Y'], ['G', 'Y']], d: 'M118 242L252 202L252 216L121 253Z' },
  { id: 'sl', name: 'Slats', by: [['G', 'B'], ['G', 'B']], d: 'M56 246L250 146L250 137L54 239Z' },
  { id: 'el', name: 'Elevators', by: [['G', 'B'], ['Y', 'G']], d: 'M206 402L268 388L268 398L208 412Z' },
]
export function Hydraulics() {
  const [off, setOff] = useState<Sys[]>([]), [sel, setSel] = useState('ail'), [psi, setPsi] = useState(3000), [load, setLoad] = useState(45)
  const live = (s: Sys[]) => s.filter((x) => !off.includes(x))
  const paint = (s: Sys[]) => (live(s)[0] ? COL[live(s)[0]][1] : '#ff8d85')
  const area = (load * 1000) / (psi * 6894.76), bore = Math.sqrt((4 * area) / Math.PI) * 1000, flow = area * 0.09 * 60000
  const rows: [string, Sys[]][] = [...SURF.map((s) => [s.name, [...new Set(s.by.flat())]] as [string, Sys[]]), ['Rudder', ['G', 'B', 'Y']], ['Stabiliser trim', ['G', 'Y']], ['Landing gear', ['G']], ['Normal brakes', ['G']], ['Alternate brakes', ['Y']]]
  const cur = rows.find((r) => r[0] === (SURF.find((s) => s.id === sel)?.name ?? sel))!
  const lost = rows.filter(([, s]) => !live(s).length).map(([n]) => n)
  return (
    <Lab title="Three systems, one aircraft" controls={<>
      <div><span className="text-[14px] text-mute">Tap a system to fail it</span><div className="mt-1.5 flex flex-wrap gap-2">{(Object.keys(COL) as Sys[]).map((k) => <button key={k} className="btn" aria-pressed={!off.includes(k)} onClick={() => setOff(off.includes(k) ? off.filter((x) => x !== k) : [...off, k])}><i className="h-2.5 w-2.5 rounded-full" style={{ background: off.includes(k) ? '#ff8d85' : COL[k][1] }} />{COL[k][0]}{off.includes(k) && ' off'}</button>)}</div></div>
      <p><b>{cur[0]}.</b> <span className="text-mute">{live(cur[1]).length ? `Powered by ${live(cur[1]).map((s) => COL[s][0].toLowerCase()).join(' or ')}.` : 'No pressure.'}</span></p>
      <p className="text-[14px]"><b>{off.length === 3 ? 'All three lost.' : lost.length ? 'Not powered:' : 'Everything has pressure.'}</b> <span className="text-mute">{off.length === 3 ? 'Only the mechanical links to the rudder and stabiliser trim remain.' : lost.join(', ')}</span></p>
      <div className="border-t border-line pt-3"><Slider label="Actuator load" value={load} set={setLoad} min={10} max={120} step={5} unit="kN" /><Slider label="System pressure" value={psi} set={setPsi} min={1000} max={6000} step={500} unit="psi" /></div>
      <div className="grid grid-cols-2 gap-3"><Stat est label="Piston bore" value={bore.toFixed(0)} unit="mm" /><Stat est label="Flow at 90 mm/s" value={flow.toFixed(1)} unit="L/min" /></div>
    </>} note="Airbus A320 family, simplified. A surface with two supplies is drawn in the colour of one that still has pressure. Red has none. The landing gear can still fall by gravity, and the blue system can be driven by a small turbine lowered into the airstream. The bore ignores the piston rod.">
      <svg viewBox="0 0 540 450" className="w-full" role="img" aria-label="Plan view of an aircraft with its control surfaces coloured by hydraulic system">
        <path d="M270 12C254 26 249 56 249 92V356C252 392 262 424 270 438C278 424 288 392 291 356V92C291 56 286 26 270 12Z" fill="#1d3558" stroke="#6f93c2" />
        {[false, true].map((right) => <g key={String(right)} transform={right ? 'translate(540 0) scale(-1 1)' : undefined}>
          <path d="M250 140L46 248L52 268L250 216Z" fill="#1d3558" stroke="#6f93c2" /><path d="M256 358L198 392L202 408L262 396Z" fill="#1d3558" stroke="#6f93c2" /><rect x="168" y="146" width="24" height="46" rx="10" fill="#2b4a74" stroke="#6f93c2" />
          {SURF.map((s) => <path key={s.id} d={s.d} fill={paint(s.by[right ? 1 : 0])} stroke={sel === s.id ? '#fff' : '#071326'} strokeWidth={sel === s.id ? 2 : 1} style={{ cursor: 'pointer' }} onClick={() => setSel(s.id)} onPointerEnter={() => setSel(s.id)}><title>{s.name}</title></path>)}
        </g>)}
        <path d="M267 386H273V436L270 446L267 436Z" fill={paint(['G', 'B', 'Y'])} stroke={sel === 'Rudder' ? '#fff' : '#071326'} style={{ cursor: 'pointer' }} onClick={() => setSel('Rudder')} onPointerEnter={() => setSel('Rudder')}><title>Rudder</title></path>
      </svg>
      <div className="mt-2 flex flex-wrap gap-2">{['Rudder', 'Stabiliser trim', 'Landing gear', 'Normal brakes', 'Alternate brakes'].map((n) => { const s = rows.find((r) => r[0] === n)![1]; return <button key={n} className="btn !min-h-[32px] text-[13px]" aria-pressed={sel === n} onClick={() => setSel(n)}><i className="h-2.5 w-2.5 rounded-full" style={{ background: paint(s) }} />{n}</button> })}</div>
    </Lab>
  )
}

export function Pressure() {
  const [dp, setDp] = useState(8.1), [t, setT] = useState(1.2), [r, setR] = useState(1.98), [see, setSee] = useState(15), [share, setShare] = useState(80)
  const s = (hoop(dp * 6894.76, r, t / 1000) / 1e6), S = (s * share) / 100, c = crackLife(S, 1e-3), life = c.life, found = see / 1000 < c.ac ? c.cycles(see / 1000) : life
  const pts: [number, number][] = Array.from({ length: 60 }, (_, i) => { const a = 1e-3 * (c.ac / 1e-3) ** (i / 59); return [c.cycles(a) / 1000, a * 1000] })
  return (
    <Lab title="Counting flights" controls={<>
      <Slider label="Cabin pressure difference" value={dp} set={setDp} min={5} max={10} step={0.1} unit="psi" />
      <Slider label="Fuselage radius" value={r} set={setR} min={1.3} max={3.1} step={0.02} unit="m" />
      <Slider label="Skin thickness" value={t} set={setT} min={0.8} max={3} step={0.1} unit="mm" />
      <Slider label="Share carried by the skin" value={share} set={setShare} min={50} max={100} step={5} unit="%" />
      <Slider label="Smallest crack an inspection finds" value={see} set={setSee} min={2} max={50} unit="mm" />
      <div className="grid grid-cols-2 gap-3"><Stat est label="Hoop stress in the skin" value={S.toFixed(0)} unit="MPa" /><Stat est label="Critical half-crack" value={(c.ac * 1000).toFixed(0)} unit="mm" /><Stat est label="Flights to failure" value={int(Math.round(life / 1000) * 1000)} /><Stat est label="Flights left once found" value={int(Math.round((life - found) / 1000) * 1000)} /></div>
    </>} note={`Paris law with representative values for 2024-T3 aluminium: C = 10⁻¹⁰ m per cycle, m = ${PARIS.m}, toughness ${PARIS.Kc} MPa√m, starting from a 1 mm half-crack in a flat sheet with one load cycle per flight. A teaching model. Real skins have joints, tear straps and many cracks at once.`}>
      <Chart label="Crack length against flights" height={330} xLabel="Flights (thousands)" yLabel="Half-crack length (mm)" xFmt={(v) => String(Math.round(v))} yFmt={(v) => v.toFixed(0)} series={[{ name: 'Crack', data: pts }]} bands={[{ from: found / 1000, to: life / 1000, label: 'Can be found', color: '#4fd39a' }]} />
      <p className="mt-4 text-[14px] text-mute">Push of cabin air on each square metre of wall: {((dp * 6894.76) / G0 / 1000).toFixed(1)} tonnes.</p>
    </Lab>
  )
}
