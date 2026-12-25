import { useMemo, useState } from 'react'
import { useAero, useNow } from '@/services/weather'
import { parseMetar, parseTaf, sentence, type Token } from '@/lib/metar'
import { ago } from '@/lib/format'
import { airport } from '@/data/airports'

const CAT = { VFR: ['#4fd39a', 'Visual conditions'], MVFR: ['#7cc8ff', 'Marginal visual conditions'], IFR: ['#ff8d85', 'Instrument conditions'], LIFR: ['#e58cff', 'Low instrument conditions'] } as const

function Tokens({ tokens, pick, on }: { tokens: Token[]; pick: (t: Token | null) => void; on: Token | null }) {
  return <p className="flex flex-wrap gap-1 text-[14px]">{tokens.map((t, i) => (
    <button key={i} title={`${t.label}: ${t.text}`} onMouseEnter={() => pick(t)} onFocus={() => pick(t)} onClick={() => pick(t)}
      className={'rounded-md px-1.5 py-0.5 ' + (on === t ? 'bg-accent/40 text-white' : 'bg-[#13294a] text-[#d5e5f8] hover:bg-accent/30')}>{t.raw}</button>))}</p>
}

export function MetarCard({ icao, raw, compact }: { icao: string; raw?: string; compact?: boolean }) {
  const aero = useAero()
  const now = useNow()
  const s = aero.stations[icao]
  const m = useMemo(() => (raw ? parseMetar(raw) : s?.metar), [raw, s])
  const taf = useMemo(() => (!raw && s?.taf ? parseTaf(s.taf) : []), [raw, s])
  const [tok, setTok] = useState<Token | null>(null)
  const [ft, setFt] = useState<Token | null>(null)
  const old = !raw && s?.metarTime ? now - s.metarTime : 0
  const inner = !m ? (
    <p className="text-[14px] text-mute">{aero.error ?? 'Loading reports…'} <a className="link" target="_blank" rel="noreferrer" href={`https://aviationweather.gov/data/metar/?ids=${icao}&taf=1`}>Read them at the source</a></p>
  ) : <>
    {m.category && <p className="mb-2 flex items-center gap-2 text-[14px]"><i className="h-2.5 w-2.5 rounded-full" style={{ background: CAT[m.category][0] }} />{CAT[m.category][1]} ({m.category})</p>}
    <Tokens tokens={m.tokens} pick={setTok} on={tok} />
    <p className="mt-2 min-h-[42px] text-[14px] text-[#ffdcae]">{tok ? <><b>{tok.raw}</b> {tok.label}. {tok.text}</> : <span className="text-dim">Select a group to decode it.</span>}</p>
    <p className="mt-2 text-[15px]">{sentence(m)}</p>
    {!raw && s?.metarTime && <p className={'mt-1 text-[13px] ' + (old > 5400 ? 'text-est' : 'text-dim')}>Observed {ago(old)}{old > 5400 && '. This report is out of date'}</p>}
    {!compact && taf.length > 0 && <div className="mt-4 border-t border-line pt-3"><h3 className="mb-2 text-[18px]">Forecast</h3>
      <div className="space-y-2.5">{taf.map((p, i) => <div key={i}><div className="mb-1 text-[13px] text-mute">{p.kind}{p.from && `, ${p.from}`}{p.to && ` to ${p.to}`}</div><Tokens tokens={p.tokens} pick={setFt} on={ft} /></div>)}</div>
      <p className="mt-2 min-h-[42px] text-[14px] text-[#ffdcae]">{ft && <><b>{ft.raw}</b> {ft.label}. {ft.text}</>}</p></div>}
  </>
  return raw ? <div>{inner}</div> : <section className="panel p-5"><div className="mb-3 flex items-baseline justify-between"><h2 className="text-[21px]">{airport(icao)?.short ?? icao}</h2><span className="text-[13px] text-dim">{icao}</span></div>{inner}</section>
}
