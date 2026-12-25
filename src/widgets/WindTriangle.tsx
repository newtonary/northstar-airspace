import { airVector } from '@/lib/aero'
import { D2R } from '@/lib/geo'

/** V_ground = V_air + V_wind, drawn to scale with north up. */
export function WindTriangle({ gs, trk, ws, wd, tas }: { gs: number; trk: number; ws: number; wd: number; tas?: number }) {
  const av = airVector(gs, trk, ws, wd)
  const g = [gs * Math.sin(trk * D2R), -gs * Math.cos(trk * D2R)]
  const a = [av.tas * Math.sin(av.heading * D2R), -av.tas * Math.cos(av.heading * D2R)]
  const xs = [0, g[0], a[0]], ys = [0, g[1], a[1]]
  const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys)
  const k = Math.min(300 / Math.max(w, 1), 130 / Math.max(h, 1))
  const ox = 180 - ((Math.max(...xs) + Math.min(...xs)) / 2) * k, oy = 95 - ((Math.max(...ys) + Math.min(...ys)) / 2) * k
  const P = (p: number[]) => [ox + p[0] * k, oy + p[1] * k]
  const O = P([0, 0]), G = P(g), A = P(a)
  const arrow = (p: number[], q: number[], c: string, dash?: string) => {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1])
    if (L < 2) return null
    const t = Math.atan2(q[1] - p[1], q[0] - p[0]), s = Math.min(9, L * 0.6)
    const tip = (d: number) => `${q[0] - s * Math.cos(t + d)} ${q[1] - s * Math.sin(t + d)}`
    return <g stroke={c} strokeWidth="2.600" fill="none" strokeLinecap="round"><path d={`M${p}L${q}`} strokeDasharray={dash} /><path d={`M${tip(0.42)}L${q}L${tip(-0.42)}`} /></g>
  }
  return (
    <figure>
      <svg viewBox="0 0 360 190" className="w-full" role="img" aria-label={`Ground vector ${Math.round(gs)} knots, wind ${Math.round(ws)} knots, air vector ${Math.round(av.tas)} knots`}>
        {arrow(O, A, '#cc7d2a', '6 5')}{arrow(A, G, '#1fa088')}{arrow(O, G, '#8ecbff')}
      </svg>
      <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-mute">
        <span><b className="mr-1.5 inline-block h-[3px] w-4 align-middle" style={{ background: '#8ecbff' }} />Ground {Math.round(gs)} kt</span>
        <span><b className="mr-1.5 inline-block h-[3px] w-4 align-middle" style={{ background: '#1fa088' }} />Wind {Math.round(ws)} kt</span>
        <span><b className="mr-1.5 inline-block h-[3px] w-4 align-middle" style={{ background: '#cc7d2a' }} />Air {Math.round(av.tas)} kt{tas ? ` (reported ${Math.round(tas)})` : ''}, heading {Math.round(av.heading)}°</span>
      </figcaption>
    </figure>
  )
}
