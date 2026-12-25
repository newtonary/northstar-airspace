import type { ReactNode } from 'react'
import { AIRCRAFT, type AircraftType } from '@/data/aircraft'

/** Frame for an interactive figure: drawing on the left, controls on the right. */
export function Lab({ title, controls, children, note }: { title: string; controls?: ReactNode; children: ReactNode; note?: ReactNode }) {
  return (
    <figure className="wide panel my-7 p-5 font-sans text-[15px] leading-normal text-ink">
      <h3 className="!m-0 !mb-4 !text-[20px]">{title}</h3>
      <div className={controls ? 'grid gap-6 lg:grid-cols-[1fr_270px]' : ''}>
        <div>{children}</div>
        {controls && <div className="space-y-3">{controls}</div>}
      </div>
      {note && <figcaption className="mt-4 max-w-[78ch] text-[14px] leading-snug text-mute">{note}</figcaption>}
    </figure>
  )
}

export function TypeSelect({ value, set, filter, label = 'Aircraft' }: { value: AircraftType; set: (a: AircraftType) => void; filter?: (a: AircraftType) => boolean; label?: string }) {
  return (
    <label className="block text-[14px]"><span className="text-mute">{label}</span>
      <select className="field mt-1 w-full" value={value.id} onChange={(e) => set(AIRCRAFT.find((a) => a.id === e.target.value)!)}>
        {AIRCRAFT.filter(filter ?? (() => true)).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>
    </label>
  )
}

export const byId = (id: string) => AIRCRAFT.find((a) => a.id === id)!

/** Arrow for SVG diagrams. */
export function Arrow({ x, y, dx, dy, color, label, at = 'end', width = 3 }: { x: number; y: number; dx: number; dy: number; color: string; label?: string; at?: 'start' | 'end' | 'middle'; width?: number }) {
  const L = Math.hypot(dx, dy)
  if (L < 2) return null
  const t = Math.atan2(dy, dx), s = Math.min(11, L * 0.6)
  const X = x + dx, Y = y + dy
  const tip = (d: number) => `${X - s * Math.cos(t + d)},${Y - s * Math.sin(t + d)}`
  return (
    <g>
      <line x1={x} y1={y} x2={X - s * 0.7 * Math.cos(t)} y2={Y - s * 0.7 * Math.sin(t)} stroke={color} strokeWidth={width} strokeLinecap="round" />
      <polygon points={`${tip(0.42)} ${X},${Y} ${tip(-0.42)}`} fill={color} />
      {label && <text x={X + (Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) * 8 : 10)} y={Y + (Math.abs(dy) > Math.abs(dx) ? Math.sign(dy) * 6 + (dy > 0 ? 8 : 0) : 5)} textAnchor={Math.abs(dx) > Math.abs(dy) && dx < 0 ? 'end' : at === 'end' ? 'start' : at} fill="#e9f1fc" fontSize="15">{label}</text>}
    </g>
  )
}

/** Side view of a low-wing twin jet, nose to the left, centred on 0,0 and 200 units long. */
export const JetSide = ({ fill = '#c9dcf3' }: { fill?: string }) => (
  <g>
    <path d="M-100 3C-97-5-86-11-72-12L62-12C80-12 92-9 100-5L98-1C84 5 68 10 48 11L-72 11C-86 11-98 9-100 3Z" fill={fill} />
    <path d="M58-11L82-46L95-46L90-8Z" fill="#7fa6d6" />
    <path d="M74-4L98-12L104-12L92-2Z" fill="#a9c4e6" />
    <path d="M-22 6L30 13L40 13L8 4Z" fill="#5f88bd" />
    <rect x="-24" y="10" width="26" height="10" rx="5" fill="#8fb1da" /><rect x="-24" y="10" width="5" height="10" rx="2" fill="#38598a" />
    <path d="M-92-5L-84-9L-79-9L-80-4Z" fill="#16315a" />
    <path d="M-68-4H56" stroke="#38598a" strokeWidth="2" strokeDasharray="2.500 3.500" />
  </g>
)
