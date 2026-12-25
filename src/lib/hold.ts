import { turnRate } from './aero'
import { angDiff, D2R, norm360 } from './geo'

export interface HoldIn { tas: number; ws: number; wd: number; inbound: number; dir: 1 | -1; legS: number; bank: number; correct: boolean }
/**
 * Fly one racetrack by integrating heading and wind drift. The first turn starts over the fix; the outbound leg is
 * timed; the second turn rolls out toward the fix. With `correct`, the outbound heading takes three times the inbound
 * drift correction and the outbound time is adjusted so that the inbound leg lasts `legS`.
 */
export function flyHold(o: HoldIn) {
  const w = Math.min(3, turnRate(o.tas * 0.514444, o.bank))
  const wx = -(o.ws * Math.sin(o.wd * D2R)) / 3600, wy = -(o.ws * Math.cos(o.wd * D2R)) / 3600
  const across = o.ws * Math.sin((o.wd - o.inbound) * D2R)
  const drift = Math.asin(Math.max(-0.9, Math.min(0.9, across / o.tas))) / D2R
  const inHdg = norm360(o.inbound + drift)
  const outHdg = norm360(o.inbound + 180 - (o.correct ? Math.min(3 * Math.abs(drift), 45) * Math.sign(drift) : 0))
  const fly = (outS: number) => {
    let x = 0, y = 0, h = inHdg, t = 0
    const pts: { x: number; y: number; t: number; seg: number }[] = [{ x, y, t, seg: 0 }]
    const step = (seg: number, dh: number) => { h = norm360(h + dh); x += (o.tas / 3600) * Math.sin(h * D2R) + wx; y += (o.tas / 3600) * Math.cos(h * D2R) + wy; t++; pts.push({ x, y, t, seg }) }
    const turnTo = (hdg: number, seg: number) => { let rem = o.dir > 0 ? norm360(hdg - h) : norm360(h - hdg); while (rem > 0.01) { const d = Math.min(w, rem); step(seg, o.dir * d); rem -= d } }
    turnTo(outHdg, 0)
    for (let i = 0; i < outS; i++) step(1, 0)
    turnTo(inHdg, 2)
    const along = -(x * Math.sin(o.inbound * D2R) + y * Math.cos(o.inbound * D2R))
    const cross = x * Math.cos(o.inbound * D2R) - y * Math.sin(o.inbound * D2R)
    const gsIn = o.tas * Math.cos(drift * D2R) - o.ws * Math.cos((o.wd - o.inbound) * D2R)
    const inS = (along / gsIn) * 3600
    return { pts, along, cross, inS }
  }
  let out = o.legS, r = fly(out)
  if (o.correct) for (let i = 0; i < 12; i++) { out = Math.max(5, Math.min(300, Math.round(out + (o.legS - r.inS) * 0.7))); r = fly(out) }
  r.pts.push({ x: 0, y: 0, t: r.pts.at(-1)!.t + Math.max(0, r.inS), seg: 3 })
  return { ...r, outS: out, total: r.pts.at(-1)!.t, outHdg, inHdg, rate: w, drift }
}

/** Entry for a given heading to the fix: standard 70/110/180 sectors (right-hand pattern; mirrored for left). */
export function entry(heading: number, inbound: number, dir: 1 | -1): 'Direct' | 'Parallel' | 'Teardrop' {
  const d = angDiff(heading, inbound + 180) * dir // relative to the outbound course
  if (d >= 0 && d < 110) return 'Parallel'
  if (d <= 0 && d > -70) return 'Teardrop'
  return 'Direct'
}
