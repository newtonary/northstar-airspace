/** Shared trajectory types and the approach / holding analysis used by the app and by scripts/digest.ts. */
import { angDiff, distNm, KT_MS, runwayFrame } from './geo.ts'
import { bankFromRate } from './aero.ts'

/** One reported position. Times are unix seconds; altitudes are feet. */
export interface Pt {
  t: number
  lat: number
  lon: number
  /** Pressure altitude (1013.25 hPa), ft. 0 with ground=true on the ground. */
  alt: number
  /** Estimated altitude above mean sea level from GNSS height, ft, where reported. */
  msl?: number
  ground?: boolean
  gs: number
  trk: number
  vr: number
  /** Indicated airspeed and roll reported by the aircraft over Mode S, where available. */
  ias?: number
  roll?: number
}

export interface Flight {
  hex: string
  cs: string
  reg: string
  type: string
  pts: Pt[]
}

export interface RunwayEnd {
  airport: string
  id: string
  /** Landing threshold (displaced threshold applied). */
  lat: number
  lon: number
  /** True heading. */
  hdg: number
  elev: number
  lengthFt: number
}

export type Phase = 'arrival' | 'downwind' | 'base' | 'intercept' | 'final'
export const PHASE_LABEL: Record<Phase, string> = {
  arrival: 'Arrival', downwind: 'Downwind', base: 'Base', intercept: 'Intercept', final: 'Final',
}

/** Height above the threshold: GNSS-derived where available, otherwise pressure altitude. */
export const heightAbove = (p: Pt, elev: number) => (p.msl ?? p.alt) - elev

const FINAL_XTE = 0.35 // nm
const FINAL_HDG = 12 // deg

const onFinal = (p: Pt, r: RunwayEnd, f = runwayFrame(p.lat, p.lon, r)) =>
  f.along > -0.2 && f.along < 18 && Math.abs(f.cross) < FINAL_XTE && Math.abs(angDiff(p.trk, r.hdg)) < FINAL_HDG

export interface Landing {
  runway: RunwayEnd
  /** Index of the point closest to the threshold. */
  i: number
  /** Index where the stabilised final segment starts. */
  iFinal: number
}

/**
 * Find the runway an aircraft approached. Requires a sustained segment on the extended centreline,
 * descending through 1,500 ft to below 600 ft above the threshold. Closely spaced parallels are
 * separated by the smallest mean cross-track distance inside 4 nm.
 */
export function findLanding(pts: Pt[], ends: RunwayEnd[]): Landing | null {
  let best: (Landing & { xte: number }) | null = null
  for (const r of ends) {
    let iThr = -1
    let dMin = 1.6
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]
      if (Math.abs(p.lat - r.lat) > 0.05 || Math.abs(p.lon - r.lon) > 0.07) continue
      const f = runwayFrame(p.lat, p.lon, r)
      if (Math.abs(f.along) < dMin && Math.abs(f.cross) < 0.12 && Math.abs(angDiff(p.trk, r.hdg)) < 10 &&
          (p.ground || heightAbove(p, r.elev) < 600)) {
        dMin = Math.abs(f.along)
        iThr = i
      }
    }
    if (iThr < 0) continue
    let i = iThr
    let misses = 0
    let iFinal = iThr
    let sum = 0
    let n = 0
    while (i > 0) {
      i--
      if (pts[i + 1].t - pts[i].t > 120) break
      const f = runwayFrame(pts[i].lat, pts[i].lon, r)
      if (onFinal(pts[i], r, f)) {
        iFinal = i
        misses = 0
        if (f.along < 4) { sum += Math.abs(f.cross); n++ }
      } else if (++misses > 3) break
    }
    const start = runwayFrame(pts[iFinal].lat, pts[iFinal].lon, r)
    if (start.along < 2.5 || heightAbove(pts[iFinal], r.elev) < 500 || n < 3) continue
    const xte = sum / n
    if (!best || xte < best.xte) best = { runway: r, i: iThr, iFinal, xte }
  }
  return best && { runway: best.runway, i: best.i, iFinal: best.iFinal }
}

/** Probable circuit phase of one point relative to the landing runway. */
export function classify(p: Pt, r: RunwayEnd): Phase {
  const f = runwayFrame(p.lat, p.lon, r)
  if (onFinal(p, r, f)) return 'final'
  const d = Math.abs(angDiff(p.trk, r.hdg))
  const near = f.along < 25 && Math.abs(f.cross) < 14
  if (!near || heightAbove(p, r.elev) > 11000) return 'arrival'
  if (d > 140) return 'downwind'
  if (d > 50) return 'base'
  return f.along > 0 ? 'intercept' : 'arrival'
}

export interface Derived {
  /** Distance to threshold along the flown path, nm. */
  toGo: number[]
  /** Signed track rate, deg/s, positive right. */
  rate: number[]
  /** Estimated coordinated bank, deg. Assumes ground speed ~ true airspeed. */
  bank: number[]
  phase: Phase[]
}

/** Smooth track rate from a least-squares slope over about ±window seconds. */
export function trackRate(pts: Pt[], window = 9): number[] {
  const un: number[] = []
  pts.forEach((p, i) => un.push(i ? un[i - 1] + angDiff(p.trk, pts[i - 1].trk) : p.trk))
  let a = 0
  let b = 0
  return pts.map((p) => {
    while (pts[a].t < p.t - window) a++
    while (b < pts.length - 1 && pts[b + 1].t <= p.t + window) b++
    const n = b - a + 1
    if (n < 3) return 0
    let st = 0, sy = 0, stt = 0, sty = 0
    for (let k = a; k <= b; k++) {
      const x = pts[k].t - p.t
      st += x; sy += un[k]; stt += x * x; sty += x * un[k]
    }
    const den = n * stt - st * st
    return den > 1e-6 ? (n * sty - st * sy) / den : 0
  })
}

export function derive(pts: Pt[], r: RunwayEnd): Derived {
  const toGo = new Array<number>(pts.length)
  const last = pts.length - 1
  toGo[last] = Math.max(0, runwayFrame(pts[last].lat, pts[last].lon, r).along)
  for (let i = last - 1; i >= 0; i--) toGo[i] = toGo[i + 1] + distNm(pts[i].lat, pts[i].lon, pts[i + 1].lat, pts[i + 1].lon)
  const rate = trackRate(pts)
  return { toGo, rate, bank: rate.map((w, i) => bankFromRate(pts[i].gs * KT_MS, w)), phase: pts.map((p) => classify(p, r)) }
}

export interface ApproachStats {
  finalNm: number
  durationS: number
  gsFinal: number
  vsFinal: number
  angle: number
  interceptAlt: number
  minTurnNm: number | null
  maxBank: number
}

/** Averages over the last 1–5 nm of final, plus the tightest sustained turn before it. */
export function approachStats(pts: Pt[], land: Landing): ApproachStats {
  const r = land.runway
  const win = pts.slice(land.iFinal, land.i + 1).map((p) => ({ p, f: runwayFrame(p.lat, p.lon, r) })).filter((x) => x.f.along >= 1 && x.f.along <= 5 && !x.p.ground)
  const mean = (g: (x: (typeof win)[0]) => number) => (win.length ? win.reduce((s, x) => s + g(x), 0) / win.length : NaN)
  const rates = trackRate(pts)
  let maxRate = 0
  let iR = -1
  for (let i = 0; i < land.iFinal; i++) {
    if (distNm(pts[i].lat, pts[i].lon, r.lat, r.lon) < 25 && pts[i].gs > 100 && Math.abs(rates[i]) > maxRate && Math.abs(rates[i]) < 6) {
      maxRate = Math.abs(rates[i])
      iR = i
    }
  }
  const v = iR >= 0 ? pts[iR].gs * KT_MS : 0
  // Fit height against distance for the achieved path angle.
  let sx = 0, sy = 0, sxx = 0, sxy = 0
  for (const { p, f } of win) { const y = heightAbove(p, r.elev); sx += f.along; sy += y; sxx += f.along ** 2; sxy += f.along * y }
  const n = win.length
  const slope = n > 2 ? (n * sxy - sx * sy) / (n * sxx - sx * sx) : NaN
  return {
    finalNm: runwayFrame(pts[land.iFinal].lat, pts[land.iFinal].lon, r).along,
    durationS: pts[land.i].t - pts[land.iFinal].t,
    gsFinal: mean((x) => x.p.gs),
    vsFinal: mean((x) => x.p.vr),
    angle: (Math.atan(slope / 6076.12) * 180) / Math.PI,
    interceptAlt: pts[land.iFinal].msl ?? pts[land.iFinal].alt,
    minTurnNm: maxRate > 0.5 ? v / ((maxRate * Math.PI) / 180) / 1852 : null,
    maxBank: maxRate > 0.5 ? bankFromRate(v, maxRate) : 0,
  }
}

export interface Hold {
  i0: number
  i1: number
  laps: number
  dir: 'right' | 'left'
  lapS: number
  altMin: number
  altMax: number
  /** Share of the time spent in near-straight flight (track rate below 0.8 deg/s). */
  straight: number
  /**
   * 'hold' = laps of about 3 to 9 minutes with straight legs, the racetrack signature; 'orbit' = continuous turning,
   * such as a delaying 360 or a training manoeuvre; 'circuit' = repeated laps at low altitude, usually an airport traffic circuit.
   */
  kind: 'hold' | 'orbit' | 'circuit'
  lat: number
  lon: number
}

/**
 * Detect repeated closed turning. A lap is 360° of accumulated same-direction track change that
 * brings the aircraft back within 2.5 nm of where the lap started, in 1.5 to 9 minutes.
 */
export function findHolds(pts: Pt[]): Hold[] {
  const air = pts.map((p, i) => ({ p, i })).filter(({ p }) => !p.ground && p.gs > 60)
  const out: Hold[] = []
  let k = 0
  while (k < air.length - 8) {
    let best: Hold | null = null
    for (const dir of [1, -1] as const) {
      let acc = 0
      let start = k
      let laps = 0
      let end = -1
      let j = k
      while (j < air.length - 1) {
        const a = air[j].p
        const b = air[j + 1].p
        if (b.t - a.t > 90) break
        const d = angDiff(b.trk, a.trk) * dir
        acc += d
        if (acc < -45) break
        const el = b.t - air[start].p.t
        if (el > 540) break
        if (acc >= 350) {
          if (el < 90 || distNm(b.lat, b.lon, air[start].p.lat, air[start].p.lon) > 2.5) break
          laps++
          end = j + 1
          start = j + 1
          acc -= 360
        }
        j++
      }
      if (laps && (!best || laps > best.laps)) {
        const seg = air.slice(k, end + 1).map((x) => x.p)
        const alts = seg.map((p) => p.alt)
        const altMin = Math.min(...alts)
        const rates = trackRate(seg)
        const straight = seg.reduce((s, p, q) => s + (q && Math.abs(rates[q]) < 0.8 ? p.t - seg[q - 1].t : 0), 0) / (seg.at(-1)!.t - seg[0].t)
        best = {
          i0: air[k].i, i1: air[end].i, laps, dir: dir > 0 ? 'right' : 'left',
          lapS: (air[end].p.t - air[k].p.t) / laps, altMin, altMax: Math.max(...alts), straight,
          kind: altMin < 2600 ? 'circuit' : straight >= 0.3 && (air[end].p.t - air[k].p.t) / laps > 170 ? 'hold' : 'orbit',
          lat: seg.reduce((s, p) => s + p.lat, 0) / seg.length, lon: seg.reduce((s, p) => s + p.lon, 0) / seg.length,
        }
      }
    }
    if (best) {
      out.push(best)
      while (k < air.length && air[k].i < best.i1) k++
    } else k += 2
  }
  return out
}
