import { useState } from 'react'
import { Ext, Page, Photo } from '@/components/ui'
import { AIRPORTS, airport, type Icao } from '@/data/airports'
import { AIRPORT_FACTS, HISTORY, HISTORY_SOURCES } from '@/data/history'

export default function History() {
  const [ap, setAp] = useState<Icao | ''>(((new URLSearchParams(location.search).get('ap') ?? '') as Icao) || '')
  const list = HISTORY.filter((h) => !ap || h.ap === ap)
  const shown = AIRPORTS.filter((a) => !ap || a.icao === ap)
  return (
    <Page title="Airport Facts & History" deck="How farmland, an amusement park and a wartime training field became the region’s three airports.">
      <div className="mb-8 flex flex-wrap gap-2"><button className="btn" aria-pressed={!ap} onClick={() => setAp('')}>All three</button>{AIRPORTS.map((a) => <button key={a.icao} className="btn" aria-pressed={ap === a.icao} onClick={() => setAp(a.icao)}>{a.short}</button>)}</div>
      <div className="grid gap-12 lg:grid-cols-[1.35fr_1fr]">
        <ol>{list.map((h) => (
          <li key={h.year + h.title} className="grid grid-cols-[76px_1fr] gap-4 border-t border-line py-4">
            <span className="font-serif text-[24px] leading-none text-ice">{h.year}</span>
            <div><h2 className="text-[20px]">{h.title}</h2><p className="mt-0.5 text-[13px] text-dim">{airport(h.ap)!.short}</p><p className="mt-1.5 max-w-[62ch] text-[#d5e2f3]">{h.text}</p></div>
          </li>))}</ol>
        <div className="space-y-9">{shown.map((a) => (
          <section key={a.icao}><Photo id={a.photo} alt={a.name} ratio="16/9" /><h2 className="mb-3 mt-4 text-[23px]">{a.short}</h2>
            <ul className="space-y-2.5 text-[15px] text-mute">{AIRPORT_FACTS[a.icao].map((f) => <li key={f}>{f}</li>)}</ul>
            <p className="mt-4 text-[13px] text-dim">Sources: {HISTORY_SOURCES[a.icao].map((s, i) => <span key={s.url}>{i > 0 && ', '}<Ext href={s.url}>{s.label}</Ext></span>)}</p>
          </section>))}</div>
      </div>
    </Page>
  )
}
