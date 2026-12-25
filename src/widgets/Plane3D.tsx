import { useMemo } from 'react'
import { D2R } from '@/lib/geo'

type V = [number, number, number]
/** Body axes: x forward, y right, z down. Faces are flat polygons, shaded and painted back to front. */
function faces(): { p: V[]; c: [number, number, number]; tag?: string }[] {
  const out: { p: V[]; c: [number, number, number]; tag?: string }[] = []
  const st = [[1.0, 0.012, 0.03], [0.94, 0.05, 0.015], [0.84, 0.085, 0], [0.7, 0.1, 0], [-0.35, 0.1, 0], [-0.7, 0.065, -0.03], [-1.0, 0.018, -0.065]]
  const N = 10
  const ring = ([x, r, z]: number[]) => Array.from({ length: N }, (_, i) => { const t = (i / N) * 2 * Math.PI; return [x, r * Math.sin(t), z - r * Math.cos(t)] as V })
  for (let s = 0; s < st.length - 1; s++) { const a = ring(st[s]), b = ring(st[s + 1]); for (let i = 0; i < N; i++) out.push({ p: [a[i], a[(i + 1) % N], b[(i + 1) % N], b[i]], c: [206, 224, 246] }) }
  for (const s of [1, -1]) {
    const y = (v: number) => v * s
    out.push({ p: [[0.24, y(0.08), 0.06], [-0.13, y(0.55), 0.02], [-0.33, y(0.98), -0.02], [-0.42, y(0.98), -0.02], [-0.3, y(0.55), 0.025], [-0.24, y(0.08), 0.07]], c: [126, 166, 214] })
    out.push({ p: [[-0.33, y(0.62), 0.02], [-0.4, y(0.93), -0.015], [-0.46, y(0.93), -0.015], [-0.4, y(0.62), 0.02]], c: [255, 190, 110], tag: s > 0 ? 'ailR' : 'ailL' })
    out.push({ p: [[-0.78, y(0.03), -0.06], [-0.95, y(0.36), -0.09], [-1.0, y(0.36), -0.09], [-0.94, y(0.03), -0.06]], c: [126, 166, 214] })
    out.push({ p: [[-0.95, y(0.05), -0.06], [-1.0, y(0.35), -0.09], [-1.06, y(0.35), -0.09], [-1.04, y(0.05), -0.06]], c: [255, 190, 110], tag: 'elev' })
    const e = (x: number, r: number) => Array.from({ length: 8 }, (_, i) => { const t = (i / 8) * 2 * Math.PI; return [x, y(0.33) + r * Math.sin(t), 0.12 - r * Math.cos(t)] as V })
    const a = e(0.2, 0.062), b = e(-0.08, 0.045)
    for (let i = 0; i < 8; i++) out.push({ p: [a[i], a[(i + 1) % 8], b[(i + 1) % 8], b[i]], c: [168, 196, 230] })
    out.push({ p: a, c: [44, 74, 116] })
  }
  out.push({ p: [[-0.7, 0, -0.08], [-0.92, 0, -0.42], [-1.02, 0, -0.42], [-0.96, 0, -0.08]], c: [90, 140, 200] })
  out.push({ p: [[-0.96, 0, -0.1], [-1.02, 0, -0.41], [-1.08, 0, -0.41], [-1.05, 0, -0.1]], c: [255, 190, 110], tag: 'rud' })
  return out
}
const FACES = faces()

export function rotate([x, y, z]: V, roll: number, pitch: number, yaw: number): V {
  const cr = Math.cos(roll * D2R), sr = Math.sin(roll * D2R), cp = Math.cos(pitch * D2R), sp = Math.sin(pitch * D2R), cy = Math.cos(yaw * D2R), sy = Math.sin(yaw * D2R)
  const y1 = y * cr - z * sr, z1 = y * sr + z * cr
  const x2 = x * cp + z1 * sp, z2 = -x * sp + z1 * cp
  return [x2 * cy - y1 * sy, x2 * sy + y1 * cy, z2]
}

/** Flat-shaded aircraft in SVG. Camera sits behind and above, off the left shoulder by `az` degrees. */
export function Plane3D({ roll = 0, pitch = 0, yaw = 0, ail = 0, elev = 0, rud = 0, az = 28, el = 20, axes, size = 320, highlight = false }: { roll?: number; pitch?: number; yaw?: number; ail?: number; elev?: number; rud?: number; az?: number; el?: number; axes?: boolean; size?: number; highlight?: boolean }) {
  const view = useMemo(() => {
    const ca = Math.cos(az * D2R), sa = Math.sin(az * D2R), ce = Math.cos(el * D2R), se = Math.sin(el * D2R)
    return (v: V): V => { // to screen right, screen down, depth (away)
      const f = v[0] * ca - v[1] * sa, r = v[0] * sa + v[1] * ca
      return [r, v[2] * ce - f * se, f * ce + v[2] * se]
    }
  }, [az, el])
  const hinge = (p: V[], tag?: string): V[] => {
    if (!tag) return p
    const d = (tag === 'ailR' ? -ail : tag === 'ailL' ? ail : tag === 'elev' ? -elev : rud) * D2R
    const n = p.length
    return p.map((q, i) => i < n / 2 ? q : tag === 'rud' ? [q[0], q[1] - Math.sin(d) * 0.1, q[2]] : [q[0], q[1], q[2] + Math.sin(d) * 0.1])
  }
  const S = 128
  const draw = FACES.map((f) => {
    const w = hinge(f.p, f.tag).map((v) => rotate(v, roll, pitch, yaw)), s = w.map(view)
    const a = w[0], b = w[1], c = w[2]
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    const L = Math.hypot(...n) || 1
    const k = 0.62 + 0.38 * Math.abs((n[2] * 0.85 + n[1] * 0.35 - n[0] * 0.2) / L)
    return { s, z: s.reduce((m, q) => m + q[2], 0) / s.length, col: highlight && f.tag ? '#ffbe6e' : f.tag ? '#7fa6d6' : `rgb(${f.c.map((x) => Math.round(x * k)).join()})` }
  }).sort((p, q) => q.z - p.z)
  const ax: [V, string, string][] = [[[1.45, 0, 0], '#7cc8ff', 'Longitudinal (roll)'], [[0, 1.3, 0], '#cc7d2a', 'Lateral (pitch)'], [[0, 0, -0.95], '#b566d2', 'Vertical (yaw)']]
  const P = (v: V) => { const s = view(v); return [160 + s[0] * S, 130 + s[1] * S] }
  const o = P([0, 0, 0])
  return (
    <svg viewBox="0 0 320 250" className="w-full" style={{ maxWidth: size }} role="img" aria-label={`Aircraft at roll ${Math.round(roll)}, pitch ${Math.round(pitch)}, yaw ${Math.round(yaw)} degrees`}>
      {axes && ax.map(([v, c, l]) => { const r = rotate(v, roll, pitch, yaw), e = P(r), b = P([-r[0], -r[1], -r[2]]); return <g key={l}><line x1={b[0]} y1={b[1]} x2={e[0]} y2={e[1]} stroke={c} strokeWidth="1.500" strokeDasharray="5 4" /></g> })}
      {draw.map((f, i) => <polygon key={i} points={f.s.map((q) => `${(160 + q[0] * S).toFixed(1)},${(130 + q[1] * S).toFixed(1)}`).join(' ')} fill={f.col} stroke={f.col} strokeWidth=".6" strokeLinejoin="round" />)}
      {axes && ax.map(([v, c, l]) => { const e = P(rotate(v, roll, pitch, yaw)); return <g key={l}><circle cx={e[0]} cy={e[1]} r="4" fill={c} /><text x={Math.max(4, Math.min(316, e[0]))} y={e[1] - 9} textAnchor={e[0] > 230 ? 'end' : e[0] < 90 ? 'start' : 'middle'} fontSize="12.500" fill="#e9f1fc">{l}</text></g> })}
      {axes && <circle cx={o[0]} cy={o[1]} r="4" fill="#fff" />}
    </svg>
  )
}
