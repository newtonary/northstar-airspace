/** Potential flow about a Joukowski airfoil: circle of radius R centred at c, mapped by z = ζ + 1/ζ, Kutta condition at ζ = 1. */
export type C = [number, number]
const mul = (a: C, b: C): C => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]
const div = (a: C, b: C): C => { const d = b[0] ** 2 + b[1] ** 2; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d] }

export interface Foil { cx: number; cy: number; R: number; beta: number }
export function foil(thickness: number, camber: number): Foil {
  const cx = -thickness, cy = camber
  const R = Math.hypot(1 - cx, cy)
  return { cx, cy, R, beta: Math.asin(cy / R) }
}
export const map = ([x, y]: C): C => { const i = div([1, 0], [x, y]); return [x + i[0], y + i[1]] }
export const circulation = (f: Foil, al: number) => 4 * Math.PI * f.R * Math.sin(al + f.beta)

/** Complex velocity u - iv in the ζ plane, unit free stream at angle al. */
export function wZeta(f: Foil, al: number, z: C): C {
  const d: C = [z[0] - f.cx, z[1] - f.cy]
  const d2 = mul(d, d)
  const a = div([Math.cos(al) * f.R ** 2, Math.sin(al) * f.R ** 2], d2)
  const g = div([0, circulation(f, al) / (2 * Math.PI)], d)
  return [Math.cos(al) - a[0] + g[0], -Math.sin(al) - a[1] + g[1]]
}
/** Speed in the physical plane. */
export function speed(f: Foil, al: number, z: C) {
  const w = wZeta(f, al, z)
  const inv = div([1, 0], mul(z, z))
  return Math.hypot(w[0], w[1]) / Math.max(1e-6, Math.hypot(1 - inv[0], -inv[1]))
}

export function surface(f: Foil, al: number, n = 160) {
  const pts = Array.from({ length: n + 1 }, (_, i) => {
    const t = -f.beta + (i / n) * 2 * Math.PI
    const z: C = [f.cx + f.R * Math.cos(t), f.cy + f.R * Math.sin(t)]
    const p = map(z)
    return { x: p[0], y: p[1], cp: i === 0 || i === n ? NaN : 1 - speed(f, al, z) ** 2, upper: i < n / 2 }
  })
  const xs = pts.map((p) => p.x), lo = Math.min(...xs), chord = Math.max(...xs) - lo
  return { pts, chord, lo, cl: (2 * circulation(f, al)) / chord }
}

/** Streamline from a point upstream, with elapsed travel time in the physical plane. */
export function streamline(f: Foil, al: number, y0: number, far = 4.4): { x: number; y: number; t: number }[] {
  // Release from a line across the free stream.
  let z: C = [-far * Math.cos(al) - y0 * Math.sin(al), -far * Math.sin(al) + y0 * Math.cos(al)]
  const out: { x: number; y: number; t: number }[] = []
  let t = 0
  const c = Math.cos(-al), s = Math.sin(-al)
  for (let i = 0; i < 900; i++) {
    const p = map(z)
    out.push({ x: p[0] * c - p[1] * s, y: p[0] * s + p[1] * c, t })
    if (out.at(-1)!.x > 4.6) break
    const h = 0.025
    const dir = (q: C): C => { const w = wZeta(f, al, q); const m = Math.hypot(w[0], w[1]) || 1; return [w[0] / m, -w[1] / m] }
    const k = dir(z), mid: C = [z[0] + (k[0] * h) / 2, z[1] + (k[1] * h) / 2], k2 = dir(mid)
    const nz: C = [z[0] + k2[0] * h, z[1] + k2[1] * h]
    const np = map(nz)
    t += Math.hypot(np[0] - p[0], np[1] - p[1]) / Math.max(0.02, speed(f, al, mid))
    z = nz
  }
  return out
}
