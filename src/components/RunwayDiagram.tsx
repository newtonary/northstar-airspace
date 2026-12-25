import { RUNWAYS } from '@/data/runways'
import { airport } from '@/data/airports'
import { D2R } from '@/lib/geo'

/** North-up runway layout drawn to scale from threshold coordinates. `widthKm` fixes the scale so that airports can be compared. */
export function RunwayDiagram({ icao, widthKm, wind }: { icao: string; widthKm?: number; wind?: { from: number; kt: number } }) {
  const a = airport(icao)!, rs = RUNWAYS.filter((r) => r.airport === icao)
  const kx = 111.32 * Math.cos(a.lat * D2R)
  const pts = rs.flatMap((r) => [r.a, r.b]).map(([la, lo]) => [lo * kx, la * 110.95])
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1])
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2
  const W = widthKm ?? Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * 1.4
  const k = 400 / W, P = ([la, lo]: [number, number]) => [200 + (lo * kx - cx) * k, 200 - (la * 110.95 - cy) * k]
  const used: [number, number][] = []
  return (
    <svg viewBox="0 0 400 400" className="w-full" role="img" aria-label={`Runway layout at ${a.name}, north up`}>
      {rs.map((r) => {
        const p = P(r.a), q = P(r.b), w = Math.max(5, (r.widthFt * 0.0003048) * k), L = Math.hypot(q[0] - p[0], q[1] - p[1]), ang = Math.atan2(q[1] - p[1], q[0] - p[0])
        const lab = (at: number[], s: number, t: string) => {
          const x = at[0] + Math.cos(ang) * 17 * s; let y = at[1] + Math.sin(ang) * 17 * s + 5
          while (used.some(([u, v]) => Math.abs(u - x) < 24 && Math.abs(v - y) < 15)) y += 4
          used.push([x, y])
          return <text x={x} y={y} textAnchor="middle" fontSize="15" fill="#e9f1fc">{t}</text>
        }
        return <g key={r.ids[0]}><g transform={`translate(${p[0]} ${p[1]}) rotate(${ang / D2R})`}><rect y={-w / 2} width={L} height={w} fill="#4d6a93" stroke="#a9c8ee" strokeWidth=".8" /><line x1="8" x2={L - 8} y1="0" y2="0" stroke="#fff" strokeWidth="1" strokeDasharray="7 6" /></g>{lab(p, -1, r.ids[0])}{lab(q, 1, r.ids[1])}</g>
      })}
      <g transform="translate(368 36)"><path d="M0-20L6 6L0 2L-6 6Z" fill="#e9f1fc" /><text y="22" textAnchor="middle" fontSize="14" fill="#e9f1fc">N</text></g>
      {wind && <g transform="translate(36 36)"><path d="M0-22L6 14L0 9L-6 14Z" fill="#1fa088" transform={`rotate(${wind.from + 180})`} /><text y="40" textAnchor="middle" fontSize="14" fill="#9db2cf">{Math.round(wind.kt)} kt</text></g>}
      <line x1="20" x2={20 + k} y1="382" y2="382" stroke="#9db2cf" strokeWidth="2" /><text x={27 + k} y="387" fontSize="14" fill="#9db2cf">1 km</text>
    </svg>
  )
}
