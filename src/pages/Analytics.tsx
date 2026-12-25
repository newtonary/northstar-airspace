import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Chart, SERIES } from '@/components/Chart'
import { Notice, Page, Panel, Stat, Tabs, useWidth } from '@/components/ui'
import { AIRPORTS, airport } from '@/data/airports'
import { DAYS } from '@/data/days'
import { endsFor, runwayEnd } from '@/data/runways'
import { typeOf } from '@/data/aircraft'
import { approachTracks, dayIndex, useAsync, type ApproachRow, type DayIndex } from '@/services/archive'
import { WorldDay } from '@/components/WorldDay'
import { month } from '@/services/official'
import { categories, envelope, gaps, METRICS, peakHour, profile, quality, quantile, rose, SPEEDS, unusual, usability, type Metric, type Profile } from '@/lib/analytics'
import { clock, compass, fix, int } from '@/lib/format'

const dayName = (d: string) => new Date(d + 'T12:00Z').toLocaleDateString('en-CA', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' })
const PART = [{ id: 'flow', label: 'Traffic flow' }, { id: 'corridor', label: 'Approach corridor' }, { id: 'climate', label: 'Runways and wind' }, { id: 'world', label: 'The whole world' }] as const

export default function Analytics() {
  const [part, setPart] = useState<(typeof PART)[number]['id']>(new URLSearchParams(location.search).get('part') === 'world' ? 'world' : 'flow')
  const [day, setDay] = useState(DAYS[0]), [ap, setAp] = useState('CYYZ')
  const ix = useAsync(() => dayIndex(day), [day])
  return (
    <Page wide title="Flight Analytics" deck="Patterns that a single flight cannot show, worked out in your browser from recorded traffic and official weather readings."
      actions={part === 'world' ? undefined : <>
        {part !== 'climate' && <select aria-label="Recorded day" className="field" value={day} onChange={(e) => setDay(e.target.value)}>{DAYS.map((d) => <option key={d} value={d}>{dayName(d)}</option>)}</select>}
        <select aria-label="Airport" className="field" value={ap} onChange={(e) => setAp(e.target.value)}>{AIRPORTS.map((a) => <option key={a.icao} value={a.icao}>{a.short}</option>)}</select></>}>
      <Tabs tabs={PART} value={part} onChange={setPart} />
      <div className="mt-5">
        {part === 'world' ? <WorldDay /> : part === 'climate' ? <Climate ap={ap} /> : ix.error ? <Notice tone="warn">The recorded day could not be loaded. {ix.error}</Notice> : !ix.data ? <p className="py-16 text-center text-mute">Loading the day…</p> : part === 'flow' ? <Flow d={ix.data} ap={ap} /> : <Corridor d={ix.data} day={day} ap={ap} />}
      </div>
    </Page>
  )
}

/* ---------- Traffic flow ---------- */
function Flow({ d, ap }: { d: DayIndex; ap: string }) {
  const rows = useMemo(() => d.approaches.filter((r) => r.ap === ap).sort((a, b) => a.t - b.t), [d, ap])
  const g = useMemo(() => gaps(rows), [rows]), peak = peakHour(rows.map((r) => r.t))
  const med = quantile(g.map((x) => x.gap), 0.5), tight = quantile(g.map((x) => x.gap), 0.1)
  const hist = Array.from({ length: 20 }, (_, i) => [(i + 0.5) / 2, g.filter((x) => x.gap >= i * 30 && x.gap < (i + 1) * 30).length] as [number, number])
  if (rows.length < 5) return <Notice>Too few landings were recorded here on this day.</Notice>
  return <>
    <div className="panel mb-4 grid grid-cols-2 gap-5 p-5 sm:grid-cols-4">
      <Big n={int(rows.length)} l="landings recorded" /><Big n={int(peak.n)} l={`in the busiest hour, from ${clock(peak.t)}`} /><Big n={Number.isNaN(med) ? 'n/a' : `${fix(med / 60, 1)} min`} l="median time between landings on one runway" /><Big n={Number.isNaN(tight) ? 'n/a' : `${int(tight)} s`} l="spacing beaten by only one pair in ten" />
    </div>
    <Panel title="Which runway, when" aside="landings per 20 minutes, Toronto time"><Runways rows={rows} day0={d.day0} /></Panel>
    <div className="mt-4 grid gap-4 lg:grid-cols-2">
      <Panel title="Gaps between landings" aside={`${g.length} pairs under 10 min`}>
        <Chart label="Time between landings on the same runway" height={250} xLabel="Minutes between two landings on the same runway" yLabel="Pairs" series={[{ name: 'Pairs', data: hist, bars: true }]} x={[0, 10]} xTicks={[0, 2, 4, 6, 8, 10]} xFmt={(v) => fix(v, v % 1 ? 1 : 0)} yFmt={(v) => int(v)} />
        <p className="mt-2 text-[14px] text-mute">A runway can take one arrival at a time, and the wake of a heavy aircraft needs a longer gap behind it. At {int(med)} s apart, one runway handles about {int(3600 / med)} landings an hour.</p>
      </Panel>
      <Panel title="Wind felt by aircraft" aside="averaged from aircraft reports"><WindMap d={d} /></Panel>
    </div>
    <Panel className="mt-4" title="Approach speed by type" aside="ground speed on final, middle 80% and median"><Types rows={rows} /></Panel>
  </>
}
const Big = ({ n, l }: { n: string; l: string }) => <div><div className="font-serif text-[38px] leading-none">{n}</div><div className="mt-1.5 text-[14px] leading-snug text-mute">{l}</div></div>

const HOURS = [0, 3, 6, 9, 12, 15, 18, 21]
function Runways({ rows, day0 }: { rows: ApproachRow[]; day0: number }) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const [hov, setHov] = useState<{ r: string; k: number; n: number } | null>(null)
  const ids = [...new Set(rows.map((r) => r.rwy))].sort((a, b) => rows.filter((r) => r.rwy === b).length - rows.filter((r) => r.rwy === a).length)
  const n = ids.map((id) => { const c = new Array(72).fill(0); rows.forEach((r) => { if (r.rwy === id) c[Math.min(71, Math.floor((r.t - day0) / 1200))]++ }); return c as number[] })
  const max = Math.max(...n.flat()), L = 74, W = Math.max(100, w - L), rh = 34, cw = W / 72
  return <div ref={ref} className="relative">
    {w > 0 && <svg width={w} height={ids.length * rh + 26} role="img" aria-label="Landings per runway through the day" onPointerLeave={() => setHov(null)}>
      {ids.map((id, j) => <g key={id}>
        <text x="0" y={j * rh + 21} fontSize="15" fill="#e9f1fc">{id}</text><text x="38" y={j * rh + 21} fontSize="12" fill="#7f96b6">{n[j].reduce((a, b) => a + b, 0)}</text>
        {n[j].map((v, k) => <rect key={k} x={L + k * cw + 0.75} y={j * rh + 3} width={Math.max(1, cw - 1.5)} height={rh - 8} rx="2" fill={v ? '#7cc8ff' : '#8eb8eb'} opacity={v ? 0.22 + 0.78 * (v / max) : 0.05} onPointerMove={() => setHov({ r: id, k, n: v })} />)}
      </g>)}
      {HOURS.filter((_, i) => w > 520 || i % 2 === 0).map((h) => <text key={h} x={L + h * 3 * cw} y={ids.length * rh + 18} fontSize="12" fill="#7f96b6">{clock(day0 + h * 3600)}</text>)}
    </svg>}
    <p className="mt-1 h-5 text-[14px] text-mute">{hov ? `Runway ${hov.r}, ${clock(day0 + hov.k * 1200)} to ${clock(day0 + (hov.k + 1) * 1200)}: ${hov.n} landing${hov.n === 1 ? '' : 's'}` : 'Brighter means more landings. A jump from one row to another is a change of runway direction.'}</p>
  </div>
}

/** Sequential single hue for strength; the arrow carries direction. */
const ramp = (k: number) => `color-mix(in oklab, #10284c, #a9d8ff ${Math.round(Math.max(0, Math.min(1, k)) * 100)}%)`
function WindMap({ d }: { d: DayIndex }) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const [hov, setHov] = useState<DayIndex['winds'][0] | null>(null)
  const alts = [0, 3000, 6000, 9000, 12000, 15000, 18000, 21000, 24000, 27000, 30000, 33000, 36000]
  const cells = d.winds.filter((x) => x.alt <= 36000 && x.n >= 5), max = Math.max(...cells.map((x) => x.ws))
  const L = 48, H = 250, cw = Math.max(4, (w - L) / 24), rh = (H - 24) / alts.length
  return <div ref={ref}>
    {w > 0 && <svg width={w} height={H} role="img" aria-label="Wind by hour and altitude" onPointerLeave={() => setHov(null)}>
      {cells.map((x) => { const X = L + x.h * cw, Y = H - 24 - (x.alt / 3000 + 1) * rh, k = x.ws / max; return <g key={`${x.h}-${x.alt}`} onPointerMove={() => setHov(x)}><rect x={X + 0.5} y={Y + 0.5} width={cw - 1} height={rh - 1} rx="2" fill={ramp(k)} />
        {cw > 12 && <g transform={`translate(${X + cw / 2} ${Y + rh / 2}) rotate(${x.wd + 180})`}><path d="M0 6V-5M-3-1.500L0-5L3-1.500" fill="none" stroke={k > 0.55 ? '#0b1a30' : '#dcecff'} strokeWidth="1.300" /></g>}</g> })}
      {alts.filter((_, i) => i % 2 === 0).map((a) => <text key={a} x={L - 7} y={H - 24 - (a / 3000 + 0.5) * rh + 4} fontSize="12" textAnchor="end" fill="#7f96b6">{a ? `${a / 1000}k ft` : 'low'}</text>)}
      {(w > 420 ? [0, 4, 8, 12, 16, 20] : [0, 8, 16]).map((h) => <text key={h} x={L + h * cw} y={H - 6} fontSize="12" fill="#7f96b6">{clock(d.day0 + h * 3600)}</text>)}
    </svg>}
    <p className="mt-2 min-h-[42px] text-[14px] text-mute">{hov ? `${hov.alt ? `${int(hov.alt)} to ${int(hov.alt + 3000)}` : 'Below 3,000'} ft, from ${clock(d.day0 + hov.h * 3600)}: ${int(hov.ws)} kt from the ${compass(hov.wd)}, ${int(hov.n)} reports` : `Every airliner is a weather balloon. Brighter is stronger, up to ${int(max)} kt, and arrows show where the air is going.`}</p>
  </div>
}

function Types({ rows }: { rows: ApproachRow[] }) {
  const t = useMemo(() => { const m = new Map<string, number[]>(); for (const r of rows) if (r.type && r.gs > 60) m.set(r.type, [...(m.get(r.type) ?? []), r.gs]); return [...m].filter(([, v]) => v.length >= 4).sort((a, b) => b[1].length - a[1].length).slice(0, 14).map(([k, v]) => ({ k, n: v.length, lo: quantile(v, 0.1), m: quantile(v, 0.5), hi: quantile(v, 0.9) })).sort((a, b) => b.m - a.m) }, [rows])
  if (!t.length) return <p className="text-mute">Not enough landings of any one type.</p>
  const lo = Math.floor(Math.min(...t.map((x) => x.lo)) / 10) * 10 - 5, hi = Math.ceil(Math.max(...t.map((x) => x.hi)) / 10) * 10 + 5, X = (v: number) => ((v - lo) / (hi - lo)) * 100
  return <><div className="grid gap-x-10 md:grid-cols-2">{t.map((x) => <div key={x.k} className="grid grid-cols-[minmax(0,150px)_1fr_52px] items-center gap-3 border-t border-line py-2 text-[14px]" title={`${x.n} landings, ${int(x.lo)} to ${int(x.hi)} kt`}>
    <span className="truncate">{typeOf(x.k)?.icao[0] === x.k ? typeOf(x.k)!.name : x.k} <span className="text-dim">{x.n}</span></span>
    <span className="relative h-3"><span className="absolute inset-x-0 top-[5px] h-[2px] bg-[#1c3355]" /><span className="absolute top-[3px] h-[6px] rounded-full bg-[#3a93dc]/60" style={{ left: `${X(x.lo)}%`, right: `${100 - X(x.hi)}%` }} /><span className="absolute top-0 h-3 w-3 -translate-x-1/2 rounded-full border-2 border-[#0b1a30] bg-[#e9f1fc]" style={{ left: `${X(x.m)}%` }} /></span>
    <span className="text-right">{int(x.m)} kt</span></div>)}</div>
    <p className="mt-3 text-[14px] text-mute">Heavier wings need more speed for the same lift, so the largest aircraft are usually near the top. Headwind lowers ground speed, which spreads each bar.</p></>
}

/* ---------- Corridor ---------- */
function Corridor({ d, day, ap }: { d: DayIndex; day: string; ap: string }) {
  const ends = useMemo(() => { const m = new Map<string, number>(); d.approaches.forEach((r) => r.ap === ap && m.set(r.rwy, (m.get(r.rwy) ?? 0) + 1)); return [...m].sort((a, b) => b[1] - a[1]) }, [d, ap])
  const [want, setWant] = useState(''), [metric, setMetric] = useState<Metric>('height'), [pick, setPick] = useState('')
  const rwy = ends.some(([r]) => r === want) ? want : ends[0]?.[0] ?? ''
  const tr = useAsync(() => (rwy ? approachTracks(day, ap, rwy) : Promise.resolve({} as Record<string, import("@/lib/flight").Flight>)), [day, ap, rwy])
  const a = useMemo(() => {
    if (!tr.data || !rwy) return null
    const r = runwayEnd(ap, rwy)!
    const ps = Object.entries(tr.data).map(([id, f]) => profile(id, f, r)).filter((p): p is Profile => !!p)
    const q = Object.values(tr.data).map((f) => quality(f, r)).filter((x) => !!x)
    return { ps, odd: unusual(ps), q }
  }, [tr.data, ap, rwy])
  const env = useMemo(() => (a ? envelope(a.ps, metric) : []), [a, metric])
  const row = (id: string) => d.approaches.find((r) => r.id === id)
  const sel = a?.ps.find((p) => p.id === pick)
  const M = METRICS[metric]
  if (!rwy) return <Notice>No landings were recorded here on this day.</Notice>
  const share = (k: 'line' | 'path' | 'sink' | 'speed') => (a?.q.length ? `${int((a.q.filter((x) => x![k]).length / a.q.length) * 100)}%` : 'n/a')
  return <>
    <div className="mb-4 flex flex-wrap items-center gap-2"><span className="text-[14px] text-mute">Runway</span>{ends.slice(0, 7).map(([r, n]) => <button key={r} className="btn" aria-pressed={r === rwy} onClick={() => { setWant(r); setPick('') }}>{r}<span className="text-[13px] text-dim">{n}</span></button>)}</div>
    <div className="grid items-start gap-4 xl:grid-cols-[1.7fr_1fr]">
      <div className="grid gap-4">
      <Panel title={`How arrivals reach ${rwy}`} aside={<div className="flex gap-1">{(Object.keys(METRICS) as Metric[]).map((m) => <button key={m} className="btn !min-h-[30px] !px-2.5 text-[13px] capitalize" aria-pressed={m === metric} onClick={() => setMetric(m)}>{METRICS[m].short}</button>)}</div>}>
        {tr.error ? <p className="text-mute">{tr.error}</p> : !a ? <div className="grid h-[360px] place-items-center text-mute">Working through the tracks…</div> : env.length < 5 ? <p className="text-mute">At least eight tracks are needed for this chart. Choose a busier runway.</p> : <Chart label={`${M.label} against distance to go`} height={360} x={[20, 0]} xTicks={[20, 15, 10, 5, 0]} xFmt={(v) => `${+v.toFixed(1)} nm`} yFmt={(v) => `${int(v)} ${M.unit}`.replace(' ' + M.unit, metric === 'speed' ? ' kt' : '')} xLabel="Distance still to fly, nautical miles" yLabel={`${M.label}, ${M.unit}`}
          ranges={[{ name: 'Middle 80%', data: env.map((b) => [b.x, b.p10, b.p90]), opacity: 0.16 }, { name: 'Middle half', data: env.map((b) => [b.x, b.p25, b.p75]), opacity: 0.26 }]}
          series={[{ name: 'Median', data: env.map((b) => [b.x, b.p50]), color: '#a9d8ff' }, ...(sel ? [{ name: row(pick)?.cs || 'Selected', data: env.map((b) => [b.x, sel.v[metric][Math.round(b.x * 2)]] as [number, number]), color: SERIES[1] }] : [])]} />}
        <p className="mt-2 text-[14px] text-mute">{metric === 'energy' ? 'Energy height adds the height an aircraft could trade its speed for. A smooth fall to the runway means drag and descent were well planned. Flat parts are level flight on thrust.' : metric === 'speed' ? 'The bands narrow as every crew slows to its approach speed. What spread remains is mostly weight, because heavier aircraft need more speed.' : 'Far out, controllers step arrivals down at different times. Inside about ten miles everyone joins the same three-degree path.'}</p>
      </Panel>
        <Panel title="Settled by 1,000 ft?" aside={a ? `${a.q.length} approaches, estimated` : ''}>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4"><Stat est label="On the centreline" value={share('line')} /><Stat est label="Near the glide path" value={share('path')} /><Stat est label="Sink rate below 1,100 ft/min" value={share('sink')} /><Stat est label="Speed steady within 20 kt" value={share('speed')} /></div>
          <p className="mt-3 text-[13px] text-dim">Checked between 1,000 and 300 ft. Airlines use stricter rules with cockpit data. Gusts and position error count against an approach here.</p>
        </Panel>
      </div>
      <div className="grid gap-4">
        <Panel title="Most unusual arrivals" aside="distance from the crowd">
          {a?.odd.length ? <ol>{a.odd.slice(0, 7).map((u) => { const r = row(u.id); return <li key={u.id} className="flex items-center gap-3 border-t border-line py-2 first:border-0">
            <button className="min-w-0 flex-1 text-left" aria-pressed={u.id === pick} onClick={() => { setPick(u.id === pick ? '' : u.id); setMetric(u.metric) }}><span className={u.id === pick ? 'text-[#ffb86b]' : ''}>{r?.cs || r?.reg || u.id}</span> <span className="text-[13px] text-dim">{r?.type}</span><span className="block text-[13px] text-mute">{u.metric === 'height' ? (u.high ? 'Higher' : 'Lower') : u.high ? 'Faster' : 'Slower'} than usual near {fix(u.at, 0)} nm, {r && clock(r.t)}</span></button>
            <span className="text-[14px] text-mute" title="Mean distance from the median, in robust standard deviations">{fix(u.score, 1)} σ</span><Link className="link text-[14px]" to={`/hub/approach?day=${day}&ap=${ap}&rwy=${rwy}&id=${u.id}`}>Replay</Link></li> })}</ol> : <p className="text-mute">Not enough complete tracks on this runway.</p>}
          <p className="mt-2 text-[13px] text-dim">Unusual does not mean unsafe. Shortcuts, light aircraft and traffic spacing all look different. Select one to draw it on the chart.</p>
        </Panel>
      </div>
    </div>
  </>
}

/* ---------- Runways and wind ---------- */
const TINT = ['#1f4f86', '#3a93dc', '#8fcdff', '#f0f8ff']
function Climate({ ap }: { ap: string }) {
  const { data, error } = useAsync(() => month(ap), [ap])
  const ends = endsFor(ap)
  const s = useMemo(() => (data ? { r: rose(data), u: usability(data, ends), c: categories(data), from: data[0].t, to: data.at(-1)!.t, top: data.reduce((a, b) => ((Number.isFinite(b.gust) ? b.gust : 0) > (Number.isFinite(a.gust) ? a.gust : 0) ? b : a)) } : null), [data]) // eslint-disable-line react-hooks/exhaustive-deps
  if (error) return <Notice tone="warn">Environment Canada {error}. The other two tabs still work from stored data.</Notice>
  if (!s || !data) return <p className="py-16 text-center text-mute">Fetching 30 days of official readings…</p>
  const mx = Math.max(...s.r.bins.map((b) => b.reduce((x, y) => x + y, 0))), R = 118
  const arc = (i: number, a: number, b: number) => { const h = 9.5 * Math.PI / 180, c = i * 22.5 * Math.PI / 180, P = (r: number, t: number) => `${(r * Math.sin(t)).toFixed(1)} ${(-r * Math.cos(t)).toFixed(1)}`; return `M${P(a, c - h)}L${P(b, c - h)}A${b} ${b} 0 0 1 ${P(b, c + h)}L${P(a, c + h)}A${a} ${a} 0 0 0 ${P(a, c - h)}Z` }
  const date = (t: number) => new Date(t * 1000).toLocaleDateString('en-CA', { timeZone: 'America/Toronto', month: 'long', day: 'numeric' })
  const step = data.filter((_, i) => i % Math.ceil(data.length / 420) === 0)
  return <>
    <p className="mb-4 text-mute">{int(data.length)} readings at {airport(ap)!.short}, {date(s.from)} to {date(s.to)}.</p>
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Panel title="Where the wind came from" aside="share of the time">
        <div className="flex flex-wrap items-center justify-center gap-6"><svg viewBox="-150 -150 300 300" className="w-full max-w-[340px]" role="img" aria-label="Wind rose for the last 30 days">
          {[0.5, 1].map((k) => <g key={k}><circle r={14 + (R - 14) * k} fill="none" stroke="rgb(142 184 235 / .16)" /><text x="3" y={-(14 + (R - 14) * k) - 3} fontSize="11" fill="#7f96b6">{int(mx * k * 100)}%</text></g>)}
          {ends.filter((e) => e.hdg < 180).map((e) => <line key={e.id} x1={-R * Math.sin(e.hdg * Math.PI / 180)} y1={R * Math.cos(e.hdg * Math.PI / 180)} x2={R * Math.sin(e.hdg * Math.PI / 180)} y2={-R * Math.cos(e.hdg * Math.PI / 180)} stroke="#f2b266" strokeOpacity=".55" strokeWidth="2" strokeDasharray="6 5" />)}
          {s.r.bins.map((b, i) => { let a = 0; return b.map((v, j) => { const r0 = 14 + (R - 14) * (a / mx); a += v; return v > 0 ? <path key={`${i}-${j}`} d={arc(i, r0, 14 + (R - 14) * (a / mx))} fill={TINT[j]} stroke="#0b1a30" strokeWidth="1"><title>{`${compass(i * 22.5)}, ${SPEEDS[j][0]}${SPEEDS[j][1] > 50 ? ' kt or more' : ` to ${SPEEDS[j][1]} kt`}: ${fix(v * 100, 1)}% of the time`}</title></path> : null }) })}
          <circle r="13" fill="#0b1a30" />{['N', 'E', 'S', 'W'].map((t, i) => <text key={t} x={[0, 138, 0, -138][i]} y={[-134, 5, 146, 5][i]} fontSize="14" textAnchor="middle" fill="#e9f1fc">{t}</text>)}
        </svg>
        <ul className="space-y-1.5 text-[14px] text-mute">{SPEEDS.map(([a, b], i) => <li key={a} className="flex items-center gap-2"><i className="h-3 w-3 rounded-sm" style={{ background: TINT[i] }} />{b > 50 ? `${a} kt or more` : `${a} to ${b} kt`}</li>)}<li className="flex items-center gap-2"><svg width="12" height="4"><line x2="12" y1="2" y2="2" stroke="#f2b266" strokeWidth="2" strokeDasharray="4 2" /></svg>Runways</li><li>Calm {fix(s.r.calm * 100, 0)}%</li></ul></div>
      </Panel>
      <Panel title="Which runways the wind favoured" aside="by calculation">
        <table className="data"><thead><tr><th>Direction</th><th>Most headwind</th><th>Crosswind over 20 kt</th></tr></thead><tbody>{s.u.rows.sort((x, y) => y.best - x.best).map((r) => <tr key={r.hdg}><td>{r.ids.join(', ')}</td><td><span className="flex items-center gap-2"><span className="h-2 rounded bg-[#3a93dc]" style={{ width: `${r.best * 90 + 1}px` }} />{fix(r.best * 100, 0)}%</span></td><td>{fix(r.over * 100, 1)}%</td></tr>)}</tbody></table>
        <p className="mt-3 text-[14px] text-mute">Crosswind counts gusts. {s.u.none > 0.0005 ? `For ${fix(s.u.none * 100, 1)}% of the month every runway here was above 20 kt.` : 'At least one runway stayed below 20 kt all month.'} The strongest gust was {int(s.top.gust)} kt from the {compass(s.top.wd)} on {date(s.top.t)}.</p>
        <h3 className="mb-2 mt-5 text-[18px]">Flying conditions</h3>
        <div className="flex h-4 gap-[2px] overflow-hidden rounded-md">{([['VFR', '#4fd39a'], ['MVFR', '#7cc8ff'], ['IFR', '#ff8d85'], ['LIFR', '#e58cff']] as const).map(([k, c]) => s.c[k] > 0 && <span key={k} style={{ width: `${s.c[k] * 100}%`, background: c }} title={`${k} ${fix(s.c[k] * 100, 1)}%`} />)}</div>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[14px] text-mute">{([['VFR', '#4fd39a', 'Visual'], ['MVFR', '#7cc8ff', 'Marginal'], ['IFR', '#ff8d85', 'Instrument'], ['LIFR', '#e58cff', 'Low instrument']] as const).map(([k, c, l]) => <span key={k} className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full" style={{ background: c }} />{l} {fix(s.c[k] * 100, 0)}%</span>)}</p>
      </Panel>
    </div>
    <Panel className="mt-4" title="Thirty days of wind" aside="knots"><Chart label="Wind and gusts over thirty days" height={240} yLabel="kt" series={[{ name: 'Mean wind', data: step.map((o) => [o.t, o.ws]) }, { name: 'Gusts', data: step.map((o) => [o.t, Number.isFinite(o.gust) ? o.gust : o.ws]), color: '#1fa088' }]} y={[0, Math.max(30, s.top.gust || 0) * 1.05]} xFmt={(t) => new Date(t * 1000).toLocaleDateString('en-CA', { timeZone: 'America/Toronto', month: 'short', day: 'numeric' })} yFmt={(v) => int(v)} xTicks={Array.from({ length: 5 }, (_, i) => s.from + ((i + 0.3) / 5) * (s.to - s.from))} /></Panel>
    <p className="mt-5 text-[13px] text-dim">Environment and Climate Change Canada, surface observations. Observational data provided by NAV CANADA. All rights reserved. Each reading is weighted by the time until the next one.</p>
  </>
}
