/** node --experimental-strip-types scripts/pack_world.ts day.jsonl 2026-12-22 : writes public/world/DATE, 24 hourly files and a summary. */
import { createReadStream, mkdirSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { gzipSync } from 'node:zlib'
import { packHour, type RawTrack } from '../src/lib/worldcodec.ts'
import { airlineOf, isCargo, isMilitary, look, TYPE_NAME } from '../src/data/fleet.ts'

const [file, day] = process.argv.slice(2), out = `public/world/${day}`, d0 = Date.parse(day + 'T00:00:00Z') / 1000
mkdirSync(out, { recursive: true })
const hours: RawTrack[][] = Array.from({ length: 24 }, () => [])
const KL = ['airliner', 'regional', 'business', 'light', 'helicopter', 'other', 'unknown'], step = 600
const air: Record<string, number[]> = Object.fromEntries([...KL, 'cargo', 'military'].map((k) => [k, Array(144).fill(0)]))
const types = new Map<string, number>(), lines = new Map<string, number>(), cargo = new Map<string, number>()
const alt = Array(46).fill(0), events: unknown[] = []
let aircraft = 0, tracks = 0, nm = 0, hoursAir = 0
const add = (m: Map<string, number>, k: string, n = 1) => k && m.set(k, (m.get(k) ?? 0) + n)
for await (const l of createInterface({ input: createReadStream(file) })) {
  const d = JSON.parse(l), type: string = d.y, { klass } = look(type, d.c)
  if (/^(TWR|GND|SERV)$/.test(type) || /^C[1-5]$/.test(d.c)) continue
  const mil = isMilitary(d.h, type, !!(d.f & 1))
  aircraft++
  if (d.s.length) add(types, type)
  for (const q of d.q) if (q[2] - q[1] >= 45 && q[5] > 0) events.push({ code: q[0], t0: Math.round(q[1]), t1: Math.round(q[2]), lat: q[3], lon: q[4], alt: q[5], cs: q[6], hex: d.h, type, reg: d.r, mil })
  for (const [cs, p] of d.s as [string, [number, number, number, number][]][]) {
    tracks++
    const a = airlineOf(cs), cg = isCargo(cs, type), t0 = p[0][0], t1 = p.at(-1)![0]
    if (a) add(lines, a)
    if (cg && a) add(cargo, a)
    hoursAir += (t1 - t0) / 3600
    for (let i = 1; i < p.length; i++) { const k = Math.cos((p[i][1] * Math.PI) / 180), dx = ((p[i][2] - p[i - 1][2] + 540) % 360) - 180; nm += 60 * Math.hypot(p[i][1] - p[i - 1][1], dx * k) }
    for (let s = Math.max(0, Math.ceil(t0 / step)); s < 144 && s * step <= t1; s++) {
      air[klass][s]++; if (cg) air.cargo[s]++; if (mil) air.military[s]++
      let i = p.findIndex((q) => q[0] >= s * step); if (i < 0) i = p.length - 1
      alt[Math.min(45, Math.max(0, Math.floor(p[i][3] / 1000)))]++
    }
    for (let h = Math.max(0, Math.floor(t0 / 3600)); h < 24 && h * 3600 <= t1; h++) {
      const a0 = h * 3600, a1 = a0 + 3600
      let i = p.findIndex((q) => q[0] > a0) - 1, j = p.findIndex((q) => q[0] >= a1)
      if (i < 0) i = 0
      if (j < 0) j = p.length - 1
      if (j > i) hours[h].push({ hex: d.h, reg: d.r, type, cs, cat: d.c, mil, p: p.slice(i, j + 1) })
    }
  }
}
let size = 0
hours.forEach((k, h) => { k.sort((a, b) => (a.type < b.type ? -1 : a.type > b.type ? 1 : a.hex < b.hex ? -1 : 1)); const z = gzipSync(packHour(k, h * 3600), { level: 9 }); size += z.length; writeFileSync(`${out}/h${String(h).padStart(2, '0')}.nsw`, z) })
const top = (m: Map<string, number>, n: number) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n)
events.sort((a: any, b: any) => a.t0 - b.t0)
writeFileSync(`${out}/summary.json`, JSON.stringify({ day, d0, aircraft, tracks, nm: Math.round(nm), hours: Math.round(hoursAir), step, air, alt, types: top(types, 40).map(([k, n]) => [k, TYPE_NAME[k] ?? k, n]), airlines: top(lines, 60), cargo: top(cargo, 40), events }))
console.log({ aircraft, tracks, events: events.length, MB: size / 1e6, nm, peak: Math.max(...air.airliner) })
