import { useState } from 'react'
import { ChevronDown, TriangleAlert } from 'lucide-react'
import { airport } from '@/data/airports'
import { endsFor } from '@/data/runways'
import { angDiff, D2R } from '@/lib/geo'
import { ago, clock, compass, deg3, fix, int } from '@/lib/format'
import type { Obs } from '@/lib/swob'
import { latest, useOfficial } from '@/services/official'
import { useNow } from '@/services/weather'
import { Reported, Stat } from './ui'

const CAT = { VFR: ['#4fd39a', 'Visual conditions'], MVFR: ['#7cc8ff', 'Marginal visual'], IFR: ['#ff8d85', 'Instrument conditions'], LIFR: ['#e58cff', 'Low instrument'] } as const

/** Runway ends ranked by headwind for a wind. */
export function runwayWinds(icao: string, wd: number, ws: number) {
  return endsFor(icao).map((r) => { const a = angDiff(wd, r.hdg) * D2R; return { id: r.id, len: r.lengthFt, head: ws * Math.cos(a), cross: ws * Math.sin(a) } }).sort((a, b) => b.head - a.head)
}

export function Spark({ data, color = '#7cc8ff', label, h = 34 }: { data: [number, number][]; color?: string; label: string; h?: number }) {
  const d = data.filter((x) => Number.isFinite(x[1]))
  if (d.length < 3) return null
  const x0 = d[0][0], x1 = d.at(-1)![0], lo = Math.min(...d.map((q) => q[1])), hi = Math.max(...d.map((q) => q[1]))
  const P = d.map(([x, y]) => `${(((x - x0) / (x1 - x0 || 1)) * 196 + 2).toFixed(1)} ${(h - 4 - ((y - lo) / (hi - lo || 1)) * (h - 8)).toFixed(1)}`)
  return <svg viewBox={`0 0 200 ${h}`} preserveAspectRatio="none" className="w-full" style={{ height: h }} role="img" aria-label={label}><path d={`M${P.join('L')}L198 ${h}L2 ${h}Z`} fill={color} opacity=".12" /><path d={'M' + P.join('L')} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" /></svg>
}

/** The latest official reading at an airport, with the last day of trend. */
export function ObsCard({ icao }: { icao: string }) {
  const o = useOfficial(), now = useNow(15000), x = latest(o, icao)
  if (!x) return <section className="panel p-5"><h3 className="text-[21px]">{airport(icao)?.short}</h3><p className="mt-2 text-[14px] text-mute">{o.error ? `The official reading ${o.error}. Trying again every few minutes.` : 'Loading the official reading…'}</p></section>
  const day = o.obs[icao].filter((q) => q.t > x.t - 24 * 3600)
  const best = runwayWinds(icao, x.wd, x.ws)[0]
  const p3 = day.find((q) => q.t >= x.t - 3.2 * 3600), dp = p3 ? x.mslp - p3.mslp : NaN
  return (
    <section className="panel p-5">
      <div className="flex items-start justify-between gap-3"><div><h3 className="text-[21px]">{airport(icao)?.short}</h3>{x.category && <p className="mt-1 flex items-center gap-2 text-[14px]"><i className="h-2.5 w-2.5 rounded-full" style={{ background: CAT[x.category][0] }} />{CAT[x.category][1]} ({x.category})</p>}</div>
        <div className="font-serif text-[46px] leading-none">{fix(x.temp, 0)}°</div></div>
      <div className="mt-4 grid grid-cols-3 gap-x-3 gap-y-3">
        <Stat label="Wind" value={x.ws < 1 ? 'Calm' : `${compass(x.wd)} ${int(x.ws)}`} unit={x.ws < 1 ? '' : 'kt'} /><Stat label="Gusts, 10 min" value={int(x.gust)} unit={x.gust ? 'kt' : ''} /><Stat label="Visibility" value={fix(x.visKm, x.visKm < 5 ? 1 : 0)} unit="km" />
        <Stat label="Ceiling" value={x.ceilingFt ? int(x.ceilingFt) : 'None'} unit={x.ceilingFt ? 'ft' : ''} /><Stat label="Dew point" value={`${fix(x.dew, 1)}°`} /><Stat label="Altimeter" value={fix(x.altim, 2)} unit="inHg" />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-4 border-t border-line pt-3">
        <div><div className="lab mb-1">Gusts, last 24 h</div><Spark label="Gusts over the last day" data={day.map((q) => [q.t, Number.isFinite(q.gust) ? q.gust : q.ws])} /></div>
        <div><div className="lab mb-1">Pressure{Number.isFinite(dp) && `, ${Math.abs(dp) < 0.5 ? 'steady' : dp > 0 ? 'rising' : 'falling'}`}</div><Spark label="Pressure over the last day" color="#c2acff" data={day.map((q) => [q.t, q.mslp])} /></div>
      </div>
      {best && x.ws >= 3 && <p className="mt-3 text-[14px] text-mute">The wind most favours runway {best.id}: {int(best.head)} kt of headwind and {int(Math.abs(best.cross))} kt across, by calculation. Controllers also weigh noise, length and traffic.</p>}
      <p className={'mt-3 text-[13px] ' + (now - x.t > 5400 ? 'text-est' : 'text-dim')}><Reported>Read at {clock(x.t)}, {ago(now - x.t)}</Reported></p>
    </section>
  )
}
export const obsLine = (x: Obs) => `${deg3(x.wd)} at ${int(x.ws)} kt`

const TONE: Record<string, string> = { warning: '#ff8d85', watch: '#f2b266', advisory: '#f2b266', statement: '#8ecbff' }
/** Public weather alerts in force. Nothing is shown when there are none. */
export function Alerts({ compact }: { compact?: boolean }) {
  const { alerts } = useOfficial()
  const [open, setOpen] = useState('')
  if (!alerts?.length) return null
  return <div className={compact ? 'space-y-1.5' : 'mb-5 space-y-2'}>{alerts.map((a) => (
    <div key={a.name} className="rounded-xl border bg-[#0b1a30]/95 px-4 py-2.5" style={{ borderColor: (TONE[a.type] ?? '#8ecbff') + '88' }}>
      <button className="flex w-full items-center gap-3 text-left" aria-expanded={open === a.name} onClick={() => setOpen(open === a.name ? '' : a.name)}>
        <TriangleAlert size={17} className="shrink-0" style={{ color: TONE[a.type] ?? '#8ecbff' }} /><span className="flex-1"><b className="font-semibold">{a.name}</b>{!compact && <span className="text-mute">, {a.areas.length > 2 ? `${a.areas.length} areas` : a.areas.join(' and ')}, until {clock(a.until)}</span>}</span><ChevronDown size={16} className={'shrink-0 text-dim ' + (open === a.name ? 'rotate-180' : '')} /></button>
      {open === a.name && <div className="mt-2 max-h-[260px] overflow-y-auto pl-8 text-[14px] text-mute"><p className="whitespace-pre-line">{a.text}</p><p className="mt-2 text-dim">Areas: {a.areas.join('; ')}. Issued {clock(a.issued)} by Environment Canada. <a className="link" href="https://weather.gc.ca/warnings/index_e.html" target="_blank" rel="noreferrer">All alerts</a></p></div>}
    </div>))}</div>
}
