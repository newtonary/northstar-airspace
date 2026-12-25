import { useEffect, useMemo, useRef, useState } from 'react'
import { Slider, Stat } from '@/components/ui'
import { Chart, SERIES } from '@/components/Chart'
import { foil, streamline, surface } from '@/lib/joukowski'
import { Tunnel } from '@/lib/lbm'
import { isa, reynolds } from '@/lib/aero'
import { D2R, FT_M, KT_MS } from '@/lib/geo'
import { useSettings } from '@/lib/settings'
import { Lab } from './Lab'

/** Potential flow about a Joukowski airfoil, with markers released in columns. */
export function Airfoil() {
  const [al, setAl] = useState(6)
  const [cam, setCam] = useState(0.08)
  const [th, setTh] = useState(0.09)
  const { motion } = useSettings()
  const cv = useRef<HTMLCanvasElement>(null)
  const f = useMemo(() => foil(th, cam), [th, cam])
  const s = useMemo(() => surface(f, al * D2R), [f, al])
  const lines = useMemo(() => Array.from({ length: 21 }, (_, i) => streamline(f, al * D2R, (i - 10) * 0.2)), [f, al])
  useEffect(() => {
    const c = cv.current!, g = c.getContext('2d')!
    let raf = 0
    const c0 = Math.cos(-al * D2R), s0 = Math.sin(-al * D2R)
    const draw = (now: number) => {
      const dpr = Math.min(2, devicePixelRatio), W = c.clientWidth, H = c.clientHeight
      if (c.width !== W * dpr) { c.width = W * dpr; c.height = H * dpr }
      const k = W / 8.4, X = (x: number) => W / 2 + x * k, Y = (y: number) => H / 2 - y * k
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H)
      g.strokeStyle = 'rgba(110,165,225,.4)'; g.lineWidth = 1.2
      for (const l of lines) { g.beginPath(); l.forEach((p, i) => (i ? g.lineTo(X(p.x), Y(p.y)) : g.moveTo(X(p.x), Y(p.y)))); g.stroke() }
      const T = 1.7, ph = motion ? (now / 900) % T : 0.6
      lines.forEach((l, li) => {
        let j = 0
        for (let t = ph; t < 13; t += T) {
          while (j < l.length - 1 && l[j].t < t) j++
          if (j >= l.length - 1) break
          g.fillStyle = li >= 10 ? '#a5d8ff' : '#f0a75a'
          g.beginPath(); g.arc(X(l[j].x), Y(l[j].y), 2.4, 0, 7); g.fill()
        }
      })
      g.beginPath(); s.pts.forEach((p, i) => { const x = p.x * c0 - p.y * s0, y = p.x * s0 + p.y * c0; i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)) }); g.closePath()
      g.fillStyle = '#d6e6f8'; g.fill()
      if (motion) raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [lines, s, motion, al])
  const half = (up: boolean) => s.pts.filter((p) => p.upper === up && Number.isFinite(p.cp)).map((p) => [(p.x - s.lo) / s.chord, p.cp] as [number, number]).filter((p) => p[0] < 0.985).sort((a, b) => a[0] - b[0])
  return (
    <Lab title="Ideal flow around an airfoil" controls={<>
      <Slider label="Angle of attack" value={al} set={setAl} min={-6} max={14} step={0.5} unit="°" />
      <Slider label="Camber" value={cam} set={setCam} min={0} max={0.2} step={0.01} />
      <Slider label="Thickness" value={th} set={setTh} min={0.03} max={0.18} step={0.01} />
      <div className="grid grid-cols-2 gap-3 pt-1"><Stat label="Lift coefficient" value={s.cl.toFixed(2)} /><Stat label="Drag coefficient" value="0.00" /></div>
      <p className="text-[14px] text-mute">Dots in a column were released together. Blue passes above, orange below. The air above reaches the trailing edge first.</p>
    </>} note="An exact solution of Laplace's equation by the Joukowski transform with the Kutta condition. No viscosity, so no drag and no stall. Suction (negative pressure coefficient) is drawn upward by convention.">
      <canvas ref={cv} className="block h-[240px] w-full rounded-lg bg-[#071326] sm:h-[290px]" role="img" aria-label="Streamlines around an airfoil" />
      <div className="mt-4"><Chart label="Pressure coefficient along the chord" height={190} xLabel="Distance from leading edge (fraction of chord)" yLabel="Pressure coefficient (flipped)" yFmt={(v) => (-v).toFixed(1)} series={[{ name: 'Upper surface', data: half(true).map(([x, y]) => [x, -y]) }, { name: 'Lower surface', data: half(false).map(([x, y]) => [x, -y]) }]} /></div>
    </Lab>
  )
}

const SHAPES = { airfoil: 'Airfoil', cylinder: 'Cylinder', plate: 'Flat plate' } as const

/** Live lattice-Boltzmann wind tunnel. */
export function WindTunnel() {
  const { motion } = useSettings()
  const [al, setAl] = useState(8)
  const [re, setRe] = useState(400)
  const [shape, setShape] = useState<keyof typeof SHAPES>('airfoil')
  const [view, setView] = useState<'vort' | 'speed'>('vort')
  const [run, setRun] = useState(motion)
  const [cl, setCl] = useState<{ l: number; d: number } | null>(null)
  const cv = useRef<HTMLCanvasElement>(null)
  const sim = useRef<Tunnel | null>(null)
  if (!sim.current) sim.current = new Tunnel(300, 116)
  useEffect(() => { sim.current!.setBody(shape, al) }, [shape, al])
  useEffect(() => { sim.current!.setRe(re) }, [re])
  useEffect(() => { sim.current!.reset() }, [shape])
  useEffect(() => setRun(motion), [motion])
  useEffect(() => {
    const t = sim.current!, c = cv.current!, g = c.getContext('2d')!
    const img = g.createImageData(t.nx, t.ny)
    let raf = 0, seen = true, n = 0
    const io = new IntersectionObserver((e) => { seen = e[0].isIntersecting }); io.observe(c)
    const paint = () => { t.paint(img.data, view); g.putImageData(img, 0, 0) }
    const loop = () => {
      if (seen) {
        const end = performance.now() + 9
        do t.step(); while (performance.now() < end)
        paint()
        if (++n % 12 === 0) setCl({ l: t.cl, d: t.cd })
      }
      raf = requestAnimationFrame(loop)
    }
    paint()
    if (run) raf = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(raf); io.disconnect() }
  }, [run, view, shape, al])
  return (
    <Lab title="A small wind tunnel, solved live" controls={<>
      <div className="flex flex-wrap gap-2">{Object.entries(SHAPES).map(([k, v]) => <button key={k} className="btn" aria-pressed={shape === k} onClick={() => setShape(k as keyof typeof SHAPES)}>{v}</button>)}</div>
      {shape !== 'cylinder' && <Slider label="Angle of attack" value={al} set={setAl} min={-5} max={30} unit="°" />}
      <Slider label="Reynolds number" value={re} set={setRe} min={60} max={900} step={20} />
      <div className="flex flex-wrap gap-2"><button className="btn" aria-pressed={view === 'vort'} onClick={() => setView('vort')}>Vorticity</button><button className="btn" aria-pressed={view === 'speed'} onClick={() => setView('speed')}>Speed</button></div>
      <div className="flex gap-2"><button className="btn" onClick={() => setRun(!run)}>{run ? 'Pause' : 'Run'}</button><button className="btn" onClick={() => { sim.current!.reset(); setCl(null) }}>Restart</button></div>
      <div className="grid grid-cols-2 gap-3"><Stat est label="Lift coefficient" value={cl ? cl.l.toFixed(2) : '–'} /><Stat est label="Drag coefficient" value={cl ? cl.d.toFixed(2) : '–'} /></div>
    </>} note={<>Two-dimensional lattice Boltzmann solution on a 300 by 116 grid, recomputed as you watch. {view === 'vort' ? 'Blue turns clockwise, orange turns anticlockwise.' : 'Brighter is faster.'} The Reynolds number is tens of thousands of times lower than an airliner’s and the tunnel walls are close, so treat the coefficients as qualitative.</>}>
      <canvas ref={cv} width={300} height={116} className="block w-full rounded-lg" role="img" aria-label="Simulated airflow around a body" />
    </Lab>
  )
}

/** Boundary-layer growth and the effect of pressure gradient (Pohlhausen's quartic profile). */
export function Boundary() {
  const [v, setV] = useState(75)
  const [lam, setLam] = useState(0)
  const nu = 1.46e-5
  const xs = Array.from({ length: 60 }, (_, i) => 0.05 + i * 0.05)
  const rex = (x: number) => (v * x) / nu
  const tr = (5e5 * nu) / v
  const prof = (n: number) => 2 * n - 2 * n ** 3 + n ** 4 + (lam / 6) * n * (1 - n) ** 3
  const ns = Array.from({ length: 41 }, (_, i) => i / 40)
  const X = (u: number) => 60 + u * 230, Y = (n: number) => 210 - n * 180
  return (
    <Lab title="Inside the boundary layer" controls={<>
      <Slider label="Pressure gradient along the surface" value={lam} set={setLam} min={-20} max={12} fmt={(x) => (x > 0 ? 'Falling (helps)' : x < -12 ? 'Rising (separated)' : x < 0 ? 'Rising (hurts)' : 'Flat')} />
      <Slider label="Air speed outside" value={v} set={setV} min={10} max={120} unit="m/s" />
      <div className="grid grid-cols-2 gap-3"><Stat label="Laminar to" value={(tr * 100).toFixed(0)} unit="cm" note="at Re = 500,000" /><Stat label="Thickness at 3 m" value={(0.37 * 3 / rex(3) ** 0.2 * 1000).toFixed(0)} unit="mm" note="turbulent" /></div>
      {lam < -12 && <p className="text-[14px] text-est">Air next to the wall is flowing backward. The layer has separated.</p>}
    </>} note="Left: speed profile using Pohlhausen's quartic approximation, in which separation occurs when the shape parameter reaches −12. Right: flat-plate thickness, 5x/√Re while laminar and 0.37x/Re^0.2 when turbulent from the leading edge.">
      <div className="grid gap-4 sm:grid-cols-2">
        <svg viewBox="0 0 320 235" className="w-full" role="img" aria-label="Velocity profile above a surface">
          <rect x="0" y="210" width="320" height="8" fill="#8fb1da" /><text x="60" y="232" fontSize="13" fill="#7f96b6">surface</text>
          <line x1={X(1)} x2={X(1)} y1="20" y2="210" stroke="rgb(142 184 235 / .25)" strokeDasharray="4 4" /><text x={X(1) - 4} y="14" textAnchor="end" fontSize="13" fill="#9db2cf">outside speed</text>
          {ns.filter((_, i) => i % 4 === 2).map((n) => <line key={n} x1={X(0)} x2={X(prof(n))} y1={Y(n)} y2={Y(n)} stroke={prof(n) < 0 ? SERIES[1] : SERIES[0]} strokeWidth="2.500" strokeLinecap="round" />)}
          <path d={'M' + ns.map((n) => `${X(prof(n))} ${Y(n)}`).join('L')} fill="none" stroke="#e9f1fc" strokeWidth="2" />
        </svg>
        <Chart label="Boundary layer thickness" height={235} xLabel="Distance along surface (m)" yLabel="Thickness (mm)" series={[{ name: 'Turbulent', data: xs.map((x) => [x, (370 * x) / rex(x) ** 0.2]) }, { name: 'Laminar', data: xs.map((x) => [x, (5000 * x) / Math.sqrt(rex(x))]) }]} />
      </div>
    </Lab>
  )
}

/** 1-D finite-volume advection of a square pulse. */
export function Fvm() {
  const [n, setN] = useState(60)
  const [cfl, setCfl] = useState(0.8)
  const [scheme, setScheme] = useState<'upwind' | 'lw' | 'tvd'>('upwind')
  const init = (x: number) => (x > 0.12 && x < 0.32 ? 1 : 0)
  const { u, steps } = useMemo(() => {
    let u: number[] = Array.from({ length: n }, (_, i) => init((i + 0.5) / n))
    const steps = Math.round((0.5 * n) / cfl)
    for (let k = 0; k < steps; k++) {
      const at = (i: number) => u[(i + n) % n]
      const flux = (i: number) => { // face between i and i+1, unit speed
        const d = at(i + 1) - at(i)
        if (scheme === 'upwind') return at(i)
        const r = d === 0 ? 1 : (at(i) - at(i - 1)) / d
        const phi = scheme === 'lw' ? 1 : (r + Math.abs(r)) / (1 + Math.abs(r))
        return at(i) + 0.5 * (1 - cfl) * phi * d
      }
      const F = u.map((_, i) => flux(i))
      u = u.map((x, i) => Math.max(-1e6, Math.min(1e6, x - cfl * (F[i] - F[(i - 1 + n) % n]))))
    }
    return { u, steps }
  }, [n, cfl, scheme])
  const moved = (steps * cfl) / n
  const mass = u.reduce((a, b) => a + b, 0) / n
  const peak = Math.max(...u.map(Math.abs))
  const step: [number, number][] = u.flatMap((v, i) => [[i / n, v], [(i + 1) / n, v]])
  const fine = Array.from({ length: 401 }, (_, i) => i / 400)
  return (
    <Lab title="Solve a conservation law on a mesh" controls={<>
      <Slider label="Cells" value={n} set={setN} min={20} max={200} step={10} />
      <Slider label="CFL number" value={cfl} set={setCfl} min={0.2} max={1.2} step={0.05} />
      <div className="flex flex-wrap gap-2">{([['upwind', 'First-order upwind'], ['lw', 'Lax–Wendroff'], ['tvd', 'Limited (van Leer)']] as const).map(([k, l]) => <button key={k} className="btn" aria-pressed={scheme === k} onClick={() => setScheme(k)}>{l}</button>)}</div>
      <div className="grid grid-cols-2 gap-3"><Stat label="Time steps" value={steps} /><Stat label="Total in domain" value={Math.abs(mass) < 1e4 ? mass.toFixed(3) : 'lost to rounding'} /></div>
      {cfl > 1 && <p className="text-[14px] text-est">CFL above 1: information outruns the mesh and errors grow every step.</p>}
    </>} note="A square pulse carried half-way across the domain. Upwind smears it, Lax–Wendroff rings, and a limiter keeps the edges sharp without overshoot. The total barely changes, because every flux that leaves a cell enters its neighbour.">
      <Chart label="Numerical and exact solution" height={280} x={[0, 1]} y={peak > 3 ? [-3, 3] : [-0.4, 1.4]} xLabel="Position" yLabel="Value" series={[{ name: 'Computed', data: step }, { name: 'Exact', data: fine.map((x) => [x, init((((x - moved) % 1) + 1) % 1)]), dash: true }]} />
    </Lab>
  )
}

const RE_SCALE: [string, number][] = [['Bumblebee wing', 2e3], ['Model glider', 8e4], ['Light aircraft wing', 5e6], ['Airliner wing', 3e7]]
export function ReynoldsLab() {
  const [v, setV] = useState(140)
  const [c, setC] = useState(4.2)
  const [alt, setAlt] = useState(600)
  const s = isa(alt * FT_M)
  const re = reynolds(s.rho, v * KT_MS, c, s.mu)
  const X = (r: number) => 30 + ((Math.log10(r) - 3) / 5.3) * 580
  return (
    <Lab title="Where does this wing sit?" controls={<>
      <Slider label="True airspeed" value={v} set={setV} min={1} max={480} unit="kt" />
      <Slider label="Chord" value={c} set={setC} min={0.02} max={12} step={0.02} unit="m" />
      <Slider label="Altitude" value={alt} set={setAlt} min={0} max={40000} step={500} unit="ft" />
    </>} note="The scale is logarithmic. Laminar flow over a flat plate usually gives way to turbulence somewhere between 300,000 and 3 million, depending on roughness and disturbances.">
      <p className="mb-2 font-serif text-[30px]">Re = {re >= 1e6 ? (re / 1e6).toFixed(1) + ' million' : Math.round(re).toLocaleString('en-CA')}</p>
      <svg viewBox="0 0 640 130" className="w-full" role="img" aria-label="Reynolds number scale">
        <rect x={X(3e5)} y="52" width={X(3e6) - X(3e5)} height="16" fill="#cc7d2a" opacity=".45" /><text x={(X(3e5) + X(3e6)) / 2} y="44" textAnchor="middle" fontSize="13" fill="#e8b98a">transition</text>
        <line x1="30" x2="610" y1="60" y2="60" stroke="#5d7ba5" strokeWidth="2" />
        {[3, 4, 5, 6, 7, 8].map((e) => <g key={e}><line x1={X(10 ** e)} x2={X(10 ** e)} y1="54" y2="66" stroke="#5d7ba5" /><text x={X(10 ** e)} y="84" textAnchor="middle" fontSize="12" fill="#7f96b6">10{'⁰¹²³⁴⁵⁶⁷⁸'[e]}</text></g>)}
        {RE_SCALE.map(([n, r], i) => <g key={n}><circle cx={X(r)} cy="60" r="4.500" fill="#8ecbff" /><text x={X(r)} y={i % 2 ? 122 : 106} textAnchor="middle" fontSize="13" fill="#c5d5ea">{n}</text></g>)}
        <path d={`M${Math.max(30, Math.min(610, X(re)))} 48l-8-16h16Z`} fill="#e9f1fc" />
      </svg>
    </Lab>
  )
}
