import { useMemo } from 'react'
import { plan, SIZE, type Shape } from '@/lib/planform'
import { look } from '@/data/fleet'

/** The map symbol for a type, as an inline picture, nose up. */
export function Symbol({ type, category, shape, size = 40, color = '#fff', className }: { type?: string; category?: string; shape?: Shape; size?: number; color?: string; className?: string }) {
  const s = shape ?? look(type ?? '', category).shape
  const all = useMemo(() => plan(s).map((q) => ({ k: q.k, big: q.p.length > 20, d: 'M' + q.p.map(([x, y]) => `${x.toFixed(2)} ${(-y).toFixed(2)}`).join('L') + 'Z' })), [s])
  const v = SIZE[s] * 1.12, w = v * 0.008
  return <svg width={size} height={size} viewBox={`${-v / 2} ${-v / 2} ${v} ${v}`} className={className} aria-hidden>
    {all.map((q, i) => q.k === 'line' ? <path key={i} d={q.d} fill="none" stroke="#04101f" strokeWidth={w} /> : <path key={i} d={q.d} fill={color} fillOpacity={q.k === 'disc' ? (q.big ? 0.22 : 0.7) : 1} stroke={q.k === 'disc' ? color : '#04101f'} strokeOpacity={0.6} strokeWidth={w} />)}
  </svg>
}
