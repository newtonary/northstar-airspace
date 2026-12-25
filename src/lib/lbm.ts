/** Two-dimensional lattice Boltzmann (D2Q9, regularised collision) wind tunnel with half-way bounce-back walls on the body. */
import { foil, map } from './joukowski.ts'

const CX = [0, 1, 0, -1, 0, 1, -1, -1, 1]
const CY = [0, 0, 1, 0, -1, 1, 1, -1, -1]
const WT = [4 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 36, 1 / 36, 1 / 36, 1 / 36]
const U0 = 0.1

export type Shape = 'airfoil' | 'cylinder' | 'plate'

export class Tunnel {
  f: Float32Array[]
  g: Float32Array[]
  solid: Uint8Array
  ux: Float32Array
  uy: Float32Array
  L = 60
  tau = 0.55
  /** Reference length in cells: chord, or cylinder diameter. */
  ref = 60
  re = 400
  /** 1 where a cell touches the body and needs bounce-back. */
  near: Uint8Array
  cl = 0
  cd = 0
  nx: number
  ny: number
  constructor(nx: number, ny: number) {
    this.nx = nx; this.ny = ny
    const n = nx * ny
    this.f = CX.map(() => new Float32Array(n)); this.g = CX.map(() => new Float32Array(n))
    this.solid = new Uint8Array(n); this.near = new Uint8Array(n); this.ux = new Float32Array(n); this.uy = new Float32Array(n)
    this.setRe(400); this.reset()
  }
  setRe(re: number) { this.re = re; this.tau = 0.5 + (3 * U0 * this.ref) / re }
  eq(i: number, r: number, u: number, v: number) {
    const cu = 3 * (CX[i] * u + CY[i] * v)
    return WT[i] * r * (1 + cu + 0.5 * cu * cu - 1.5 * (u * u + v * v))
  }
  reset() {
    for (let y = 0; y < this.ny; y++) for (let x = 0; x < this.nx; x++) {
      // A slight asymmetry so that shedding starts on its own.
      const v = 0.004 * Math.sin((2 * Math.PI * x) / 90)
      for (let i = 0; i < 9; i++) this.f[i][y * this.nx + x] = this.eq(i, 1, U0, v)
    }
    this.cl = this.cd = 0
  }
  setBody(shape: Shape, alphaDeg: number) {
    const { nx, ny, L } = this
    this.ref = shape === 'cylinder' ? L * 0.4 : L
    this.setRe(this.re)
    const cx = nx * 0.3, cy = ny / 2, a = (alphaDeg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a)
    let poly: [number, number][] = []
    if (shape === 'airfoil') {
      const f = foil(0.1, 0.07)
      poly = Array.from({ length: 120 }, (_, i) => { const t = (i / 120) * 2 * Math.PI; return map([f.cx + f.R * Math.cos(t), f.cy + f.R * Math.sin(t)]) }).map(([x, y]) => [(x / 4) * L, (y / 4) * L])
    } else if (shape === 'plate') poly = [[-L / 2, -1.2], [L / 2, -1.2], [L / 2, 1.2], [-L / 2, 1.2]]
    const inside = (x: number, y: number) => {
      if (shape === 'cylinder') return x * x + y * y < (L * 0.2) ** 2
      let r = false
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i], [xj, yj] = poly[j]
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) r = !r
      }
      return r
    }
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const k = y * nx + x, was = this.solid[k]
      const dx = x - cx, dy = y - cy
      this.solid[k] = inside(dx * c - dy * s, dx * s + dy * c) ? 1 : 0
      if (was && !this.solid[k]) for (let i = 0; i < 9; i++) this.f[i][k] = WT[i]
    }
    this.near.fill(0)
    for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
      const k = y * nx + x
      if (!this.solid[k]) for (let i = 1; i < 9; i++) if (this.solid[k + CY[i] * nx + CX[i]]) this.near[k] = 1
    }
  }
  /** Pull populations from the neighbours, then relax. Outer rows and the inlet hold the free stream; the outlet copies its neighbour. */
  step() {
    const { nx, ny, f, g, solid, near, ux, uy } = this
    const [f0, f1, f2, f3, f4, f5, f6, f7, f8] = f
    const [g0, g1, g2, g3, g4, g5, g6, g7, g8] = g
    const tau0 = this.tau
    let fx = 0, fy = 0
    for (let y = 1; y < ny - 1; y++) for (let k = y * nx + 1, end = (y + 1) * nx - 1; k < end; k++) {
      if (solid[k]) { ux[k] = uy[k] = 0; continue }
      let a = f0[k], b = f1[k - 1], c = f2[k - nx], d = f3[k + 1], e = f4[k + nx], p = f5[k - nx - 1], q = f6[k - nx + 1], r = f7[k + nx + 1], s = f8[k + nx - 1]
      if (near[k]) {
        // Populations that would come out of the body are the ones this cell sent into it, reversed.
        if (solid[k - 1]) { b = f3[k]; fx -= 2 * b }
        if (solid[k + 1]) { d = f1[k]; fx += 2 * d }
        if (solid[k - nx]) { c = f4[k]; fy -= 2 * c }
        if (solid[k + nx]) { e = f2[k]; fy += 2 * e }
        if (solid[k - nx - 1]) { p = f7[k]; fx -= 2 * p; fy -= 2 * p }
        if (solid[k - nx + 1]) { q = f8[k]; fx += 2 * q; fy -= 2 * q }
        if (solid[k + nx + 1]) { r = f5[k]; fx += 2 * r; fy += 2 * r }
        if (solid[k + nx - 1]) { s = f6[k]; fx -= 2 * s; fy += 2 * s }
      }
      const rho = a + b + c + d + e + p + q + r + s
      const u = (b - d + p - q - r + s) / rho, v = (c - e + p + q - r - s) / rho
      ux[k] = u; uy[k] = v
      // Non-equilibrium stress, the only part of the departure from equilibrium that is kept.
      let pxx = b + d + p + q + r + s - rho * (1 / 3 + u * u)
      let pyy = c + e + p + q + r + s - rho * (1 / 3 + v * v)
      let pxy = p - q + r - s - rho * u * v
      // Smagorinsky subgrid viscosity (Cs = 0.12) for eddies smaller than a cell.
      const tau = 0.5 * (tau0 + Math.sqrt(tau0 * tau0 + 0.3666 * Math.sqrt(pxx * pxx + pyy * pyy + 2 * pxy * pxy)))
      const keep = 1 - 1 / tau
      pxx *= keep; pyy *= keep; pxy *= keep
      const z = 1 - 1.5 * (u * u + v * v), tr = pxx + pyy
      const ra = rho / 9, rd = rho / 36, u3 = 3 * u, v3 = 3 * v
      g0[k] = (4 / 9) * (rho * z - 1.5 * tr)
      const ex = ra * (z + 4.5 * u * u) + (pxx - tr / 3) / 2, ey = ra * (z + 4.5 * v * v) + (pyy - tr / 3) / 2
      g1[k] = ex + ra * u3; g3[k] = ex - ra * u3
      g2[k] = ey + ra * v3; g4[k] = ey - ra * v3
      const m = u + v, w = v - u
      const ea = rd * (z + 4.5 * m * m) + (2 * tr / 3 + 2 * pxy) / 8, eb = rd * (z + 4.5 * w * w) + (2 * tr / 3 - 2 * pxy) / 8
      g5[k] = ea + rd * 3 * m; g7[k] = ea - rd * 3 * m
      g6[k] = eb + rd * 3 * w; g8[k] = eb - rd * 3 * w
    }
    for (let i = 0; i < 9; i++) {
      const h = g[i], free = this.eq(i, 1, U0, 0)
      for (let x = 0; x < nx; x++) { h[x] = free; h[(ny - 1) * nx + x] = free }
      for (let y = 0; y < ny; y++) { h[y * nx] = free; h[y * nx + nx - 1] = h[y * nx + nx - 2] }
    }
    this.f = g; this.g = f
    const q = 0.5 * U0 * U0 * this.ref
    this.cd += 0.004 * (fx / q - this.cd); this.cl += 0.004 * (fy / q - this.cl)
  }
  /** RGBA image, top row first. */
  paint(px: Uint8ClampedArray, view: 'vort' | 'speed') {
    const { nx, ny, ux, uy, solid } = this
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const k = (ny - 1 - y) * nx + x, o = (y * nx + x) * 4
      let r = 7, g = 19, b = 38
      if (solid[k]) { r = 214; g = 230; b = 248 } else if (view === 'speed') {
        const s = Math.min(1, Math.hypot(ux[k], uy[k]) / (U0 * 1.6))
        r += s * s * 190; g += s * 190; b += Math.min(1, s * 1.4) * 215
      } else if (x > 0 && x < nx - 1 && k >= nx && k < nx * (ny - 1)) {
        const w = Math.max(-1, Math.min(1, (uy[k + 1] - uy[k - 1] - ux[k + nx] + ux[k - nx]) * 14))
        const m = Math.sqrt(Math.abs(w))
        if (w < 0) { r += m * 90; g += m * 160; b += m * 215 } else { r += m * 235; g += m * 135; b += m * 30 }
      }
      px[o] = r; px[o + 1] = g; px[o + 2] = b; px[o + 3] = 255
    }
  }
}
