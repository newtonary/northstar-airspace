import { useId, useMemo, useState } from 'react'
import { useWidth } from './ui'

/** Validated for the dark surface (#0b1a30): lightness band, chroma, colour-vision separation and contrast. */
export const SERIES = ['#3a93dc', '#cc7d2a', '#1fa088', '#b566d2']

export interface Series { name: string; data: [number, number | null][]; color?: string; dash?: boolean; area?: boolean; bars?: boolean }

export function ticks(lo: number, hi: number, n = 5) {
  if (!(hi > lo)) return [lo]
  const raw = (hi - lo) / n
  const mag = 10 ** Math.floor(Math.log10(raw))
  const s = [1, 2, 2.5, 5, 10].find((k) => k * mag >= raw)! * mag
  const out: number[] = []
  for (let v = Math.ceil(lo / s - 1e-9) * s; v <= hi + s * 1e-6; v += s) out.push(+v.toFixed(10))
  return out
}

interface Props {
  series: Series[]
  height?: number
  x?: [number, number]
  y?: [number, number]
  xFmt?: (v: number) => string
  yFmt?: (v: number) => string
  xTicks?: number[]
  xLabel?: string
  yLabel?: string
  label: string
  /** Linked cursor position in x units, for synchronised charts. */
  cursor?: number | null
  onCursor?: (x: number | null) => void
  /** Shaded x ranges with a name. */
  bands?: { from: number; to: number; label?: string; color?: string }[]
  marks?: { x: number; y: number; label: string }[]
  /** Shaded areas between a low and a high value. */
  ranges?: { name: string; data: [number, number, number][]; color?: string; opacity?: number }[]
  /** Shown while there is nothing to draw. */
  empty?: string
}

/** Line, area and bar chart with a crosshair, hover readout and a table view. */
export function Chart({ series, height = 210, x, y, xFmt = String, yFmt = (v) => String(+v.toFixed(2)), xTicks, xLabel, yLabel, label, cursor, onCursor, bands, marks, ranges, empty = 'No data to plot.' }: Props) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const [hov, setHov] = useState<number | null>(null)
  const id = useId()
  const pts = series.flatMap((s) => s.data).filter((d) => Number.isFinite(d[1])) as [number, number][]
  for (const r of ranges ?? []) for (const [a, lo, hi] of r.data) pts.push([a, lo], [a, hi])
  const [x0, x1] = x ?? [Math.min(...pts.map((d) => d[0])), Math.max(...pts.map((d) => d[0]))]
  const [y0, y1] = useMemo(() => {
    if (y) return y
    let lo = Math.min(...pts.map((d) => d[1])), hi = Math.max(...pts.map((d) => d[1]))
    if (series.some((s) => s.bars || s.area)) lo = Math.min(0, lo)
    if (lo === hi) { lo -= 1; hi += 1 }
    const pad = (hi - lo) * 0.06
    return [lo === 0 ? 0 : lo - pad, hi + pad]
  }, [series, ranges, y]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!pts.length) return <div ref={ref} className="grid place-items-center text-[14px] text-dim" style={{ height }}>{empty}</div>
  const L = 46, R = 10, T = yLabel ? 22 : 10, B = xLabel ? 38 : 24
  const W = Math.max(60, w - L - R), H = height - T - B
  const X = (v: number) => L + ((v - x0) / (x1 - x0 || 1)) * W
  const Y = (v: number) => T + H - ((v - y0) / (y1 - y0 || 1)) * H
  const at = cursor ?? hov
  const nearest = (d: Series['data'], v: number) => d.reduce((a, b) => (Math.abs(b[0] - v) < Math.abs(a[0] - v) ? b : a), d[0])
  /** Value at the cursor: interpolated along lines, nearest for bars, nothing outside the data. */
  const read = (s: Series, v: number): [number, number | null] => {
    if (s.bars) return nearest(s.data, v)
    for (let i = 1; i < s.data.length; i++) {
      const [a, p] = s.data[i - 1], [b, q] = s.data[i]
      if ((v - a) * (v - b) <= 0) return p === null || q === null || a === b ? (Math.abs(v - a) < Math.abs(v - b) ? [a, p] : [b, q]) : [v, p + ((q - p) * (v - a)) / (b - a)]
    }
    return [v, null]
  }
  const snap = at === null || at === undefined ? null : at
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const v = x0 + ((e.clientX - r.left - L) / W) * (x1 - x0)
    const c = Math.max(Math.min(x0, x1), Math.min(Math.max(x0, x1), v))
    setHov(c); onCursor?.(c)
  }
  const path = (d: Series['data']) => {
    let s = '', pen = false
    for (const [a, b] of d) { if (b === null || Number.isNaN(b)) { pen = false; continue } s += `${pen ? 'L' : 'M'}${X(a).toFixed(1)} ${Y(b).toFixed(1)}`; pen = true }
    return s
  }
  const col = (s: Series, i: number) => s.color ?? SERIES[i % SERIES.length]
  return (
    <div ref={ref} className="relative">
      {series.length > 1 && (
        <div className="mb-1 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-mute">{series.map((s, i) => (
          <span key={s.name} className="inline-flex items-center gap-1.5"><svg width="18" height="8"><line x1="0" x2="18" y1="4" y2="4" stroke={col(s, i)} strokeWidth="2.500" strokeDasharray={s.dash ? '4 3' : undefined} /></svg>{s.name}</span>))}</div>
      )}
      {w > 0 && <svg width={w} height={height} role="img" aria-label={label} onPointerMove={move} onPointerLeave={() => { setHov(null); onCursor?.(null) }} style={{ touchAction: 'pan-y', display: 'block' }}>
        <defs><clipPath id={id}><rect x={L} y={T - 4} width={W} height={H + 8} /></clipPath></defs>
        {bands?.map((b, i) => { const a = X(b.from), c = X(b.to), l = Math.min(a, c), ww = Math.abs(c - a); return <g key={i}><rect x={l} y={T} width={ww} height={H} fill={b.color ?? '#4aa8f0'} opacity=".09" />{b.label && ww > b.label.length * 6.500 && <text x={l + ww / 2} y={T + 12} textAnchor="middle" fontSize="12" fill="#9db2cf">{b.label}</text>}</g> })}
        {ticks(y0, y1, Math.max(2, Math.round(H / 46))).map((t) => <g key={t}><line x1={L} x2={L + W} y1={Y(t)} y2={Y(t)} stroke="rgb(142 184 235 / .1)" /><text x={L - 7} y={Y(t) + 4} textAnchor="end" fontSize="12" fill="#7f96b6">{yFmt(t)}</text></g>)}
        {(xTicks ?? ticks(Math.min(x0, x1), Math.max(x0, x1), Math.max(2, Math.round(W / 90)))).filter((t, i, all) => i !== all.length - 2 || X(all[i + 1]) <= w - 14 || X(all[i + 1]) - X(t) > 62).map((t) => <text key={t} x={X(t)} y={T + H + 17} textAnchor={X(t) > w - 14 ? 'end' : 'middle'} fontSize="12" fill="#7f96b6">{xFmt(t)}</text>)}
        {xLabel && <text x={L + W / 2} y={height - 4} textAnchor="middle" fontSize="12" fill="#7f96b6">{xLabel}</text>}
        {yLabel && <text x={4} y={12} fontSize="12" fill="#7f96b6">{yLabel}</text>}
        <g clipPath={`url(#${id})`}>
          {ranges?.map((r) => r.data.length > 1 && <path key={r.name} d={'M' + r.data.map(([a, , hi]) => `${X(a).toFixed(1)} ${Y(hi).toFixed(1)}`).join('L') + 'L' + [...r.data].reverse().map(([a, lo]) => `${X(a).toFixed(1)} ${Y(lo).toFixed(1)}`).join('L') + 'Z'} fill={r.color ?? SERIES[0]} opacity={r.opacity ?? 0.2} />)}
          {series.map((s, i) => s.bars ? (
            <g key={s.name}>{s.data.map(([a, b]) => b ? <rect key={a} x={X(a) - Math.max(1.500, W / s.data.length / 2 - 1)} width={Math.max(3, W / s.data.length - 2)} y={Math.min(Y(b), Y(0))} height={Math.abs(Y(0) - Y(b))} rx="2" fill={col(s, i)} opacity={snap !== null && nearest(s.data, snap)[0] === a ? 1 : 0.8} /> : null)}</g>
          ) : (
            <g key={s.name}>
              {s.area && <path d={path(s.data) + `L${X(s.data.at(-1)![0])} ${Y(Math.max(y0, 0))}L${X(s.data[0][0])} ${Y(Math.max(y0, 0))}Z`} fill={col(s, i)} opacity=".16" />}
              <path d={path(s.data)} fill="none" stroke={col(s, i)} strokeWidth="2" strokeLinejoin="round" strokeDasharray={s.dash ? '5 4' : undefined} />
            </g>
          ))}
        </g>
        {marks?.map((m) => <g key={m.label}><circle cx={X(m.x)} cy={Y(m.y)} r="5" fill="#e9f1fc" stroke="#0b1a30" strokeWidth="2" /><text x={X(m.x) + (X(m.x) > L + W * 0.7 ? -9 : 9)} y={Y(m.y) - 8} textAnchor={X(m.x) > L + W * 0.7 ? 'end' : 'start'} fontSize="13" fill="#e9f1fc">{m.label}</text></g>)}
        {snap !== null && snap >= Math.min(x0, x1) && snap <= Math.max(x0, x1) && <g>
          <line x1={X(snap)} x2={X(snap)} y1={T} y2={T + H} stroke="#cfe3f8" strokeOpacity=".5" />
          {series.map((s, i) => { const n = read(s, snap); return n[1] === null || Number.isNaN(n[1]) || s.bars ? null : <circle key={s.name} cx={X(n[0])} cy={Y(n[1])} r="4.500" fill={col(s, i)} stroke="#0b1a30" strokeWidth="2" /> })}
        </g>}
      </svg>}
      {snap !== null && w > 0 && (
        <div className="pointer-events-none absolute z-20 rounded-lg border border-line bg-[#0b1a30] px-2.5 py-1.5 text-[13px] leading-snug shadow-lg" style={{ top: T + (series.length > 1 ? 24 : 0), ...(X(snap) > w / 2 ? { right: w - X(snap) + 10 } : { left: X(snap) + 10 }) }}>
          <div className="text-dim">{xFmt(+snap.toFixed(2))}</div>
          {series.map((s) => { const n = read(s, snap); return n[1] === null && series.length > 1 ? null : <div key={s.name}>{series.length > 1 && <span className="text-mute">{s.name}: </span>}{n[1] === null ? 'n/a' : yFmt(n[1])}</div> })}
          {ranges?.map((r) => { const n = r.data.reduce((a, b) => (Math.abs(b[0] - snap) < Math.abs(a[0] - snap) ? b : a), r.data[0]); return n && <div key={r.name}><span className="text-mute">{r.name}: </span>{yFmt(n[1])} to {yFmt(n[2])}</div> })}
        </div>
      )}
    </div>
  )
}
