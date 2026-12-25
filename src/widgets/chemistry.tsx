import { useMemo, useState } from 'react'
import { Slider, Stat } from '@/components/ui'
import { Chart, SERIES } from '@/components/Chart'
import { AIR_PER_KG, CO2_PER_KG, contrail, flameTemp, H2O_PER_KG, noRate, satIce, satWater } from '@/lib/chem'
import { isa } from '@/lib/aero'
import { FT_M } from '@/lib/geo'
import { int } from '@/lib/format'
import { Lab } from './Lab'

const PHI = Array.from({ length: 36 }, (_, i) => 0.3 + i * 0.02)
export function Combustion() {
  const [phi, setPhi] = useState(0.45), [t3, setT3] = useState(800), [kg, setKg] = useState(1)
  const T = flameTemp(phi, t3), line = useMemo(() => PHI.map((p) => [p, flameTemp(p, t3)] as [number, number]), [t3])
  const air = AIR_PER_KG / phi, O2in = air * 0.233, O2out = O2in * (1 - phi), N2 = air - O2in
  const bars: [string, number, string][] = [['Nitrogen', N2, '#4a6a94'], ['Carbon dioxide', CO2_PER_KG, SERIES[1]], ['Water vapour', H2O_PER_KG, SERIES[0]], ['Unused oxygen', O2out, SERIES[2]]], all = bars.reduce((s, b) => s + b[1], 0)
  return (
    <Lab title="One flame, balanced" controls={<>
      <Slider label="Equivalence ratio, φ" value={phi} set={setPhi} min={0.3} max={1} step={0.01} fmt={(v) => v.toFixed(2)} />
      <Slider label="Air entering the combustor" value={t3} set={setT3} min={300} max={950} step={10} unit="K" />
      <Slider label="Fuel burned" value={kg} set={setKg} min={1} max={100} unit="t" />
      <div className="grid grid-cols-2 gap-3"><Stat est label="Flame temperature" value={int(T)} unit="K" /><Stat est label="NO formation rate" value={noRate(T) < 0.01 ? noRate(T).toExponential(0) : noRate(T).toFixed(noRate(T) < 10 ? 2 : 0)} unit="× 1,900 K" /><Stat label="Carbon dioxide" value={(kg * CO2_PER_KG).toFixed(1)} unit="t" /><Stat label="Water" value={(kg * H2O_PER_KG).toFixed(1)} unit="t" /><Stat label="Air needed" value={air.toFixed(1)} unit="kg per kg" /></div>
    </>} note="Fuel taken as C₁₂H₂₃ and burned completely. Gas properties from NIST. Above about 2,000 K some of the products split apart and absorb heat, so real flames near φ = 1 run 100 K or more cooler than this.">
      <Chart label="Flame temperature against equivalence ratio" height={270} xLabel="Equivalence ratio, φ (1 = exactly enough air)" yLabel="Flame temperature (K)" xFmt={(v) => v.toFixed(2)} yFmt={int} series={[{ name: 'Flame temperature', data: line }]} marks={[{ x: phi, y: T, label: `${int(T)} K` }]} />
      <h4 className="mb-2 mt-5 text-[14px] text-mute">What leaves the flame, by mass, for each kilogram of fuel</h4>
      <div className="flex h-7 gap-[2px] overflow-hidden rounded-md">{bars.map(([n, v, c]) => <i key={n} title={n} style={{ width: `${(v / all) * 100}%`, background: c }} />)}</div>
      <div className="mt-2 grid grid-cols-2 gap-x-5 gap-y-1 text-[14px]">{bars.map(([n, v, c]) => <span key={n}><i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm" style={{ background: c }} /><span className="text-mute">{n}</span> {v.toFixed(2)} kg</span>)}</div>
    </Lab>
  )
}

export function Contrail() {
  const [ft, setFt] = useState(35000), [dT, setDT] = useState(0), [rh, setRh] = useState(110), [eta, setEta] = useState(36)
  const s = isa(ft * FT_M, dT), T = s.T, c = contrail(s.p, T, rh / 100, eta / 100), C = (k: number) => k - 273.15
  const x0 = Math.min(-66, C(T) - 4), x1 = Math.max(-26, C(T) + 24), xs = Array.from({ length: 81 }, (_, i) => x0 + (i * (x1 - x0)) / 80)
  const verdict = c.persists ? 'A lasting contrail' : c.forms ? 'A short contrail that soon vanishes' : 'No contrail'
  const why = c.persists ? 'The exhaust line crosses water saturation, and the air holds enough moisture to keep the ice.' : c.forms ? 'Droplets form and freeze, but the surrounding air is too dry for the ice to survive.' : 'The exhaust line stays below the water curve, so no droplets form.'
  return (
    <Lab title="Will it leave a trail?" controls={<>
      <Slider label="Altitude" value={ft} set={setFt} min={24000} max={43000} step={500} unit="ft" />
      <Slider label="Warmer or colder than standard" value={dT} set={setDT} min={-15} max={20} fmt={(v) => (v > 0 ? `+${v}` : String(v))} unit="°C" />
      <Slider label="Humidity relative to ice" value={rh} set={setRh} min={0} max={150} step={5} unit="%" />
      <Slider label="Overall engine efficiency" value={eta} set={setEta} min={15} max={45} unit="%" />
      <div aria-live="polite"><p className="font-serif text-[21px] leading-tight">{verdict}</p><p className="mt-1 text-[14px] text-mute">{why}</p></div>
      <div className="grid grid-cols-2 gap-3"><Stat est label="Outside air" value={C(T).toFixed(0)} unit="°C" /><Stat est label="Trail forms below" value={C(c.limit).toFixed(0)} unit="°C" /><Stat est label="Mixing slope G" value={c.G.toFixed(2)} unit="Pa/K" /></div>
    </>} note="Schmidt–Appleman criterion. The exhaust starts far off to the upper right and slides down the straight line as it mixes with outside air. If the line rises above the solid curve on the way, droplets form.">
      <Chart label="Vapour pressure against temperature with the exhaust mixing line" height={430} x={[x0, x1]} y={[0, Math.max(30, satWater(x1 + 273.15) * 0.75)]} xLabel="Temperature (°C)" yLabel="Water vapour pressure (Pa)" xFmt={(v) => v.toFixed(0)} yFmt={(v) => v.toFixed(0)}
        series={[{ name: 'Saturated over water', data: xs.map((v) => [v, satWater(v + 273.15)]) }, { name: 'Saturated over ice', data: xs.map((v) => [v, satIce(v + 273.15)]), color: SERIES[2], dash: true }, { name: 'Exhaust mixing with air', data: xs.filter((v) => v >= C(T)).map((v) => [v, c.e + c.G * (v - C(T))]), color: SERIES[1] }]} marks={[{ x: C(T), y: c.e, label: 'Outside air' }]} />
    </Lab>
  )
}
