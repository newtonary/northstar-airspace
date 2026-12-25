import { useMemo, type ReactNode } from 'react'

/** Drawings for articles without a photograph. Each one shows the article's own idea, on a 600 by 400 canvas that crops from the centre. */
const Fan = () => {
  // Characteristics dμ/dx = μ/Λ: weights that all land at the same mass.
  const lines = useMemo(() => Array.from({ length: 34 }, (_, i) => { const y0 = 40 + i * 13; return 'M' + Array.from({ length: 31 }, (_, k) => `${k * 20} ${(420 - y0 * Math.exp((k * 20) / 900)).toFixed(1)}`).join('L') }), [])
  return <><defs><linearGradient id="cf" x1="0" x2="1"><stop offset="0" stopColor="#0b2142" /><stop offset=".55" stopColor="#1f62ab" /><stop offset="1" stopColor="#9fd4ff" /></linearGradient></defs>
    <rect width="600" height="400" fill="url(#cf)" />{lines.map((d, i) => <path key={i} d={d} fill="none" stroke={i === 11 ? '#ffb45e' : '#eaf5ff'} strokeWidth={i === 11 ? 4 : 1} strokeOpacity={i === 11 ? 1 : 0.42} />)}</>
}
const Cold = () => {
  // Successive temperature profiles between two cold skins.
  const p = [0.02, 0.05, 0.1, 0.18, 0.3, 0.46, 0.66, 0.9].map((t) => 'M' + Array.from({ length: 41 }, (_, i) => { const z = i / 40; let s = 0; for (let n = 1; n < 40; n += 2) s += (4 / (n * Math.PI)) * Math.sin(n * Math.PI * z) * Math.exp(-n * n * t * 2.2); return `${(110 + s * 380).toFixed(1)} ${(110 + z * 180).toFixed(1)}` }).join('L'))
  return <><rect width="600" height="400" fill="#0a1c38" /><defs><linearGradient id="cc" x2="0" y2="1"><stop stopColor="#8ecbff" /><stop offset=".5" stopColor="#1a4f8c" /><stop offset="1" stopColor="#8ecbff" /></linearGradient></defs>
    <rect y="110" width="600" height="180" fill="url(#cc)" opacity=".55" /><rect y="102" width="600" height="8" fill="#c9dcf3" /><rect y="290" width="600" height="8" fill="#c9dcf3" />
    {p.map((d, i) => <path key={i} d={d} fill="none" stroke="#ffb45e" strokeWidth="3" strokeOpacity={1 - i * 0.1} />)}</>
}
const Gear = () => <><rect width="600" height="400" fill="#0c1f3c" /><rect y="330" width="600" height="70" fill="#1a3358" />
  <g stroke="#071326" strokeWidth="2"><rect x="262" y="-10" width="76" height="170" rx="8" fill="#6f93c2" /><path d="M262 40L120 -20H160L262 20Z" fill="#48699a" /><rect x="276" y="150" width="48" height="110" fill="#dbe9fa" /><path d="M338 130L392 176L338 226" fill="none" stroke="#8fb1da" strokeWidth="13" strokeLinejoin="round" /><rect x="190" y="252" width="220" height="22" rx="8" fill="#8fb1da" />
    {[172, 428].map((x) => <g key={x}><rect x={x - 38} y="196" width="76" height="136" rx="26" fill="#22344f" /><rect x={x - 38} y="236" width="76" height="54" fill="#6f93c2" />{[-20, 0, 20].map((k) => <path key={k} d={`M${x + k} 200V232M${x + k} 294V328`} stroke="#3b5375" strokeWidth="3" />)}</g>)}</g></>
const Hyd = () => <><rect width="600" height="400" fill="#0a1a33" /><g transform="rotate(-24 300 200) translate(30 -30)"><path d="M270 -40C248 0 246 60 246 120V420H294V120C294 60 292 0 270 -40Z" fill="#1d3558" stroke="#6f93c2" /><path d="M246 130L-60 300V336L246 256ZM294 130L600 300V336L294 256Z" fill="#1d3558" stroke="#6f93c2" />
  <g fill="none" strokeWidth="6" strokeLinejoin="round"><path d="M260 -10V170L-30 318M260 170V430" stroke="#3fbf7f" /><path d="M270 -20V184L40 303M270 184L520 312M270 184V430" stroke="#4aa8f0" /><path d="M280 -10V170L570 318M280 170V430" stroke="#e8c14a" /></g></g></>
const Hoop = () => <><rect width="600" height="400" fill="#0c1f3c" /><circle cx="300" cy="200" r="150" fill="#1f62ab" opacity=".5" /><circle cx="300" cy="200" r="150" fill="none" stroke="#c9dcf3" strokeWidth="9" /><path d="M156 242H444" stroke="#8fb1da" strokeWidth="7" />
  {Array.from({ length: 24 }, (_, i) => { const t = (i * Math.PI) / 12, c = Math.cos(t), s = Math.sin(t), p = (r: number, o = 0) => `${(300 + c * r - s * o).toFixed(1)} ${(200 + s * r + c * o).toFixed(1)}`; return <path key={i} d={`M${p(104)}L${p(138)}M${p(128, 6)}L${p(139)}L${p(128, -6)}`} fill="none" stroke="#ffb45e" strokeWidth="3" /> })}</>
const Chain = () => { const pt = (i: number) => [62 + i * 43.3, i % 2 ? 225 : 175] as const
  return <><rect width="600" height="400" fill="#0b1c37" /><path d={'M' + Array.from({ length: 12 }, (_, i) => pt(i).join(' ')).join('L')} fill="none" stroke="#8fb1da" strokeWidth="6" />
    {Array.from({ length: 12 }, (_, i) => { const [x, y] = pt(i), s = i % 2 ? 1 : -1, h: [number, number][] = [[x - 13, y + 50 * s], [x + 13, y + 50 * s], ...(i === 0 ? [[x - 42, y + 22] as [number, number]] : i === 11 ? [[x + 42, y - 22] as [number, number]] : [])]; return <g key={i}>{h.map(([a, b]) => <g key={a}><path d={`M${x} ${y}L${a} ${b}`} stroke="#55759f" strokeWidth="3" /><circle cx={a} cy={b} r="9" fill="#dcecff" /></g>)}<circle cx={x} cy={y} r="17" fill="#cc7d2a" /></g> })}</> }
const Trail = () => <><defs><linearGradient id="ct" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#06142c" /><stop offset="1" stopColor="#2c71b4" /></linearGradient><linearGradient id="cw" x1="0" y1="0" x2="1" y2="0"><stop stopColor="#fff" stopOpacity=".1" /><stop offset="1" stopColor="#fff" stopOpacity=".95" /></linearGradient></defs><rect width="600" height="400" fill="url(#ct)" />
  <g transform="rotate(-18 300 200)"><path d="M-80 150L424 189V194L-80 192ZM-80 250L424 211V206L-80 208Z" fill="url(#cw)" /><path d="M500 200C492 193 470 193 440 194L392 130H376L404 194L356 195L340 176H330L338 200L330 224H340L356 205L404 206L376 270H392L440 206C470 207 492 207 500 200Z" fill="#eef6ff" /></g></>

const ART: Record<string, () => ReactNode> = { 'fuel-burn-pde': Fan, 'cold-fuel-heat-equation': Cold, 'landing-gear': Gear, 'hydraulics-and-flight-controls': Hyd, 'pressurised-fuselage': Hoop, 'jet-fuel-chemistry': Chain, contrails: Trail }
export const hasCover = (slug: string) => slug in ART
export function Cover({ slug, className = '' }: { slug: string; className?: string }) {
  const A = ART[slug]
  return A ? <svg viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice" aria-hidden className={'block w-full ' + className}><A /></svg> : null
}
