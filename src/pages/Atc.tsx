import { useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { Ext, Notice, Page, Panel, Tabs, To } from '@/components/ui'
import { EXCHANGES, FEEDS } from '@/data/atc'
import { AIRPORTS, airport, type Icao } from '@/data/airports'
import { GLOSSARY } from '@/data/glossary'

const DOT = { Up: '#4fd39a', Down: '#ff8d85', Unknown: '#7189aa' }
export default function Atc() {
  const [ap, setAp] = useState<Icao>('CYYZ')
  const [ex, setEx] = useState(0)
  const [ln, setLn] = useState(0)
  const [q, setQ] = useState('')
  const a = airport(ap)!, e = EXCHANGES[ex]
  const url = `https://www.liveatc.net/search/?icao=${ap.toLowerCase()}`
  const terms = GLOSSARY.filter((g) => (g.c === 'ATC' || ['SID', 'STAR', 'Holding pattern', 'Flight level', 'ILS', 'TAF', 'METAR', 'Go-around'].includes(g.t)) && (g.t + g.d).toLowerCase().includes(q.toLowerCase()))
  return (
    <Page title="ATC Communications" deck="Where to listen to controllers in the region, and how to understand what they say.">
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
