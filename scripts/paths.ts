// Build public/archive/DAY/paths.json: every airborne path of a day, simplified, for the whole-day map layer.
// usage: node --experimental-strip-types scripts/paths.ts DAY...
import fs from 'node:fs'
import { unpack, type PackedFlight } from '../src/lib/codec.ts'

type P = { t: number; lat: number; lon: number; alt: number }
const KX = 60 * Math.cos((43.6 * Math.PI) / 180), TOL = 0.045 // nautical miles; 1,000 ft counts as 0.3 nm
const xyz = (p: P) => [p.lon * KX, p.lat * 60, p.alt * 0.0003]
function simplify(p: P[]): P[] {
  const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1
  const st: [number, number][] = [[0, p.length - 1]]
  while (st.length) {
    const [i, j] = st.pop()!
    const a = xyz(p[i]), b = xyz(p[j]), d = b.map((v, k) => v - a[k]), l = d.reduce((s, v) => s + v * v, 0) || 1e-12
    let best = 0, at = -1
    for (let k = i + 1; k < j; k++) {
      const c = xyz(p[k]), u = Math.max(0, Math.min(1, c.reduce((s, v, m) => s + (v - a[m]) * d[m], 0) / l))
      const e = Math.hypot(...c.map((v, m) => v - a[m] - u * d[m]))
      if (e > best) { best = e; at = k }
    }
    if (best > TOL) { keep[at] = 1; st.push([i, at], [at, j]) }
  }
  return p.filter((_, i) => keep[i])
}
for (const day of process.argv.slice(2)) {
  const dir = `public/archive/${day}`, all = new Map<string, Map<number, P>>()
  for (let h = 0; h < 24; h++) for (const f of JSON.parse(fs.readFileSync(`${dir}/h${String(h).padStart(2, '0')}.json`, 'utf8')) as PackedFlight[]) {
    const m = all.get(f.h) ?? new Map<number, P>(); all.set(f.h, m)
    for (const q of unpack(f, 0).pts) if (!q.ground) m.set(q.t, { t: q.t, lat: q.lat, lon: q.lon, alt: q.alt })
  }
  const out: number[][] = []
  for (const m of all.values()) {
    const p = [...m.values()].sort((a, b) => a.t - b.t)
    for (let i = 0, s = 0; i < p.length; i++) if (i === p.length - 1 || p[i + 1].t - p[i].t > 120) {
      const seg = p.slice(s, i + 1); s = i + 1
      if (seg.length < 5) continue
      // Columns: seconds / 10, latitude and longitude in 1e-4 degrees, altitude in hundreds of feet. Each is delta coded.
      const q = simplify(seg).map((v) => [Math.round(v.t / 10), Math.round(v.lat * 1e4), Math.round(v.lon * 1e4), Math.round(v.alt / 100)])
      out.push(q.flatMap((v, k) => (k ? v.map((x, c) => x - q[k - 1][c]) : v)))
    }
  }
  fs.writeFileSync(`${dir}/paths.json`, JSON.stringify(out))
  console.log(day, out.length, 'paths', out.reduce((s, x) => s + x.length / 4, 0), 'points')
}
