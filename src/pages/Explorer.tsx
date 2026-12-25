import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Chart } from '@/components/Chart'
import { Page, Panel, Stat } from '@/components/ui'
import { isTransport, typeOf } from '@/data/aircraft'
import { useTraffic, type Aircraft } from '@/services/traffic'
import { ago, clock, deg3, int, longDate, signed } from '@/lib/format'

type Key = 'cs' | 'type' | 'alt' | 'gs' | 'vr'
export default function Explorer() {
  const t = useTraffic()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [cls, setCls] = useState('all')
  const [sort, setSort] = useState<{ k: Key; d: 1 | -1 }>({ k: 'alt', d: 1 })
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase()
    return t.aircraft.filter((a) => (cls === 'all' || (cls === 'transport') === isTransport(a.type)) && (!s || [a.cs, a.reg, a.hex, a.type, typeOf(a.type)?.name ?? ''].some((x) => x.toLowerCase().includes(s))))
      .sort((a, b) => { const x = a[sort.k], y = b[sort.k]; return (x < y ? -1 : x > y ? 1 : 0) * sort.d })
  }, [t.aircraft, q, cls, sort])
  const air = t.aircraft.filter((a) => !a.ground)
  const bands = Array.from({ length: 10 }, (_, i) => [i * 4 + 2, air.filter((a) => a.alt >= i * 4000 && a.alt < (i + 1) * 4000).length] as [number, number])
  const types = Object.entries(air.reduce<Record<string, number>>((m, a) => { const k = typeOf(a.type)?.family ?? (a.type ? 'Other types' : 'Not reported'); m[k] = (m[k] ?? 0) + 1; return m }, {})).sort((a, b) => b[1] - a[1]).slice(0, 8)
  const max = types[0]?.[1] ?? 1
  const th = (k: Key, l: string) => <th aria-sort={sort.k === k ? (sort.d > 0 ? 'ascending' : 'descending') : undefined}><button onClick={() => setSort({ k, d: sort.k === k && sort.d > 0 ? -1 : 1 })}>{l}{sort.k === k && (sort.d > 0 ? ' ↑' : ' ↓')}</button></th>
  const status = (a: Aircraft) => ({ arrival: 'Arriving', departure: 'Departing', overflight: 'Passing or local', ground: 'On ground' })[a.flow.kind] + (a.flow.ap ? ` ${a.flow.ap.slice(1)}` : '')
  return (
    <Page wide title="Aircraft Explorer" deck={t.mode === 'live' ? `Every aircraft reporting within 50 nm, ${t.updated ? `updated ${ago(Date.now() / 1000 - t.updated)}` : 'waiting for data'}.` : `Recorded traffic from ${longDate(t.day + 'T12:00Z')}, showing ${clock(t.t)} Toronto time.`}
      actions={<><input id="exp-q" aria-label="Filter aircraft" className="field w-[240px]" placeholder="Callsign, registration or type" value={q} onChange={(e) => setQ(e.target.value)} /><select aria-label="Class" className="field" value={cls} onChange={(e) => setCls(e.target.value)}><option value="all">All aircraft</option><option value="transport">Airliners and freighters</option><option value="other">Light, business and other</option></select></>}>
      <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <Panel title="Altitude now" aside="aircraft per 4,000 ft band"><Chart label="Aircraft by altitude" height={170} series={[{ name: 'Aircraft', data: bands, bars: true }]} x={[0, 40]} xFmt={(v) => `${int(v)}k ft`} yFmt={(v) => int(v)} xTicks={[0, 10, 20, 30, 40]} /></Panel>
        <Panel title="Families in the air" aside={`${air.length} airborne`}><div className="space-y-1.5">{types.map(([n, c]) => <div key={n} className="grid grid-cols-[130px_1fr_28px] items-center gap-3 text-[14px]"><span className="truncate text-mute">{n}</span><span className="h-3 rounded-r bg-[#3a93dc]" style={{ width: `${(c / max) * 100}%` }} /><span className="text-right">{c}</span></div>)}{!types.length && <p className="text-mute">No airborne aircraft yet.</p>}</div></Panel>
      </div>
      <Panel className="mt-4" title={`${rows.length} aircraft`} aside="Select a row to open it on the map">
        <div className="overflow-x-auto"><table className="data min-w-[820px]"><thead><tr>{th('cs', 'Callsign')}<th>Registration</th>{th('type', 'Type')}{th('alt', 'Altitude')}{th('gs', 'Ground speed')}<th>Track</th>{th('vr', 'Vertical rate')}<th>Inferred status</th><th>Last report</th></tr></thead>
          <tbody>{rows.slice(0, 250).map((a) => <tr key={a.hex} data-click tabIndex={0} onClick={() => nav(`/?sel=${a.hex}`)} onKeyDown={(e) => e.key === 'Enter' && nav(`/?sel=${a.hex}`)}>
            <td className="font-semibold">{a.cs || a.hex.toUpperCase()}</td><td>{a.reg || 'n/a'}</td><td>{typeOf(a.type)?.name ?? (a.type || 'n/a')}</td><td>{a.ground ? 'ground' : `${int(a.alt)} ft`}</td><td>{int(a.gs)} kt</td><td>{deg3(a.trk)}</td><td>{signed(a.vr)}</td><td className="text-[#ffdcae]">{status(a)}</td><td className="text-mute">{ago(t.t - a.t)}</td></tr>)}</tbody></table></div>
        {!rows.length && <p className="py-4 text-mute">{t.aircraft.length ? 'No aircraft match that filter.' : t.message}</p>}
        <div className="mt-4 flex flex-wrap gap-8"><Stat label="Highest" value={int(Math.max(0, ...air.map((a) => a.alt)))} unit="ft" /><Stat label="Fastest over the ground" value={int(Math.max(0, ...air.map((a) => a.gs)))} unit="kt" /><Stat label="Sending true airspeed" value={air.filter((a) => a.tas).length} /></div>
      </Panel>
    </Page>
  )
}
