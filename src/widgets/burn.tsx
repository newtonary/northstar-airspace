import { useDeferredValue, useMemo, useState } from 'react'
import { Slider, Stat } from '@/components/ui'
import { Chart, SERIES } from '@/components/Chart'
import type { AircraftType } from '@/data/aircraft'
import { below, burnRate, cruiseAlt, flyMass, moments, sample, solveField, solvePlan, solvePlume, solveTank, type Scheme } from '@/lib/fuelpde'
import { fuelPoint } from '@/lib/fuel'
import { int } from '@/lib/format'
import { byId, Lab, TypeSelect } from './Lab'
import { Heat, Tag } from './Heat'

const jets = (a: AircraftType) => !a.engines.powerKW
const reach = (a: AircraftType) => Math.min(15000, Math.round((a.rangeNm * 1.852) / 500) * 500)
const ten = (v: number) => int(Math.round(v / 10) * 10)
const AMBER = '#ffb45e'
const line = (pts: [number, number][]) => 'M' + pts.map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`).join('L')

/** Solves the transport equation and lets the reader pick a flight out of the field. */
export function FuelField() {
  const [a, set] = useState(byId('b789'))
  const [mu, setMu] = useState(0.78), [far, setFar] = useState(0.62), [scheme, setScheme] = useState<Scheme>('lax'), [cells, setCells] = useState(100)
  const X = reach(a) * 1000, b = useMemo(() => (m: number) => burnRate(a, m), [a])
  const f = useMemo(() => solveField(b, a.oew * 0.45, a.mtow, X, cells, 0.8, scheme), [a, b, X, cells, scheme])
  const m0 = a.oew + mu * (a.mtow - a.oew), x = far * X
  const left = sample(f, x, m0), exact = flyMass(b, m0, x), top = a.mtow - sample(f, X, a.mtow), dry = left < a.oew
  // Characteristics: weights that would all arrive at the same mass.
  const curves = useMemo(() => Array.from({ length: 9 }, (_, i) => a.oew + (i * (a.mtow - a.oew)) / 9).map((land) => {
    const pts: [number, number][] = [[0, land]]
    let m = land
    for (let i = 1; i <= 60; i++) { m = flyMass((v) => -b(v), m, X / 60, 2); pts.push([(i * X) / 60, m]); if (m > a.mtow) break }
    return { land, pts }
  }), [a, b, X])
  const mine: [number, number][] = Array.from({ length: 41 }, (_, i) => [(x * i) / 40, flyMass((v) => -b(v), exact, (x * i) / 40, 10)])
  return (
    <Lab title="Every flight at once" controls={<>
      <TypeSelect value={a} set={set} />
      <Slider label="Distance" value={Math.round(x / 1000)} set={(v) => setFar((v * 1000) / X)} min={0} max={X / 1000} step={50} unit="km" />
      <Slider label="Mass at the start of cruise" value={Math.round(m0 / 100) / 10} set={(v) => setMu((v * 1000 - a.oew) / (a.mtow - a.oew))} min={Math.ceil(a.oew / 1000)} max={Math.floor(a.mtow / 1000)} step={0.5} unit="t" />
      <div className="grid grid-cols-2 gap-3"><Stat est label="Fuel burned" value={ten(m0 - left)} unit="kg" /><Stat est label="Mass on arrival" value={(left / 1000).toFixed(1)} unit="t" /></div>
      {dry && <p className="text-[14px] text-est">Lighter than the empty aircraft, so this trip is impossible.</p>}
      <Slider label="Grid cells" value={cells} set={setCells} min={10} max={200} step={10} />
      <div className="flex flex-wrap gap-2"><button className="btn !min-h-[32px] text-[13px]" aria-pressed={scheme === 'upwind'} onClick={() => setScheme('upwind')}>Upwind</button><button className="btn !min-h-[32px] text-[13px]" aria-pressed={scheme === 'lax'} onClick={() => setScheme('lax')}>Lax–Wendroff</button></div>
      <Stat label="Grid error for this flight" value={(left - exact).toFixed(Math.abs(left - exact) < 10 ? 2 : 0)} unit="kg" note="PDE answer less a direct Runge–Kutta integration" />
    </>} note={`Drag or tap in the picture to choose a flight. Colour is the solution of the transport equation. Each pale curve joins flights that arrive at the same mass. Still air, ${int(cruiseAlt(a))} ft, constant Mach number. The dark corner needs more fuel than the aircraft has weight to lose.`}>
      <Heat label="Fuel burned against distance and starting mass" height={430} x={[0, X / 1000]} y={[a.oew / 1000, a.mtow / 1000]} xLabel="Distance (km)" yLabel="Mass at the start of cruise (t)" xFmt={int} version={f}
        value={(d, m) => { const v = sample(f, d * 1000, m * 1000); return v < a.oew ? null : 0.06 + (0.9 * (m * 1000 - v)) / top }} onPick={(d, m) => { setFar((d * 1000) / X); setMu((m * 1000 - a.oew) / (a.mtow - a.oew)) }} legend={{ title: 'Fuel burned', lo: '0', hi: `${Math.round(top / 1000)} t` }}>
        {(PX, PY) => <g pointerEvents="none">
          {curves.map((c) => <path key={c.land} d={line(c.pts.filter((p) => p[1] <= a.mtow).map(([d, m]) => [PX(d / 1000), PY(m / 1000)]))} fill="none" stroke="#dcecff" strokeOpacity=".38" />)}
          <path d={line(mine.map(([d, m]) => [PX(d / 1000), PY(m / 1000)]))} fill="none" stroke={AMBER} strokeWidth="2.5" />
          <circle cx={PX(x / 1000)} cy={PY(m0 / 1000)} r="6" fill={AMBER} stroke="#071326" strokeWidth="2" />
          {exact > a.oew && <Tag x={PX(0) + 8} y={PY(exact / 1000) + (exact - a.oew < (a.mtow - a.oew) * 0.08 ? -9 : 17)} fill="#ffdcae">lands at {(exact / 1000).toFixed(0)} t</Tag>}
        </g>}
      </Heat>
    </Lab>
  )
}

/** Grid refinement study, computed when the page opens. */
export function Converge() {
  const { up, lax } = useMemo(() => {
    const a = byId('b789'), b = (m: number) => burnRate(a, m), X = 9e6, m0 = 230000, ref = flyMass(b, m0, X, 2000)
    const run = (s: Scheme) => [20, 40, 80, 160, 320].map((n) => [Math.log2(n / 20), Math.log10(Math.abs(sample(solveField(b, a.oew * 0.45, a.mtow, X, n, 0.8, s), X, m0) - ref))] as [number, number])
    return { up: run('upwind'), lax: run('lax') }
  }, [])
  const fmt = (v: number) => { const n = 10 ** v; return n >= 1 ? int(n) : n.toFixed(Math.min(4, Math.ceil(-v))) }
  const slope = (d: [number, number][]) => ((d[0][1] - d.at(-1)![1]) / Math.log10(2) / 4).toFixed(2)
  return (
    <Lab title="Does the error shrink as it should?" controls={<><Stat label="Measured order, upwind" value={slope(up)} note="Theory: 1" /><Stat label="Measured order, Lax–Wendroff" value={slope(lax)} note="Theory: 2" /></>} note="Boeing 787-9, 230 t, 9,000 km. Error is the difference from a Runge–Kutta integration with 2,000 steps. Both axes are logarithmic.">
      <Chart label="Error against grid cells" height={250} xLabel="Grid cells" yLabel="Error (kg)" xTicks={[0, 1, 2, 3, 4]} xFmt={(v) => String(Math.round(20 * 2 ** v))} yFmt={fmt} series={[{ name: 'Upwind', data: up }, { name: 'Lax–Wendroff', data: lax, color: SERIES[1] }]} />
    </Lab>
  )
}

/** Solves the advection–diffusion equation for the probability of each fuel state. */
export function FuelPlume() {
  const [a, set] = useState(byId('b789'))
  const [km, setKm] = useState(8500), [load, setLoad] = useState(60), [eps, setEps] = useState(6), [ell, setEll] = useState(700), [hw, setHw] = useState(0)
  const max = reach(a), dist = Math.min(km, max) * 1000, zfw = a.oew + 0.28 * (a.mtow - a.oew)
  const cap = Math.min(a.fuel, a.mtow - zfw), fuel = (load / 100) * cap
  const q = useDeferredValue({ a, dist, fuel, eps, ell, hw, zfw })
  const pl = useMemo(() => solvePlume((m) => burnRate(q.a, m, undefined, q.hw), q.zfw + q.fuel, 0.004 * q.zfw, q.dist, q.eps / 100, q.ell * 1000, q.zfw - 0.25 * q.fuel, 700), [q.a, q.dist, q.fuel, q.eps, q.ell, q.hw, q.zfw])
  const reserve = fuelPoint(q.a, q.zfw, 230, 1500).ff * 1800, g = moments(pl), short = below(pl, q.zfw + reserve), dry = below(pl, q.zfw)
  const pct = (v: number) => (v < 1e-4 ? 'below 0.01' : v > 0.9999 ? 'over 99.99' : (v * 100).toFixed(v < 0.01 ? 2 : 1))
  const at = (x: number, f: number) => { const r = Math.min(pl.rows.length - 1, Math.round((x / pl.X) * (pl.rows.length - 1))), i = Math.floor((q.zfw + f - pl.m[0]) / pl.dm); return { row: pl.rows[r], v: pl.rows[r][i] ?? 0 } }
  const peaks = useMemo(() => pl.rows.map((r) => Math.max(...r)), [pl])
  const top = q.fuel * 1.06, bottom = -0.12 * q.fuel
  return (
    <Lab title="How much fuel will be left?" controls={<>
      <TypeSelect value={a} set={set} filter={jets} />
      <Slider label="Trip" value={dist / 1000} set={setKm} min={1000} max={max} step={100} unit="km" />
      <Slider label="Fuel at the start of cruise" value={load} set={setLoad} min={20} max={100} unit={`% (${(fuel / 1000).toFixed(1)} t)`} />
      <Slider label="Average headwind" value={hw} set={setHw} min={-60} max={60} step={5} fmt={(v) => (v < 0 ? `tail ${-v}` : String(v))} unit="kt" />
      <Slider label="Scatter in burn, ε" value={eps} set={setEps} min={1} max={15} unit="%" />
      <Slider label="How long a surprise lasts, ℓ" value={ell} set={setEll} min={50} max={1500} step={50} unit="km" />
      <div className="grid grid-cols-2 gap-3"><Stat est label="Expected at arrival" value={((g.mean - q.zfw) / 1000).toFixed(1)} unit="t" /><Stat est label="Spread (1σ)" value={(g.sd / 1000).toFixed(2)} unit="t" /><Stat est label="Arrives below reserve" value={pct(short)} unit="%" /><Stat est label="Runs out" value={pct(dry)} unit="%" /></div>
    </>} note="Colour shows probability, brightest at the most likely value for each distance. The dashed line is 30 minutes of holding at 1,500 ft, a common final reserve for jets. Below zero means fuel that would have been needed but was not there. A teaching model with assumed scatter and payload: real flight plans carry separate contingency, alternate and reserve fuel.">
      <Heat label="Probability of fuel remaining against distance" height={430} x={[0, q.dist / 1000]} y={[bottom / 1000, top / 1000]} xLabel="Distance (km)" yLabel="Fuel remaining (t)" xFmt={int} version={pl}
        value={(d, f) => { const r = Math.min(pl.rows.length - 1, Math.round((d * 1000 / pl.X) * (pl.rows.length - 1))); return Math.sqrt(Math.max(0, at(d * 1000, f * 1000).v) / peaks[r]) * 0.95 }} legend={{ title: 'Probability', lo: 'none', hi: 'most likely' }}>
        {(PX, PY) => <g pointerEvents="none">
          <line x1={PX(0)} x2={PX(q.dist / 1000)} y1={PY(0)} y2={PY(0)} stroke="#ff8d85" /><Tag x={PX(0) + 8} y={PY(0) + 16} fill="#ffb3ad">Empty tanks</Tag>
          <line x1={PX(0)} x2={PX(q.dist / 1000)} y1={PY(reserve / 1000)} y2={PY(reserve / 1000)} stroke={AMBER} strokeDasharray="6 5" /><Tag x={PX(0) + 8} y={PY(reserve / 1000) - 7} fill="#ffdcae">Final reserve, {(reserve / 1000).toFixed(1)} t</Tag>
        </g>}
      </Heat>
    </Lab>
  )
}

/** Solves the Hamilton–Jacobi–Bellman equation for the cheapest cruise. */
export function FuelPlan() {
  const [a, set] = useState(byId('b77w')), [load, setLoad] = useState(80), [part, setPart] = useState(65), [jet, setJet] = useState(100), [alt, setAlt] = useState(37000), [pos, setPos] = useState(50)
  const X = Math.round((reach(a) * part) / 100 / 100) * 1e5, m0 = a.oew + (load / 100) * (a.mtow - a.oew)
  const wind = useMemo(() => (x: number, h: number) => jet * Math.exp(-(((h - alt) / 3800) ** 2) - ((x / X - pos / 100) / 0.2) ** 2), [jet, alt, pos, X])
  const q = useDeferredValue({ a, m0, X, wind, jet })
  const r = useMemo(() => solvePlan(q.a, q.m0, q.X, q.wind), [q.a, q.m0, q.X, q.wind])
  const short = r && r.path.at(-1)!.mass < q.a.oew
  const steps = r ? r.path.filter((p, i) => i > 1 && p.alt !== r.path[i - 1].alt).length : 0
  const lo = 26000, hi = (r?.levels.at(-1) ?? 41000) + 1500
  return (
    <Lab title="The cheapest way across" controls={<>
      <TypeSelect value={a} set={set} filter={jets} />
      <Slider label="Load at the start of cruise" value={load} set={setLoad} min={30} max={95} unit={`% (${(m0 / 1000).toFixed(0)} t)`} />
      <Slider label="Distance" value={part} set={setPart} min={15} max={90} unit={`% (${int(X / 1000)} km)`} />
      <Slider label="Jet stream" value={jet} set={setJet} min={-150} max={150} step={10} fmt={(v) => (v < 0 ? `tail ${-v}` : v ? `head ${v}` : 'none')} unit={jet ? 'kt' : ''} />
      <Slider label="Height of its core" value={alt} set={setAlt} min={29000} max={43000} step={1000} unit="ft" />
      <Slider label="Where along the route" value={pos} set={setPos} min={0} max={100} unit="%" />
      {r && !short ? <div className="grid grid-cols-2 gap-3"><Stat est label="Cruise fuel" value={ten(r.burn)} unit="kg" /><Stat est label="Level changes" value={steps} /><Stat est label="Saved" value={r.best ? ten(r.best.fuel - r.fuel) : 'n/a'} unit="kg" note={r.best ? `against staying at ${int(r.best.alt)} ft` : 'No single level works at this weight'} /><Stat est label="Price of weight" value={int(r.price * 1000)} unit="kg" note="extra fuel for each extra tonne" /></div>
        : <p className="text-[14px] text-est">{short ? 'This trip needs more fuel than this load can include. Shorten it or raise the load.' : 'Too heavy for these levels in this model. Lower the load.'}</p>}
    </>} note="Blue is wind strength; the amber line is the plan. Levels are 2,000 ft apart, as they are for traffic in one direction. The saving allows for height gained before cruise and left at the end. The model has no wave drag near the buffet limit, so real optimum levels are often somewhat lower, and controllers decide which levels are free.">
      <Heat label="Best cruise level along the route" height={430} x={[0, q.X / 1000]} y={[lo / 1000, hi / 1000]} xLabel="Distance (km)" yLabel="Altitude (thousand ft)" yTicks={r?.levels.filter((_, i) => i % 2 === 0).map((h) => h / 1000)} xFmt={int} version={q}
        value={(d, h) => 0.02 + (0.62 * Math.abs(q.wind(d * 1000, h * 1000))) / 150} legend={{ title: q.jet < 0 ? 'Tailwind' : 'Headwind', lo: '0', hi: '240 kt' }}>
        {(PX, PY) => <g pointerEvents="none">
          {r?.levels.map((h) => <line key={h} x1={PX(0)} x2={PX(q.X / 1000)} y1={PY(h / 1000)} y2={PY(h / 1000)} stroke="#8eb8eb" strokeOpacity=".16" />)}
          {r && !short && <><path d={line(r.path.slice(1).flatMap((p, i) => [[PX(r.path[i].x / 1000), PY(p.alt / 1000)], [PX(p.x / 1000), PY(p.alt / 1000)]] as [number, number][]))} fill="none" stroke={AMBER} strokeWidth="3" strokeLinejoin="round" />
            <Tag x={PX(0) + 8} y={PY(r.path[1].alt / 1000) + 19} fill="#ffdcae">{(q.m0 / 1000).toFixed(0)} t</Tag><Tag x={PX(q.X / 1000) - 8} y={PY(r.path.at(-1)!.alt / 1000) + 19} anchor="end" fill="#ffdcae">{(r.path.at(-1)!.mass / 1000).toFixed(0)} t</Tag></>}
        </g>}
      </Heat>
    </Lab>
  )
}

const FREEZE = { 'Jet A': -40, 'Jet A-1': -47 } as const
/** Solves the heat equation through the depth of a wing tank. */
export function Tank() {
  const [sat, setSat] = useState(-68), [M, setM] = useState(0.84), [mix, setMix] = useState(1.5), [depth, setDepth] = useState(40), [fuel, setFuel] = useState<keyof typeof FREEZE>('Jet A')
  const skin = (sat + 273.15) * (1 + 0.9 * 0.2 * M * M) - 273.15, hours = 12, k = 10 ** mix
  const r = useMemo(() => solveTank({ depth: depth / 100, T0: 12, skin, mix: k, hours, cells: 80 }), [depth, skin, k])
  const lim = FREEZE[fuel], alarm = lim + 3, N = r.rows[0].length, min = r.rows.map((x) => Math.min(...x)), mid = r.rows.map((x) => x[N >> 1])
  const t = (i: number) => (i * r.dt) / 3600, hit = min.findIndex((v) => v < alarm), scale = (v: number) => (v + 60) / 75
  return (
    <Lab title="Twelve hours in the cold" controls={<>
      <Slider label="Outside air" value={sat} set={setSat} min={-78} max={-40} unit="°C" />
      <Slider label="Mach number" value={M} set={setM} min={0.7} max={0.88} step={0.01} />
      <Slider label="Fuel depth" value={depth} set={setDepth} min={10} max={100} step={5} unit="cm" />
      <Slider label="Stirring (effective conductivity)" value={mix} set={setMix} min={0} max={2.5} step={0.1} fmt={() => (k < 1.05 ? 'none, still fuel' : `× ${k < 10 ? k.toFixed(1) : Math.round(k)}`)} />
      <div className="flex gap-2">{(Object.keys(FREEZE) as (keyof typeof FREEZE)[]).map((n) => <button key={n} className="btn !min-h-[32px] text-[13px]" aria-pressed={fuel === n} onClick={() => setFuel(n)}>{n}</button>)}</div>
      <div className="grid grid-cols-2 gap-3"><Stat est label="Skin temperature" value={skin.toFixed(0)} unit="°C" /><Stat est label="Coldest fuel" value={min.at(-1)!.toFixed(0)} unit="°C" /></div>
      <p className={'text-[14px] ' + (hit >= 0 ? 'text-est' : 'text-mute')}>{hit >= 0 ? `The coldest fuel comes within 3 °C of the ${fuel} freezing limit after ${t(hit).toFixed(1)} hours.` : `The fuel stays more than 3 °C above the ${fuel} limit of ${lim} °C.`}</p>
    </>} note="Crank–Nicolson solution with the same skin temperature above and below, starting at 12 °C. Stirring multiplies the conductivity of fuel, 0.12 W/(m·K), to stand in for convection, pumps and movement. It is a rough stand-in.">
      <Heat label="Fuel temperature against time and depth" height={290} x={[0, hours]} y={[0, depth]} xLabel="Hours in cruise" yLabel="Height above the lower skin (cm)" version={r} legend={{ title: 'Temperature', lo: '−60 °C', hi: '15 °C' }}
        value={(h, z) => scale(r.rows[Math.min(r.rows.length - 1, Math.round((h * 3600) / r.dt))][Math.min(N - 1, Math.floor((z / depth) * N))])} />
      <div className="mt-4"><Chart label="Coldest and middle fuel temperature" height={210} xLabel="Hours in cruise" yLabel="Temperature (°C)" yFmt={(v) => v.toFixed(0)} series={[{ name: 'Coldest', data: min.map((v, i) => [t(i), v]) }, { name: 'Middle of the tank', data: mid.map((v, i) => [t(i), v]), color: SERIES[2] }, { name: `${fuel} freezing limit`, data: [[0, lim], [hours, lim]], color: SERIES[1], dash: true }]} /></div>
    </Lab>
  )
}
