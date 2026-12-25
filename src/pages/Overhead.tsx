import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { LocateFixed } from 'lucide-react'
import { Notice, Page, Panel, Stat } from '@/components/ui'
import { AircraftPhoto } from '@/components/AircraftPhoto'
import { Symbol } from '@/components/Symbol'
import { ROLE, roleOf } from '@/components/Fleet'
import { useTraffic, positionAt, setFocus, simNow, type Aircraft } from '@/services/traffic'
import { AIRPORTS } from '@/data/airports'
import { HUBS } from '@/data/hubs'
import { TYPE_NAME } from '@/data/fleet'
import { look, passBy, SOUND } from '@/lib/overhead'
import { subsolar } from '@/lib/sun'
import { compass, fix, int } from '@/lib/format'

interface Spot { name: string; lat: number; lon: number }
const TOWNS: Spot[] = [...AIRPORTS.map((a) => ({ name: a.short, lat: a.lat, lon: a.lon })), { name: 'CN Tower, Toronto', lat: 43.6426, lon: -79.3871 }, { name: 'McMaster University, Hamilton', lat: 43.2609, lon: -79.9192 }]
const R = 46
const at = (az: number, el: number): [number, number] => { const r = (R * (90 - el)) / 90, a = (az * Math.PI) / 180; return [50 + r * Math.sin(a), 50 - r * Math.cos(a)] }

export default function Overhead() {
  const t = useTraffic(), [spot, setSpot] = useState<Spot>(TOWNS[0]), [say, setSay] = useState(''), [pick, setPick] = useState<string | null>(null), [now, setNow] = useState(simNow)
  useEffect(() => { setFocus({ lat: spot.lat, lon: spot.lon, zoom: 9 }); return () => setFocus(null) }, [spot])
  useEffect(() => { const i = setInterval(() => setNow(simNow()), 1000); return () => clearInterval(i) }, [])
  const sky = useMemo(() => t.fleet.flatMap((a) => {
    if (a.ground || a.alt < 200 || Math.abs(a.lat - spot.lat) > 3) return []
    const p = positionAt(a, now, true), s = look(spot.lat, spot.lon, p.lat, p.lon, p.alt)
    return s.el > 4 && s.nm < 130 ? [{ a, s, pass: passBy(spot.lat, spot.lon, p.lat, p.lon, p.trk, a.gs) }] : []
  }).sort((x, y) => y.s.el - x.s.el), [t.fleet, now, spot])
  const top = sky.find((x) => x.a.hex === pick) ?? sky[0], loud = !!top && top.s.slantKm < 25, sub = subsolar(now), sun = look(spot.lat, spot.lon, sub.lat, sub.lon, 1e13), hub = [...TOWNS, ...HUBS.map((h) => ({ name: `${h.short}, ${h.city}`, lat: h.lat, lon: h.lon }))]
  const mine = () => {
    if (!navigator.geolocation) { setSay('This browser does not share a location.'); return }
    setSay('Asking your browser…')
    navigator.geolocation.getCurrentPosition((p) => { setSpot({ name: 'Your location', lat: p.coords.latitude, lon: p.coords.longitude }); setSay('') }, () => setSay('The location was not shared. Pick a place from the list instead.'), { maximumAge: 600_000, timeout: 10_000 })
  }
  const name = (a: Aircraft) => a.cs || a.reg || a.hex.toUpperCase()
  return <Page wide title="What Is Overhead" deck="Stand somewhere, look up. This is the sky above one place, with north at the top and east on the right, as on a map."
    actions={<><select aria-label="Place" className="field max-w-[240px]" value={hub.some((s) => s.name === spot.name) ? spot.name : ''} onChange={(e) => { const s = hub.find((x) => x.name === e.target.value); if (s) { setSpot(s); setPick(null) } }}>{!hub.some((s) => s.name === spot.name) && <option value="">{spot.name}</option>}{hub.map((s) => <option key={s.name}>{s.name}</option>)}</select><button className="btn" onClick={mine}><LocateFixed size={16} />Use my location</button></>}>
    {say && <div className="mb-4"><Notice>{say}</Notice></div>}
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(320px,1fr)]">
      <section className="panel relative p-4" aria-label="Sky dome">
        <svg viewBox="0 0 100 100" className="mx-auto block w-full max-w-[720px]" role="img" aria-label={`${sky.length} aircraft in the sky above ${spot.name}`}>
          <defs><radialGradient id="dome"><stop offset="0" stopColor={sun.el > -4 ? '#1d5590' : '#0c2546'} /><stop offset=".7" stopColor={sun.el > -4 ? '#143a68' : '#081a34'} /><stop offset="1" stopColor="#050d1c" /></radialGradient></defs>
          <circle cx="50" cy="50" r={R} fill="url(#dome)" stroke="#4d79ad" strokeWidth=".35" />
          {[30, 60].map((e) => <g key={e}><circle cx="50" cy="50" r={(R * (90 - e)) / 90} fill="none" stroke="#8eb8eb" strokeOpacity=".22" strokeWidth=".2" strokeDasharray=".8 1" /><text x="50.800" y={50 - (R * (90 - e)) / 90 + 2.6} className="sky-text" fontSize="1.900" fill="#7f9cc0">{e}°</text></g>)}
          {[0, 45, 90, 135].map((d) => { const [a, b] = at(d, 0), [c, e] = at(d + 180, 0); return <line key={d} x1={a} y1={b} x2={c} y2={e} stroke="#8eb8eb" strokeOpacity=".1" strokeWidth=".2" /> })}
          {['N', 'E', 'S', 'W'].map((d, i) => { const a = (i * Math.PI) / 2; return <text key={d} x={50 + 48.4 * Math.sin(a)} y={50 - 48.4 * Math.cos(a) + 0.9} textAnchor="middle" fontSize="2.800" fill="#cfe3f8">{d}</text> })}
          {sun.el > 0 && (() => { const [x, y] = at(sun.az, sun.el); return <g><circle cx={x} cy={y} r="4" fill="#ffd58a" opacity=".18" /><circle cx={x} cy={y} r="1.700" fill="#ffe3a3" /><text x={x + 2.6} y={y + 0.7} className="sky-text" fontSize="1.900" fill="#ffe3a3">Sun</text></g> })()}
          {[...sky].reverse().map(({ a, s }) => { const [x, y] = at(s.az, s.el), on = a.hex === top?.a.hex, z = on ? 7 : s.el > 25 ? 5.4 : 3.8, near = s.el > 28 || on
            return <g key={a.hex} onClick={() => setPick(a.hex)} className="cursor-pointer"><title>{`${name(a)}, ${int(a.alt)} ft`}</title>{on && <circle cx={x} cy={y} r="4.800" fill="none" stroke="#ffcf8f" strokeWidth=".3" />}<circle cx={x} cy={y} r="3" fill="transparent" />
              <g transform={`translate(${x - z / 2} ${y - z / 2}) rotate(${a.trk} ${z / 2} ${z / 2})`}><svg width={z} height={z} viewBox="0 0 40 40"><foreignObject width="40" height="40"><Symbol type={a.type} category={a.category} size={40} color={a.alert ? '#ff6b66' : ROLE[roleOf(a)]} /></foreignObject></svg></g>
              {near && <text x={x} y={y + z / 2 + 2.2} textAnchor="middle" className="sky-text" fontSize="2" fill="#e9f1fc" style={{ paintOrder: 'stroke' }} stroke="#07132a" strokeWidth=".5">{name(a)}</text>}</g> })}
          <circle cx="50" cy="50" r=".5" fill="#8ecbff" />
        </svg>
        <p className="mt-2 text-center text-[13px] text-dim">The middle is straight up. The rim is the horizon. East is on the right, as on a map.</p>
      </section>
      <div className="space-y-4">
        {top ? <section className="panel overflow-hidden"><AircraftPhoto reg={top.a.reg} hex={top.a.hex} type={top.a.type} category={top.a.category} ratio="2/1" /><div className="p-4 pt-2">
          <div className="flex items-baseline justify-between gap-3"><h2 className="text-[26px]">{name(top.a)}</h2><Link className="link text-[14px]" to={`/?sel=${top.a.hex}`}>Open on the map</Link></div><p className="text-[14px] text-mute">{TYPE_NAME[top.a.type] ?? top.a.desc ?? (top.a.type || 'Type not reported')}{top.a.reg && `, ${top.a.reg}`}</p>
          <p className="mt-3 font-serif text-[21px] leading-snug">Face {compass(top.s.az)} and look {top.s.el > 75 ? 'almost straight up' : `up ${Math.round(top.s.el)}°`}.</p>
          <div className="mt-3 grid grid-cols-3 gap-3"><Stat label="Straight-line distance" value={fix(top.s.slantKm, 1)} unit="km" est /><Stat label="Altitude" value={int(top.a.alt)} unit="ft" /><Stat label="Sound is late by" value={loud ? int((top.s.slantKm * 1000) / SOUND) : 'Too far to hear'} unit={loud ? 's' : ''} est={loud} /></div>
          <p className="mt-3 text-[14px] text-mute">{top.pass.minutes > 0.2 ? `Closest in ${top.pass.minutes < 1.5 ? 'about a minute' : `${Math.round(top.pass.minutes)} minutes`}, at ${fix(top.pass.nm * 1.852, 1)} km along the ground, if it holds this track.` : 'It has passed its closest point and is moving away.'}{loud && ` What you hear left the aircraft ${int((top.s.slantKm * 1000) / SOUND)} seconds ago, so look ahead of the noise.`}</p></div></section>
          : <Panel title="A quiet sky"><p className="text-mute">{t.status === 'ok' ? `Nothing is more than 4° above the horizon at ${spot.name} right now.` : 'Waiting for aircraft positions.'}</p></Panel>}
        {sky.length > 1 && <Panel title="In view" aside={`${sky.length} aircraft`}><div className="max-h-[300px] overflow-y-auto"><table className="data"><thead><tr><th>Flight</th><th>Look</th><th>Up</th><th>Distance</th></tr></thead><tbody>{sky.slice(0, 40).map(({ a, s }) => <tr key={a.hex} className="cursor-pointer hover:bg-accent/10" onClick={() => setPick(a.hex)}><td><button className={a.hex === top?.a.hex ? 'text-ice' : ''}>{name(a)}</button></td><td>{compass(s.az)}</td><td>{Math.round(s.el)}°</td><td>{fix(s.slantKm, 0)} km</td></tr>)}</tbody></table></div></Panel>}
      </div>
    </div>
    <p className="mt-6 max-w-[80ch] text-[14px] text-dim">Your exact location stays in this browser. To fetch traffic around it, the site asks for an area rounded to about 200 km. {t.mode === 'recorded' && 'The aircraft shown are from the recorded day now playing.'} Angles allow for the curve of the Earth, not for hills or buildings.</p>
  </Page>
}
