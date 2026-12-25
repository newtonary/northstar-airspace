import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react'
import { useWidth } from '@/components/ui'
import { ticks } from '@/components/Chart'

const STOPS = [[10, 24, 46], [18, 62, 112], [44, 127, 200], [142, 203, 255], [244, 250, 255]]
/** One-hue ramp from the panel colour to white, so brighter always means more. */
export function ramp(t: number) {
  const x = Math.max(0, Math.min(1, t)) * (STOPS.length - 1), i = Math.min(STOPS.length - 2, Math.floor(x)), f = x - i
  return STOPS[i].map((v, k) => v + (STOPS[i + 1][k] - v) * f)
}

interface Props {
  label: string
  x: [number, number]
  y: [number, number]
  xLabel: string
  yLabel: string
  xFmt?: (v: number) => string
  yFmt?: (v: number) => string
  yTicks?: number[]
  height?: number
  /** Value from 0 to 1 at a point in data units, or null to leave the cell empty. */
  value: (x: number, y: number) => number | null
  /** Change this when value() would give a new picture. */
  version: unknown
  onPick?: (x: number, y: number) => void
  legend?: { title: string; lo: string; hi: string }
  children?: (X: (v: number) => number, Y: (v: number) => number) => ReactNode
}

/** A field of two variables as colour, with axes and room for lines on top. */
export function Heat({ label, x, y, xLabel, yLabel, xFmt = String, yFmt = String, yTicks, height = 340, value, version, onPick, legend, children }: Props) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const cv = useRef<HTMLCanvasElement>(null)
  const L = 46, R = 12, T = 24, B = 40, W = Math.max(40, w - L - R), H = height - T - B
  const X = (v: number) => L + ((v - x[0]) / (x[1] - x[0])) * W, Y = (v: number) => T + H - ((v - y[0]) / (y[1] - y[0])) * H
  useEffect(() => {
    const c = cv.current, g = c?.getContext('2d')
    if (!c || !g || !w) return
    const nx = Math.min(420, Math.round(W)), ny = Math.min(280, H)
    c.width = nx; c.height = ny
    const im = g.createImageData(nx, ny)
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const v = value(x[0] + ((i + 0.5) / nx) * (x[1] - x[0]), y[1] - ((j + 0.5) / ny) * (y[1] - y[0])), k = (j * nx + i) * 4
      if (v === null || !Number.isFinite(v)) continue
      const [r, gg, b] = ramp(v)
      im.data[k] = r; im.data[k + 1] = gg; im.data[k + 2] = b; im.data[k + 3] = 255
    }
    g.putImageData(im, 0, 0)
  }, [version, w > 0, W, H]) // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (e: PointerEvent<SVGSVGElement>) => {
    if (!onPick || (e.type === 'pointermove' && !e.buttons)) return
    const r = e.currentTarget.getBoundingClientRect(), c = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
    onPick(c(x[0] + ((e.clientX - r.left - L) / W) * (x[1] - x[0]), ...x), c(y[0] + ((T + H - (e.clientY - r.top)) / H) * (y[1] - y[0]), ...y))
  }
  return (
    <div ref={ref}>
      {legend && <div className="mb-2 flex items-center gap-2 text-[13px] text-mute"><span>{legend.title}</span><span>{legend.lo}</span><i className="h-2.5 w-24 rounded-sm" style={{ background: `linear-gradient(90deg, ${STOPS.map((s) => `rgb(${s})`).join(',')})` }} /><span>{legend.hi}</span></div>}
      <div className="relative" style={{ height }}>
        <canvas ref={cv} aria-hidden className="absolute rounded-[3px]" style={{ left: L, top: T, width: W, height: H, background: '#071326' }} />
        {w > 0 && <svg width={w} height={height} role="img" aria-label={label} className="absolute inset-0" style={{ touchAction: 'pan-y', cursor: onPick ? 'crosshair' : undefined }} onPointerDown={pick} onPointerMove={pick}>
          <text x={4} y={12} fontSize="12" fill="#7f96b6">{yLabel}</text>
          <text x={L + W / 2} y={height - 4} textAnchor="middle" fontSize="12" fill="#7f96b6">{xLabel}</text>
          {(yTicks ?? ticks(y[0], y[1], Math.round(H / 48))).map((t) => <text key={t} x={L - 7} y={Y(t) + 4} textAnchor="end" fontSize="12" fill="#7f96b6">{yFmt(t)}</text>)}
          {ticks(x[0], x[1], Math.max(2, Math.round(W / 90))).map((t) => <text key={t} x={X(t)} y={T + H + 17} textAnchor={X(t) > w - 16 ? 'end' : 'middle'} fontSize="12" fill="#7f96b6">{xFmt(t)}</text>)}
          {children?.(X, Y)}
        </svg>}
      </div>
    </div>
  )
}

/** Text that stays readable on any colour underneath. */
export const Tag = ({ x, y, children, anchor = 'start', fill = '#fff' }: { x: number; y: number; children: ReactNode; anchor?: 'start' | 'middle' | 'end'; fill?: string }) => (
  <text x={x} y={y} textAnchor={anchor} fontSize="13" fill={fill} stroke="#071326" strokeWidth="3.5" strokeLinejoin="round" paintOrder="stroke" pointerEvents="none">{children}</text>
)
