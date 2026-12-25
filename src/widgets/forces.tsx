import { useState } from 'react'
import { Slider, Stat } from '@/components/ui'
import { Chart, SERIES } from '@/components/Chart'
import { isa, tasToCas } from '@/lib/aero'
import { FT_M, G0, KT_MS } from '@/lib/geo'
import { fuelPoint, typicalMass } from '@/lib/fuel'
import { Arrow, byId, JetSide, Lab, TypeSelect } from './Lab'

export function Forces() {
  const [a, setA] = useState(byId('a320'))
  const [m, setM] = useState(typicalMass(byId('a320')) / 1000)
  const [gs, setV] = useState(250)
  const [vs, setVs] = useState(0)
  const f = fuelPoint(a, m * 1000, gs, 8000, vs)
  const v = gs * KT_MS
  const g = Math.atan((vs * FT_M) / 60 / v)
  const W = m * 1000 * G0, L = W * Math.cos(g)
  const kLift = 95 / (a.mtow * G0), kDrag = 95 / (a.mtow * G0 * 0.17)
  const tilt = (-g * 180) / Math.PI
  return (
    <Lab title="Balance the four forces" controls={<>
      <TypeSelect value={a} set={(x) => { setA(x); setM(typicalMass(x) / 1000) }} />
      <Slider label="Weight (as mass)" value={m} set={setM} min={Math.round(a.oew / 1000)} max={Math.round(a.mtow / 1000)} step={0.5} unit="t" />
      <Slider label="True airspeed" value={gs} set={setV} min={180} max={350} step={5} unit="kt" />
      <Slider label="Vertical speed" value={vs} set={setVs} min={-2500} max={3000} step={100} unit="ft/min" />
    </>} note="Steady flight at 8,000 ft in a clean configuration. Thrust and drag are drawn about six times larger than lift and weight, or they would be too short to read.">
      <svg viewBox="0 0 640 300" className="w-full" role="img" aria-label="Side view of an aircraft with lift, weight, thrust and drag arrows">
        <g transform={`translate(320 150) rotate(${-tilt * 2})`}><g transform="scale(1.35)"><JetSide /></g>
          <Arrow x={0} y={-20} dx={0} dy={-L * kLift} color={SERIES[0]} label={`Lift ${(L / 1000).toFixed(0)} kN`} />
          {f.thrust > 0 && <Arrow x={-138} y={6} dx={-f.thrust * kDrag} dy={0} color={SERIES[2]} label={`Thrust ${(f.thrust / 1000).toFixed(0)} kN`} />}
          <Arrow x={142} y={-6} dx={f.drag * kDrag} dy={0} color={SERIES[1]} label={`Drag ${(f.drag / 1000).toFixed(0)} kN`} />
        </g>
        <Arrow x={320} y={172} dx={0} dy={W * kLift} color={SERIES[3]} label={`Weight ${(W / 1000).toFixed(0)} kN`} />
      </svg>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label="Path angle" value={((g * 180) / Math.PI).toFixed(1)} unit="°" /><Stat label="Lift coefficient" value={f.cl.toFixed(2)} />
        <Stat label="Lift to drag" value={f.ld.toFixed(1)} /><Stat label="Thrust needed" value={f.thrust > 0 ? (f.thrust / 1000).toFixed(0) : 'none, it accelerates'} unit={f.thrust > 0 ? 'kN' : ''} />
      </div>
    </Lab>
  )
}

export function LiftLab() {
  const [v, setV] = useState(140)
  const [alt, setAlt] = useState(600)
  const [S, setS] = useState(122.6)
  const [al, setAl] = useState(6)
  const [flap, setFlap] = useState(0)
  const { rho } = isa(alt * FT_M)
  const clAt = (x: number) => {
    const lin = 0.095 * (x + 2) + flap * 1.0, max = 1.5 + flap * 1.1, as = (max - flap) / 0.095 - 2
    return x <= as - 2 ? lin : x <= as ? lin - 0.02 * (x - as + 2) ** 2 : 0.095 * (as + 2) + flap - 0.08 - 0.09 * (x - as)
  }
  const cl = clAt(al), L = 0.5 * rho * (v * KT_MS) ** 2 * S * cl
  const xs = Array.from({ length: 49 }, (_, i) => -4 + i * 0.5)
  return (
    <Lab title="The lift equation, one variable at a time" controls={<>
      <Slider label="True airspeed V" value={v} set={setV} min={60} max={300} step={5} unit="kt" />
      <Slider label="Altitude" value={alt} set={setAlt} min={0} max={40000} step={500} unit="ft" />
      <Slider label="Wing area S" value={S} set={setS} min={20} max={440} step={0.2} unit="m²" />
      <Slider label="Angle of attack" value={al} set={setAl} min={-4} max={20} step={0.5} unit="°" />
      <Slider label="Flap setting" value={flap} set={setFlap} min={0} max={1} step={0.25} fmt={(x) => ['Up', 'Quarter', 'Half', 'Three-quarter', 'Full'][x * 4]} />
    </>} note="The lift curve is a representative transport wing, not a named aircraft. Watch what happens to the lift as altitude rises at the same true airspeed.">
      <div className="mb-3 flex flex-wrap items-baseline gap-x-6 gap-y-1">
        <span className="font-serif text-[30px]">{(L / G0 / 1000).toFixed(1)} t <span className="text-[17px] text-mute">held up ({(L / 1000).toFixed(0)} kN)</span></span>
        <span className="text-mute">ρ = {rho.toFixed(3)} kg/m³, q = {((0.5 * rho * (v * KT_MS) ** 2) / 1000).toFixed(2)} kPa, C<sub>L</sub> = {cl.toFixed(2)}</span>
      </div>
      <Chart label="Lift coefficient against angle of attack" height={230} xLabel="Angle of attack (°)" yLabel="Lift coefficient" series={[{ name: 'CL', data: xs.map((x) => [x, clAt(x)]) }]} y={[-0.5, 2.8]} marks={[{ x: al, y: cl, label: cl.toFixed(2) }]} />
    </Lab>
  )
}

export function Isa() {
  const [h, setH] = useState(35000)
  const [dT, setD] = useState(0)
  const [k, setK] = useState<'rho' | 'T' | 'a'>('rho')
  const s = isa(h * FT_M, dT)
  const f = { rho: (x: number) => isa(x * FT_M, dT).rho, T: (x: number) => isa(x * FT_M, dT).T - 273.15, a: (x: number) => isa(x * FT_M, dT).a / KT_MS }[k]
  const xs = Array.from({ length: 91 }, (_, i) => i * 500)
  const name = { rho: 'Density (kg/m³)', T: 'Temperature (°C)', a: 'Speed of sound (kt)' }[k]
  return (
    <Lab title="The standard atmosphere" controls={<>
      <Slider label="Altitude" value={h} set={setH} min={0} max={45000} step={500} unit="ft" />
      <Slider label="Difference from standard" value={dT} set={setD} min={-40} max={30} unit="°C" />
      <div className="flex flex-wrap gap-2">{(['rho', 'T', 'a'] as const).map((x) => <button key={x} className="btn" aria-pressed={k === x} onClick={() => setK(x)}>{{ rho: 'Density', T: 'Temperature', a: 'Sound speed' }[x]}</button>)}</div>
      <div className="grid grid-cols-2 gap-3 pt-1"><Stat label="Density" value={s.rho.toFixed(3)} unit="kg/m³" /><Stat label="Temperature" value={(s.T - 273.15).toFixed(0)} unit="°C" /><Stat label="450 kt true reads" value={Math.round(tasToCas(450, h, dT))} unit="kt CAS" /><Stat label="Mach 0.80 is" value={Math.round((0.8 * s.a) / KT_MS)} unit="kt TAS" /></div>
    </>}>
      <Chart label={`${name} against altitude`} height={270} xLabel="Altitude (ft)" yLabel={name} xFmt={(v) => v.toLocaleString('en-CA')} series={[{ name, data: xs.map((x) => [x, f(x)]) }]} marks={[{ x: h, y: f(h), label: String(+f(h).toFixed(3)) }]} />
    </Lab>
  )
}

export function Polar() {
  const [a, setA] = useState(byId('a320'))
  const [m, setM] = useState(typicalMass(byId('a320')) / 1000)
  const [alt, setAlt] = useState(10000)
  const { rho } = isa(alt * FT_M)
  const W = m * 1000 * G0
  const at = (kt: number) => { const q = 0.5 * rho * (kt * KT_MS) ** 2 * a.area, cl = W / q; return { p: (q * a.cd0) / 1000, i: (q * a.k * cl * cl) / 1000, cl } }
  const vmd = Math.sqrt((2 * W) / (rho * a.area * Math.sqrt(a.cd0 / a.k))) / KT_MS
  const xs = Array.from({ length: 70 }, (_, i) => vmd * (0.62 + i * 0.02))
  return (
    <Lab title="The drag curve" controls={<>
      <TypeSelect value={a} set={(x) => { setA(x); setM(typicalMass(x) / 1000) }} />
      <Slider label="Mass" value={m} set={setM} min={Math.round(a.oew / 1000)} max={Math.round(a.mtow / 1000)} step={0.5} unit="t" />
      <Slider label="Altitude" value={alt} set={setAlt} min={0} max={40000} step={1000} unit="ft" />
      <div className="grid grid-cols-2 gap-3 pt-1"><Stat est label="Best L/D" value={(1 / (2 * Math.sqrt(a.cd0 * a.k))).toFixed(1)} /><Stat est label="At true airspeed" value={Math.round(vmd)} unit="kt" /><Stat est label="Minimum drag" value={((W * 2 * Math.sqrt(a.cd0 * a.k)) / 1000).toFixed(0)} unit="kN" /><Stat est label="Reads" value={Math.round(tasToCas(vmd, alt))} unit="kt CAS" /></div>
    </>} note="A parabolic drag polar with no compressibility drag, so the right-hand side is optimistic near cruise Mach number. Add weight and the whole curve moves up and to the right.">
      <Chart label="Drag against true airspeed" height={290} xLabel="True airspeed (kt)" yLabel="Drag (kN)" xFmt={(v) => String(Math.round(v))} yFmt={(v) => v.toFixed(0)}
        series={[{ name: 'Total', data: xs.map((x) => [x, at(x).p + at(x).i]) }, { name: 'Induced', data: xs.map((x) => [x, at(x).i]) }, { name: 'Parasite', data: xs.map((x) => [x, at(x).p]) }]} y={[0, at(xs.at(-1)!).p * 1.25]}
        marks={[{ x: vmd, y: at(vmd).p + at(vmd).i, label: 'Best L/D' }]} />
    </Lab>
  )
}
