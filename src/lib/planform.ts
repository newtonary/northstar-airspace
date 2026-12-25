/**
 * Aircraft symbols drawn from proportions rather than traced: each type below is a handful of real dimensions in metres
 * (length, span, body width, chords, sweep, engine positions), and one routine turns them into a top view for the 2D map
 * and a small solid for the 3D map. Changing a number changes the symbol everywhere.
 */
export type Pt2 = [number, number]
export interface Part { k: 'body' | 'wing' | 'tail' | 'engine' | 'fin' | 'disc' | 'line'; p: Pt2[]; z?: number }
interface Spec {
  /** Length, span, body width. */
  L: number; S: number; W: number
  /** Root and tip chord, leading-edge sweep in degrees, and where the wing starts as a share of the length from the nose. */
  c: [number, number]; sw: number; at: number
  /** Share of the semispan at which the trailing edge kinks, for airliner wings. */
  kink?: number
  /** Wing engines: position along the semispan, diameter, length. */
  e?: [number, number, number][]
  /** Propellers on the wing engines, disc radius in metres. */
  prop?: number
  /** Engines on the rear body: how many, diameter, length. */
  rear?: [2 | 3, number, number]
  nose?: number
  tail?: 't' | 'v' | 'twin' | 'none' | 'boom'
  ts?: number
  tip?: 'rake' | 'fence' | 'scimitar'
  hump?: boolean
  single?: number
  radar?: number
  canard?: number
  high?: boolean
}
const SPECS = {
  a220: { L: 38.7, S: 35.1, W: 3.7, c: [6.6, 1.3], sw: 28, at: 0.36, e: [[0.33, 2.3, 3.6]], ts: 12.2, tip: 'scimitar' },
  ejet: { L: 36, S: 28.7, W: 3, c: [6, 1.5], sw: 27, at: 0.38, e: [[0.33, 1.7, 3.2]], ts: 12, nose: 1.25 },
  crj: { L: 36, S: 23.5, W: 2.7, c: [5.4, 1.4], sw: 29, at: 0.43, rear: [2, 1.5, 3.8], tail: 't', ts: 8.5, nose: 1.3 },
  erj: { L: 29.9, S: 20, W: 2.3, c: [4.4, 1.3], sw: 24, at: 0.45, rear: [2, 1.4, 3.6], tail: 't', ts: 7.6, nose: 1.5 },
  a320: { L: 37.6, S: 35, W: 4, c: [7, 1.5], sw: 28, at: 0.34, kink: 0.36, e: [[0.33, 2.3, 4.2]], ts: 12.5, tip: 'fence' },
  a321: { L: 44.5, S: 35, W: 4, c: [7, 1.5], sw: 28, at: 0.36, kink: 0.36, e: [[0.33, 2.3, 4.2]], ts: 12.5, tip: 'fence' },
  b737: { L: 39.5, S: 35.8, W: 3.8, c: [7.9, 1.3], sw: 29, at: 0.35, kink: 0.3, e: [[0.29, 2.6, 4]], ts: 14.3, nose: 0.85, tip: 'scimitar' },
  b757: { L: 47.3, S: 38, W: 3.8, c: [8.2, 1.7], sw: 29, at: 0.35, kink: 0.36, e: [[0.35, 2.7, 5.6]], ts: 15.2, nose: 0.75 },
  b767: { L: 54.9, S: 47.6, W: 5, c: [10.8, 2.2], sw: 35, at: 0.32, kink: 0.34, e: [[0.33, 3.2, 5.6]], ts: 18.6 },
  a330: { L: 63.7, S: 60.3, W: 5.6, c: [11.5, 2.4], sw: 33, at: 0.34, kink: 0.33, e: [[0.32, 3.5, 6]], ts: 19.4, tip: 'fence' },
  a350: { L: 66.8, S: 64.8, W: 6, c: [13, 1.9], sw: 35, at: 0.32, kink: 0.34, e: [[0.33, 3.9, 6]], ts: 19, tip: 'scimitar' },
  b787: { L: 62.8, S: 60.1, W: 5.8, c: [12.2, 1.8], sw: 36, at: 0.32, kink: 0.34, e: [[0.33, 3.7, 5.6]], ts: 19.8, tip: 'rake' },
  b777: { L: 73.9, S: 64.8, W: 6.2, c: [14.4, 2.1], sw: 34, at: 0.34, kink: 0.33, e: [[0.31, 4.3, 6.8]], ts: 21.5, tip: 'rake' },
  a340: { L: 75, S: 63.4, W: 5.6, c: [12, 2.4], sw: 33, at: 0.36, kink: 0.33, e: [[0.31, 2.8, 5.2], [0.62, 2.8, 5.2]], ts: 21, tip: 'fence' },
  b747: { L: 74, S: 66, W: 6.5, c: [15, 3], sw: 41, at: 0.25, kink: 0.36, e: [[0.36, 3, 6], [0.66, 3, 6]], ts: 22.2, hump: true, tip: 'rake' },
  a380: { L: 72.7, S: 79.8, W: 7.6, c: [18, 3], sw: 37, at: 0.27, kink: 0.36, e: [[0.35, 3.5, 6], [0.66, 3.5, 6]], ts: 30, nose: 1.1, tip: 'fence' },
  md11: { L: 61, S: 51.8, W: 6, c: [11.5, 2.7], sw: 37, at: 0.36, kink: 0.34, e: [[0.32, 3, 5.6]], rear: [3, 3, 9], ts: 18, tip: 'fence' },
  md80: { L: 42, S: 32.9, W: 3.4, c: [6.6, 1.3], sw: 27, at: 0.46, rear: [2, 1.8, 6], tail: 't', ts: 12.2 },
  tri: { L: 46.7, S: 32.9, W: 3.8, c: [8.6, 2.2], sw: 35, at: 0.4, rear: [3, 1.6, 5], tail: 't', ts: 11 },
  lifter4: { L: 53, S: 51.7, W: 6.8, c: [11, 3], sw: 27, at: 0.32, e: [[0.34, 2.8, 5.4], [0.6, 2.8, 5.4]], tail: 't', ts: 19.8, high: true, nose: 0.9 },
  giant: { L: 71, S: 71, W: 8, c: [14, 4], sw: 30, at: 0.3, e: [[0.34, 3.4, 6.6], [0.62, 3.4, 6.6]], ts: 24, high: true, nose: 0.9 },
  tanker: { L: 41.5, S: 39.9, W: 3.7, c: [8.6, 2.4], sw: 38, at: 0.28, e: [[0.4, 1.9, 4.6], [0.7, 1.9, 4.6]], ts: 13.5, nose: 1.1 },
  awacs: { L: 46.6, S: 44.4, W: 3.8, c: [9, 2.6], sw: 38, at: 0.3, e: [[0.4, 2, 4.6], [0.7, 2, 4.6]], ts: 13.9, radar: 4.8 },
  herc: { L: 29.8, S: 40.4, W: 4.5, c: [4.9, 2.6], sw: 2, at: 0.33, e: [[0.25, 1.4, 5], [0.5, 1.4, 5]], prop: 2.1, ts: 16, high: true, nose: 0.8 },
  turboprop: { L: 27.2, S: 27, W: 2.8, c: [3, 1.6], sw: 3, at: 0.42, e: [[0.3, 1.2, 4.6]], prop: 2, tail: 't', ts: 7.6, high: true, nose: 1.2 },
  dash8: { L: 32.8, S: 28.4, W: 2.7, c: [3.1, 1.7], sw: 3, at: 0.4, e: [[0.31, 1.3, 7]], prop: 2.1, tail: 't', ts: 9.4, high: true, nose: 1.5 },
  kingair: { L: 14.2, S: 17.6, W: 1.6, c: [2.4, 1.1], sw: 6, at: 0.36, e: [[0.3, 0.95, 3.6]], prop: 1.35, tail: 't', ts: 5.6, nose: 1.7 },
  caravan: { L: 12.7, S: 15.9, W: 1.7, c: [2, 1.3], sw: 2, at: 0.32, single: 1.4, ts: 6.3, high: true, nose: 1.6 },
  pilatus: { L: 14.4, S: 16.3, W: 1.6, c: [2.2, 1.1], sw: 3, at: 0.38, single: 1.35, tail: 't', ts: 5.2, nose: 1.8 },
  highwing: { L: 8.3, S: 11, W: 1.15, c: [1.65, 1.15], sw: 1, at: 0.27, single: 0.98, ts: 3.5, high: true, nose: 1.1 },
  lowwing: { L: 7.9, S: 11.2, W: 1.2, c: [1.6, 0.9], sw: 3, at: 0.31, single: 0.95, ts: 3.9, nose: 1.4 },
  lighttwin: { L: 9.1, S: 11.5, W: 1.25, c: [1.9, 1.1], sw: 5, at: 0.33, e: [[0.32, 0.85, 2.3]], prop: 0.98, ts: 4.6, nose: 1.9 },
  bizlight: { L: 16.5, S: 16.6, W: 1.75, c: [3, 1.2], sw: 17, at: 0.46, rear: [2, 1, 2.6], tail: 't', ts: 6, nose: 1.9 },
  bizjet: { L: 29.4, S: 28.5, W: 2.5, c: [6.6, 1.5], sw: 35, at: 0.42, rear: [2, 1.6, 4.6], tail: 't', ts: 10.4, nose: 1.8, tip: 'scimitar' },
  fighter: { L: 16.5, S: 11, W: 1.9, c: [7.4, 1.4], sw: 42, at: 0.4, ts: 6.8, nose: 3.4, rear: [2, 0.95, 4] , tail: 'twin' },
  delta: { L: 15.3, S: 10.9, W: 1.8, c: [8.6, 0.6], sw: 52, at: 0.38, canard: 4.2, nose: 3.4, tail: 'none' },
  trainer: { L: 10.8, S: 10.4, W: 1.3, c: [2.3, 1.1], sw: 7, at: 0.36, single: 1.2, ts: 4, nose: 1.8 },
  bomber: { L: 48.5, S: 56.4, W: 3.6, c: [9.4, 3.2], sw: 37, at: 0.26, e: [[0.34, 2.2, 4.4], [0.62, 2.2, 4.4]], ts: 16.9 },
  drone: { L: 11, S: 20, W: 1.1, c: [1.7, 0.7], sw: 2, at: 0.42, tail: 'v', ts: 6.4, nose: 1 },
  glider: { L: 7, S: 17, W: 0.75, c: [0.95, 0.4], sw: 1, at: 0.28, tail: 't', ts: 2.6, nose: 1.8 },
  tiltrotor: { L: 17.5, S: 14.5, W: 2.3, c: [2.6, 2.5], sw: -4, at: 0.38, e: [[1, 1.4, 4.6]], prop: 5.4, ts: 5.8, tail: 'twin', nose: 1.1 },
} satisfies Record<string, Spec>
export type Shape = keyof typeof SPECS | 'heli' | 'heliheavy' | 'tandem' | 'balloon' | 'vehicle' | 'dot'
/** Largest of span and length, metres. Sets how big a symbol is drawn. */
export const SIZE: Record<Shape, number> = { ...(Object.fromEntries(Object.entries(SPECS).map(([k, s]) => [k, Math.max(s.S, s.L)])) as Record<keyof typeof SPECS, number>), heli: 12, heliheavy: 19, tandem: 30, balloon: 14, vehicle: 6, dot: 12 }
export const SHAPES = Object.keys(SIZE) as Shape[]

const mirror = (p: Pt2[]): Pt2[] => p.map(([x, y]) => [-x, y] as Pt2).reverse()
const both = (k: Part['k'], p: Pt2[], z = 0): Part[] => [{ k, p, z }, { k, p: mirror(p), z }]
const oval = (x: number, y: number, a: number, b: number, n = 16): Pt2[] => Array.from({ length: n }, (_, i) => { const t = (i / n) * 2 * Math.PI; return [x + a * Math.sin(t), y + b * Math.cos(t)] })
/** Half-widths along a body from nose (+L/2) to tail. `nose` is the taper length in body widths. */
export function profile(L: number, W: number, nose = 1): Pt2[] {
  const n = Math.min(0.4 * L, W * 1.15 * nose), t = Math.min(0.42 * L, W * 3.4), r = W / 2
  const a: Pt2[] = [0, 0.12, 0.35, 0.65, 1].map((u) => [r * Math.sqrt(1 - (1 - u) ** 2) ** 0.9, L / 2 - n * u])
  const b: Pt2[] = [0, 0.35, 0.7, 1].map((u) => [r * (1 - 0.86 * u ** 1.7), -L / 2 + t * (1 - u)])
  return [...a, ...b]
}

function parts(real: Spec): Part[] {
  // Bodies, engines and wingtips are drawn a little stouter than life, or they vanish at the 20 pixels a symbol usually gets.
  const s: Spec = { ...real, W: real.W * 1.18, c: [real.c[0], real.c[1] * 1.2], e: real.e?.map(([x, d, l]) => [x, d * (real.prop ? 1.15 : 1.45), l * 1.15]), rear: real.rear && [real.rear[0], real.rear[1] * 1.2, real.rear[2]] }
  const out: Part[] = [], h = s.S / 2, r = s.W / 2, t = Math.tan((s.sw * Math.PI) / 180), top = s.L / 2 - s.at * s.L
  const le = (x: number) => top - (x - r * 0.4) * t
  const [cr, ct] = s.c, kx = s.kink ? h * s.kink : 0
  const wz = s.high ? s.W * 0.42 : -s.W * 0.18
  // Rear edge is square to the body out to the kink, as on most airliners.
  const w: Pt2[] = [[r * 0.4, le(r * 0.4)]]
  if (s.tip === 'rake') w.push([h * 0.88, le(h * 0.88)], [h, le(h) - ct * 1.1], [h * 0.985, le(h) - ct * 1.35], [h * 0.87, le(h * 0.88) - ct * 1.15])
  else if (s.tip === 'scimitar') w.push([h * 0.94, le(h * 0.94)], [h, le(h) - ct * 0.75], [h * 0.99, le(h) - ct * 1.25], [h * 0.93, le(h * 0.94) - ct])
  else w.push([h, le(h)], [h, le(h) - ct])
  if (kx) w.push([kx, le(r) - cr * 0.98])
  w.push([r * 0.4, le(r) - cr])
  out.push(...both('wing', w, wz))
  if (s.tip === 'fence') out.push(...both('fin', [[h - 0.25, le(h) + ct * 0.15], [h + 0.35, le(h) - ct * 0.2], [h + 0.35, le(h) - ct * 1.5], [h - 0.25, le(h) - ct * 1.3]], wz))
  for (const [f, d, l] of s.e ?? []) {
    const x = h * f, y = le(x) + (s.prop ? l * 0.42 : l * 0.62), a = d / 2
    out.push(...both('engine', [[x - a * 0.72, y], [x + a * 0.72, y], [x + a, y - l * 0.16], [x + a * 0.92, y - l * 0.66], [x + a * 0.5, y - l], [x - a * 0.5, y - l], [x - a * 0.92, y - l * 0.66], [x - a, y - l * 0.16]], s.high ? wz - d * 0.3 : wz - d * 0.55))
    if (s.prop) out.push(...both('disc', oval(x, y + d * 0.12, s.prop, Math.max(0.16 * s.prop, 0.22)), wz))
  }
  if (s.single) out.push({ k: 'disc', p: oval(0, s.L / 2 + 0.02 * s.L, s.single, 0.2), z: 0 })
  if (s.rear) {
    const [n, d, l] = s.rear, a = d / 2
    if (n !== 3 || s.L < 50) { const x = r + a * (s.tail === 'twin' ? 0.15 : 1.1), y = s.tail === 'twin' ? -s.L / 2 + l * 0.9 : -s.L / 2 + s.L * 0.2 + l * 0.5
      out.push(...both('engine', [[x - a, y], [x + a, y], [x + a, y - l * 0.7], [x + a * 0.6, y - l], [x - a, y - l]], s.W * 0.16)) }
    if (n === 3) out.push({ k: 'engine', p: [[-a, -s.L / 2 + l], [a, -s.L / 2 + l], [a * 0.9, -s.L / 2 + 0.5], [a * 0.5, -s.L / 2 - 0.8], [-a * 0.5, -s.L / 2 - 0.8], [-a * 0.9, -s.L / 2 + 0.5]], z: s.W * 0.8 })
  }
  const ts = (s.ts ?? 0) / 2, tc = ts * (s.tail === 't' ? 0.5 : 0.62), end = -s.L / 2
  if (ts && s.tail !== 'none') {
    const y = s.tail === 't' ? end + tc * 1.05 : end + tc * 1.7, k = Math.max(0.12, Math.tan((Math.max(s.sw, 5) * 1.05 * Math.PI) / 180))
    out.push(...both('tail', [[0, y + (s.tail === 't' ? tc * 0.15 : 0)], [ts, y - ts * k], [ts, y - ts * k - tc * 0.45], [0, y - tc]], s.tail === 't' ? s.W * 1.35 : s.W * 0.18))
  }
  if (s.canard) { const c = s.canard / 2; out.push(...both('tail', [[r * 0.5, s.L / 2 - s.L * 0.27], [c, s.L / 2 - s.L * 0.36], [c, s.L / 2 - s.L * 0.39], [r * 0.5, s.L / 2 - s.L * 0.38]], 0.2)) }
  const body = profile(s.L, s.W, s.nose)
  out.push({ k: 'body', p: [...body, ...mirror(body)] })
  if (s.hump) out.push({ k: 'line', p: oval(0, s.L * 0.31, s.W * 0.3, s.L * 0.13), z: s.W * 0.5 })
  if (s.radar) out.push({ k: 'disc', p: oval(0, -s.L * 0.1, s.radar, s.radar, 24), z: s.W * 1.1 })
  // Fin, seen from above as a thin blade.
  if (s.tail === 'twin') out.push(...both('fin', [[r * 1.2, end + s.L * 0.24], [r * 1.35, end + s.L * 0.08], [r * 1.05, end + s.L * 0.08]], s.W))
  else if (s.tail !== 'v') out.push({ k: 'fin', p: [[0, end + s.L * 0.2], [s.W * 0.07, end + s.L * 0.03], [-s.W * 0.07, end + s.L * 0.03]], z: s.W * 1.3 })
  return out
}
function heli(L: number, R: number, W: number, blades: number): Part[] {
  const out: Part[] = [], cy = L * 0.2
  out.push({ k: 'body', p: [[0, cy + W * 1.5], [W * 0.36, cy + W * 1.25], [W * 0.5, cy + W * 0.5], [W * 0.46, cy - W * 0.7], [W * 0.13, cy - W * 1.5], [W * 0.09, -L / 2], [-W * 0.09, -L / 2], [-W * 0.13, cy - W * 1.5], [-W * 0.46, cy - W * 0.7], [-W * 0.5, cy + W * 0.5], [-W * 0.36, cy + W * 1.25]] })
  out.push(...both('tail', [[0, -L / 2 + L * 0.13], [W * 0.5, -L / 2 + L * 0.1], [W * 0.5, -L / 2 + L * 0.05], [0, -L / 2 + L * 0.05]]))
  out.push({ k: 'fin', p: [[W * 0.1, -L / 2 + 0.2 * W], [W * 0.62, -L / 2 + 0.1 * W], [W * 0.62, -L / 2 - 0.1 * W], [W * 0.1, -L / 2 - 0.2 * W]] })
  for (let i = 0; i < blades; i++) { const a = ((i + 0.5) / blades) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), b = R * 0.045; out.push({ k: 'fin', z: W * 0.7, p: [[-c * b, cy + s * b], [s * R - c * b, cy + c * R + s * b], [s * R + c * b, cy + c * R - s * b], [c * b, cy - s * b]] }) }
  out.push({ k: 'disc', p: oval(0, cy, R, R, 28), z: W * 0.7 })
  return out
}
export function plan(shape: Shape): Part[] {
  switch (shape) {
    case 'heli': return heli(11, 5.2, 2, 3)
    case 'heliheavy': return heli(18, 8.2, 3, 4)
    case 'tandem': {
      const out: Part[] = [{ k: 'body', p: [...profile(15.5, 3.6, 0.8), ...mirror(profile(15.5, 3.6, 0.8))] }]
      for (const y of [6, -6]) { for (let i = 0; i < 3; i++) { const a = (i / 3) * 2 * Math.PI + (y > 0 ? 0.3 : 0.9), c = Math.cos(a), s = Math.sin(a); out.push({ k: 'fin', z: 3, p: [[-c * 0.4, y + s * 0.4], [s * 8.6 - c * 0.4, y + c * 8.6 + s * 0.4], [s * 8.6 + c * 0.4, y + c * 8.6 - s * 0.4], [c * 0.4, y - s * 0.4]] }) } out.push({ k: 'disc', p: oval(0, y, 8.7, 8.7, 28), z: 3 }) }
      return out
    }
    case 'balloon': return [{ k: 'body', p: oval(0, 1, 6, 6.6, 28) }, { k: 'line', p: oval(0, 1, 2.4, 6.6, 20) }, { k: 'fin', p: [[-1.1, -6.2], [1.1, -6.2], [0.9, -7.8], [-0.9, -7.8]] }]
    case 'vehicle': return [{ k: 'body', p: [[0, 3], [1.4, 2.7], [1.4, -2.8], [0, -3], [-1.4, -2.8], [-1.4, 2.7]] }]
    case 'dot': return [{ k: 'body', p: [[0, 6], [4, -4.5], [0, -2.2], [-4, -4.5]] }]
    default: return parts(SPECS[shape])
  }
}

/** Triangles of x, y, z and shade for the 3D map; half of SIZE is one unit, nose along +y. */
export function mesh(shape: Shape): Float32Array {
  const out: number[] = [], u = 2 / SIZE[shape], sun = [-0.42, 0.3, 0.86]
  const tri = (a: number[], b: number[], c: number[], dim = 1) => {
    const n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])]
    const l = Math.hypot(...n) || 1, d = Math.abs((n[0] * sun[0] + n[1] * sun[1] + n[2] * sun[2]) / l), s = (0.45 + 0.55 * d) * dim
    for (const p of [a, b, c]) out.push(p[0] * u, p[1] * u, p[2] * u, s)
  }
  const tube = (st: [number, number][], cx: number, cz: number, sides: number, dim = 1) => {
    const ring = ([r, y]: [number, number]) => Array.from({ length: sides + 1 }, (_, i) => { const t = (i / sides) * 2 * Math.PI; return [cx + r * Math.cos(t), y, cz + r * Math.sin(t)] })
    for (let i = 1; i < st.length; i++) { const a = ring(st[i - 1]), b = ring(st[i]); for (let j = 0; j < sides; j++) { tri(a[j], a[j + 1], b[j], dim); tri(a[j + 1], b[j + 1], b[j], dim) } }
  }
  const spec = (SPECS as Record<string, Spec>)[shape]
  const all = plan(shape)
  if (shape === 'balloon') { for (let i = 0; i < 6; i++) for (let j = 0; j < 10; j++) { const f = (a: number, b: number) => { const p = (a / 6) * Math.PI, t = (b / 10) * 2 * Math.PI; return [6 * Math.sin(p) * Math.cos(t), 6 * Math.sin(p) * Math.sin(t), 7 + 6.6 * Math.cos(p)] }; tri(f(i, j), f(i + 1, j), f(i, j + 1)); tri(f(i + 1, j), f(i + 1, j + 1), f(i, j + 1)) } return new Float32Array(out) }
  for (const q of all) {
    const z = q.z ?? 0
    if (q.k === 'body') {
      const half = q.p.slice(0, Math.ceil(q.p.length / 2)).filter((p) => p[0] >= 0).map(([x, y]) => [x, y] as [number, number])
      tube(half, 0, 0, 8)
    } else if (q.k === 'engine') {
      const xs = q.p.map((p) => p[0]), ys = q.p.map((p) => p[1]), a = Math.min(...xs), b = Math.max(...xs), r = (b - a) / 2, y1 = Math.max(...ys), y0 = Math.min(...ys)
      tube([[r * 0.8, y1], [r, y1 - (y1 - y0) * 0.2], [r * 0.9, y1 - (y1 - y0) * 0.66], [r * 0.5, y0]], (a + b) / 2, z, 6, 0.82)
    } else if (q.k === 'disc') {
      if (spec?.radar && q.p.length === 24) for (let i = 1; i < q.p.length - 1; i++) tri([...q.p[0], z], [...q.p[i], z], [...q.p[i + 1], z], 0.8)
    } else if (q.k === 'line') {
      if (spec?.hump) tube(profile(spec.L * 0.3, spec.W * 0.74, 1.1).map(([x, y]) => [x, y + spec.L * 0.31]), 0, spec.W * 0.3, 8)
    } else {
      // Flat surfaces, with the wing rising gently toward its tip.
      const lift = q.k === 'wing' && !spec?.high ? 0.07 : 0
      if (q.k === 'fin' && spec && z > spec.W * 0.9) continue
      for (let i = 1; i < q.p.length - 1; i++) tri(...([q.p[0], q.p[i], q.p[i + 1]].map(([x, y]) => [x, y, z + Math.abs(x) * lift]) as [number[], number[], number[]]), q.k === 'tail' ? 0.88 : 0.95)
    }
  }
  if (spec && spec.tail !== 'v' && spec.tail !== 'none') {
    const y = -spec.L / 2, h = spec.W * (spec.L > 25 ? 1.75 : 1.25), a = spec.L * 0.2
    for (const x of spec.tail === 'twin' ? [-spec.W * 0.65, spec.W * 0.65] : [0]) { tri([x, y + a, spec.W * 0.3], [x, y + a * 0.28, h], [x, y + a * 0.02, h], 0.8); tri([x, y + a, spec.W * 0.3], [x, y + a * 0.02, h], [x, y + a * 0.2, spec.W * 0.2], 0.8) }
  }
  return new Float32Array(out)
}

/** Draw one symbol, nose up, into a square of `px` pixels centred on the current origin. */
export function paint(g: CanvasRenderingContext2D, shape: Shape, px: number, fill: string, edge: string, edgePx = 1) {
  const k = px / SIZE[shape]
  const trace = (p: Pt2[]) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x * k, -y * k) : g.moveTo(x * k, -y * k))); g.closePath() }
  const all = plan(shape)
  g.lineJoin = 'round'
  for (const q of all) if (q.k !== 'disc' && q.k !== 'line') { trace(q.p); g.strokeStyle = edge; g.lineWidth = edgePx * 2; g.stroke() }
  for (const q of all) {
    trace(q.p)
    if (q.k === 'disc') { g.globalAlpha = q.p.length === 24 ? 1 : q.p.length > 20 ? 0.24 : 0.75; g.fillStyle = fill; g.fill(); g.globalAlpha = 1; if (q.p.length > 20) { g.strokeStyle = q.p.length === 24 ? edge : fill; g.lineWidth = edgePx * 0.7; g.stroke() } }
    else if (q.k === 'line') { g.strokeStyle = edge; g.lineWidth = edgePx * 0.8; g.stroke() }
    else { g.fillStyle = fill; g.fill() }
  }
  // Thin seams where engines and body meet the wing keep the parts readable.
  for (const q of all) if (q.k === 'engine' || q.k === 'body') { trace(q.p); g.strokeStyle = edge; g.globalAlpha = 0.55; g.lineWidth = edgePx * 0.55; g.stroke(); g.globalAlpha = 1 }
}
