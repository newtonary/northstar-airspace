import { asset } from '@/lib/format'
import type { Flight, Pt } from '@/lib/flight'
import { WORLD_DAYS, type SquawkEvent } from './traffic'

/** A recorded emergency code with the aircraft's own track in full detail, from before it began to after it ended. */
export interface Incident extends Flight { day: string; d0: number; mil: boolean; alerts: { code: string; t0: number; t1: number }[] }
type Raw = SquawkEvent & { p: [number, number, number, number, number | null, number | null, number | null][] }
let all: Promise<Incident[]> | null = null
export function incidents(day = WORLD_DAYS[0]) {
  all ??= fetch(asset(`world/${day}/events.json`)).then((r) => { if (!r.ok) throw new Error('missing'); return r.json() }).then((raw: Raw[]) => {
    const d0 = Date.parse(day + 'T00:00:00Z') / 1000, out = new Map<string, Incident>()
    for (const e of raw) {
      const code = { code: e.code, t0: d0 + e.t0, t1: d0 + e.t1 }, old = out.get(e.hex)
      if (old) { old.alerts.push(code); continue }
      const last = { gs: 0, trk: 0, vr: 0 }, pts: Pt[] = []
      for (const [t, lat, lon, alt, gs, trk, vr] of e.p) { last.gs = gs ?? last.gs; last.trk = trk ?? last.trk; last.vr = vr ?? last.vr; if (!pts.length || d0 + t > pts.at(-1)!.t) pts.push({ t: d0 + t, lat, lon, alt, gs: last.gs, trk: last.trk, vr: last.vr }) }
      out.set(e.hex, { hex: e.hex, cs: e.cs, reg: e.reg, type: e.type, mil: e.mil, day, d0, pts, alerts: [code] })
    }
    return [...out.values()].filter((x) => x.pts.length > 10)
  })
  all.catch(() => { all = null })
  return all
}
export interface Moment { t: number; label: string; body: string }
/** What the numbers show, and only that. The cause of a code is never in the data. */
export function moments(x: Incident): Moment[] {
  const p = x.pts, n = (v: number) => Math.round(v).toLocaleString('en-CA'), out: Moment[] = [{ t: p[0].t, label: 'The track begins', body: `${n(p[0].alt)} ft at ${n(p[0].gs)} kt.` }]
  for (const a of x.alerts) { const i = p.findIndex((q) => q.t >= a.t0), q = p[Math.max(0, i)]; out.push({ t: a.t0, label: `Code ${a.code} appears`, body: `At ${n(q.alt)} ft and ${n(q.gs)} kt. It is sent for ${a.t1 - a.t0 < 90 ? `${a.t1 - a.t0} seconds` : `${Math.round((a.t1 - a.t0) / 60)} minutes`}.` }) }
  // The steepest minute, up or down, from altitude alone, because single rate values are noisy.
  let best = { t: 0, r: 0, alt: 0 }
  for (let i = 0, j = 0; i < p.length; i++) { while (p[i].t - p[j].t > 75) j++; const dt = p[i].t - p[j].t; if (dt >= 45) { const r = ((p[i].alt - p[j].alt) / dt) * 60; if (r < best.r) best = { t: p[j].t, r, alt: p[j].alt } } }
  if (best.r < -1200) out.push({ t: best.t, label: 'Fastest descent', body: `${n(-best.r)} ft/min on average for a minute, from ${n(best.alt)} ft.` })
  const top = p.reduce((a, b) => (b.alt > a.alt ? b : a)); if (top.alt - p[0].alt > 1000) out.push({ t: top.t, label: 'Highest point', body: `${n(top.alt)} ft.` })
  out.push({ t: p.at(-1)!.t, label: 'Last position in the recording', body: `${n(p.at(-1)!.alt)} ft at ${n(p.at(-1)!.gs)} kt.` })
  return out.sort((a, b) => a.t - b.t)
}
