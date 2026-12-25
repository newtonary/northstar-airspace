/**
 * Turn an extracted archive day (scripts/extract_day.py) into the small static files the app replays.
 * usage: node --experimental-strip-types scripts/digest.ts <in.jsonl> <YYYY-MM-DD> <outDir>
 */
import { createReadStream, mkdirSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { approachStats, findHolds, findLanding, type Flight, type Pt } from '../src/lib/flight.ts'
import { pack, type PackedFlight } from '../src/lib/codec.ts'
import { distNm } from '../src/lib/geo.ts'
import { RUNWAY_ENDS, endsFor } from '../src/data/runways.ts'

const [input, day, outDir] = process.argv.slice(2)
const day0 = Date.parse(day + 'T00:00:00Z') / 1000
/** EGM geoid height near Toronto is about -36 m, so MSL = ellipsoidal height + 118 ft. */
const GEOID_FT = 118
const C = { lat: 43.6777, lon: -79.6248 }

type Raw = [number, number, number, number | 'ground' | null, number | null, number | null, number, number | null, any, string, number | null, number | null, number | null, number | null]

function flights(o: any): Flight[] {
  const out: Flight[] = []
  let cur: Flight | null = null
  let last: Pt | null = null
  for (const q of o.trace as Raw[]) {
    const t = o.ts + q[0]
    if (q[9]?.startsWith('mode_s') || q[3] === null || q[4] === null) continue
    const cs = (q[8]?.flight ?? '').trim()
    if (!cur || !last || t - last.t > 600 || (cs && cur.cs && cs !== cur.cs)) {
      cur = { hex: o.hex, cs, reg: o.r ?? '', type: o.t ?? '', pts: [] }
      out.push(cur)
      last = null
    }
    if (cs) cur.cs = cs
    const ground = q[3] === 'ground'
    const pt: Pt = {
      t, lat: q[1], lon: q[2], alt: ground ? 0 : (q[3] as number), ground: ground || undefined,
      msl: !ground && typeof q[10] === 'number' ? q[10] + GEOID_FT : undefined,
      gs: q[4], trk: q[5] ?? last?.trk ?? 0, vr: q[7] ?? 0, ias: q[12] ?? undefined, roll: q[13] ?? undefined,
    }
    if (last && t - last.t < 1) continue
    cur.pts.push(pt)
    last = pt
  }
  return out.filter((f) => f.pts.length >= 5)
}

/** Keep points that matter: turns, altitude changes and at least one every `max` seconds. */
function thin(pts: Pt[], max: number, near: number) {
  let a = pts[0]
  return pts.filter((p, i) => {
    const dt = p.t - a.t
    const turn = Math.abs(((p.trk - a.trk + 540) % 360) - 180)
    const keep = i === 0 || i === pts.length - 1 || dt >= max || (dt >= near && (turn > 4 || !!p.ground !== !!a.ground))
    if (keep) a = p
    return keep
  })
}

const hours: PackedFlight[][] = Array.from({ length: 24 }, () => [])
const index: any[] = []
const tracks: Record<string, Record<string, PackedFlight>> = {}
const holds: any[] = []
const wind = new Map<string, { u: number; v: number; n: number }>()
let nFlights = 0

for await (const line of createInterface({ input: createReadStream(input) })) {
  const o = JSON.parse(line)
  for (const q of o.trace as Raw[]) {
    const d = q[8]
    if (d && typeof d.ws === 'number' && typeof q[3] === 'number' && distNm(q[1], q[2], C.lat, C.lon) < 45) {
      const h = Math.floor((o.ts + q[0] - day0) / 3600)
      const band = Math.round(q[3] / 3000) * 3000
      const w = wind.get(`${h}|${band}`) ?? { u: 0, v: 0, n: 0 }
      w.u += d.ws * Math.sin((d.wd * Math.PI) / 180); w.v += d.ws * Math.cos((d.wd * Math.PI) / 180); w.n++
      wind.set(`${h}|${band}`, w)
    }
  }
  for (const f of flights(o)) {
    if (!f.pts.some((p) => !p.ground)) continue
    nFlights++
    // Traffic replay: within 45 nm, split into UTC hours with a little overlap for trails.
    const vis = f.pts.filter((p) => distNm(p.lat, p.lon, C.lat, C.lon) < 45 && !(p.ground && p.gs < 3))
    for (let h = 0; h < 24; h++) {
      const seg = vis.filter((p) => p.t >= day0 + h * 3600 - 240 && p.t < day0 + (h + 1) * 3600)
      if (seg.length >= 4 && seg.at(-1)!.t >= day0 + h * 3600) {
        const th = thin(seg, 24, 7).map((p) => ({ ...p, msl: undefined, ias: undefined, roll: undefined }))
        hours[h].push(pack({ ...f, pts: th }, day0))
      }
    }
    // Split at ground stops so that each landing is analysed separately.
    let start = 0
    const legs: Pt[][] = []
    f.pts.forEach((p, i) => {
      if (i && p.ground && f.pts[i - 1].ground && start < i - 1 && !f.pts[i - 2]?.ground) { legs.push(f.pts.slice(start, i + 1)); start = i }
    })
    legs.push(f.pts.slice(start))
    for (const leg of legs) {
      if (leg.length < 20) continue
      for (const ap of ['CYYZ', 'CYTZ', 'CYHM']) {
        const land = findLanding(leg, endsFor(ap))
        if (!land) continue
        const s = approachStats(leg, land)
        const tL = leg[land.i].t
        if (!(tL >= day0 && tL < day0 + 86400) || Number.isNaN(s.gsFinal)) break
        const from = leg.findIndex((p) => p.t > tL - 1500 && distNm(p.lat, p.lon, land.runway.lat, land.runway.lon) < 42)
        const pts = thin(leg.slice(from, land.i + 1), 9, 3)
        const id = `${f.hex}-${Math.round(tL - day0)}`
        const r1 = (x: number) => Math.round(x * 10) / 10
        index.push({ id, cs: f.cs, reg: f.reg, type: f.type, ap, rwy: land.runway.id, t: Math.round(tL), finalNm: r1(s.finalNm), dur: Math.round(s.durationS),
          gs: Math.round(s.gsFinal), vs: Math.round(s.vsFinal), ang: Math.round(s.angle * 100) / 100, alt: Math.round(s.interceptAlt / 100) * 100,
          turn: s.minTurnNm === null ? null : Math.round(s.minTurnNm * 100) / 100, bank: Math.round(s.maxBank) })
        ;(tracks[`${ap}-${land.runway.id}`] ??= {})[id] = pack({ ...f, pts }, day0)
        break
      }
    }
    for (const h of findHolds(f.pts)) {
      const a = f.pts[h.i0]
      if (a.t < day0 || a.t >= day0 + 86400 || distNm(h.lat, h.lon, C.lat, C.lon) > 60) continue
      if (h.kind === 'circuit' && h.laps < 4) continue
      const pts = f.pts.slice(Math.max(0, h.i0 - 25), Math.min(f.pts.length, h.i1 + 25))
      holds.push({ kind: h.kind, laps: h.laps, dir: h.dir, lapS: Math.round(h.lapS), straight: +h.straight.toFixed(2), altMin: h.altMin, altMax: h.altMax,
        t0: Math.round(a.t), t1: Math.round(f.pts[h.i1].t), lat: +h.lat.toFixed(4), lon: +h.lon.toFixed(4), track: pack({ ...f, pts: thin(pts, 12, 4) }, day0) })
    }
  }
}

mkdirSync(outDir, { recursive: true })
const put = (name: string, v: unknown) => { const s = JSON.stringify(v); writeFileSync(`${outDir}/${name}`, s); return s.length }
let total = 0
hours.forEach((h, i) => (total += put(`h${String(i).padStart(2, '0')}.json`, h)))
for (const [k, v] of Object.entries(tracks)) total += put(`trk-${k}.json`, v)
holds.sort((a, b) => a.t0 - b.t0)
total += put('holds.json', holds)
index.sort((a, b) => a.t - b.t)
const winds = [...wind].filter(([, w]) => w.n >= 8).map(([k, w]) => {
  const [h, band] = k.split('|').map(Number)
  return { h, alt: band, ws: Math.round(Math.hypot(w.u, w.v) / w.n), wd: Math.round(((Math.atan2(w.u, w.v) * 180) / Math.PI + 360) % 360), n: w.n }
}).sort((a, b) => a.h - b.h || a.alt - b.alt)
total += put('index.json', { date: day, day0, flights: nFlights, hourly: hours.map((h) => h.length), approaches: index, winds,
  source: 'adsb.lol globe_history, ODbL 1.0' })
const by: Record<string, number> = {}
for (const a of index) by[`${a.ap} ${a.rwy}`] = (by[`${a.ap} ${a.rwy}`] ?? 0) + 1
const kinds: Record<string, number> = {}
for (const h of holds) kinds[h.kind] = (kinds[h.kind] ?? 0) + 1
console.log(day, { flights: nFlights, approaches: index.length, by, kinds, MB: total / 1e6, runwayEnds: RUNWAY_ENDS.length })
