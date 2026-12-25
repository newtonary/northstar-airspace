import { Chart, SERIES } from './Chart'
import { Notice, Panel } from './ui'
import { useAsync } from '@/services/archive'
import { worldSummary } from '@/services/traffic'
import { airlines, useLoad } from '@/services/routes'
import { CARGO } from '@/data/fleet'
import { int, longDate } from '@/lib/format'
import { Symbol } from './Symbol'

const Big = ({ n, l }: { n: string; l: string }) => <div><div className="font-serif text-[36px] leading-none">{n}</div><div className="mt-1.5 text-[14px] leading-snug text-mute">{l}</div></div>
/** Ranked bars with the value at the end. */
export function Bars({ rows, label, max = Math.max(1, ...rows.map((r) => r.n)) }: { rows: { name: string; n: number; type?: string }[]; label: string; max?: number }) {
  return <table className="w-full text-[14px]" aria-label={label}><tbody>{rows.map((r) => <tr key={r.name}><td className="w-[1%] whitespace-nowrap py-1 pr-3"><span className="flex max-w-[190px] items-center gap-2">{r.type && <Symbol type={r.type} size={24} color="#9fd0f7" />}<span className="truncate" title={r.name}>{r.name}</span></span></td><td className="py-1"><div className="flex items-center gap-2"><i className="h-[14px] rounded-r-[4px]" style={{ width: `calc((100% - 60px) * ${r.n / max})`, minWidth: 2, background: SERIES[0] }} /><span className="text-mute">{int(r.n)}</span></div></td></tr>)}</tbody></table>
}
/** One whole day of flying, everywhere, from the recorded worldwide archive. */
export function WorldDay() {
  const q = useAsync(() => worldSummary(), []), names = useLoad(airlines)
  if (q.error) return <Notice tone="warn">The worldwide day could not be loaded. {q.error}</Notice>
  if (!q.data) return <p className="py-16 text-center text-mute">Loading the world…</p>
  const d = q.data, col = (k: string) => d.air[k].map((n, i) => [(i * d.step) / 3600, n] as [number, number]).slice(1), sum = d.air.airliner.map((_, i) => ['airliner', 'regional', 'business', 'light', 'helicopter', 'other', 'unknown'].reduce((n, k) => n + d.air[k][i], 0)), peak = Math.max(...sum), at = sum.indexOf(peak) / 6
  const hh = (v: number) => `${String(Math.floor(v)).padStart(2, '0')}:${String(Math.round((v % 1) * 60)).padStart(2, '0')}`
  const alts = d.alt.slice(1, 45), total = alts.reduce((a, b) => a + b, 0)
  return <>
    <p className="mb-4 max-w-[75ch] text-mute">{longDate(d.day + 'T12:00Z')}, midnight to midnight UTC, from the volunteer receivers of adsb.lol. Coverage is dense over North America and Europe and thin over oceans, Africa, Russia and China, so these are counts of what was seen, not of everything that flew.</p>
    <div className="panel mb-4 grid grid-cols-2 gap-5 p-5 sm:grid-cols-4"><Big n={int(d.aircraft)} l="different aircraft seen" /><Big n={int(peak)} l={`in the air at once, around ${hh(at)} UTC`} /><Big n={`${(d.nm / 1e6).toFixed(1)} M`} l={`nautical miles flown, ${int(d.nm / 206_000)} trips to the Moon`} /><Big n={int(d.hours)} l={`hours in the air, ${int(d.hours / 8766)} years end to end`} /></div>
    <Panel title="The world’s traffic breathes" aside="aircraft in the air, hours UTC"><Chart label="Aircraft in the air through the day, by class" height={280} x={[0, 24]} xTicks={[0, 4, 8, 12, 16, 20, 24]} xFmt={hh} yFmt={int} xLabel="Hour, UTC" yLabel="Aircraft" series={[{ name: 'Airliners', data: col('airliner') }, { name: 'Light aircraft', data: col('light') }, { name: 'Business jets', data: col('business') }]} />
      <p className="mt-2 text-[14px] text-mute">Airliners peak when the American afternoon overlaps with the European evening. Light aircraft follow daylight in North America, where most of the receivers are.</p></Panel>
    <div className="mt-4 grid gap-4 lg:grid-cols-2">
      <Panel title="Freighters work the night shift" aside="aircraft in the air, hours UTC"><Chart label="Cargo and military aircraft in the air" height={240} x={[0, 24]} xTicks={[0, 6, 12, 18, 24]} xFmt={hh} yFmt={int} xLabel="Hour, UTC" yLabel="Aircraft" series={[{ name: 'Cargo', data: col('cargo'), color: SERIES[1] }, { name: 'Military', data: col('military'), color: SERIES[2] }]} /><p className="mt-2 text-[14px] text-mute">Parcel networks fly after the day’s packages are collected and before the morning’s deliveries.</p></Panel>
      <Panel title="Where in the sky" aside="share of aircraft time by altitude"><Chart label="Share of time at each altitude" height={240} x={[1, 45]} xTicks={[5, 15, 25, 35, 45]} xFmt={(v) => `${Math.round(v)}k`} yFmt={(v) => `${+v.toFixed(1)}%`} xLabel="Pressure altitude, thousand ft" yLabel="Share" series={[{ name: 'Share of time', data: alts.map((n, i) => [i + 1.5, (n / total) * 100] as [number, number]), bars: true }]} /><p className="mt-2 text-[14px] text-mute">Two worlds: light aircraft below 10,000 ft, and jets between 30,000 and 40,000 ft, where thin air and cold compressors make turbofans most efficient.</p></Panel>
      <Panel title="Most common types" aside="aircraft seen"><Bars label="Most common aircraft types" rows={d.types.filter(([k]) => k).slice(0, 14).map(([k, n, c]) => ({ name: n, n: c, type: k }))} /></Panel>
      <Panel title="Busiest cargo airlines" aside="flights seen"><Bars label="Busiest cargo airlines" rows={d.cargo.map(([k, n]) => ({ name: CARGO[k] ?? names?.[k] ?? k, n })).slice(0, 14)} /><p className="mt-2 text-[13px] text-dim">Passenger airlines appear for their freighter fleets only.</p></Panel>
      <Panel title="Busiest airlines" aside="flights seen" className="lg:col-span-2"><div className="grid gap-x-8 lg:grid-cols-2">{[0, 10].map((o) => <Bars key={o} label="Busiest airlines" max={d.airlines[0][1]} rows={d.airlines.slice(o, o + 10).map(([k, n]) => ({ name: names?.[k] ?? k, n }))} />)}</div></Panel>
    </div>
  </>
}
