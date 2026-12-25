import { useEffect, useRef } from 'react'
import { useSettings } from '@/lib/settings'

/** Falling snow on a canvas. Only mounted when Winter Mode is on; holds a still frame when motion is off. */
export function Snow({ density = 1 }: { density?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const { winter, motion } = useSettings()
  useEffect(() => {
    if (!winter) return
    const cv = ref.current!
    const g = cv.getContext('2d')!
    let w = 0, h = 0, raf = 0, last = 0
    type Flake = { x: number; y: number; z: number; p: number }
    let flakes: Flake[] = []
    const size = () => {
      const k = Math.min(devicePixelRatio, 1.5)
      w = cv.clientWidth; h = cv.clientHeight
      cv.width = w * k; cv.height = h * k
      g.setTransform(k, 0, 0, k, 0, 0)
      const n = Math.min(170, Math.round(((w * h) / 11000) * density))
      flakes = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, z: Math.random() ** 2, p: Math.random() * 7 }))
      draw(0)
    }
    const draw = (dt: number) => {
      g.clearRect(0, 0, w, h)
      for (const f of flakes) {
        f.p += dt * 0.6
        f.y += dt * (12 + 46 * f.z)
        f.x += dt * (6 + 14 * f.z + Math.sin(f.p) * 9)
        if (f.y > h + 5) { f.y = -5; f.x = Math.random() * w }
        if (f.x > w + 5) f.x = -5
        g.globalAlpha = 0.2 + 0.55 * f.z
        g.fillStyle = '#e4f2ff'
        g.beginPath(); g.arc(f.x, f.y, 0.7 + 1.9 * f.z, 0, 7); g.fill()
      }
    }
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop)
      if (t - last < 30) return
      draw(Math.min(0.06, (t - last) / 1000)); last = t
    }
    const ro = new ResizeObserver(size)
    ro.observe(cv)
    size()
    if (motion) raf = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [winter, motion, density])
  if (!winter) return null
  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />
}

const rnd = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x) }
const STARS = Array.from({ length: 150 }, (_, i) => ({ x: rnd(i) * 1600, y: rnd(i + 500) ** 1.5 * 640, r: 0.4 + rnd(i + 900) ** 4 * 1.5, tw: i % 9 === 0 }))

function ridge(seed: number, base: number, amp: number, step: number) {
  const pts: [number, number][] = []
  for (let x = 0; x <= 1600; x += step) {
    const big = Math.exp(-(((x - 800) / 330) ** 2))
    pts.push([x, base - amp * (0.25 + 0.75 * big) * (0.45 + 0.55 * rnd(seed + x)) - amp * 0.5 * big])
  }
  return pts
}
const FAR = ridge(3, 860, 210, 38)
const NEAR = ridge(11, 900, 120, 30)
const poly = (p: [number, number][]) => `M0 900L${p.map((q) => q.map((n) => n.toFixed(0)).join(' ')).join('L')}L1600 900Z`
/** Snow on the lit side of each peak. */
const caps = FAR.slice(1, -1).map((p, i) => {
  const a = FAR[i], b = FAR[i + 2]
  if (p[1] > a[1] || p[1] > b[1]) return ''
  const k = 0.62
  const l = [p[0] + (a[0] - p[0]) * k, p[1] + (a[1] - p[1]) * k]
  const r = [p[0] + (b[0] - p[0]) * 0.8, p[1] + (b[1] - p[1]) * 0.8]
  return `M${p}L${l}L${(l[0] * 2 + p[0]) / 3} ${l[1] + 7}L${p[0] - 3} ${l[1] - 8}L${p[0] + 5} ${r[1] + 9}L${r}Z`
}).join('')

/** The Northstar scene: one bright star over a night sky, with snowy mountains in Winter Mode. */
export function NightScene({ className = '', star = true }: { className?: string; star?: boolean }) {
  const { winter } = useSettings()
  return (
    <svg aria-hidden viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" className={'pointer-events-none absolute inset-0 h-full w-full ' + className}>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#050c1a" /><stop offset=".6" stopColor={winter ? '#0b2347' : '#081a35'} /><stop offset="1" stopColor={winter ? '#1b4374' : '#0a1d3a'} />
        </linearGradient>
        <radialGradient id="halo"><stop offset="0" stopColor="#bfe0ff" stopOpacity=".55" /><stop offset=".25" stopColor="#4aa8f0" stopOpacity=".18" /><stop offset="1" stopColor="#4aa8f0" stopOpacity="0" /></radialGradient>
        <radialGradient id="neb"><stop offset="0" stopColor="#3d59c4" stopOpacity=".28" /><stop offset="1" stopColor="#3d59c4" stopOpacity="0" /></radialGradient>
        <linearGradient id="rock" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#24456f" /><stop offset="1" stopColor="#0a1c38" /></linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#sky)" />
      <ellipse cx="360" cy="330" rx="520" ry="300" fill="url(#neb)" /><ellipse cx="1260" cy="240" rx="480" ry="280" fill="url(#neb)" />
      <g fill="#dcecff">{STARS.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} opacity={0.35 + s.r / 3} className={s.tw ? 'twinkle' : undefined} style={s.tw ? { animationDelay: `${(i % 7) * 0.7}s` } : undefined} />)}</g>
      {star && <g transform="translate(800 230)">
        <circle r="260" fill="url(#halo)" />
        <path d="M0-120C3-26 9-9 26-5 48-2 74 0 96 0 74 0 48 2 26 5 9 9 3 26 0 170-3 26-9 9-26 5-48 2-74 0-96 0-74 0-48-2-26-5-9-9-3-26 0-120Z" fill="#f4faff" />
      </g>}
      {winter && <><path d={poly(FAR)} fill="url(#rock)" /><path d={caps} fill="#cfe4fa" opacity=".82" /></>}
      <path d={poly(NEAR)} fill={winter ? '#071630' : '#060f20'} />
    </svg>
  )
}

/** Toronto skyline silhouette used at the foot of the sidebar. */
export function Skyline({ className = '' }: { className?: string }) {
  const { winter } = useSettings()
  const b = [[0, 26], [12, 40], [22, 30], [36, 52], [47, 44], [58, 62], [70, 50], [132, 58], [144, 74], [156, 60], [168, 80], [181, 54], [193, 66], [206, 42], [219, 50], [232, 30], [245, 36]]
  return (
    <svg aria-hidden viewBox="0 0 260 150" preserveAspectRatio="xMidYMax slice" className={'pointer-events-none w-full ' + className}>
      <g fill={winter ? '#12315a' : '#0c2140'}>
        {b.map(([x, h], i) => <rect key={i} x={x} y={150 - h} width={i % 3 ? 12 : 15} height={h} />)}
        <path d="M76 150c0-22 10-30 26-30s26 8 26 30Z" />
        <path d="M108 150l3-78h4l3 78Z" /><ellipse cx="113" cy="72" rx="9" ry="4.500" /><rect x="110.500" y="58" width="5" height="12" /><rect x="112.300" y="18" width="1.400" height="42" />
      </g>
      <g fill="#ffd9a0" opacity=".75">{b.flatMap(([x, h], i) => [0, 1, 2, 3].map((k) => rnd(i * 5 + k) > 0.45 && h > 12 + k * 11 ? <rect key={`${i}-${k}`} x={x + 3 + (k % 2) * 4} y={150 - h + 7 + k * 11} width="1.800" height="2.200" /> : null))}</g>
      <circle cx="113" cy="18" r="1.600" fill="#ff9d8f" className="twinkle" />
      {winter && [6, 30, 66, 128, 160, 200, 226, 250].map((x, i) => { const s = 0.7 + rnd(i + 40) * 0.7; return <path key={x} transform={`translate(${x} 150) scale(${s})`} d="M0-34l6 11h-3l6 10h-4l7 13h-24l7-13h-4l6-10h-3z" fill="#081c38" stroke="#bfdcf7" strokeWidth=".5" strokeOpacity=".5" /> })}
    </svg>
  )
}

export const Star = ({ size = 28 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden><path d="M32 0c1.600 18.500 5.500 25 8.500 27C44 30.500 50 32 64 32c-14 0-20 1.500-23.500 5C37.500 39 33.600 45.500 32 64c-1.600-18.500-5.500-25-8.500-27C20 33.500 14 32 0 32c14 0 20-1.500 23.500-5C26.500 25 30.400 18.500 32 0z" fill="#e8f5ff" style={{ filter: 'drop-shadow(0 0 5px #4aa8f0)' }} /></svg>
)
