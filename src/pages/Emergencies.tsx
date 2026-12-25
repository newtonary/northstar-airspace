import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Siren } from 'lucide-react'
import { Notice, Page, Panel } from '@/components/ui'
import { Symbol } from '@/components/Symbol'
import { HazardList } from '@/components/HazardLayer'
import { incidents } from '@/services/events'
import { useAsync } from '@/services/archive'
import { useTraffic, worldSummary, type SquawkEvent } from '@/services/traffic'
import { EMERGENCY, SQUAWKS, TYPE_NAME } from '@/data/fleet'
import { ago, clock, int, longDate } from '@/lib/format'

/** What a four-digit code means, from its fixed uses or its general form. */
export function decode(code: string): { title: string; body: string; level: 'emergency' | 'info' | 'bad' } {
  if (!/^\d{4}$/.test(code)) return { title: 'Four digits, please', body: 'A squawk is four digits, each from 0 to 7.', level: 'bad' }
  if (/[89]/.test(code)) return { title: 'Not a possible code', body: 'Each digit is octal, three binary bits, so 8 and 9 do not exist. That leaves 8 × 8 × 8 × 8 = 4,096 codes for the whole world.', level: 'bad' }
  const s = SQUAWKS[code]
  if (s) return { title: s.name, body: s.note, level: s.level }
  if (code === '0000') return { title: 'Never assigned', body: 'It can mean a transponder fault. In some regions it marks a failed Mode S or test signal.', level: 'info' }
  return { title: 'Assigned by a controller', body: `A code such as ${code} links one radar return to one flight plan inside a region. It has no meaning of its own and is reused elsewhere at the same moment.${code.endsWith('00') ? ' Codes ending in 00 are often kept for groups of aircraft, not single flights.' : ''}`, level: 'info' }
}

export default function Emergencies() {
  const t = useTraffic(), day = useAsync(() => worldSummary(), []), full = useAsync(() => incidents(), []), [code, setCode] = useState('7700'), d = decode(code)
  const now = t.fleet.filter((a) => a.alert), sent = useMemo(() => { const m = new Map<string, number>(); let n = 0; for (const a of t.fleet) if (a.squawk) { n++; m.set(a.squawk, (m.get(a.squawk) ?? 0) + 1) } return { n, top: [...m].filter(([, k]) => k > 1).sort((a, b) => b[1] - a[1]).slice(0, 10) } }, [t.fleet])
  const bits = /^[0-7]{4}$/.test(code) ? [...code].map((c) => (+c).toString(2).padStart(3, '0')) : null
  return <Page wide title="Emergencies and Squawk Codes" deck="A transponder can say one thing in four digits. Three of the 4,096 codes are calls for help. This page watches for them and explains the rest." actions={<Link className="btn" to="/emergencies/replay"><Siren size={16} />Replay real emergencies in 3D</Link>}>
    <div className="grid items-start gap-4 lg:grid-cols-[1.25fr_1fr]">
      <div className="grid gap-4">
      <Panel title={t.mode === 'live' ? 'Emergency codes in the air now' : 'Emergency codes at this moment of the recording'} aside={t.mode === 'live' ? (t.world.updated ? 'worldwide' : 'around the GTHA') : clock(t.t)}>
        {now.length ? <ul>{now.map((a) => <li key={a.hex} className="border-b border-line last:border-0"><Link to={`/?sel=${a.hex}`} className="flex items-center gap-3 py-3 hover:bg-accent/10"><Symbol type={a.type} category={a.category} size={40} color="#ff6b66" /><span className="flex-1"><b className="font-medium">{a.cs || a.reg || a.hex.toUpperCase()}</b><span className="block text-[14px] text-mute">{TYPE_NAME[a.type] ?? a.desc ?? a.type}, {a.ground ? 'on the ground' : `${int(a.alt)} ft`}</span></span><span className="text-right"><span className="font-serif text-[24px] text-bad">{a.squawk ?? 'Status'}</span><span className="block text-[13px] text-dim">{SQUAWKS[a.squawk ?? '']?.name}, {ago(t.t - a.t)}</span></span></Link></li>)}</ul>
          : <div className="flex items-center gap-3 py-6 text-mute"><Siren size={26} className="shrink-0 text-good" /><p>No aircraft among the {int(t.fleet.length)} tracked is sending an emergency code. That is the normal state of the sky.</p></div>}
        <p className="mt-3 text-[13px] text-dim">A code is a message from a cockpit, not a confirmed event. Codes are misdialled, tested on the ground and left on by accident. This page shows the code only and never guesses the cause.</p>
      </Panel>
      <Panel title="Found in a full day worldwide" aside={day.data && longDate(day.data.day + 'T12:00Z')}>
        {day.error ? <Notice tone="warn">The recorded day could not be loaded.</Notice> : !day.data ? <p className="text-mute">Loading…</p> : <>
          <div className="mb-3 flex flex-wrap gap-6">{[...EMERGENCY].map((c) => <div key={c}><span className="font-serif text-[34px] leading-none">{day.data!.events.filter((e) => e.code === c).length}</span><span className="ml-2 text-[14px] text-mute">{c}, {SQUAWKS[c].name.toLowerCase()}</span></div>)}</div>
          <Timeline events={day.data.events} />
          <div className="overflow-x-auto"><table className="data mt-3"><thead><tr><th>Toronto time</th><th>Code</th><th>Flight</th><th>Aircraft</th><th>Altitude</th><th>Lasted</th><th></th></tr></thead><tbody>{day.data.events.map((e) => <tr key={e.hex + e.t0}><td>{clock(day.data!.d0 + e.t0)}</td><td className="text-bad">{e.code}</td><td className="whitespace-nowrap">{e.cs || e.reg || e.hex.toUpperCase()}</td><td>{TYPE_NAME[e.type] ?? (e.type || 'Not sent')}{e.mil && ', military'}</td><td className="whitespace-nowrap">{int(e.alt)} ft</td><td className="whitespace-nowrap">{e.t1 - e.t0 < 90 ? `${e.t1 - e.t0} s` : `${Math.round((e.t1 - e.t0) / 60)} min`}</td><td><Link className="link whitespace-nowrap" to={full.data?.some((x) => x.hex === e.hex) ? `/emergencies/replay?hex=${e.hex}` : `/?day=${day.data!.day}&t=${e.t0 + 5}&sel=${e.hex}`}>Replay</Link></td></tr>)}</tbody></table></div>
          <p className="mt-3 text-[13px] text-dim">Airborne codes that lasted at least 45 seconds, among {int(day.data.aircraft)} aircraft. The archive samples the code rather than storing every change, so short ones can be missing.</p>
        </>}
      </Panel>
      </div>
      <div className="grid gap-4">
      <Panel title="Read any code">
        <label className="grid gap-1"><span className="lab">Squawk code</span><input inputMode="numeric" maxLength={4} className="field w-[150px] text-center font-serif !text-[34px] tracking-[0.18em]" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} aria-describedby="squawk-out" /></label>
        <div className="mt-2 flex flex-wrap gap-1.5">{Object.keys(SQUAWKS).map((k) => <button key={k} className="btn !min-h-[28px] !px-2.5 !py-0 text-[13px]" aria-pressed={k === code} onClick={() => setCode(k)}>{k}</button>)}</div>
        <div id="squawk-out" aria-live="polite" className="mt-3"><h3 className={'text-[21px] ' + (d.level === 'emergency' ? 'text-bad' : '')}>{d.title}</h3><p className="mt-1 text-[15px] text-mute">{d.body}</p></div>
        {bits && <div className="mt-4 flex gap-3" aria-label={`In binary: ${bits.join(' ')}`}>{bits.map((b, i) => <div key={i} className="text-center"><div className="flex gap-1">{[...b].map((x, j) => <i key={j} className="h-6 w-2.5 rounded-sm" style={{ background: x === '1' ? '#7cc8ff' : '#1b3152' }} />)}</div><span className="mt-1 block text-[13px] text-dim">{'ABCD'[i]} = {code[i]}</span></div>)}</div>}
        <p className="mt-2 text-[13px] text-dim">The reply to radar is a train of pulses. Each digit is three of them, worth 4, 2 and 1 when present.</p>
      </Panel>
      <Panel title="Most used codes right now" aside={sent.n ? `${int(sent.n)} aircraft sending one` : ''}>
        {sent.top.length ? <table className="data"><tbody>{sent.top.map(([c, n]) => <tr key={c}><td className="font-serif text-[18px]">{c}</td><td>{decode(c).title}</td><td className="text-right">{int(n)}</td></tr>)}</tbody></table> : <p className="text-mute">Codes appear here with the live feed. The recorded day stores positions only.</p>}
      </Panel>
      </div>
    </div>
    <Panel className="mt-4" title="Where not to fly right now" aside={<Link className="link" to="/?hazards=1&view=2d&at=25,0,1.6">See them all on the map</Link>}><HazardList /></Panel>
    <Panel className="mt-4" title="What happens after 7700">
      <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{[['Fly, then talk', 'Pilots deal with the aircraft first, then the route, then the radio. Many emergencies are declared by voice (“Mayday” or “Pan-pan”) and never appear as a code.'], ['Every radar sees it', 'The code sets off an alarm at each control unit that can see the aircraft, even ones the crew is not speaking to.'], ['The sky is cleared', 'Controllers move other traffic, offer the nearest suitable runway and ask for fuel on board and people on board.'], ['Landing weight matters', 'Soon after take-off an airliner can be heavier than its landing limit. It may burn or dump fuel first, or land heavy and be inspected.']].map(([h, b], i) => <li key={h}><span className="font-serif text-[26px] text-ice">{i + 1}</span><h3 className="text-[18px]">{h}</h3><p className="mt-1 text-[15px] text-mute">{b}</p></li>)}</ol>
    </Panel>
  </Page>
}
function Timeline({ events }: { events: SquawkEvent[] }) {
  return <div className="relative mt-1 h-[52px]" role="img" aria-label={`${events.length} events across 24 hours UTC`} title="Hours UTC">
    <div className="absolute inset-x-0 top-[15px] h-px bg-line" />
    {[0, 6, 12, 18, 24].map((h) => <span key={h} className="absolute top-[30px] whitespace-nowrap text-[12px] text-dim" style={{ left: `${(h / 24) * 100}%`, transform: `translateX(${h === 0 ? 0 : h === 24 ? -100 : -50}%)` }}>{String(h).padStart(2, '0')}:00</span>)}
    {events.map((e) => <i key={e.hex + e.t0} title={`${e.code}, ${e.cs || e.reg}`} className="absolute top-[8px] h-[15px] min-w-[6px] rounded-[4px] border border-[#0b1a30]" style={{ left: `${(e.t0 / 86400) * 100}%`, width: `${((e.t1 - e.t0) / 86400) * 100}%`, background: e.code === '7700' ? '#ff6b66' : e.code === '7600' ? '#f2b266' : '#d08bea' }} />)}
  </div>
}
