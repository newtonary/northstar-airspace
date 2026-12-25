import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Crosshair, Star, X } from 'lucide-react'
import { Chart } from './Chart'
import { Estimated, Notice, Reported, Stat, Tabs } from './ui'
import { WindTriangle } from '@/widgets/WindTriangle'
import type { Aircraft } from '@/services/traffic'
import { isHome, useTraffic } from '@/services/traffic'
import { recordedFlights } from '@/services/recorder'
import { useWeather, windAt } from '@/services/weather'
import { airVector, bankFromRate, casToTas, isa, pathAngle, turnRadius } from '@/lib/aero'
import { classify, trackRate, type Flight } from '@/lib/flight'
import { distNm, FT_M, KT_MS } from '@/lib/geo'
import { fuelPoint, landingMass, typicalMass, uncertainty } from '@/lib/fuel'
import { isExact, typeOf } from '@/data/aircraft'
import { airlineOf, CARGO, SQUAWKS, TYPE_NAME } from '@/data/fleet'
import { Symbol } from './Symbol'
import { AircraftPhoto } from './AircraftPhoto'
import { SafetyTab, useGlide } from './Safety'
import { useWatch, watchKey } from '@/services/watch'
import { contrail } from '@/lib/chem'
import { CO2, tripFuel } from '@/lib/trip'
import { airlines, useLoad, type RouteState } from '@/services/routes'
import { AIRPORT_LINK } from '@/data/places'
import { ROLE, roleOf } from './Fleet'
import { airport } from '@/data/airports'
import { endsFor } from '@/data/runways'
import { ago, clock, compass, deg3, fix, int, signed } from '@/lib/format'

const TABS = [{ id: 'overview', label: 'Overview' }, { id: 'safety', label: 'Safety' }, { id: 'dynamics', label: 'Dynamics' }, { id: 'estimates', label: 'Estimates' }, { id: 'history', label: 'History' }, { id: 'weather', label: 'Weather' }] as const
export type Tab = (typeof TABS)[number]['id']

export function AircraftPanel({ a, route, close, follow, three, onFollow, tab, setTab, reach }: { route: RouteState; tab: Tab; setTab: (t: Tab) => void; reach: ReturnType<typeof useGlide>; three: boolean; a: Aircraft; close: () => void; follow: boolean; onFollow: () => void }) {
  const watch = useWatch(), mine = watch.has(a)
  const t = useTraffic()
  const { aloft } = useWeather()
  const type = typeOf(a.type)
  const names = useLoad(airlines), line = airlineOf(a.cs), airline = line ? CARGO[line] ?? names?.[line] : undefined
  const hist = a.trail
  const t0 = a.t
  const mins = (f: (p: Aircraft['trail'][0]) => number) => hist.map((p) => [(p.t - t0) / 60, f(p)] as [number, number])
  const rates = useMemo(() => trackRate(hist), [hist])
  const rate = rates.at(-1) ?? 0
  const v = a.gs * KT_MS
  const bank = bankFromRate(a.tas ? a.tas * KT_MS : v, rate)
  const gamma = pathAngle(a.vr, a.gs)
  // The forecast only describes today, so it is not applied to recorded days.
  const fw = t.mode === 'live' ? windAt(a.alt, aloft) : null
  const wind = a.ws !== undefined && a.wd !== undefined ? { ws: a.ws, wd: a.wd, src: 'reported' as const } : fw ? { ...fw, src: 'forecast' as const } : null
  const iasTas = a.ias ? casToTas(a.ias, a.alt) : undefined
  const tas = a.tas ?? iasTas ?? (wind ? airVector(a.gs, a.trk, wind.ws, wind.wd).tas : undefined)
  const tasSrc = a.tas ? 'reported over Mode S' : iasTas ? 'computed from reported indicated airspeed' : wind ? 'ground vector minus forecast wind' : ''
  const air = isa(a.alt * FT_M)
  const mass = type ? (a.flow.kind === 'arrival' ? landingMass(type) : typicalMass(type)) : 0
  const fp = type && !a.ground ? fuelPoint(type, mass, tas ?? a.gs, a.alt, a.vr) : null
  const ap = a.flow.ap && airport(a.flow.ap)
  const phase = useMemo(() => {
    if (a.flow.kind !== 'arrival' || !a.flow.ap) return null
    const ends = endsFor(a.flow.ap)
    return ends.map((r) => classify(a, r)).find((p) => p === 'final') ?? null
  }, [a])
  const vPower = hist.map((p) => [(p.t - t0) / 60, p.alt * FT_M + (p.gs * KT_MS) ** 2 / 2 / 9.80665] as [number, number])
  return (
    <aside className="panel enter absolute inset-x-2 bottom-2 z-30 flex max-h-[62%] flex-col !bg-[#0b1a30]/95 md:inset-x-auto md:bottom-auto md:right-3 md:top-3 md:max-h-[calc(100%-24px)] md:w-[392px] overflow-hidden" aria-label="Selected aircraft">
      <div className="min-h-0 flex-1 overflow-y-auto">
      <AircraftPhoto reg={a.reg} hex={a.hex} type={a.type} category={a.category} ratio={innerWidth < 768 ? '5/2' : '16/9'} />
      <div className="flex items-start justify-between gap-3 px-4 pb-2 pt-3">
        <div className="flex items-start gap-2.5"><Symbol type={a.type} category={a.category} size={50} color={ROLE[roleOf(a)]} className="mt-0.5 shrink-0" /><div><h2 className="text-[25px]">{a.cs || a.reg || a.hex.toUpperCase()}</h2><div className="text-[14px] text-mute">{type ? (isExact(type, a.type) ? type.name : `${type.family}, ${a.type}`) : TYPE_NAME[a.type] ?? a.desc ?? (a.type || 'Type not reported')}{a.reg && `, ${a.reg}`}</div>{airline && <div className="text-[13px] text-dim">{airline}{a.cargo && ', freight'}</div>}{!airline && a.owner && <div className="text-[13px] text-dim">{a.owner}</div>}</div></div>
      </div>
      <div className="flex flex-wrap items-center gap-2 px-4 pb-2"><span className="mr-auto rounded-md bg-accent/20 px-2 py-0.5 text-[13px]" title="Inferred from altitude and track">{phase ? 'On final' : { arrival: ap ? 'Arriving' : 'Descending', departure: ap ? 'Departing' : 'Climbing', overflight: a.alt > 16000 ? (isHome(a.lat, a.lon) ? 'Overflight' : 'Cruising') : isHome(a.lat, a.lon) ? 'Local' : 'Level', ground: 'On ground' }[a.flow.kind]}{ap && ` ${ap.iata}`}</span>
        <button className="btn !min-h-0 !px-2 !py-1 text-[13px]" aria-pressed={follow} onClick={onFollow}><Crosshair size={14} />Follow</button>
        <button className="btn !min-h-0 !px-2 !py-1 text-[13px]" aria-pressed={mine} title={mine ? 'Stop watching this aircraft' : 'Keep this aircraft on your watchlist'} onClick={() => watch.toggle(watchKey(a))}><Star size={14} fill={mine ? 'currentColor' : 'none'} />{mine ? 'Watching' : 'Watch'}</button></div>
      <div className="sticky top-0 z-10 bg-[#0b1a30]/97 px-4"><Tabs tabs={TABS} value={tab} onChange={setTab} /></div>
      <div className="p-4">
        {tab === 'overview' && <>
          {a.alert && <div className="mb-3 rounded-lg border border-bad/50 bg-bad/10 p-3 text-[14px]"><b className="font-medium text-bad">Emergency code {a.squawk}{SQUAWKS[a.squawk ?? ''] && `: ${SQUAWKS[a.squawk!].name}`}</b><p className="mt-1 text-[#e8d3d6]">{SQUAWKS[a.squawk ?? '']?.note ?? 'The aircraft is sending an emergency status.'} The code alone does not confirm an emergency.</p></div>}
          <Trip a={a} route={route} />
          <div className="grid grid-cols-3 gap-x-3 gap-y-3">
            <Stat label="Altitude" value={a.ground ? 'Ground' : int(a.alt)} unit={a.ground ? '' : 'ft'} /><Stat label="Ground speed" value={int(a.gs)} unit="kt" /><Stat label="Track" value={deg3(a.trk)} />
            <Stat label="Vertical rate" value={signed(a.vr)} unit="ft/min" /><Stat label="Squawk" value={a.squawk ?? 'n/a'} note={a.squawk ? SQUAWKS[a.squawk]?.name : undefined} /><Stat label="ICAO address" value={a.hex.toUpperCase()} />
            <Stat label="Registration" value={a.reg || 'n/a'} /><Stat label="Type code" value={a.type || 'n/a'} />{a.year && <Stat label="Built" value={a.year} />}{ap && <Stat label={`To ${ap.short}`} value={fix(distNm(a.lat, a.lon, ap.lat, ap.lon), 1)} unit="nm" est />}
          </div>
          <div className="mt-4 space-y-1.5 border-t border-line pt-3 text-[13px] text-dim">
            <p><Reported>Reported {clock(a.t, true)}, {ago(t.t - a.t)}</Reported></p>
            <p>The moving icon between reports is {t.mode === 'live' ? 'moved along the last track, for up to 40 s near the map centre and 5 min elsewhere' : 'interpolated between recorded positions'}. {three && 'Its height is drawn larger than life.'}</p>
            <p>Altitude is pressure altitude (1013.25 hPa).</p>
          </div>
          {type && <Link className="btn mt-3" to={`/database/${type.id}`}>About the {type.name}</Link>}
        </>}
        {tab === 'safety' && <SafetyTab a={a} r={reach} />}
        {tab === 'dynamics' && <>
          <div className="grid grid-cols-3 gap-3">
            <Stat label="Track rate" value={fix(rate, 2)} unit="°/s" est /><Stat label="Bank needed" value={Math.abs(rate) < 0.1 ? 'level' : `${fix(Math.abs(bank), 0)}° ${bank > 0 ? 'right' : 'left'}`} est />
            <Stat label="Roll reported" value={a.roll === undefined ? 'not sent' : `${fix(Math.abs(a.roll), 0)}° ${a.roll > 1 ? 'right' : a.roll < -1 ? 'left' : ''}`} />
            <Stat label="Turn radius" value={Math.abs(bank) > 3 ? fix(turnRadius(v, Math.abs(bank)) / 1000, 1) : 'n/a'} unit={Math.abs(bank) > 3 ? 'km' : ''} est /><Stat label="Path angle" value={fix(gamma, 1)} unit="°" est /><Stat label="Load factor" value={fix(1 / Math.cos((bank * Math.PI) / 180), 2)} unit="g" est />
          </div>
          {hist.length > 3 ? <div className="mt-4 space-y-4">
            <div><div className="lab mb-1">Altitude, ft (minutes before the last report)</div><Chart label="Altitude history" height={130} series={[{ name: 'Altitude', data: mins((p) => p.alt), area: true }]} yFmt={(x) => int(x)} xFmt={(x) => `${+x.toFixed(1)}`} /></div>
            <div><div className="lab mb-1">Ground speed, kt</div><Chart label="Ground speed history" height={120} series={[{ name: 'Ground speed', data: mins((p) => p.gs) }]} yFmt={(x) => int(x)} xFmt={(x) => `${+x.toFixed(1)}`} /></div>
            <div><div className="lab mb-1">Specific energy height, m (estimated)</div><Chart label="Energy height" height={120} series={[{ name: 'Energy height', data: vPower, color: '#cc7d2a' }]} yFmt={(x) => int(x)} xFmt={(x) => `${+x.toFixed(1)}`} /><p className="mt-1 text-[13px] text-dim">h + V²/2g. If it falls, the aircraft is losing energy to drag faster than thrust replaces it.</p></div>
          </div> : <p className="mt-4 text-mute">Collecting positions. Charts appear after a few reports.</p>}
          <p className="mt-3 text-[13px] text-dim">Bank assumes a coordinated turn in still air. On recorded Pearson arrivals this estimate differed from the roll angle aircraft reported by about 4° (root mean square).</p>
        </>}
        {tab === 'estimates' && (type && fp ? <>
          <div className="mb-3"><Estimated>Model output. None of this is transmitted by the aircraft.</Estimated></div>
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Fuel flow" value={int(fp.ff * 3600)} unit={`kg/h ± ${uncertainty(type)}%`} est /><Stat label="Net thrust" value={fix(Math.max(0, fp.thrust) / 1000, 0)} unit="kN" est />
            <Stat label="Mach number" value={a.mach ? fix(a.mach, 3) : fix(fp.mach, 2)} est={!a.mach} note={a.mach ? 'reported' : undefined} /><Stat label="Lift-to-drag ratio" value={fix(fp.ld, 1)} est note="clean wing" />
            <Stat label="Lift coefficient" value={fix(fp.cl, 2)} est /><Stat label="Assumed mass" value={fix(mass / 1000, 1)} unit="t" est note="actual weight is not broadcast" />
            <Stat label="Reynolds number" value={fix((air.rho * fp.mach * air.a * (type.area / type.span)) / air.mu / 1e6, 0)} unit="million" est note="mean geometric chord" /><Stat label="Air density" value={fix(air.rho, 3)} unit="kg/m³" est note="standard atmosphere" />
          </div>
          <p className="mt-4 text-[13px] text-dim">Uses {tas ? `airspeed ${tasSrc}` : 'ground speed as a stand-in for airspeed'}, a parabolic drag polar{type.proxy && ` (${type.proxy})`}, and engine data for {type.engines.model}. Fuel remaining and endurance cannot be known from ADS-B, so they are not shown.</p>
          <Link className="btn mt-3" to={`/hub/fuel?type=${type.id}`}>Open the fuel model</Link>
        </> : <Notice>{a.ground ? 'Estimates start once the aircraft is airborne.' : `There is no performance model here for ${a.type || 'an unreported type'}.`}</Notice>)}
        {tab === 'history' && <History a={a} />}
        {tab === 'weather' && <>
          {wind ? <>
            <div className="mb-2">{wind.src === 'reported' ? <Reported>Wind reported by this aircraft</Reported> : <Estimated>Wind from the Open-Meteo forecast at this altitude</Estimated>}</div>
            <WindTriangle gs={a.gs} trk={a.trk} ws={wind.ws} wd={wind.wd} tas={a.tas} />
            <div className="mt-3 grid grid-cols-3 gap-3">
              <Stat label="Wind" value={`${deg3(wind.wd)} ${int(wind.ws)}`} unit="kt" /><Stat label={airVector(a.gs, a.trk, wind.ws, wind.wd).headwind >= 0 ? 'Headwind' : 'Tailwind'} value={int(Math.abs(airVector(a.gs, a.trk, wind.ws, wind.wd).headwind))} unit="kt" est />
              <Stat label="True airspeed" value={int(tas)} unit="kt" est={!a.tas} note={tasSrc} />
            </div></> : <Notice>{t.mode === 'recorded' ? 'This recorded track does not carry wind reports, and today’s forecast does not apply to a past day.' : 'No wind information at this altitude yet.'}</Notice>}
          <ContrailLine a={a} T={a.oat ?? (fw && isHome(a.lat, a.lon) ? tempAt(a.alt, aloft) : undefined)} />
          <p className="mt-4 text-[13px] text-dim">ADS-B carries ground speed, not airspeed. <Link className="link" to="/articles/ground-speed-versus-airspeed">Why the two differ</Link>{wind && `. The wind is blowing toward the ${compass(wind.wd + 180)}.`}</p>
        </>}
      </div>
      </div>
      <button className="btn absolute right-2.5 top-2.5 z-20 !min-h-0 !bg-[#07132a]/80 !p-1.5" aria-label="Close" onClick={close}><X size={16} /></button>
    </aside>
  )
}

const tempAt = (alt: number, lv: { alt: number; t: number }[]) => { const i = Math.max(1, lv.findIndex((l) => l.alt > alt)), a = lv[i - 1], b = lv[i]; return a && b ? a.t + ((b.t - a.t) * (alt - a.alt)) / (b.alt - a.alt) : undefined }
/** Whether the exhaust should leave a trail here, from the air temperature alone. */
function ContrailLine({ a, T }: { a: Aircraft; T?: number }) {
  if (T === undefined || !Number.isFinite(T) || a.alt < 20000 || a.klass === 'helicopter' || a.klass === 'light') return null
  // Humidity is not transmitted, so assume air at 60% over ice, a middling value for this height.
  const c = contrail(isa(a.alt * FT_M).p, T + 273.15, 0.6, 0.33)
  return <div className="mt-4 border-t border-line pt-3 text-[14px]"><h3 className="text-[18px]">{c.forms ? 'Leaving a contrail, most likely' : 'Probably no contrail'}</h3><p className="mt-1 text-mute">The air is {fix(T, 0)} °C{a.oat === undefined ? ' in the forecast' : ''}. At this height the exhaust freezes into a trail below about {fix(c.limit - 273.15, 0)} °C, if the air is of middling humidity. <Link className="link" to="/articles/contrails">How that line is found</Link></p></div>
}
const hm = (h: number) => `${Math.floor(h)} h ${String(Math.round((h % 1) * 60) % 60).padStart(2, '0')} min`
/** Where the flight usually goes, how far along it is, and roughly what it burns. */
function Trip({ a, route }: { a: Aircraft; route: RouteState }) {
  if (route.state === 'loading') return <p className="mb-3 text-[14px] text-mute">Looking up the route…</p>
  if (route.state !== 'ok') return a.klass === 'light' || a.klass === 'helicopter' || a.klass === 'unknown' ? null : <p className="mb-3 text-[14px] text-mute">{route.state === 'error' ? 'The route list could not be reached.' : 'No usual route is on file for this callsign. Aircraft do not transmit where they are going.'}</p>
  const r = route.route, done = Math.min(1, r.flown / r.nm), left = Math.max(0, r.nm - r.flown), eta = a.gs > 120 && !a.ground ? left / a.gs + (left > 60 ? 0.12 : 0.05) : null
  const fuel = r.fits ? tripFuel(a.type, r.nm, r.flown, a.alt > 20000 ? a.alt : Math.min(36000, 8000 + r.nm * 45)) : null
  const Stop = ({ f, right }: { f: typeof r.from; right?: boolean }) => { const to = AIRPORT_LINK[f.icao]; const body = <><span className="block font-serif text-[27px] leading-none">{f.iata || f.icao}</span><span className="mt-1 block truncate text-[13px] text-mute">{f.city || f.name}</span></>; return <div className={'min-w-0 flex-1 ' + (right ? 'text-right' : '')} title={f.name}>{to ? <Link to={to} className="hover:text-ice">{body}</Link> : body}</div> }
  return <section className="mb-3 rounded-lg border border-line bg-[#07132a]/60 p-3" aria-label="Usual route">
    <div className="flex items-start gap-3"><Stop f={r.from} /><span className="mt-1 shrink-0 text-[13px] text-dim">{int(r.nm)} nm</span><Stop f={r.to} right /></div>
    {r.fits ? <>
      <div className="relative mt-3 h-1.5 rounded-full bg-[#22395a]"><i className="absolute inset-y-0 left-0 rounded-full bg-ice" style={{ width: `${done * 100}%` }} /><span className="absolute -top-[9px]" style={{ left: `clamp(0px, calc(${done * 100}% - 12px), calc(100% - 24px))`, transform: 'rotate(90deg)' }}><Symbol type={a.type} category={a.category} size={24} /></span></div>
      <div className="mt-3 flex justify-between text-[13px] text-mute"><span>{int(r.flown)} nm behind</span>{eta !== null && <span>{hm(eta)} to go</span>}<span>{int(left)} nm ahead</span></div>
      {fuel && <div className="mt-3 grid grid-cols-3 gap-3 border-t border-line pt-3"><Stat label="Burned so far" value={int(Math.round(fuel.burned / 50) * 50)} unit="kg" est /><Stat label="Whole trip" value={int(Math.round(fuel.total / 100) * 100)} unit="kg" est /><Stat label="CO₂, whole trip" value={fix((fuel.total * CO2) / 1000, fuel.total > 6000 ? 0 : 1)} unit="t" est /></div>}
      <p className="mt-2.5 text-[13px] text-dim">Usual route for this flight number, not a filed plan. {fuel ? (fuel.how === 'model' ? `Fuel comes from a climb, cruise and descent model with a typical load, good to about ${fuel.band}%.` : `Fuel uses a typical average for the type, good to about ${fuel.band}%.`) : 'There is no fuel figure for this type yet.'}</p>
    </> : <p className="mt-2 text-[13px] text-est">This flight number usually flies this route, but the aircraft is not where that would put it. It may be using the number for another leg.</p>}
  </section>
}

function History({ a }: { a: Aircraft }) {
  const [past, setPast] = useState<Flight[] | null>(null)
  useEffect(() => { let on = true; recordedFlights().then((f) => on && setPast(f.filter((x) => x.hex === a.hex).sort((x, y) => y.pts[0].t - x.pts[0].t))); return () => { on = false } }, [a.hex])
  const p = a.trail
  return <>
    <h3 className="text-[18px]">This track</h3>
    <p className="mt-1 text-[14px] text-mute">{p.length} reported positions from {clock(p[0]?.t ?? a.t)} to {clock(a.t)}.</p>
    <div className="mt-2 max-h-[230px] overflow-y-auto"><table className="data"><thead><tr><th>Time</th><th>Altitude</th><th>Speed</th><th>Track</th><th>Rate</th></tr></thead><tbody>{p.slice(-40).reverse().map((q) => <tr key={q.t}><td>{clock(q.t, true)}</td><td>{q.ground ? 'ground' : int(q.alt)}</td><td>{int(q.gs)}</td><td>{deg3(q.trk)}</td><td>{signed(q.vr)}</td></tr>)}</tbody></table></div>
    <h3 className="mt-5 text-[18px]">Seen before by this browser</h3>
    {past?.length ? <ul className="mt-1 text-[14px]">{past.slice(0, 12).map((f) => <li key={f.pts[0].t} className="border-b border-line py-1.5">{new Date(f.pts[0].t * 1000).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}, {clock(f.pts[0].t)} to {clock(f.pts.at(-1)!.t)}: {f.cs || 'no callsign'}</li>)}</ul>
      : <p className="mt-1 text-[14px] text-mute">{past ? 'No earlier flights. While the live map is open, tracks below 15,000 ft are kept in this browser for three days.' : 'Checking…'}</p>}
  </>
}
