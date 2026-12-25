/** Statistics over many flights: corridor envelopes, unusual arrivals, spacing, approach quality and wind climate. No React. */
import { angDiff, D2R, distNm, G0, FT_M, KT_MS, runwayFrame } from './geo'
import { heightAbove, type Flight, type RunwayEnd } from './flight'
import type { Obs } from './swob'

export const quantile = (xs: number[], q: number) => {
  if (!xs.length) return NaN
  const s = [...xs].sort((a, b) => a - b), k = (s.length - 1) * q, i = Math.floor(k)
  return s[i] + (s[Math.min(i + 1, s.length - 1)] - s[i]) * (k - i)
}

/* ---------- Corridor ---------- */
export const METRICS = {
  height: { label: 'Height above the runway', unit: 'ft', short: 'height' },
  speed: { label: 'Ground speed', unit: 'kt', short: 'speed' },
  energy: { label: 'Energy height', unit: 'ft', short: 'energy' },
} as const
export type Metric = keyof typeof METRICS
export const GRID = Array.from({ length: 41 }, (_, i) => i * 0.5) // track miles to the threshold

/** One flight sampled every half mile along its own path to the threshold. NaN where there is no data. */
export interface Profile { id: string; v: Record<Metric, number[]> }
export function profile(id: string, f: Flight, r: RunwayEnd): Profile | null {
  const p = f.pts
  if (p.length < 6) return null
  const d = new Array<number>(p.length)
  d[p.length - 1] = distNm(p.at(-1)!.lat, p.at(-1)!.lon, r.lat, r.lon)
  for (let i = p.length - 2; i >= 0; i--) d[i] = d[i + 1] + distNm(p[i].lat, p[i].lon, p[i + 1].lat, p[i + 1].lon)
  const at = (g: (i: number) => number) => GRID.map((x) => {
    if (x > d[0] || x < d.at(-1)!) return NaN
    let i = d.findIndex((q) => q <= x)
    if (i < 1) i = 1
    if (d[i - 1] - d[i] > 4) return NaN // do not draw through a gap in coverage
    const k = (d[i - 1] - x) / (d[i - 1] - d[i] || 1)
    return g(i - 1) + (g(i) - g(i - 1)) * k
  })
  const h = (i: number) => heightAbove(p[i], r.elev)
  return { id, v: { height: at(h), speed: at((i) => p[i].gs), energy: at((i) => h(i) + (p[i].gs * KT_MS) ** 2 / (2 * G0) / FT_M) } }
}
export interface Band { x: number; n: number; p10: number; p25: number; p50: number; p75: number; p90: number }
export function envelope(ps: Profile[], m: Metric): Band[] {
  return GRID.flatMap((x, i) => {
    const v = ps.map((p) => p.v[m][i]).filter(Number.isFinite)
    return v.length < 8 ? [] : [{ x, n: v.length, p10: quantile(v, 0.1), p25: quantile(v, 0.25), p50: quantile(v, 0.5), p75: quantile(v, 0.75), p90: quantile(v, 0.9) }]
  })
}
/**
 * How far each arrival sits from the crowd: its mean distance from the median profile between 1 and 15 track miles, in robust
 * standard deviations (1.4826 x median absolute deviation, with a floor so that tightly flown sections do not dominate).
 */
export interface Unusual { id: string; score: number; metric: Metric; high: boolean; at: number }
export function unusual(ps: Profile[]): Unusual[] {
  const floor: Record<Metric, number> = { height: 120, speed: 6, energy: 180 }
  const ref = Object.fromEntries((Object.keys(METRICS) as Metric[]).map((m) => [m, GRID.map((_, i) => { const v = ps.map((p) => p.v[m][i]).filter(Number.isFinite); const c = quantile(v, 0.5); return [c, Math.max(floor[m], 1.4826 * quantile(v.map((q) => Math.abs(q - c)), 0.5)), v.length] })])) as Record<Metric, number[][]>
  return ps.flatMap((p) => {
    let best: Unusual | null = null, total = 0
    for (const m of ['height', 'speed'] as Metric[]) {
      let s = 0, n = 0, pk = 0, x = 0
      for (let i = 2; i <= 30; i++) { const v = p.v[m][i], [c, d, k] = ref[m][i]; if (!Number.isFinite(v) || k < 8) continue; const z = (v - c) / d; s += Math.abs(z); n++; if (Math.abs(z) > Math.abs(pk)) { pk = z; x = GRID[i] } }
      if (n < 10) return []
      total += s / n
      if (!best || s / n > best.score) best = { id: p.id, score: s / n, metric: m, high: pk > 0, at: x }
    }
    return best ? [{ ...best, score: total / 2 }] : []
  }).sort((a, b) => b.score - a.score)
}

/* ---------- Approach quality ---------- */
/** Four plain checks between 1,000 ft and 300 ft above the runway. Loosely based on airline stabilised-approach rules. */
export interface Quality { line: boolean; path: boolean; sink: boolean; speed: boolean }
export function quality(f: Flight, r: RunwayEnd): Quality | null {
  const w = f.pts.map((p) => ({ p, h: heightAbove(p, r.elev), f: runwayFrame(p.lat, p.lon, r) })).filter((x) => !x.p.ground && x.h > 300 && x.h < 1000 && x.f.along > 0.4 && x.f.along < 5)
  if (w.length < 3) return null
  const gs = w.map((x) => x.p.gs)
  return { line: w.every((x) => Math.abs(x.f.cross) < 0.08), path: w.every((x) => { const a = Math.atan((x.h - 50) / (x.f.along * 6076.12)) / D2R; return a > 2.3 && a < 4.2 }), sink: w.every((x) => x.p.vr > -1100), speed: Math.max(...gs) - Math.min(...gs) <= 20 }
}

/* ---------- Spacing ---------- */
/** Seconds between one landing and the next on the same runway, leaving out quiet spells over `max`. */
export function gaps(t: { t: number; rwy: string }[], max = 600) {
  const out: { rwy: string; gap: number; t: number }[] = [], last = new Map<string, number>()
  for (const x of [...t].sort((a, b) => a.t - b.t)) { const p = last.get(x.rwy); if (p !== undefined && x.t - p <= max && x.t - p > 20) out.push({ rwy: x.rwy, gap: x.t - p, t: x.t }); last.set(x.rwy, x.t) }
  return out
}
/** Most landings in any rolling hour. */
export function peakHour(t: number[]) {
  const s = [...t].sort((a, b) => a - b)
  let best = { n: 0, t: NaN }, j = 0
  for (let i = 0; i < s.length; i++) { while (s[i] - s[j] >= 3600) j++; if (i - j + 1 > best.n) best = { n: i - j + 1, t: s[j] } }
  return best
}

/* ---------- Wind climate ---------- */
export const SPEEDS = [[1, 7], [7, 14], [14, 21], [21, 99]] as const
/** Each reading stands for the time until the next one, at most an hour, so that extra reports in bad weather do not count double. */
export function weights(o: Obs[]) { return o.map((x, i) => Math.min(3600, Math.max(0, (o[i + 1]?.t ?? x.t + 3600) - x.t)) / 3600) }
export function rose(o: Obs[]) {
  const w = weights(o), bins = Array.from({ length: 16 }, () => SPEEDS.map(() => 0))
  let total = 0, calm = 0
  o.forEach((x, i) => {
    if (!Number.isFinite(x.ws)) return
    total += w[i]
    if (x.ws < 1 || !Number.isFinite(x.wd)) { calm += w[i]; return }
    bins[Math.round(x.wd / 22.5) % 16][SPEEDS.findIndex(([a, b]) => x.ws >= a && x.ws < b)] += w[i]
  })
  return { bins: bins.map((b) => b.map((v) => v / (total || 1))), calm: calm / (total || 1), hours: total }
}
/** For each runway direction: share of time it had the most headwind, and share of time its crosswind passed `limit` kt, gusts included. */
export function usability(o: Obs[], ends: { id: string; hdg: number }[], limit = 20) {
  const w = weights(o), dirs = new Map<number, string[]>()
  for (const e of ends) { const k = [...dirs.keys()].find((h) => Math.abs(angDiff(h, e.hdg)) < 5); if (k === undefined) dirs.set(e.hdg, [e.id]); else dirs.get(k)!.push(e.id) }
  const rows = [...dirs].map(([hdg, ids]) => ({ hdg, ids: ids.sort(), best: 0, over: 0 }))
  let total = 0, all = 0
  o.forEach((x, i) => {
    if (!Number.isFinite(x.ws) || !Number.isFinite(x.wd)) return
    total += w[i]
    const g = Math.max(x.ws, Number.isFinite(x.gust) ? x.gust : 0)
    const c = rows.map((r) => ({ r, head: x.ws * Math.cos(angDiff(x.wd, r.hdg) * D2R), cross: Math.abs(g * Math.sin(angDiff(x.wd, r.hdg) * D2R)) }))
    for (const q of c) if (q.cross > limit) q.r.over += w[i]
    c.reduce((a, b) => (b.head > a.head ? b : a)).r.best += w[i]
    if (Math.min(...c.map((q) => q.cross)) > limit) all += w[i]
  })
  return { rows: rows.map((r) => ({ ...r, best: r.best / (total || 1), over: r.over / (total || 1) })), none: all / (total || 1), hours: total }
}
export function categories(o: Obs[]) {
  const w = weights(o), c = { VFR: 0, MVFR: 0, IFR: 0, LIFR: 0 }
  let n = 0
  o.forEach((x, i) => { if (x.category) { c[x.category] += w[i]; n += w[i] } })
  return Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v / (n || 1)])) as typeof c
}
