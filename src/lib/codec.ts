/** Compact columnar JSON for recorded flights. Times are seconds from midnight UTC of the archive day. */
import type { Flight, Pt } from './flight.ts'

export interface PackedFlight {
  h: string; c: string; r: string; y: string
  t: number[]; a: number[]; o: number[]
  z: number[]; m?: number[]; g: number[]; k: number[]; v: number[]
  i?: number[]; b?: number[]
}
const NONE = -999

const delta = (xs: number[]) => xs.map((x, i) => (i ? x - xs[i - 1] : x))
const undelta = (xs: number[]) => { let s = 0; return xs.map((x) => (s += x)) }

export function pack(f: Flight, day0: number): PackedFlight {
  const p = f.pts
  const opt = (g: (q: Pt) => number | undefined) => p.some((q) => g(q) !== undefined) ? p.map((q) => g(q) ?? NONE) : undefined
  return {
    h: f.hex, c: f.cs, r: f.reg, y: f.type,
    t: delta(p.map((q) => Math.round(q.t - day0))),
    a: delta(p.map((q) => Math.round(q.lat * 1e4))),
    o: delta(p.map((q) => Math.round(q.lon * 1e4))),
    z: p.map((q) => (q.ground ? -1 : Math.round(q.alt / 25))),
    m: opt((q) => (q.msl === undefined ? undefined : Math.round(q.msl / 25))),
    g: p.map((q) => Math.round(q.gs)),
    k: p.map((q) => Math.round(q.trk)),
    v: p.map((q) => Math.round(q.vr / 64)),
    i: opt((q) => q.ias), b: opt((q) => (q.roll === undefined ? undefined : Math.round(q.roll))),
  }
}

export function unpack(f: PackedFlight, day0: number): Flight {
  const t = undelta(f.t)
  const a = undelta(f.a)
  const o = undelta(f.o)
  const val = (xs: number[] | undefined, i: number, k = 1) => (xs && xs[i] !== NONE ? xs[i] * k : undefined)
  return {
    hex: f.h, cs: f.c, reg: f.r, type: f.y,
    pts: t.map((s, i) => ({
      t: day0 + s, lat: a[i] / 1e4, lon: o[i] / 1e4,
      alt: f.z[i] === -1 ? 0 : f.z[i] * 25, ground: f.z[i] === -1 || undefined,
      msl: val(f.m, i, 25), gs: f.g[i], trk: f.k[i], vr: f.v[i] * 64, ias: val(f.i, i), roll: val(f.b, i),
    })),
  }
}
