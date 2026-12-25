import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Page, Photo } from '@/components/ui'
import { DAYS } from '@/data/days'
import { dayHolds, dayIndex, useAsync } from '@/services/archive'

interface F { n: string; t: string; b: string; to: string; l: string; photo?: string }
const FACTS: F[] = [
  { n: '86 t', t: 'of air every second', b: 'That is roughly how much air an A320 pushes downward on final approach, treating the wing as if it captured a cylinder as wide as its span. It leaves at about 7 m/s.', to: '/articles/how-aircraft-generate-lift', l: 'How lift works', photo: 'vortex' },
  { n: '10,500', t: 'aircraft de-iced in a winter', b: 'Pearson’s de-icing pads cover 24 hectares and can treat 12 aircraft at the same time.', to: '/airports/cyyz', l: 'Toronto Pearson' },
  { n: '1977', t: 'the year Pearson left home', b: 'A photograph of Pearson’s old Terminal 1 is on the Golden Records carried by both Voyager spacecraft, now in interstellar space.', to: '/airports/history', l: 'Airport history' },
  { n: '120 m', t: 'of water', b: 'The ferry to Billy Bishop crosses one of the shortest scheduled routes in the world. A tunnel has run beneath it since 2015.', to: '/airports/cytz', l: 'Billy Bishop', photo: 'ytz-aerial' },
  { n: '58 s', t: 'for one slow bounce', b: 'Disturb an airliner at 250 kt and let go: it rises and sinks about once a minute, trading height for speed. Lanchester predicted the period in 1908 from speed alone.', to: '/hub/simulator', l: 'Try the phugoid' },
  { n: '186 kt', t: 'hidden from the pilot’s dial', b: 'At 35,000 ft an airspeed indicator reading 270 kt means about 456 kt through the air. The instrument measures pressure, and there is less air to press on it.', to: '/articles/groundspeed-airspeed', l: 'Four kinds of speed' },
  { n: '1/18', t: 'of its weight', b: 'The thrust an airliner needs in cruise. A 65-tonne A320 stays up on a push of about 35 kN.', to: '/articles/four-forces', l: 'Four forces' },
  { n: 'YYZ', t: 'in 5/4 time', b: 'Rush built the opening of their 1981 instrumental on the Morse code for Pearson’s identifier: dash dot dash dash, dash dot dash dash, dash dash dot dot.', to: '/airports/history', l: 'More on Pearson', photo: 'yyz-t1' },
  { n: '3×10¹⁶', t: 'grid points', b: 'What it would take to resolve every eddy over an airliner’s wing. The largest simulations so far use about a thousandth of that.', to: '/articles/navier-stokes-and-cfd', l: 'Navier–Stokes and CFD' },
]

export default function Facts() {
  const { data } = useAsync(async () => ({ ix: await Promise.all(DAYS.map(dayIndex)), holds: (await Promise.all(DAYS.map(dayHolds))).flat() }), [])
  const live = useMemo<F[]>(() => {
    if (!data) return []
    const all = data.ix.flatMap((d) => d.approaches)
    const y = all.filter((r) => r.ap === 'CYYZ' && r.finalNm >= 4 && r.ang > 2 && r.ang < 5).map((r) => r.ang).sort((a, b) => a - b)
    const h = [...data.holds].filter((x) => x.kind === 'hold').sort((a, b) => b.laps - a.laps)[0]
    const w = data.ix.flatMap((d) => d.winds.filter((x) => x.n > 30)).sort((a, b) => b.ws - a.ws)[0]
    return [
      { n: `${y[y.length >> 1].toFixed(2)}°`, t: 'down the slope', b: `The median final approach angle of ${y.length} recorded Pearson landings, against a design value of 3°.`, to: '/hub/approach', l: 'Replay them' },
      { n: `${h.laps} laps`, t: `for ${h.track.c}`, b: `The longest hold in the recordings: ${Math.round((h.t1 - h.t0) / 60)} minutes in the same racetrack, at about ${Math.round(h.lapS)} seconds a lap.`, to: '/hub/holding', l: 'See its track' },
      { n: `${w.ws} kt`, t: 'measured by passing aircraft', b: `The strongest hourly wind in the recordings, near ${w.alt.toLocaleString('en-CA')} ft, averaged from ${w.n.toLocaleString('en-CA')} aircraft reports. No weather balloon needed.`, to: '/articles/wind-and-performance', l: 'What wind does' },
    ]
  }, [data])
  const Item = ({ f, big }: { f: F; big?: boolean }) => (
    <article className="border-t border-line pt-5">{f.photo && <Photo id={f.photo} alt="" ratio="16/10" credit className="mb-4" />}
      <p className={'font-serif leading-none ' + (big ? 'text-[58px]' : 'text-[46px]')}>{f.n}</p><p className="mt-1 text-[17px] text-ice">{f.t}</p><p className="mt-2.5 max-w-[46ch] text-[#d5e2f3]">{f.b}</p><Link className="link mt-2 inline-block text-[15px]" to={f.to}>{f.l}</Link></article>)
  return (
    <Page title="Interesting Facts" deck="Numbers worth repeating, each one linked to where it comes from.">
      {live.length > 0 && <><div className="grid gap-8 md:grid-cols-3">{live.map((f) => <Item key={f.t} f={f} big />)}</div><p className="mb-10 mt-4 text-[14px] text-dim">These three are calculated from this site’s recorded days when the page opens.</p></>}
      <div className="columns-1 gap-10 sm:columns-2 lg:columns-3">{FACTS.map((f) => <div key={f.t} className="mb-9 break-inside-avoid"><Item f={f} /></div>)}</div>
    </Page>
  )
}
