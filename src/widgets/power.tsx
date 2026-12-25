import { useState } from 'react'
import { Slider, Stat } from '@/components/ui'
import { Chart, SERIES } from '@/components/Chart'
import { casToTas, isa } from '@/lib/aero'
import { FT_M, G0, KT_MS } from '@/lib/geo'
import { fuelPoint } from '@/lib/fuel'
import type { AircraftType } from '@/data/aircraft'
import { useSettings } from '@/lib/settings'
import { byId, Lab, TypeSelect } from './Lab'

const PARTS: Record<string, [string, string]> = {
  fan: ['Fan', 'One stage of long, wide-chord blades. In a high-bypass engine it moves most of the air and makes roughly 80 to 90% of the thrust at take-off.'],
  bypass: ['Bypass duct', 'Air that goes around the core. Accelerating a lot of air by a little wastes less kinetic energy in the jet than accelerating a little air by a lot.'],
  lpc: ['Low-pressure compressor', 'A few stages on the fan shaft that give the core air its first squeeze.'],
  hpc: ['High-pressure compressor', 'Many stages on a faster shaft. Overall pressure ratios now pass 40, and the air leaves at around 600 °C before any fuel is burned.'],
  comb: ['Combustor', 'Fuel burns at nearly constant pressure. The flame is hotter than the melting point of the metal around it, so the liner is film-cooled.'],
  hpt: ['High-pressure turbine', 'Drives the high-pressure compressor. Single-crystal blades with internal cooling passages work in gas hundreds of degrees above their melting point.'],
  lpt: ['Low-pressure turbine', 'Several stages that take most of the remaining energy to turn the fan.'],
  noz: ['Nozzles', 'The core and bypass streams leave separately or mixed. Chevrons on some nozzles speed up mixing and cut jet noise.'],
}
export function Engine() {
  const [sel, setSel] = useState('fan')
  const { motion } = useSettings()
  const hit = (id: string) => ({ onClick: () => setSel(id), onPointerEnter: () => setSel(id), style: { cursor: 'pointer' }, opacity: sel === id ? 1 : 0.78, stroke: sel === id ? '#fff' : 'none', strokeWidth: 1.5 })
  const blades = (x0: number, n: number, dx: number, y0: (i: number) => number, y1: (i: number) => number, w = 5) => Array.from({ length: n }, (_, i) => [1, -1].map((s) => <rect key={`${i}${s}`} x={x0 + i * dx} y={150 + (s > 0 ? y0(i) : -y1(i))} width={w} height={y1(i) - y0(i)} rx="1.500" />)).flat()
  const flows: [string, string, number][] = [['M10 60C70 60 90 62 150 62H400C470 62 520 74 620 80', '#7cc8ff', 5], ['M10 240C70 240 90 238 150 238H400C470 238 520 226 620 220', '#7cc8ff', 5], ['M10 120C70 120 100 118 160 116C240 122 300 128 350 128C420 126 480 116 540 126L630 134', '#ffb066', 3.4], ['M10 180C70 180 100 182 160 184C240 178 300 172 350 172C420 174 480 184 540 174L630 166', '#ffb066', 3.4]]
  return (
    <Lab title="Inside a turbofan" controls={<>
      <div className="flex flex-wrap gap-2">{Object.entries(PARTS).map(([k, [n]]) => <button key={k} className="btn !min-h-[32px] text-[13px]" aria-pressed={sel === k} onClick={() => setSel(k)}>{n}</button>)}</div>
      <p><b>{PARTS[sel][0]}.</b> <span className="text-mute">{PARTS[sel][1]}</span></p>
    </>} note="Simplified two-shaft layout, not to scale. Blue air bypasses the core; amber air passes through it.">
      <svg viewBox="0 0 640 300" className="w-full" role="img" aria-label="Cross-section of a turbofan engine">
        <path d="M70 26C140 12 300 12 420 44L416 56C300 36 160 34 78 40Z" fill="#6f93c2" /><path d="M70 274C140 288 300 288 420 256L416 244C300 264 160 266 78 260Z" fill="#6f93c2" />
        <g {...hit('bypass')} fill="#17395f" fillOpacity=".7"><path d="M118 38C240 30 340 40 418 57L430 84C350 80 240 82 150 96L118 90Z" /><path d="M118 262C240 270 340 260 418 243L430 216C350 220 240 218 150 204L118 210Z" /></g>
        <path d="M150 98C250 82 420 82 520 108L516 116C420 94 260 94 152 106Z" fill="#8fb1da" /><path d="M150 202C250 218 420 218 520 192L516 184C420 206 260 206 152 194Z" fill="#8fb1da" />
        <path d="M66 150C76 128 96 122 116 122V178C96 178 76 172 66 150Z" fill="#c9dcf3" />
        <path d="M116 143H520V157H116Z" fill="#48699a" />
        <g {...hit('fan')} fill="#a5d3ff"><path d="M98 40L112 38L116 124L102 126Z" /><path d="M98 260L112 262L116 176L102 174Z" /></g>
        <g {...hit('lpc')} fill="#6fb4ee">{blades(156, 3, 12, () => 22, (i) => 43 - i * 2)}</g>
        <g {...hit('hpc')} fill="#3a93dc">{blades(200, 9, 11, (i) => 14 + i * 1.6, (i) => 42 - i * 1.1)}</g>
        <g {...hit('comb')} fill="#f2914a"><rect x="306" y="112" width="52" height="18" rx="9" /><rect x="306" y="170" width="52" height="18" rx="9" /></g>
        <g {...hit('hpt')} fill="#e06a4a">{blades(368, 2, 13, () => 20, (i) => 40 + i * 3, 7)}</g>
        <g {...hit('lpt')} fill="#cc7d2a">{blades(402, 5, 14, () => 14, (i) => 46 + (i < 3 ? i * 1.5 : 3), 6)}</g>
        <g {...hit('noz')} fill="#6f93c2"><path d="M480 143C520 143 556 146 580 150C556 154 520 157 480 157Z" /><path d="M516 108L540 118L538 122L514 116Z" /><path d="M516 192L540 182L538 178L514 184Z" /></g>
        {flows.map(([d, c, w], i) => <path key={i} d={d} fill="none" stroke={c} strokeWidth={w / 2} strokeDasharray="3 16" strokeLinecap="round" opacity=".85" pointerEvents="none">{motion && <animate attributeName="stroke-dashoffset" from="19" to="0" dur={i > 1 ? '0.35s' : '0.6s'} repeatCount="indefinite" />}</path>)}
      </svg>
    </Lab>
  )
}

export function Bypass() {
  const [v0, setV0] = useState(450), [bpr, setBpr] = useState(9), [F, setF] = useState(25)
  // Fixed core flow; the same thrust is made by moving more air more slowly as bypass ratio rises.
  const core = 22, mdot = core * (1 + bpr), u = v0 * KT_MS, dv = (F * 1000) / mdot, eta = 2 / (2 + dv / u)
  const xs = Array.from({ length: 73 }, (_, i) => i * 0.25)
  const e = (b: number) => 2 / (2 + (F * 1000) / (core * (1 + b)) / u)
  return (
    <Lab title="Why engines grew fat" controls={<>
      <Slider label="Bypass ratio" value={bpr} set={setBpr} min={0} max={18} step={0.5} fmt={(v) => `${v} : 1`} />
      <Slider label="Net thrust per engine" value={F} set={setF} min={10} max={60} unit="kN" />
      <Slider label="Flight speed" value={v0} set={setV0} min={150} max={500} step={10} unit="kt" />
      <div className="grid grid-cols-2 gap-3"><Stat label="Air through engine" value={mdot.toFixed(0)} unit="kg/s" /><Stat label="Average speed added" value={dv.toFixed(0)} unit="m/s" /><Stat label="Propulsive efficiency" value={(eta * 100).toFixed(0)} unit="%" /><Stat label="Energy left in jet" value={(0.5 * mdot * dv * dv / 1e6).toFixed(1)} unit="MW" /></div>
    </>} note="An ideal single-stream model with core flow fixed at 22 kg/s. Beyond a bypass ratio of about 12, real engines give back some of the gain as nacelle drag and weight.">
      <Chart label="Propulsive efficiency against bypass ratio" height={290} xLabel="Bypass ratio" yLabel="Propulsive efficiency (%)" y={[0, 100]} series={[{ name: 'Efficiency', data: xs.map((b) => [b, e(b) * 100]) }]} marks={[{ x: 0, y: e(0) * 100, label: 'Turbojet' }, { x: bpr, y: eta * 100, label: bpr > 1 ? `${bpr}:1` : '' }]} />
    </Lab>
  )
}

export function Brayton() {
  const [p, setP] = useState(40), [T, setT] = useState(1700)
  const k = 0.4 / 1.4, T1 = 288, cp = 1.005, ec = 0.88, et = 0.9
  const calc = (r: number) => { const T2 = T1 * (1 + (r ** k - 1) / ec), T4 = T * (1 - et * (1 - r ** -k)), q = cp * (T - T2), w = cp * (T - T4) - cp * (T2 - T1); return { T2, w, eta: q > 0 && w > 0 ? w / q : 0 } }
  const c = calc(p), xs = Array.from({ length: 78 }, (_, i) => 3 + i)
  return (
    <Lab title="The gas-turbine cycle" controls={<>
      <Slider label="Overall pressure ratio" value={p} set={setP} min={3} max={80} fmt={(v) => `${v} : 1`} />
      <Slider label="Turbine inlet temperature" value={T} set={setT} min={1100} max={2000} step={25} unit="K" />
      <div className="grid grid-cols-2 gap-3"><Stat label="Thermal efficiency" value={(c.eta * 100).toFixed(0)} unit="%" /><Stat label="Ideal limit" value={((1 - p ** -k) * 100).toFixed(0)} unit="%" /><Stat label="Compressor exit" value={(c.T2 - 273).toFixed(0)} unit="°C" /><Stat label="Net work" value={c.w.toFixed(0)} unit="kJ/kg" /></div>
    </>} note="Sea-level static, constant specific heats, 88% compressor and 90% turbine efficiency, no cooling air. A hotter turbine moves the best pressure ratio to the right.">
      <Chart label="Thermal efficiency against pressure ratio" height={270} y={[0, 80]} xLabel="Overall pressure ratio" yLabel="Thermal efficiency (%)" series={[{ name: 'With losses', data: xs.map((r) => [r, calc(r).eta * 100]) }, { name: 'Ideal', data: xs.map((r) => [r, (1 - r ** -k) * 100]), dash: true }]} marks={[{ x: p, y: c.eta * 100, label: `${(c.eta * 100).toFixed(0)}%` }]} />
    </Lab>
  )
}

/** Installed climb thrust, N. Jets: Mattingly's high-bypass lapse at 90% of take-off. Turboprop: power-limited, flat to 15,000 ft. */
export function climbThrust(a: AircraftType, altFt: number, tasKt: number) {
  const s = isa(altFt * FT_M), sig = s.rho / 1.225, M = (tasKt * KT_MS) / s.a
  if (a.engines.powerKW) return (a.engines.powerKW * a.engines.n * 1000 * 0.82 * 0.9 * Math.min(1, (sig / 0.63) ** 0.8)) / Math.max(40, tasKt * KT_MS)
  return a.engines.thrustKN! * a.engines.n * 1000 * 0.9 * (0.568 + 0.25 * (1.2 - M) ** 3) * sig ** 0.6
}
/** Best steady rate of climb (ft/min) on a normal climb schedule. */
export function climbRate(a: AircraftType, mass: number, altFt: number) {
  const s = isa(altFt * FT_M), prop = !!a.engines.powerKW
  const atCas = casToTas(altFt < 10000 ? (prop ? 210 : 250) : prop ? 220 : 290, altFt), atMach = ((prop ? 0.5 : a.cruiseMach) * s.a) / KT_MS
  const tas = Math.min(atCas, atMach)
  const p = fuelPoint(a, mass, tas, altFt)
  // Acceleration factor: at constant CAS true airspeed rises with height and costs climb; at constant Mach it falls until the tropopause.
  const tropo = altFt < 36089
  const accel = atCas < atMach ? 1 + (tropo ? 0.567 : 0.7) * p.mach ** 2 : tropo ? 1 - 0.133 * p.mach ** 2 : 1
  return (((climbThrust(a, altFt, tas) - p.drag) * tas * KT_MS) / (mass * G0) / accel / FT_M) * 60
}
export function Climb() {
  const [ids, setIds] = useState(['a320', 'b77w', 'dh8d'])
  const [load, setLoad] = useState(70)
  const alts = Array.from({ length: 83 }, (_, i) => i * 500)
  const mass = (a: AircraftType) => a.oew + (load / 100) * (a.mtow - a.oew)
  const list = ids.map(byId)
  return (
    <Lab title="Rate of climb with altitude" controls={<>
      {[0, 1, 2].map((i) => <TypeSelect key={i} label={`Aircraft ${i + 1}`} value={list[i]} set={(a) => setIds(ids.map((x, j) => (j === i ? a.id : x)))} />)}
      <Slider label="Load (0 = empty, 100 = maximum take-off weight)" value={load} set={setLoad} min={10} max={100} step={5} unit="%" />
      {list.map((a) => { const top = alts.find((h) => climbRate(a, mass(a), h) < 300); return <Stat key={a.id} est label={a.name} value={Math.round(climbRate(a, mass(a), 5000) / 50) * 50} unit="ft/min at 5,000 ft" note={top ? `Falls below 300 ft/min near ${top.toLocaleString('en-CA')} ft` : 'Still climbing at 41,000 ft'} /> })}
    </>} note="Specific excess power from the drag polar and a textbook thrust-lapse model at 90% of take-off thrust. Airlines often use reduced climb thrust, so real rates are usually lower. The step at 10,000 ft is the change from 250 kt to climb speed. The one near 30,000 ft is the change from constant airspeed to constant Mach number, where the aircraft no longer has to accelerate as it climbs.">
      <Chart label="Rate of climb against altitude" height={330} xLabel="Altitude (ft)" yLabel="Rate of climb (ft/min)" xFmt={(v) => v.toLocaleString('en-CA')} yFmt={(v) => Math.round(v).toLocaleString('en-CA')}
        series={list.filter((a, i) => list.indexOf(a) === i).map((a) => ({ name: a.name, data: alts.filter((h) => h <= a.ceilingFt).map((h) => [h, Math.max(0, climbRate(a, mass(a), h))] as [number, number]) }))} />
    </Lab>
  )
}

const SURF = [['Dry', 0.4], ['Wet', 0.22], ['Compacted snow', 0.17], ['Wet snow or slush', 0.12], ['Wet ice', 0.05]] as const
const RUN = [['CYTZ 08/26', 1216], ['CYYZ 06R/24L', 2743], ['CYHM 12/30', 3050], ['CYYZ 05/23', 3389]] as const
export function Braking() {
  const [v, setV] = useState(138), [s, setS] = useState(0), [hw, setHw] = useState(5), [td, setTd] = useState(400), [rev, setRev] = useState(true)
  const v0 = (v - hw) * KT_MS, mu = SURF[s][1]
  // a = mu g (1 - L/W) + D/m + T_rev/m. Spoilers up: L/W and D/W scale with speed squared.
  const run = (mu: number) => { let x = 0, u = v0, t = 0; const pts: [number, number][] = [[0, v0 / KT_MS]]; while (u > 0.3 && t < 200) { const q = ((u + hw * KT_MS) / (v * KT_MS)) ** 2; const a = t < 1.5 ? 0.4 : mu * G0 * (1 - 0.1 * q) + 0.095 * G0 * q + (rev && u > 30 ? 0.55 : 0); u -= a * 0.1; x += u * 0.1; t += 0.1; if (Math.round(t * 10) % 4 === 0) pts.push([x, Math.max(0, u) / KT_MS]) } pts.push([x, 0]); return { x, t, pts } }
  const r = run(mu), total = td + r.x, S = 560 / 3600
  return (
    <Lab title="Stopping distance" controls={<>
      <Slider label="Touchdown airspeed" value={v} set={setV} min={90} max={165} unit="kt" />
      <Slider label="Headwind" value={hw} set={setHw} min={-10} max={30} unit="kt" fmt={(x) => (x < 0 ? `tail ${-x}` : String(x))} />
      <Slider label="Touchdown point" value={td} set={setTd} min={150} max={900} step={10} unit="m past threshold" />
      <Slider label="Surface" value={s} set={setS} min={0} max={4} fmt={(x) => SURF[x][0]} />
      <button className="btn" aria-pressed={rev} onClick={() => setRev(!rev)}>Reverse thrust</button>
      <div className="grid grid-cols-2 gap-3"><Stat est label="Ground roll" value={Math.round(r.x / 10) * 10} unit="m" /><Stat est label="From threshold" value={Math.round(total / 10) * 10} unit="m" /><Stat est label="Time" value={r.t.toFixed(0)} unit="s" /><Stat est label="Mean deceleration" value={((v0 * v0) / 2 / r.x / G0).toFixed(2)} unit="g" /></div>
    </>} note="Maximum braking with spoilers, using representative friction values for each surface. Real dispatch rules add large margins: Canadian operators must normally plan to stop within 60% of the runway for jets and 70% for turboprops.">
      <Chart label="Speed against distance after touchdown" height={200} xLabel="Distance after touchdown (m)" yLabel="Ground speed (kt)" series={[{ name: SURF[s][0], data: r.pts, area: true }, ...(s ? [{ name: 'Dry', data: run(0.4).pts, dash: true }] : [])]} />
      <svg viewBox="0 0 640 170" className="mt-3 w-full" role="img" aria-label="Stopping point on local runways">
        {RUN.map(([n, L], i) => <g key={n} transform={`translate(20 ${i * 41 + 6})`}><text y="10" fontSize="13" fill="#c5d5ea">{n}, {L.toLocaleString('en-CA')} m</text><rect y="16" width={L * S} height="13" rx="2" fill="#2a4166" /><rect x={td * S} y="19" width={Math.max(0, Math.min(r.x, L - td)) * S} height="7" fill={total > L ? SERIES[1] : SERIES[0]} />{total > L && <text x={L * S + 8} y="27" fontSize="13" fill="#f2b266">runs out {Math.round(total - L)} m short</text>}</g>)}
      </svg>
    </Lab>
  )
}

export function Range() {
  const [a, setA] = useState(byId('b789')), [f, setF] = useState(60), [pl, setPl] = useState(70)
  const maxPl = (a.mtow - a.oew) * 0.42, load = (pl / 100) * maxPl
  const fuel = Math.min((f / 100) * a.fuel, a.mtow - a.oew - load), m0 = a.oew + load + fuel, m1 = m0 - fuel * 0.9
  const alt = a.engines.powerKW ? 24000 : 36000, c = isa(alt * FT_M).a, V = ((a.engines.powerKW ? 0.52 : a.cruiseMach) * c) / KT_MS
  const p = fuelPoint(a, (m0 + m1) / 2, V, alt), sfc = p.ff / p.thrust
  const R = ((V * KT_MS * p.ld) / (sfc * G0)) * Math.log(m0 / m1) / 1852
  const at = (x: number) => { const fu = Math.min((x / 100) * a.fuel, a.mtow - a.oew - load), A = a.oew + load + fu, B = A - fu * 0.9, q = fuelPoint(a, (A + B) / 2, V, alt); return ((V * KT_MS * q.ld) / ((q.ff / q.thrust) * G0)) * Math.log(A / B) / 1852 }
  return (
    <Lab title="Breguet range" controls={<>
      <TypeSelect value={a} set={setA} />
      <Slider label="Fuel (share of tank capacity)" value={f} set={setF} min={10} max={100} unit="%" />
      <Slider label="Payload (share of typical maximum)" value={pl} set={setPl} min={0} max={100} unit="%" />
      <div className="grid grid-cols-2 gap-3"><Stat est label="Still-air range" value={Math.round(R / 50) * 50} unit="nm" /><Stat est label="Lift to drag" value={p.ld.toFixed(1)} /><Stat est label="Specific fuel consumption" value={(sfc * 1e6).toFixed(1)} unit="g/(kN·s)" /><Stat est label="Take-off mass" value={(m0 / 1000).toFixed(0)} unit="t" /></div>
    </>} note={`Cruise at ${alt.toLocaleString('en-CA')} ft and Mach ${a.engines.powerKW ? 0.52 : a.cruiseMach}, burning 90% of the fuel and keeping 10%. No climb, descent, wind or diversion allowance. When fuel plus payload would exceed maximum take-off weight, fuel is reduced.`}>
      <Chart label="Range against fuel load" height={290} xLabel="Fuel (% of capacity)" yLabel="Range (nm)" yFmt={(v) => Math.round(v).toLocaleString('en-CA')} series={[{ name: a.name, data: Array.from({ length: 19 }, (_, i) => [10 + i * 5, at(10 + i * 5)]) }]} marks={[{ x: f, y: R, label: `${Math.round(R / 50) * 50} nm` }]} />
    </Lab>
  )
}
