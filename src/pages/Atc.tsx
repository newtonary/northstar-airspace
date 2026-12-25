import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ExternalLink } from 'lucide-react'
import { Ext, Notice, Page, Panel, Tabs, To } from '@/components/ui'
import { EXCHANGES, FEEDS } from '@/data/atc'
import { AIRPORTS, airport, type Icao } from '@/data/airports'
import { GLOSSARY } from '@/data/glossary'
import { COMMS, FEED_TEXT } from '@/data/hubComms'
import { HUBS } from '@/data/hubs'

const DOT = { Up: '#4fd39a', Down: '#ff8d85', Unknown: '#7189aa' }
const GROUPS = [...new Set(COMMS.map((c) => c.group))]
/** Radio at main airports elsewhere. */
function WorldRadio() {
  const [params] = useSearchParams()
  const asked = COMMS.find((c) => c.iata === params.get('world')?.toUpperCase())
  const [g, setG] = useState(asked?.group ?? GROUPS[0])
  const [id, setId] = useState(asked?.iata ?? COMMS[0].iata)
  const box = useRef<HTMLElement>(null)
  useEffect(() => { if (asked) box.current?.scrollIntoView() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const c = COMMS.find((x) => x.iata === id)!
  return (
    <section ref={box} className="mt-10 scroll-mt-4">
      <h2 className="mb-1 text-[27px]">Around the world</h2>
      <p className="mb-4 max-w-[68ch] text-[16px] text-mute">The busiest airports in each region whose radio details could be found.</p>
      <Tabs tabs={GROUPS.map((x) => ({ id: x, label: x }))} value={g} onChange={(x) => { setG(x); setId(COMMS.find((y) => y.group === x)!.iata) }} />
      <div className="mt-4 flex flex-wrap gap-2">{COMMS.filter((x) => x.group === g).map((x) => <button key={x.iata} className="btn" aria-pressed={x.iata === id} onClick={() => setId(x.iata)}>{x.name}</button>)}</div>
      <div className="mt-4 grid gap-5 lg:grid-cols-[1fr_1.35fr]">
        <Panel title="Listening">
          <p className="flex items-center gap-2 text-[15px]"><i className="h-2 w-2 shrink-0 rounded-full" style={{ background: { seen: DOT.Up, lookup: DOT.Unknown, none: DOT.Down }[c.feed] }} />{FEED_TEXT[c.feed]}</p>
          {c.why && <p className="mt-2 text-[15px] text-mute">{c.why}</p>}
          {c.feed === 'seen' && <p className="mt-2 text-[15px] text-mute">Volunteers run the receivers, so a feed can be off the air at any time.</p>}
          {c.feed !== 'none' && <a className="btn mt-4" href={`https://www.liveatc.net/search/?icao=${c.icao.toLowerCase()}`} target="_blank" rel="noreferrer"><ExternalLink size={16} />{c.feed === 'seen' ? 'Listen on LiveATC' : 'Look for it on LiveATC'}</a>}
          {HUBS.some((h) => h.iata === c.iata) && <p className="mt-4 text-[15px]"><To to={`/airports/world/${c.iata.toLowerCase()}`}>Runways and approaches at {c.name}</To></p>}
        </Panel>
        <Panel title={`${c.name} frequencies`} aside="MHz"><table className="data"><tbody>{c.freqs.map(([u, f]) => <tr key={u}><td>{u}</td><td>{f}</td></tr>)}</tbody></table><p className="mt-3 text-[13px] text-dim">{c.from}. Large airports use many more. Not for operational use.</p></Panel>
      </div>
      <div className="mt-4"><Notice><strong>In progress.</strong> We hope to add communications for more nations, with exchanges in the style of each region. Laws on receiving and sharing air traffic radio differ from country to country, so each one is checked first.</Notice></div>
    </section>
  )
}

export default function Atc() {
  const [ap, setAp] = useState<Icao>('CYYZ')
  const [ex, setEx] = useState(0)
  const [ln, setLn] = useState(0)
  const [q, setQ] = useState('')
  const a = airport(ap)!, e = EXCHANGES[ex]
  const url = `https://www.liveatc.net/search/?icao=${ap.toLowerCase()}`
  const terms = GLOSSARY.filter((g) => (g.c === 'ATC' || ['SID', 'STAR', 'Holding pattern', 'Flight level', 'ILS', 'TAF', 'METAR', 'Go-around'].includes(g.t)) && (g.t + g.d).toLowerCase().includes(q.toLowerCase()))
  return (
    <Page title="ATC Communications" deck="Where to listen to controllers near home and around the world, and how to understand what they say.">
      <Tabs tabs={AIRPORTS.map((x) => ({ id: x.icao, label: x.short }))} value={ap} onChange={setAp} />
      <div className="mt-5 grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <Panel title="Listening options" aside="LiveATC.net listing">
          <ul>{FEEDS.filter((f) => f.ap === ap).map((f) => (
            <li key={f.name} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line py-3 first:border-0">
              <div className="min-w-[200px] flex-1"><div className="text-[16px]">{f.name}</div><div className="text-[14px] text-mute">{f.freqs}{f.note && `. ${f.note}`}</div></div>
              <span className="flex items-center gap-2 text-[14px]"><i className="h-2 w-2 rounded-full" style={{ background: DOT[f.status] }} />{f.status} when last checked</span>
              <a className="btn" href={url} target="_blank" rel="noreferrer"><ExternalLink size={16} />Listen on LiveATC</a>
            </li>))}</ul>
          <p className="mt-3 text-[14px] text-dim">Status comes from a stored copy of the listing read in December 2026 and can be out of date. LiveATC shows the current state.</p>
        </Panel>
        <Panel title="Frequencies" aside="MHz"><table className="data"><tbody>{a.freqs.map((f) => <tr key={f.use}><td>{f.use}</td><td>{f.mhz}</td></tr>)}</tbody></table><p className="mt-3 text-[13px] text-dim">OurAirports, public domain. Not for operational use.</p></Panel>
      </div>
      <div className="mt-5"><Notice>Northstar does not play, record or rebroadcast radio traffic. LiveATC’s terms do not allow other sites to link straight to its audio streams, so the buttons open its own pages, where volunteers’ feeds are free for personal, non-commercial listening. <Ext href="https://liveatc.net/legal">LiveATC terms</Ext></Notice></div>
      <WorldRadio />
      <h2 className="mb-3 mt-10 text-[27px]">Understand an exchange</h2>
      <Panel><Tabs tabs={EXCHANGES.map((x, i) => ({ id: String(i), label: x.title }))} value={String(ex)} onChange={(v) => { setEx(+v); setLn(0) }} />
        <div className="mt-5 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <div className="space-y-3">{e.lines.map(([who, text], i) => <button key={i} onClick={() => setLn(i)} onMouseEnter={() => setLn(i)} onFocus={() => setLn(i)} className={'block w-[92%] rounded-xl px-4 py-3 text-left ' + (who === 'Pilot' ? 'ml-auto bg-accent/15 ' : 'bg-[#0f2442] ') + (ln === i ? 'ring-1 ring-ice' : '')}><span className="block text-[13px] text-dim">{who}</span>{text}</button>)}</div>
          <div><p className="text-[14px] text-dim">{e.to}</p><h3 className="mt-1 text-[20px]">What it means</h3><p className="mt-2 text-[16px] text-[#d5e2f3]">{e.lines[ln][2]}</p><p className="mt-5 text-[14px] text-mute">Invented examples in the style of Canadian phraseology, with a fictional airline and placeholder fix names. The official wording is in NAV CANADA’s phraseology guides, listed under <To to="/airports/charts">Charts & Documents</To>.</p></div>
        </div>
      </Panel>
      <div className="mb-3 mt-10 flex flex-wrap items-center justify-between gap-3"><h2 className="text-[27px]">Terms to know</h2><input className="field w-56" aria-label="Search terms" placeholder="Search terms" value={q} onChange={(x) => setQ(x.target.value)} /></div>
      <dl className="grid gap-x-10 gap-y-4 md:grid-cols-2">{terms.map((g) => <div key={g.t} className="border-t border-line pt-3"><dt className="font-serif text-[19px]">{g.t}</dt><dd className="text-[15px] text-mute">{g.d}</dd></div>)}</dl>
      <p className="mt-5"><To to="/glossary">Full glossary</To></p>
    </Page>
  )
}
