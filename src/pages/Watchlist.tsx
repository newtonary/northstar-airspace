import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, X } from 'lucide-react'
import { Page, Panel } from '@/components/ui'
import { AircraftPhoto } from '@/components/AircraftPhoto'
import { useTraffic } from '@/services/traffic'
import { useNow } from '@/services/weather'
import { clean, matches, useWatch } from '@/services/watch'
import { TYPE_NAME } from '@/data/fleet'
import { ago, int } from '@/lib/format'

const IDEAS: [string, string][] = [['C-GKWJ', 'an Air Canada A220'], ['N249BA', 'a Boeing Dreamlifter'], ['F-GXLI', 'an Airbus Beluga XL']]
export default function Watchlist() {
  const { list, toggle } = useWatch(), t = useTraffic(), now = useNow(10000), [q, setQ] = useState('')
  const add = (k: string) => { const c = clean(k); if (c.length > 2 && !list.some((w) => w.key === c)) toggle(c); setQ('') }
  return <Page wide title="Watchlist" deck="Follow particular aircraft. When one appears on the live map, the site tells you, wherever you are on it.">
    <form className="mb-6 flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); add(q) }}>
      <input className="field w-[290px]" placeholder="Registration, flight or hex address" aria-label="Aircraft to watch" value={q} maxLength={12} onChange={(e) => setQ(e.target.value)} /><button className="btn" disabled={clean(q).length < 3}><Plus size={16} />Watch it</button>
      {!list.length && <span className="ml-1 flex flex-wrap items-center gap-2 text-[14px] text-mute">Try {IDEAS.map(([k, n]) => <button type="button" key={k} className="btn !min-h-[30px] text-[13px]" title={n} onClick={() => add(k)}>{k}</button>)}</span>}
    </form>
    {list.length ? <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{list.map((w) => {
      const a = t.fleet.find((x) => matches(w, x)), live = a && t.mode === 'live', reg = a?.reg || (/^[A-Z0-9]{1,2}-|^N\d/.test(w.key) ? w.key : ''), type = a?.type ?? w.type ?? ''
      return <li key={w.key} className="panel relative overflow-hidden"><AircraftPhoto reg={reg} hex={a?.hex ?? w.hex ?? ''} type={type} category={a?.category} />
        <button className="btn absolute right-2.5 top-2.5 !min-h-0 !bg-[#07132a]/80 !p-1.5" aria-label={`Stop watching ${w.key}`} onClick={() => toggle(w.key)}><X size={15} /></button>
        <div className="p-4 pt-2"><h2 className="text-[24px]">{w.key}</h2><p className="text-[14px] text-mute">{TYPE_NAME[type] ?? (type || 'Type not seen yet')}</p>
          <p className="mt-2 text-[15px]">{a ? <><span className="mr-2 inline-block">{live ? <span className="live-dot inline-block" /> : <i className="inline-block h-2 w-2 rounded-full bg-est" />}</span>{live ? '' : 'In the recording: '}{a.ground ? 'On the ground' : `${a.cs ? `${a.cs}, ` : ''}${int(a.alt)} ft at ${int(a.gs)} kt`}. <Link className="link" to={`/?sel=${a.hex}`}>Show on the map</Link></> : w.seen ? <span className="text-mute">Last seen {ago(now - w.seen.t)}{w.seen.cs && ` as ${w.seen.cs}`}. <Link className="link" to={`/?at=${w.seen.lat.toFixed(3)},${w.seen.lon.toFixed(3)},8`}>Where</Link></span> : <span className="text-mute">Not in the air, or out of range, right now.</span>}</p></div></li> })}</ul>
      : <Panel title="Nothing here yet"><p className="max-w-[62ch] text-mute">Add a registration above, or select any aircraft on the map and press Watch. The list stays in this browser and is never sent anywhere. An aircraft is only noticed while a page of this site is open.</p></Panel>}
  </Page>
}
