import { useCallback, useEffect, useRef, useState } from 'react'
import { Pause, Play, RotateCcw } from 'lucide-react'
import { Page, Panel, Slider, Stat, To } from '@/components/ui'
import { Chart } from '@/components/Chart'
import { clamp, D2R, FT_M, KT_MS, norm360 } from '@/lib/geo'
import { casToTas, tasToCas } from '@/lib/aero'
import { deg3, dur, int, signed } from '@/lib/format'
import { landingMass, typicalMass } from '@/lib/fuel'
import { forces, step, trim, type Controls, type SimState } from '@/lib/sim'
import { byId, TypeSelect } from '@/widgets/Lab'
import { Plane3D } from '@/widgets/Plane3D'

interface Preset { id: string; label: string; text: string; cas: number; alt: number; gam: number; flaps: number; gear: boolean; bank: number; kick?: number; land?: boolean }
const PRESETS: Preset[] = [
  { id: 'cruise', label: 'Level flight', text: 'Trimmed at 10,000 ft. Change one control at a time and watch what follows.', cas: 250, alt: 10000, gam: 0, flaps: 0, gear: false, bank: 0 },
  { id: 'phugoid', label: 'Phugoid', text: 'The same trim, disturbed by 25 kt of extra speed. Leave the controls alone: the aircraft trades height for speed about once a minute.', cas: 250, alt: 10000, gam: 0, flaps: 0, gear: false, bank: 0, kick: 25 },
  { id: 'turn', label: 'Coordinated turn', text: 'Trimmed at 25° of bank. The nose is a little higher than in level flight, because lift must also turn the aircraft.', cas: 220, alt: 6000, gam: 0, flaps: 0, gear: false, bank: 25 },
  { id: 'approach', label: '3° approach', text: 'Full flap, gear down, 1,800 ft and descending at 3°. Try to touch down below 600 ft/min.', cas: 140, alt: 1800, gam: -3, flaps: 1, gear: true, bank: 0, land: true },
]
type Hist = { t: number; h: number; v: number; vs: number }[]

export default function Simulator() {
  const [a, setA] = useState(byId('a320'))
  const [pre, setPre] = useState(PRESETS[0])
  const [c, setC] = useState<Controls>({ throttle: 0.4, alpha: 2, bank: 0, flaps: 0, gear: false, brakes: false, ws: 0, wd: 290 })
  const [s, setS] = useState<SimState | null>(null)
  const [hold, setHold] = useState(false)
  const [run, setRun] = useState(false)
  const [rate, setRate] = useState(4)
  const [end, setEnd] = useState('')
  const hist = useRef<Hist>([]), path = useRef<[number, number][]>([])
  const ref = useRef({ s: null as SimState | null, c, a, hold, rate, vsT: 0, chi0: 0 })
  ref.current.c = c; ref.current.a = a; ref.current.hold = hold; ref.current.rate = rate

  const start = useCallback((p: Preset, ac = a) => {
    const prop = !!ac.engines.powerKW, cas = prop ? Math.min(p.cas * 0.84, 210) : p.cas
    const m = p.land ? landingMass(ac) : typicalMass(ac)
    const wide = ac.category === 'Wide-body jet' && !p.land ? 1.08 : 1
    const t = trim(ac, m, casToTas(cas * wide, p.alt), p.alt, p.gam, { flaps: p.flaps, gear: p.gear, brakes: false }, p.bank)
    const st = { ...t.s, chi: 227 * D2R, V: t.s.V + (p.kick ?? 0) * KT_MS }
    ref.current.s = st; ref.current.vsT = st.V * Math.sin(st.gam)
    hist.current = []; path.current = [[0, 0]]
    setS(st); setPre(p); setEnd(''); setRun(false)
    setC((o) => ({ ...o, throttle: t.throttle, alpha: +t.alpha.toFixed(2), bank: p.bank, flaps: p.flaps, gear: p.gear, brakes: false }))
  }, [a])
  useEffect(() => { start(PRESETS[0]) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!run) return
    let raf = 0, last = performance.now(), n = 0, prev = 0
    const loop = (now: number) => {
      const r = ref.current
      let left = Math.min(0.1, (now - last) / 1000) * r.rate; last = now
      let st = r.s!, ctl = r.c
      while (left > 0) {
        const dt = Math.min(0.05, left); left -= dt
        if (r.hold) { // hold the vertical speed captured when the assist was switched on
          const vs = st.V * Math.sin(st.gam)
          ctl = { ...ctl, alpha: clamp(ctl.alpha + ((r.vsT - vs) * 0.12 - prev * 0.9) * dt, -4, 14) }
        }
        const nx = step(r.a, st, ctl, dt)
        prev = (nx.V * Math.sin(nx.gam) - st.V * Math.sin(st.gam)) / dt
        st = nx
        if (st.h <= 0) break
      }
      r.s = st
      if (r.hold) setC((o) => ({ ...o, alpha: ctl.alpha }))
      const h = hist.current
      if (!h.length || st.t - h.at(-1)!.t >= 0.5) { h.push({ t: st.t, h: st.h / FT_M, v: tasToCas(st.V / KT_MS, st.h / FT_M), vs: (st.V * Math.sin(st.gam) / FT_M) * 60 }); if (h.length > 1200) h.shift(); path.current.push([st.x, st.y]); if (path.current.length > 1200) path.current.shift() }
      if (st.h <= 0) {
        const vs = -(st.V * Math.sin(st.gam) / FT_M) * 60
        setEnd(`On the ground at ${Math.round(vs)} ft/min and ${Math.round(tasToCas(st.V / KT_MS, 0))} kt. ${vs < 240 ? 'A smooth landing.' : vs < 600 ? 'Firm, but within the 600 ft/min that landing gear must absorb.' : 'Above the 600 ft/min design sink rate. In service this would mean an inspection, or worse.'}`)
        setS(st); setRun(false); return
      }
      if (++n % 2 === 0) setS(st)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [run])

  if (!s) return null
  const f = forces(a, s, c), ft = s.h / FT_M, cas = tasToCas(s.V / KT_MS, ft), vs = (s.V * Math.sin(s.gam) / FT_M) * 60, pitch = (s.gam + s.alpha) / D2R, bank = s.phi / D2R
  const stall = s.V < f.stall * Math.sqrt(Math.max(1, 1 / Math.cos(s.phi))) || f.cl < 0.98 * (0.25 + 0.75 * c.flaps + 5 * s.alpha)
  const wn = -c.ws * Math.cos(c.wd * D2R), we = -c.ws * Math.sin(c.wd * D2R), gx = (s.V / KT_MS) * Math.sin(s.chi) + we, gy = (s.V / KT_MS) * Math.cos(s.chi) + wn
  const H = hist.current, P = path.current
  const set = (p: Partial<Controls>) => setC((o) => ({ ...o, ...p }))
  const key = (e: React.KeyboardEvent) => {
    const k = e.key
    if ((e.target as HTMLElement).tagName === 'INPUT' || (e.target as HTMLElement).tagName === 'SELECT') return
    if (k === 'ArrowLeft') set({ bank: clamp(c.bank - 2, -45, 45) }); else if (k === 'ArrowRight') set({ bank: clamp(c.bank + 2, -45, 45) })
    else if (k === 'ArrowDown') set({ alpha: clamp(c.alpha + 0.2, -4, 18) }); else if (k === 'ArrowUp') set({ alpha: clamp(c.alpha - 0.2, -4, 18) })
    else if (k === ' ' && (e.target as HTMLElement).tagName !== 'BUTTON') setRun(!run); else return
    e.preventDefault()
  }
  const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), span = Math.max(4000, Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * 1.25, cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2
  const Q = (p: [number, number]) => `${(150 + ((p[0] - cx) / span) * 300).toFixed(1)} ${(110 - ((p[1] - cy) / span) * 300).toFixed(1)}`
  return (
    <Page wide title="Flight Dynamics Simulator" deck="A point-mass flight model you can fly. It integrates the equations of motion for the aircraft you choose, many times a second.">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {PRESETS.map((p) => <button key={p.id} className="btn" aria-pressed={pre.id === p.id} onClick={() => start(p)}>{p.label}</button>)}
        <span className="mx-1 h-6 w-px bg-line" />
        <button className="btn !bg-accent/40" onClick={() => { if (end) start(pre); setRun(!run) }}>{run ? <Pause size={16} /> : <Play size={16} />}{run ? 'Pause' : 'Run'}</button>
        <button className="btn" onClick={() => start(pre)}><RotateCcw size={16} />Reset</button>
        <button className="btn" onClick={() => setRate(rate === 1 ? 4 : rate === 4 ? 12 : 1)}>{rate}× speed</button>
      </div>
      <p className="mb-4 text-mute">{end ? <b className="font-medium text-ink">{end}</b> : pre.text}</p>
      <div className="grid gap-5 xl:grid-cols-[1fr_330px]" tabIndex={0} onKeyDown={key} aria-label="Simulator. Arrow keys control pitch and bank, space runs or pauses.">
        <div className="space-y-5">
          <div className="grid gap-5 md:grid-cols-2">
            <div className="panel overflow-hidden p-0"><Pfd pitch={pitch} bank={bank} cas={cas} alt={ft} vs={vs} hdg={norm360(s.chi / D2R)} stall={stall} /></div>
            <div className="panel grid place-items-center p-3"><Plane3D size={430} roll={bank} pitch={pitch} yaw={0} ail={(c.bank - bank) * 1.2} elev={c.alpha - s.alpha / D2R} />
              <div className="flex w-full justify-around border-t border-line pt-3 text-center"><Stat label="Pitch" value={pitch.toFixed(1)} unit="°" /><Stat label="Path" value={(s.gam / D2R).toFixed(1)} unit="°" /><Stat label="Angle of attack" value={(s.alpha / D2R).toFixed(1)} unit="°" /><Stat label="Bank" value={bank.toFixed(0)} unit="°" /></div></div>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            <Panel title="Altitude"><Chart empty="Press Run to start." label="Altitude history" height={170} series={[{ name: 'Altitude', data: H.map((p) => [p.t, p.h]) }]} yFmt={(v) => int(v)} xFmt={(v) => dur(v)} /></Panel>
            <Panel title="Airspeed" aside="calibrated, kt"><Chart empty="Press Run to start." label="Airspeed history" height={170} series={[{ name: 'Airspeed', data: H.map((p) => [p.t, p.v]) }]} yFmt={(v) => v.toFixed(0)} xFmt={(v) => dur(v)} /></Panel>
            <Panel title="Ground track" aside={`${(span / 1852).toFixed(0)} nm across`}><svg viewBox="0 0 300 220" className="h-[170px] w-full" role="img" aria-label="Ground track, north up"><path d={'M' + P.map(Q).join('L')} fill="none" stroke="#3a93dc" strokeWidth="2" /><g transform={`translate(${Q(P.at(-1)!)}) rotate(${norm360(Math.atan2(gx, gy) / D2R)})`}><path d="M0-9L6 8L0 4L-6 8Z" fill="#fff" /></g></svg></Panel>
          </div>
          <Panel title="Forces and state">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
              <Stat label="Lift" value={(f.L / 1000).toFixed(0)} unit="kN" /><Stat label="Weight" value={((s.m * 9.80665) / 1000).toFixed(0)} unit="kN" /><Stat label="Thrust" value={(f.T / 1000).toFixed(0)} unit="kN" /><Stat label="Drag" value={(f.D / 1000).toFixed(0)} unit="kN" /><Stat label="Load factor" value={f.n.toFixed(2)} unit="g" /><Stat label="L/D" value={(f.L / f.D).toFixed(1)} />
              <Stat label="Lift coefficient" value={f.cl.toFixed(2)} /><Stat label="True airspeed" value={int(s.V / KT_MS)} unit="kt" /><Stat label="Ground speed" value={int(Math.hypot(gx, gy))} unit="kt" /><Stat label="Mach" value={f.mach.toFixed(2)} /><Stat label="Stall speed" value={int(f.stall / KT_MS * Math.sqrt(Math.max(1, 1 / Math.cos(s.phi))))} unit="kt TAS" /><Stat label="Fuel flow" value={int(f.ff * 3600)} unit="kg/h" />
            </div>
          </Panel>
        </div>
        <Panel title="Controls">
          <div className="space-y-3">
            <TypeSelect value={a} set={(x) => { setA(x); start(pre, x) }} />
            <Slider label="Thrust lever" value={Math.round(c.throttle * 100)} set={(v) => set({ throttle: v / 100 })} min={0} max={100} unit="%" />
            <Slider label="Elevator (angle of attack)" value={+c.alpha.toFixed(1)} set={(v) => { setHold(false); set({ alpha: v }) }} min={-4} max={18} step={0.1} unit="°" />
            <Slider label="Bank command" value={c.bank} set={(v) => set({ bank: v })} min={-45} max={45} fmt={(v) => (v ? `${Math.abs(v)}° ${v > 0 ? 'right' : 'left'}` : 'level')} />
            <Slider label="Flaps" value={c.flaps} set={(v) => set({ flaps: v })} min={0} max={1} step={0.25} fmt={(v) => ['Up', '1/4', '1/2', '3/4', 'Full'][v * 4]} />
            <div className="flex flex-wrap gap-2"><button className="btn" aria-pressed={c.gear} onClick={() => set({ gear: !c.gear })}>Landing gear</button><button className="btn" aria-pressed={c.brakes} onClick={() => set({ brakes: !c.brakes })}>Speedbrakes</button>
              <button className="btn" aria-pressed={hold} onClick={() => { ref.current.vsT = Math.abs(vs) < 150 ? 0 : s.V * Math.sin(s.gam); setHold(!hold) }}>Hold vertical speed</button></div>
            <Slider label="Wind speed" value={c.ws} set={(v) => set({ ws: v })} min={0} max={80} step={5} unit="kt" />
            <Slider label="Wind from" value={c.wd} set={(v) => set({ wd: v })} min={0} max={359} unit="°" />
            <p className="text-[14px] text-mute">Click the instruments, then use the arrow keys for pitch and bank. The down arrow raises the nose.</p>
          </div>
        </Panel>
      </div>
      <Panel title="What is being solved" className="mt-5">
        <div className="grid gap-x-10 gap-y-3 text-[15px] text-mute md:grid-cols-2">
          <p>m V̇ = T − D − W sin γ<br />m V γ̇ = L cos φ − W cos γ<br />m V cos γ χ̇ = L sin φ<br />Fourth-order Runge–Kutta, step 0.05 s or less.</p>
          <p>Included: the aircraft’s drag polar, stall, thrust lapse with height and Mach number, engine spool-up, fuel burn and steady wind. Left out: pitch inertia, sideslip, ground effect, gusts and structural limits. See <To to="/hub/mechanics-of-flight">Mechanics of Flight</To>. This is a teaching model, not a training device.</p>
        </div>
      </Panel>
    </Page>
  )
}

function Pfd({ pitch, bank, cas, alt, vs, hdg, stall }: { pitch: number; bank: number; cas: number; alt: number; vs: number; hdg: number; stall: boolean }) {
  const k = 5.2
  const tape = (v: number, step: number, px: number) => Array.from({ length: 13 }, (_, i) => (Math.round(v / step) + i - 6) * step).filter((x) => x >= 0).map((x) => ({ x, y: 150 - ((x - v) / step) * px }))
  return (
    <svg viewBox="0 0 420 330" className="block w-full" role="img" aria-label={`Airspeed ${Math.round(cas)} knots, altitude ${Math.round(alt)} feet, pitch ${pitch.toFixed(0)}, bank ${bank.toFixed(0)}`}>
      <defs><clipPath id="adi"><rect x="82" y="20" width="246" height="260" rx="10" /></clipPath><clipPath id="tp"><rect y="20" width="420" height="260" /></clipPath></defs>
      <rect width="420" height="330" fill="#050c1a" />
      <g clipPath="url(#adi)"><g transform={`rotate(${-bank} 205 150) translate(0 ${pitch * k})`}>
        <rect x="-200" y="-550" width="810" height="700" fill="#1f5c9e" /><rect x="-200" y="150" width="810" height="700" fill="#5b4433" /><line x1="-200" x2="610" y1="150" y2="150" stroke="#fff" strokeWidth="2" />
        {[-20, -15, -10, -5, 5, 10, 15, 20].map((d) => <g key={d}><line x1={205 - (d % 10 ? 18 : 36)} x2={205 + (d % 10 ? 18 : 36)} y1={150 - d * k} y2={150 - d * k} stroke="#fff" strokeWidth="1.500" />{d % 10 === 0 && <text x="248" y={154 - d * k} fontSize="12" fill="#fff">{Math.abs(d)}</text>}</g>)}
      </g></g>
      <path d="M130 150h46l10 12M280 150h-46l-10 12" stroke="#ffd15c" strokeWidth="4" fill="none" strokeLinecap="round" /><circle cx="205" cy="150" r="3" fill="#ffd15c" />
      {[-45, -30, -20, -10, 0, 10, 20, 30, 45].map((b) => <line key={b} x1="205" x2="205" y1="34" y2={b % 30 ? 42 : 46} transform={`rotate(${b} 205 150)`} stroke="#fff" strokeWidth="1.500" />)}
      <path d="M205 47l-6 10h12Z" fill="#ffd15c" transform={`rotate(${-bank} 205 150)`} />
      <g clipPath="url(#tp)" fontSize="13" fill="#c5d5ea">
        <rect x="10" y="20" width="62" height="260" fill="#0f2442" />{tape(cas, 10, 26).map((t) => <g key={t.x}><line x1="64" x2="72" y1={t.y} y2={t.y} stroke="#7f96b6" />{(t.x / 10) % 2 === 0 && <text x="58" y={t.y + 4} textAnchor="end">{t.x}</text>}</g>)}
        <rect x="338" y="20" width="72" height="260" fill="#0f2442" />{tape(alt, 100, 26).map((t) => <g key={t.x}><line x1="338" x2="345" y1={t.y} y2={t.y} stroke="#7f96b6" />{(t.x / 100) % 2 === 0 && <text x="352" y={t.y + 4}>{t.x}</text>}</g>)}
      </g>
      <g fontSize="17" fontWeight="600" fill="#fff"><path d="M8 137h56l9 13-9 13H8Z" fill="#050c1a" stroke="#8ecbff" /><text x="58" y="156" textAnchor="end">{Math.round(cas)}</text><path d="M412 137h-66l-9 13 9 13h66Z" fill="#050c1a" stroke="#8ecbff" /><text x="406" y="156" textAnchor="end">{Math.round(alt / 10) * 10}</text></g>
      <g fontSize="14" fill="#c5d5ea"><text x="41" y="305" textAnchor="middle">kt CAS</text><text x="374" y="305" textAnchor="middle">{signed(Math.round(vs / 10) * 10)} fpm</text><text x="205" y="307" textAnchor="middle" fontSize="17" fill="#fff">{deg3(hdg)}</text></g>
      {stall && <g><rect x="162" y="86" width="86" height="28" rx="6" fill="#c0392b" /><text x="205" y="106" textAnchor="middle" fontSize="17" fontWeight="700" fill="#fff">STALL</text></g>}
    </svg>
  )
}
