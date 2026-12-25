import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Ext, Notice, Page, Tabs, To } from '@/components/ui'
import { HubDiagram } from '@/components/HubDiagram'
import { HUBS, hubPath, REGIONS, type Region } from '@/data/hubs'
import raw from '@/data/hubRunways.json'
import type { Strip } from '@/lib/airfield'
import { int } from '@/lib/format'

const RW = raw as unknown as Record<string, Strip[]>
type Sort = 'rank' | 'elev' | 'long' | 'count'
const SORTS: [Sort, string][] = [['rank', 'Passengers'], ['long', 'Longest runway'], ['count', 'Number of runways'], ['elev', 'Elevation']]

export default function World() {
  const [reg, setReg] = useState<Region | 'all'>('all')
  const [sort, setSort] = useState<Sort>('rank')
  const [q, setQ] = useState('')
  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    const v = { rank: (h: (typeof HUBS)[0]) => -h.rank, elev: (h: (typeof HUBS)[0]) => h.elev, long: (h: (typeof HUBS)[0]) => RW[h.icao][0].ft, count: (h: (typeof HUBS)[0]) => RW[h.icao].length }[sort]
    return HUBS.filter((h) => (reg === 'all' || h.region === reg) && (!s || [h.iata, h.icao, h.name, h.city, h.country].some((x) => x.toLowerCase().includes(s)))).sort((a, b) => v(b) - v(a) || a.rank - b.rank)
  }, [reg, sort, q])
  const detail = (h: (typeof HUBS)[0]) => sort === 'elev' ? `${int(h.elev)} ft` : sort === 'long' ? `${int(RW[h.icao][0].ft * 0.3048)} m` : sort === 'count' ? `${RW[h.icao].length} runways` : `${h.pax.toFixed(1)} million`
  return (
    <Page wide title="World Airports" deck="The 50 busiest airports of 2025. Each has its runways to scale, approach systems, fuel, terminals and the engineering that keeps it running." actions={<Link className="btn" to="/airports/engineering">How airports work</Link>}>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <Tabs tabs={[{ id: 'all' as const, label: 'All 50' }, ...(Object.keys(REGIONS) as Region[]).map((r) => ({ id: r, label: REGIONS[r] }))]} value={reg} onChange={setReg} />
        <div className="flex flex-wrap items-center gap-2">
          <input className="field w-52" placeholder="Airport, city or code" aria-label="Find an airport" value={q} onChange={(e) => setQ(e.target.value)} />
          <label className="flex items-center gap-2 text-[14px] text-mute">Sort by<select className="field" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>{SORTS.map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select></label>
        </div>
      </div>
      {list.length ? (
        <ul className="mt-6 grid gap-x-5 gap-y-8 [grid-template-columns:repeat(auto-fill,minmax(168px,1fr))]">{list.map((h) => (
          <li key={h.icao}><Link to={hubPath(h)} className="group block">
            <div className="rounded-xl border border-line bg-[#0a1a33]/80 p-3 transition-colors group-hover:border-ice/50"><HubDiagram name={h.name} runways={RW[h.icao]} bare /></div>
            <div className="mt-2 flex items-baseline justify-between gap-2"><span className="font-serif text-[19px] leading-tight group-hover:text-ice">{h.short}</span><span className="text-[14px] text-ice">{h.iata}</span></div>
            <div className="text-[13px] text-dim">{h.city === h.country ? h.country : `${h.city}, ${h.country}`}</div>
            <div className="text-[13px] text-mute">{detail(h)}</div>
          </Link></li>))}
        </ul>
      ) : <p className="mt-8 text-mute">No airport among the 50 matches “{q}”. <button className="link" onClick={() => { setQ(''); setReg('all') }}>Show all</button></p>}
      <div className="mt-10"><Notice>Passengers are totals for 2025 from the <Ext href="https://en.wikipedia.org/wiki/List_of_busiest_airports_by_passenger_traffic">Wikipedia list</Ext>, which draws on ACI World and the airports. No airport in Africa or Oceania reached the first 50 that year. Runway plans are north up and each is scaled to fit, from OurAirports (public domain). For the local three, see <To to="/airports/compare">Airport Comparison</To>.</Notice></div>
    </Page>
  )
}
