import { useState } from 'react'
import { Slider, Stat } from '@/components/ui'
import { Chart, SERIES } from '@/components/Chart'
import { loadFactor, turnRadius, turnRate } from '@/lib/aero'
import { D2R, FT_M, KT_MS } from '@/lib/geo'
import { WindTriangle } from './WindTriangle'
import { Arrow, Lab } from './Lab'
import { Plane3D } from './Plane3D'

export function Axes() {
  const [ail, setA] = useState(0), [elev, setE] = useState(0), [rud, setR] = useState(0)
  return (
    <Lab title="Three axes, three sets of surfaces" controls={<>
      <Slider label="Ailerons" value={ail} set={setA} min={-20} max={20} fmt={(v) => (v === 0 ? 'neutral' : v > 0 ? `${v}° roll right` : `${-v}° roll left`)} />
      <Slider label="Elevator" value={elev} set={setE} min={-15} max={15} fmt={(v) => (v === 0 ? 'neutral' : v > 0 ? `${v}° nose up` : `${-v}° nose down`)} />
      <Slider label="Rudder" value={rud} set={setR} min={-20} max={20} fmt={(v) => (v === 0 ? 'neutral' : v > 0 ? `${v}° nose right` : `${-v}° nose left`)} />
      <button className="btn" onClick={() => { setA(0); setE(0); setR(0) }}>Centre all</button>
    </>} note="Surfaces are highlighted in amber. The white dot is the centre of gravity, about which every rotation happens. Attitudes are exaggerated for clarity.">
      <div className="mx-auto max-w-[560px]"><Plane3D size={560} axes highlight roll={ail * 1.6} pitch={elev} yaw={rud * 0.9} ail={ail * 2} elev={elev * 2} rud={rud * 2} /></div>
    </Lab>
  )
}

export function Turn() {
  const [v, setV] = useState(210)
  const [b, setB] = useState(25)
  const ms = v * KT_MS, R = turnRadius(ms, b), w = turnRate(ms, b), n = loadFactor(b)
  const k = 105 / Math.max(R, 2500), r = R * k
  const xs = Array.from({ length: 46 }, (_, i) => 5 + i)
  return (
    <Lab title="Bank, speed and radius" controls={<>
      <Slider label="True airspeed" value={v} set={setV} min={90} max={480} step={5} unit="kt" />
      <Slider label="Bank angle" value={b} set={setB} min={5} max={50} unit="°" />
      <div className="grid grid-cols-2 gap-3"><Stat label="Radius" value={(R / 1852).toFixed(2)} unit="nm" /><Stat label="Turn rate" value={w.toFixed(2)} unit="°/s" /><Stat label="Load factor" value={n.toFixed(2)} unit="g" /><Stat label="360° takes" value={(360 / w).toFixed(0)} unit="s" /></div>
      <p className="text-[14px] text-mute">{w >= 2.8 && w <= 3.2 ? 'This is close to a standard rate turn, 3° per second.' : `A standard rate turn (3°/s) here would need ${((Math.atan((ms * 3 * D2R) / 9.80665) / D2R)).toFixed(0)}° of bank.`}</p>
    </>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <svg viewBox="0 0 300 260" className="w-full" role="img" aria-label="Forces in a banked turn, seen from behind">
          <g transform={`translate(150 150) rotate(${b})`}><path d="M-105-4L-14-8A15 15 0 0 1 14-8L105-4L105-1L14 6A15 15 0 0 1-14 6L-105-1Z" fill="#a9c4e6" /><circle r="16" fill="#dce9f8" /><path d="M-2-14L0-52L2-14Z" fill="#7fa6d6" /><circle cx="-42" cy="8" r="8" fill="#7fa6d6" /><circle cx="42" cy="8" r="8" fill="#7fa6d6" /></g>
          <Arrow x={150} y={150} dx={70 * n * Math.sin(b * D2R)} dy={-70 * n * Math.cos(b * D2R)} color={SERIES[0]} label="Lift" />
          <Arrow x={150} y={150} dx={0} dy={70} color={SERIES[3]} label="Weight" />
          <Arrow x={150} y={150} dx={70 * Math.tan(b * D2R)} dy={0} color={SERIES[1]} label="Centripetal" />
        </svg>
        <svg viewBox="0 0 300 260" className="w-full" role="img" aria-label="Turn circle from above">
          <circle cx="150" cy="125" r={r} fill="none" stroke={SERIES[0]} strokeWidth="2.500" /><line x1="150" x2={150 + r} y1="125" y2="125" stroke="#9db2cf" strokeDasharray="4 4" /><circle cx="150" cy="125" r="3" fill="#9db2cf" />
          <path d={`M${150 + r} 113l7 17-7-4-7 4Z`} fill="#e9f1fc" />
          <line x1="20" x2={20 + 1852 * k} y1="246" y2="246" stroke="#9db2cf" strokeWidth="2" /><text x={26 + 1852 * k} y="250" fontSize="13" fill="#9db2cf">1 nm</text>
        </svg>
      </div>
      <Chart label="Turn radius against bank angle" height={190} xLabel="Bank angle (°)" yLabel="Radius (nm)" series={[{ name: `${v} kt`, data: xs.map((x) => [x, turnRadius(ms, x) / 1852]) }]} y={[0, Math.min(turnRadius(ms, 8), turnRadius(ms, 5)) / 1852]} marks={[{ x: b, y: R / 1852, label: `${(R / 1852).toFixed(2)} nm` }]} />
    </Lab>
  )
}

export function Glide() {
  const [alt, setAlt] = useState(35000), [ang, setAng] = useState(3), [gs, setGs] = useState(280), [hw, setHw] = useState(0)
  const g = gs - hw, d = (alt * FT_M) / Math.tan(ang * D2R) / 1852, vs = (Math.tan(ang * D2R) * g * KT_MS) / FT_M * 60
  return (
    <Lab title="Plan a descent" controls={<>
      <Slider label="Height to lose" value={alt} set={setAlt} min={1000} max={40000} step={500} unit="ft" />
      <Slider label="Path angle" value={ang} set={setAng} min={1.5} max={6} step={0.1} unit="°" fmt={(v) => v.toFixed(1)} />
      <Slider label="True airspeed" value={gs} set={setGs} min={100} max={480} step={5} unit="kt" />
      <Slider label="Headwind" value={hw} set={setHw} min={-80} max={80} step={5} unit="kt" fmt={(v) => (v < 0 ? `tail ${-v}` : String(v))} />
      <div className="grid grid-cols-2 gap-3"><Stat label="Distance needed" value={d.toFixed(1)} unit="nm" /><Stat label="Vertical speed" value={Math.round(vs / 10) * 10} unit="ft/min" /><Stat label="Time" value={((d / g) * 60).toFixed(1)} unit="min" /><Stat label="Rule of thumb" value={((alt / 1000) * 3).toFixed(0)} unit="nm" note="3 nm per 1,000 ft" /></div>
    </>} note="Vertical speed for a fixed path angle depends on ground speed, so a headwind means a gentler rate for the same geometry. The quick version pilots use for 3° is ground speed times five.">
      <Chart label="Descent profile" height={280} x={[Math.max(d, 10) * 1.12, 0]} y={[0, alt * 1.12]} xLabel="Distance to go (nm)" yLabel="Height (ft)" yFmt={(v) => Math.round(v).toLocaleString('en-CA')} series={[{ name: 'Path', data: [[Math.max(d, 10) * 1.12, alt], [d, alt], [0, 0]], area: true }]} marks={[{ x: d, y: alt, label: 'Top of descent' }]} />
    </Lab>
  )
}

export function Stability() {
  const [cg, setCg] = useState(28)
  const np = 42, sm = (np - cg) / 100
  const cma = -5.3 * sm
  const al = Array.from({ length: 25 }, (_, i) => -4 + i)
  // Pitch response of a representative transport at 250 kt: alpha'' + 2 z w alpha' + k alpha = 0, k set by static margin.
  const k = 9 * sm, c = 1.1
  let x = 3, v = 0
  const resp: [number, number][] = []
  for (let i = 0; i <= 300; i++) { if (i % 3 === 0) resp.push([i * 0.05, Math.abs(x) < 30 ? x : NaN]); for (let j = 0; j < 5; j++) { v += (-k * x - c * v) * 0.01; x += v * 0.01 } }
  return (
    <Lab title="Move the centre of gravity" controls={<>
      <Slider label="Centre of gravity" value={cg} set={setCg} min={12} max={50} unit="% chord" />
      <div className="grid grid-cols-2 gap-3"><Stat label="Neutral point" value={np} unit="% chord" /><Stat label="Static margin" value={(sm * 100).toFixed(0)} unit="%" /></div>
      <p className={'text-[14px] ' + (sm <= 0 ? 'text-est' : 'text-mute')}>{sm > 0.22 ? 'Very stable, and heavy to manoeuvre. The elevator may lack authority to raise the nose at low speed.' : sm > 0.05 ? 'Stable. A gust that raises the nose is corrected by the aircraft itself.' : sm > 0 ? 'Barely stable. Corrections are slow and the controls feel very light.' : 'Unstable. Any disturbance grows until someone, or something, corrects it.'}</p>
    </>} note="Representative values for a transport aircraft, chosen to show the behaviour. The right-hand chart is the angle of attack after a 3° gust with the controls held still.">
      <svg viewBox="0 0 640 100" className="w-full" role="img" aria-label="Centre of gravity and neutral point along the chord">
        <path d="M60 52C90 24 200 20 300 28C420 38 520 48 580 56C480 62 300 72 180 72C110 72 60 68 60 52Z" fill="#1c3f6c" stroke="#7fa6d6" />
        <line x1={60 + np * 5.2} x2={60 + np * 5.2} y1="12" y2="84" stroke={SERIES[1]} strokeWidth="2.500" /><text x={60 + np * 5.2 + 6} y="16" fontSize="14" fill="#e9f1fc">Neutral point</text>
        <circle cx={60 + cg * 5.2} cy="50" r="10" fill="#e9f1fc" /><path d={`M${60 + cg * 5.2} 40a10 10 0 0 1 10 10h-20a10 10 0 0 0 10 10Z`} fill="#0b1a30" /><text x={60 + cg * 5.2} y="98" textAnchor="middle" fontSize="14" fill="#e9f1fc">CG</text>
      </svg>
      <div className="grid gap-4 sm:grid-cols-2">
        <Chart label="Pitching moment coefficient" height={200} xLabel="Angle of attack (°)" yLabel="Pitching moment coefficient" y={[-0.6, 0.6]} yFmt={(v) => v.toFixed(1)} series={[{ name: 'Cm', data: al.map((a) => [a, cma * (a - 4) * D2R * 1.6]) }]} marks={[{ x: 4, y: 0, label: 'Trim' }]} />
        <Chart label="Response to a gust" height={200} xLabel="Time (s)" yLabel="Change in angle of attack (°)" y={[-4, 10]} series={[{ name: 'Response', data: resp }]} />
      </div>
    </Lab>
  )
}

export function Wind() {
  const [gs, setGs] = useState(140), [wd, setWd] = useState(290), [ws, setWs] = useState(25), [rwy, setRwy] = useState(237)
  const a = (wd - rwy) * D2R, head = ws * Math.cos(a), cross = ws * Math.sin(a)
  const crab = Math.asin(Math.max(-1, Math.min(1, cross / gs))) / D2R
  const g = gs * Math.cos(crab * D2R) - head
  return (
    <Lab title="Airspeed, wind and ground speed" controls={<>
      <Slider label="True airspeed" value={gs} set={setGs} min={60} max={480} step={5} unit="kt" />
      <Slider label="Track over the ground" value={rwy} set={setRwy} min={0} max={359} unit="°" />
      <Slider label="Wind from" value={wd} set={setWd} min={0} max={359} unit="°" />
      <Slider label="Wind speed" value={ws} set={setWs} min={0} max={Math.min(150, gs - 20)} unit="kt" />
      <div className="grid grid-cols-2 gap-3"><Stat label="Ground speed" value={g.toFixed(0)} unit="kt" /><Stat label={head >= 0 ? 'Headwind' : 'Tailwind'} value={Math.abs(head).toFixed(0)} unit="kt" /><Stat label="Crosswind" value={Math.abs(cross).toFixed(0)} unit="kt" /><Stat label="Crab angle" value={Math.abs(crab).toFixed(1)} unit={`° ${crab >= 0 ? 'right' : 'left'}`} /></div>
    </>} note="The starting values are a Pearson approach to runway 24L (true track 237°) with a gusty northwesterly.">
      <div className="mx-auto max-w-[520px]"><WindTriangle gs={g} trk={rwy} ws={ws} wd={wd} /></div>
    </Lab>
  )
}
