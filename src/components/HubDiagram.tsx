import type { HubNote, Ils } from '@/data/hubNotes'
import { stripHdg, type Strip } from '@/lib/airfield'
import { D2R } from '@/lib/geo'

/** Ordinal ramp for approach categories, light for the most capable. */
export const ILS_COLOR: Record<Ils, string> = { III: '#e9f6ff', II: '#7cc4ff', SA: '#4a9be6', I: '#2f6fb3', ILS: '#8a7a5c', LOC: '#6a5f7d' }
export const ILS_TEXT: Record<Ils, string> = { III: 'CAT III', II: 'CAT II', SA: 'Special CAT I or II', I: 'CAT I', ILS: 'ILS, category not confirmed', LOC: 'Localizer only' }
export const ilsAt = (n: HubNote | undefined, end: string) => (n && (Object.keys(n.ils) as Ils[]).find((k) => n.ils[k]!.split(' ').includes(end))) || null

/** North-up runway plan. A feather before a threshold shows the approach to it, coloured by ILS category. */
export function HubDiagram({ name, runways, note, wind, bare }: { name: string; runways: Strip[]; note?: HubNote; wind?: { from: number; kt: number }; bare?: boolean }) {
  const rs = runways.filter((r) => r.a && r.b)
  const kx = 111.32 * Math.cos(rs[0].a![0] * D2R)
  const xy = ([la, lo]: [number, number]) => [lo * kx, la * 110.95]
  const pts = rs.flatMap((r) => [xy(r.a!), xy(r.b!)]), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1])
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2
  const W = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 2.5) * (bare ? 1.15 : 1.62), k = 400 / W
  const P = (q: [number, number]) => { const [x, y] = xy(q); return [200 + (x - cx) * k, 200 - (y - cy) * k] }
  const used: [number, number][] = [], labels: [number, number, string][] = []
  const kinds = [...new Set(rs.flatMap((r) => r.ids.map((e) => ilsAt(note, e))).filter((x): x is Ils => !!x))]
  return (
    <div>
      <svg viewBox={bare ? '0 0 400 400' : '0 -44 400 444'} className="w-full" role="img" aria-label={`Runway plan of ${name}, north up: ${runways.map((r) => r.ids.join('/')).join(', ')}`}>
        {rs.map((r) => {
          const p = P(r.a!), q = P(r.b!), w = Math.max(bare ? 7 : 5, r.w * 0.0003048 * k), L = Math.hypot(q[0] - p[0], q[1] - p[1]), ang = Math.atan2(q[1] - p[1], q[0] - p[0])
          const end = (at: number[], s: 1 | -1, id: string) => {
            const c = ilsAt(note, id), ux = Math.cos(ang) * s, uy = Math.sin(ang) * s, F = 46
            const tip = [at[0] + ux * 3, at[1] + uy * 3], far = [at[0] + ux * F, at[1] + uy * F]
            const d = c && c !== 'LOC' ? F + 13 : 15
            let x = at[0] + ux * d, y = at[1] + uy * d + 5
            for (let i = 0; i < 6 && used.some(([u, v]) => Math.abs(u - x) < 25 && Math.abs(v - y) < 14); i++) { x += ux * 5; y += Math.abs(uy) > 0.7 ? uy * 15 : 14 }
            used.push([x, y]); labels.push([x, y, id])
            return <g key={id}>
              {c && <path d={`M${tip[0]} ${tip[1]}L${far[0] - uy * 7} ${far[1] + ux * 7}L${far[0] + uy * 7} ${far[1] - ux * 7}Z`} fill={ILS_COLOR[c]} fillOpacity={c === 'III' ? 0.75 : 0.62}><title>{`${id}: ${ILS_TEXT[c]}`}</title></path>}
            </g>
          }
          return <g key={r.ids[0]}>
            {!bare && <>{end(p, -1, r.ids[0])}{end(q, 1, r.ids[1])}</>}
            <g transform={`translate(${p[0]} ${p[1]}) rotate(${ang / D2R})`}><rect y={-w / 2} width={L} height={w} fill="#4d6a93" stroke="#a9c8ee" strokeWidth={bare ? 1.6 : 0.8} />{!bare && <line x1="6" x2={L - 6} y1="0" y2="0" stroke="#fff" strokeWidth=".9" strokeDasharray="6 5" />}</g>
          </g>
        })}
        {labels.map(([x, y, id]) => <text key={id} x={x} y={y} textAnchor="middle" fontSize="13.5" fill="#e9f1fc" stroke="#0a1a33" strokeWidth="3.5" strokeLinejoin="round" paintOrder="stroke">{id}</text>)}
        {!bare && <>
          <g transform="translate(374 -20)"><path d="M0-18L6 6L0 2L-6 6Z" fill="#e9f1fc" /><text y="20" textAnchor="middle" fontSize="13" fill="#e9f1fc">N</text></g>
          {wind && <g transform="translate(24 -20)"><path d="M0-20L6 13L0 8L-6 13Z" fill="#1fa088" transform={`rotate(${wind.from + 180})`} /><text x="20" y="5" fontSize="13" fill="#9db2cf">Wind {Math.round(wind.kt)} kt</text></g>}
          <line x1="14" x2={14 + k} y1="388" y2="388" stroke="#9db2cf" strokeWidth="2" /><text x={21 + k} y="392" fontSize="13" fill="#9db2cf">1 km</text>
        </>}
      </svg>
      {!bare && kinds.length > 0 && <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-mute">{(['III', 'II', 'SA', 'I', 'ILS', 'LOC'] as Ils[]).filter((x) => kinds.includes(x)).map((x) => <li key={x} className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: ILS_COLOR[x] }} />{ILS_TEXT[x]}</li>)}</ul>}
    </div>
  )
}
export { stripHdg }
