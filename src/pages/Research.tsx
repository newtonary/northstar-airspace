import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Page, Panel, To } from '@/components/ui'
import { Chart, SERIES } from '@/components/Chart'
import { DAYS } from '@/data/days'
import { useOfficial } from '@/services/official'
import { daySummary, localInsights } from '@/lib/insights'
import { loadLibrary, rank } from '@/lib/library'
import { trackRate } from '@/lib/flight'
import { bankFromRate } from '@/lib/aero'
import { KT_MS } from '@/lib/geo'
import { clock, longDate } from '@/lib/format'
import { approachTracks, dayIndex, useAsync } from '@/services/archive'
import { useTraffic } from '@/services/traffic'
import { useAero, useWeather } from '@/services/weather'

const ASK = ['Why does lift cost drag?', 'How far out should a descent start?', 'What does the CFL number mean?', 'Why do holds use triple drift?', 'What makes a wing stall?']

export default function Research() {
  const [q, setQ] = useState('')
  const { data: lib } = useAsync(loadLibrary, [])
  const hits = useMemo(() => (lib && q.trim().length > 2 ? rank(q, lib) : []), [lib, q])
  const [day, setDay] = useState(DAYS[0])
  const ix = useAsync(() => dayIndex(day), [day])
  const traffic = useTraffic(), wx = useWeather(), aero = useAero()
  const official = useOfficial()
  const now = localInsights({ traffic, wx: wx.places.CYYZ, aloft: wx.aloft, aero, official })
  return (
    <Page title="Engineering Research" deck="Ask the library a question, read what the data says about each day, and check the site’s own methods.">
      <Panel title="Ask the library">
        <input id="ask" className="field !min-h-[46px] w-full !text-[17px]" aria-label="Ask a question" placeholder="Ask about flight, aerodynamics or performance" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="mt-3 flex flex-wrap gap-2">{ASK.map((x) => <button key={x} className="btn !min-h-[32px] text-[14px]" onClick={() => setQ(x)}>{x}</button>)}</div>
        {q.trim().length > 2 && <div className="mt-5 space-y-5">{hits.map((h) => (
          <div key={h.p.to + h.p.section} className="border-t border-line pt-4"><Link className="font-serif text-[19px] hover:text-ice" to={h.p.to}>{h.p.section || h.p.title}</Link><p className="mt-1 max-w-[74ch] text-[16px] text-[#d5e2f3]">{h.snippet}</p><p className="mt-1 text-[13px] text-dim">From {h.p.title}</p></div>))}
          {lib && !hits.length && <p className="text-mute">Nothing in the library covers that. Try other words, or browse the <To to="/articles">articles</To>.</p>}</div>}
        <p className="mt-4 text-[14px] text-dim">This is a search of Northstar’s articles and glossary that quotes them word for word. No AI model writes the answers.</p>
      </Panel>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Panel title="Daily summary" aside={<select aria-label="Day" className="field !min-h-[32px] text-[14px]" value={day} onChange={(e) => setDay(e.target.value)}>{DAYS.map((d) => <option key={d} value={d}>{longDate(d + 'T12:00Z')}</option>)}</select>}>
          {ix.data ? <><ul className="space-y-2.5">{daySummary(ix.data).map((s) => <li key={s}>{s}</li>)}</ul>
            <div className="mt-4"><Chart label="Flights seen in each hour" height={170} yLabel="Flights in each hour, Toronto time" series={[{ name: 'Flights', data: ix.data.hourly.map((v, i) => [i, v]), bars: true }]} xFmt={(v) => clock(ix.data!.day0 + Math.round(v) * 3600)} x={[-0.6, 23.6]} yFmt={(v) => v.toFixed(0)} /></div></> : <p className="text-mute">{ix.error ?? 'Loading…'}</p>}
          <p className="mt-2 text-[13px] text-dim">Written by rules from the recorded day. Source: adsb.lol archive, ODbL.</p>
        </Panel>
        <Panel title="Right now" aside={traffic.mode === 'live' ? 'live data' : 'recorded traffic'}>
          <ul className="space-y-4">{now.map((i) => <li key={i.id}><p className="font-serif text-[18px]">{i.title}</p><p className="text-[15px] text-mute">{i.body}</p><p className="mt-0.5 text-[13px] text-dim">{i.kind === 'observed' ? 'Observed' : `Inferred, ${i.confidence} confidence`}. {i.source}, {clock(i.time)}.</p></li>)}</ul>
          {!now.length && <p className="text-mute">Waiting for data.</p>}
        </Panel>
      </div>
      <BankStudy />
      <Panel title="Open questions" className="mt-5"><ul className="grid gap-x-10 gap-y-3 text-[15px] text-mute md:grid-cols-2">
        <li><b className="font-medium text-ink">Mass from approach speed.</b> Approach speed is tied to stall speed, and so to weight. Could reported airspeed on final narrow the mass range in the fuel model?</li>
        <li><b className="font-medium text-ink">Capacity in wind.</b> Landings per hour against headwind on final, over a winter of recordings, would show when distance spacing costs the most.</li>
        <li><b className="font-medium text-ink">Lake breeze at the island.</b> Compare aircraft-derived winds below 3,000 ft with the Billy Bishop METAR on calm summer afternoons.</li>
        <li><b className="font-medium text-ink">Energy on approach.</b> Track total energy height against distance to find arrivals that were high and fast, and how they recovered.</li>
      </ul></Panel>
    </Page>
  )
}

/** Compare estimated bank with the roll angle some aircraft report. */
function BankStudy() {
  const { data, error } = useAsync(async () => {
    const t = { ...(await approachTracks(DAYS[0], 'CYYZ', '24L')), ...(await approachTracks(DAYS[0], 'CYYZ', '05')) }
    const pairs: [number, number][] = []
    for (const f of Object.values(t)) { const r = trackRate(f.pts); f.pts.forEach((p, i) => { if (p.roll !== undefined && !p.ground && p.gs > 120) pairs.push([p.roll, bankFromRate(p.gs * KT_MS, r[i])]) }) }
    return pairs
  }, [])
  const s = useMemo(() => {
    if (!data?.length) return null
    const e = data.map(([r, b]) => b - r), rmse = Math.sqrt(e.reduce((a, x) => a + x * x, 0) / e.length), bias = e.reduce((a, x) => a + x, 0) / e.length
    const band = Array.from({ length: 13 }, (_, i) => { const c = -30 + i * 5, xs = data.filter(([r]) => Math.abs(r - c) <= 2.5).map((d) => d[1]).sort((a, b) => a - b); return { c, n: xs.length, m: xs[xs.length >> 1], lo: xs[Math.floor(xs.length * 0.1)], hi: xs[Math.floor(xs.length * 0.9)] } }).filter((b) => b.n >= 10)
    const step = Math.ceil(data.length / 1500)
    return { rmse, bias, n: data.length, band, dots: data.filter((_, i) => i % step === 0) }
  }, [data])
  const X = (v: number) => 50 + ((v + 35) / 70) * 380, Y = (v: number) => 320 - ((v + 35) / 70) * 300
  return (
    <Panel title="Study: can bank angle be read from a ground track?" className="mt-5">
      <div className="grid gap-8 lg:grid-cols-[1fr_1fr]">
        {s ? <svg viewBox="0 0 450 365" className="w-full" role="img" aria-label="Estimated bank against reported roll">
          {[-30, -15, 0, 15, 30].map((v) => <g key={v}><line x1={X(v)} x2={X(v)} y1="20" y2="320" stroke="rgb(142 184 235 / .1)" /><line x1="50" x2="430" y1={Y(v)} y2={Y(v)} stroke="rgb(142 184 235 / .1)" /><text x={X(v)} y="337" fontSize="12" textAnchor="middle" fill="#7f96b6">{v}</text><text x="43" y={Y(v) + 4} fontSize="12" textAnchor="end" fill="#7f96b6">{v}</text></g>)}
          <line x1={X(-35)} y1={Y(-35)} x2={X(35)} y2={Y(35)} stroke="#cfe3f8" strokeOpacity=".5" strokeDasharray="5 4" />
          {s.dots.map(([r, b], i) => Math.abs(b) < 35 && Math.abs(r) < 35 && <circle key={i} cx={X(r)} cy={Y(b)} r="2" fill={SERIES[0]} opacity=".35" />)}
          {s.band.map((b) => <g key={b.c}><line x1={X(b.c)} x2={X(b.c)} y1={Y(b.lo)} y2={Y(b.hi)} stroke={SERIES[1]} strokeWidth="2.500" /><circle cx={X(b.c)} cy={Y(b.m)} r="5" fill={SERIES[1]} stroke="#0b1a30" strokeWidth="2" /></g>)}
          <text x="240" y="358" fontSize="13" textAnchor="middle" fill="#9db2cf">Roll reported by the aircraft (°)</text><text x="50" y="13" fontSize="13" fill="#9db2cf">Bank estimated from track and speed (°)</text>
        </svg> : <p className="text-mute">{error ?? 'Calculating…'}</p>}
        <div className="space-y-3 text-[15px] text-mute">
          {s && <p className="text-[17px] text-ink">Across {s.n.toLocaleString('en-CA')} points on {longDate(DAYS[0] + 'T12:00Z')}, the estimate differs from reported roll by {s.rmse.toFixed(1)}° RMS, with an average error of {s.bias.toFixed(1)}°.</p>}
          <p><b className="font-medium text-ink">Method.</b> Track is differentiated by least squares over 18 seconds and put into φ = tan⁻¹(Vω/g). The result is compared with the roll angle that some aircraft send over Mode S. Blue dots are single reports. Orange marks show the median and the middle 80% at each roll angle.</p>
          <p><b className="font-medium text-ink">Reading it.</b> A perfect estimate would sit on the dashed line. The orange medians fall inside it at steep bank, because an 18-second window blurs short turns. Wind and small timing differences between messages add the scatter.</p>
          <p><b className="font-medium text-ink">Conclusion.</b> Ground tracks give a fair picture of how an aircraft is turning, good to a few degrees. They should not be used to judge a single peak. The figure is calculated in your browser from the recorded flights each time.</p>
        </div>
      </div>
    </Panel>
  )
}
