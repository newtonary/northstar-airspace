import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Box, ChevronDown, Globe, House, Layers, ListFilter, Map as MapIcon, Newspaper, Pause, Play, Rotate3d, Route as RouteIcon, SkipForward, X } from 'lucide-react'
import { GeoLayer, MapView, fc, line, point, useMap } from '@/components/MapView'
import { GTHA_BOX } from '@/components/basemap'
import { ALERT, Fleet, FLOW_COLOR, RAMP, RAMP_FT, ROLE } from '@/components/Fleet'
import { Camera, DayPaths } from '@/components/Flights3D'
import { exaggeration } from '@/components/gl'
import { AircraftPanel, type Tab } from '@/components/AircraftPanel'
import { GlideLayer, useGlide } from '@/components/Safety'
import { HazardCard, HazardLayer } from '@/components/HazardLayer'
import { HAZARDS, type Hazard } from '@/services/hazards'
import { FilterPanel } from '@/components/FilterPanel'
import { CityLights, HubTags, WorldAirports } from '@/components/Places'
import { Wire } from '@/components/Wire'
import { WxIcon } from '@/components/WxIcon'
import { Estimated, Reported, Stat } from '@/components/ui'
import { Snow } from '@/components/Sky'
import { secondOfDay, setFocus, setPlayback, startLive, startRecorded, useTraffic, WORLD_DAYS } from '@/services/traffic'
import { airlines, arc, useLoad, useRoute, type Route } from '@/services/routes'
import { useNow, useAero, useWeather, wmo } from '@/services/weather'
import { latest, useOfficial } from '@/services/official'
import { Alerts } from '@/components/Official'
import { localInsights } from '@/lib/insights'
import { CLEAR, isActive, KINDS, kindsOf, matcher, type Filter, type Kind } from '@/lib/filter'
import { night } from '@/lib/sun'
import { ago, clock, compass, fix, int, longDate } from '@/lib/format'
import { setSettings, useSettings } from '@/lib/settings'
import { typeOf } from '@/data/aircraft'
import { TYPE_NAME } from '@/data/fleet'
import { DAYS } from '@/data/days'
import { PLACES } from '@/data/airports'

const OVERLAYS = [
  { id: 'trails', label: 'Flight trails, last 5 min', on: true },
  { id: 'labels', label: 'GTHA place names', on: true },
  { id: 'airports', label: 'Airport tags', on: true },
  { id: 'landmarks', label: 'Landmarks', on: true },
  { id: 'night', label: 'Day and night', on: true },
  { id: 'highways', label: 'Highways', on: true },
  { id: 'streets', label: 'City streets', on: true },
  { id: 'hazards', label: 'Hazard areas: storms, icing, ash', on: false },
  { id: 'wind', label: 'Forecast wind arrows', on: false },
  { id: 'radar', label: 'Weather radar (North America)', on: false },
]
const LAYERS_BY: Record<string, string[]> = { highways: ['motorway-l', 'motorway-glow', 'primary-l', 'primary-glow'], streets: ['street-l', 'tertiary-l', 'secondary-l'] }

/** Radar from Environment and Climate Change Canada's GeoMet service: snow below 2 °C, rain above. */
function Radar({ snow }: { snow: boolean }) {
  const map = useMap()!
  useEffect(() => {
    const layer = snow ? 'RADAR_1KM_RSNO' : 'RADAR_1KM_RRAI'
    const url = () => `https://geo.weather.gc.ca/geomet?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=${layer}&CRS=EPSG:3857&BBOX={bbox-epsg-3857}&WIDTH=512&HEIGHT=512&FORMAT=image/png&TRANSPARENT=true&_=${Math.floor(Date.now() / 360000)}`
    map.addSource('radar', { type: 'raster', tiles: [url()], tileSize: 512, attribution: 'Radar: Environment and Climate Change Canada' })
    map.addLayer({ id: 'radar', type: 'raster', source: 'radar', paint: { 'raster-opacity': 0.6 } }, 'runway-glow')
    const i = setInterval(() => (map.getSource('radar') as any)?.setTiles([url()]), 360000)
    return () => { clearInterval(i); if ((map as any).style) { map.removeLayer('radar'); map.removeSource('radar') } }
  }, [map, snow])
  return null
}

function WindArrows() {
  const map = useMap()!
  const { places } = useWeather()
  if (!map.hasImage('wind')) {
    const c = document.createElement('canvas'); c.width = c.height = 64
    const g = c.getContext('2d')!; g.strokeStyle = '#bfe0ff'; g.lineWidth = 5; g.lineCap = g.lineJoin = 'round'
    g.beginPath(); g.moveTo(32, 56); g.lineTo(32, 10); g.moveTo(20, 23); g.lineTo(32, 9); g.lineTo(44, 23); g.stroke()
    map.addImage('wind', g.getImageData(0, 0, 64, 64), { pixelRatio: 2 })
  }
  const data = fc(Object.values(places).map((p) => { const q = PLACE_POS[p.id]; return point(q[1], q[0], { r: p.current.wind_direction_10m + 180, s: 0.5 + p.current.wind_speed_10m / 45 }) }))
  return <GeoLayer id="wind" data={data} layers={[{ id: 'wind-l', type: 'symbol', layout: { 'icon-image': 'wind', 'icon-rotate': ['get', 'r'], 'icon-size': ['get', 's'], 'icon-allow-overlap': true, 'icon-offset': [0, 60] } } as any]} />
}
const PLACE_POS = Object.fromEntries(PLACES.map((p) => [p.id, [p.lat, p.lon]]))

function LayerVis({ on }: { on: Record<string, boolean> }) {
  const map = useMap()!
  useEffect(() => { for (const [k, ids] of Object.entries(LAYERS_BY)) for (const id of ids) map.setLayoutProperty(id, 'visibility', on[k] ? 'visible' : 'none') }, [map, on])
  return null
}

/** Legend and clock for the whole-day layer. */
function PathsPanel({ day, setDay, minute, setMinute, state, close }: { day: string; setDay: (d: string) => void; minute: number; setMinute: (f: (m: number) => number) => void; state: string; close: () => void }) {
  const [run, setRun] = useState(false)
  useEffect(() => {
    if (!run) return
    const i = setInterval(() => setMinute((m) => { if (m >= 1440) { setRun(false); return 1440 } return Math.min(1440, m + 4) }), 60)
    return () => clearInterval(i)
  }, [run, setMinute])
  return <div className="panel enter w-[290px] !bg-[#0b1a30]/92 p-3 text-[14px]">
    <div className="flex items-center justify-between"><span>Every recorded path</span><button className="btn !min-h-0 !border-0 !bg-transparent !p-1" aria-label="Hide day paths" onClick={close}><X size={16} /></button></div>
    <div className="mt-2 flex items-center gap-2"><button className="btn !px-2" aria-label={run ? 'Pause time-lapse' : 'Play time-lapse'} disabled={state !== 'ready'} onClick={() => { if (!run && minute >= 1440) setMinute(() => 0); setRun(!run) }}>{run ? <Pause size={15} /> : <Play size={15} />}</button>
      <input type="range" aria-label="Show paths flown until" min={0} max={1440} step={5} value={minute} onChange={(e) => { setRun(false); setMinute(() => +e.target.value) }} className="min-w-0 flex-1" /></div>
    <div className="mt-1.5 flex items-center justify-between gap-2"><span className="text-mute">{state === 'loading' ? 'Loading…' : state === 'error' ? 'Could not load this day' : minute >= 1440 ? 'The full day' : `Until ${clock(Date.parse(day + 'T00:00Z') / 1000 + minute * 60)}`}</span>
      <select aria-label="Day of the paths" className="field !min-h-[30px] text-[13px]" value={day} onChange={(e) => setDay(e.target.value)}>{DAYS.map((d) => <option key={d} value={d}>{new Date(d + 'T12:00Z').toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}</option>)}</select></div>
    <div className="mt-2.5 h-2 rounded-full" style={{ background: `linear-gradient(90deg, ${RAMP.join(',')})` }} />
    <div className="mt-1 flex justify-between text-[12px] text-dim">{RAMP_FT.map((f) => <span key={f}>{f ? `${f / 1000}k` : 'Low'}</span>)}</div>
  </div>
}

function Playback() {
  const t = useTraffic()
  if (t.mode !== 'recorded') return null
  const s = Math.round(secondOfDay())
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button className="btn !px-2" aria-label={t.playing ? 'Pause' : 'Play'} onClick={() => setPlayback({ playing: !t.playing })}>{t.playing ? <Pause size={16} /> : <Play size={16} />}</button>
      <button className="btn !px-2.5 text-[13px]" onClick={() => setPlayback({ speed: { 1: 5, 5: 20, 20: 60, 60: 300, 300: 1 }[t.speed] ?? 1 })} title="Playback speed"><SkipForward size={14} />{t.speed}×</button>
      <input aria-label="Time of day" type="range" min={0} max={86340} step={60} value={s} onChange={(e) => setPlayback({ at: +e.target.value })} className="!w-[150px] sm:!w-[210px]" />
      <span className="text-[14px]">{clock(t.t, true)}</span>
      <select aria-label="Recorded day" className="field !min-h-[32px] text-[13px]" value={t.day} onChange={(e) => startRecorded(e.target.value)}>{DAYS.map((d) => <option key={d} value={d}>{new Date(d + 'T12:00Z').toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' })}</option>)}</select>
    </div>
  )
}

/** Moves the camera when asked to: the home button, a link with a position, or an aircraft picked from a list. */
function Pilot({ at, sel, three }: { at: string | null; sel: string | null; three: boolean }) {
  const map = useMap()!, t = useTraffic(), done = useRef<string | null>(null), s = useSettings()
  useEffect(() => {
    const tell = () => { const c = map.getCenter(); setFocus({ lat: c.lat, lon: c.lng, zoom: map.getZoom() }) }
    tell(); map.on('moveend', tell)
    const home = () => { const cam = map.cameraForBounds(GTHA_BOX, { padding: 20 }); if (cam) map.flyTo({ ...cam, pitch: three ? 58 : 0, bearing: three ? -24 : 0, duration: s.motion ? 2600 : 0 } as any) }
    window.addEventListener('northstar-home', home)
    return () => { map.off('moveend', tell); window.removeEventListener('northstar-home', home); setFocus(null) }
  }, [map, three, s.motion])
  useEffect(() => {
    const p = at?.split(',').map(Number)
    if (p && p.length >= 2 && p.every(Number.isFinite)) map.flyTo({ center: [p[1], Math.max(-85, Math.min(85, p[0]))], zoom: Math.max(0.6, Math.min(16, p[2] ?? 9)), pitch: three && (p[2] ?? 9) > 5.6 ? 58 : 0, offset: (p[2] ?? 9) < 4 && innerWidth > 1000 && s.dock ? [-150, 0] : [0, 0], duration: s.motion ? 2600 : 0 })
  }, [map, at]) // eslint-disable-line react-hooks/exhaustive-deps
  // Bring a chosen aircraft into view, once, if it is somewhere else.
  const a = sel ? t.fleet.find((x) => x.hex === sel) : undefined
  useEffect(() => {
    if (!sel) { done.current = null; return }
    if (!a || done.current === sel) return
    done.current = sel
    const p = map.project([a.lon, a.lat]), c = map.getContainer(), c0 = map.getCenter(), far = Math.hypot(a.lat - c0.lat, (((a.lon - c0.lng + 540) % 360) - 180) * Math.cos((a.lat * Math.PI) / 180))
    if (p.x < 40 || p.y < 40 || p.x > c.clientWidth - 40 || p.y > c.clientHeight - 40 || far > 75) {
      // A high aircraft is drawn well above its place on the ground, so leave room over it.
      const high = three && a.alt > 12000
      map.flyTo({ center: [a.lon, a.lat], zoom: Math.max(6.2, Math.min(high ? 6.6 : 9, map.getZoom())), pitch: three ? 58 : 0, offset: [innerWidth > 1000 ? -170 : 0, c.clientHeight * (innerWidth < 768 ? (high ? -0.08 : -0.22) : high ? 0.2 : 0)], duration: s.motion ? 2400 : 0 })
    }
  }, [map, sel, a, s.motion])
  return null
}

/** The usual route of the chosen flight along the great circle: solid where it has been, dashed ahead. */
function RouteLine({ r, lat, lon }: { r: Route; lat: number; lon: number }) {
  const k = [Math.round(lat * 10) / 10, Math.round(lon * 10) / 10]
  const data = useMemo(() => { const p = { lat, lon }; return fc([line(arc(r.from, p), { k: 'done' }), line(arc(p, r.to), { k: 'ahead' }), point(r.from.lon, r.from.lat, { k: 'end' }), point(r.to.lon, r.to.lat, { k: 'end' })]) }, [r.from.icao, r.to.icao, k[0], k[1]]) // eslint-disable-line react-hooks/exhaustive-deps
  return <GeoLayer id="route" data={data} before="fleet" layers={[
    { id: 'route-glow', type: 'line', filter: ['==', ['get', 'k'], 'done'], layout: { 'line-cap': 'round' }, paint: { 'line-color': '#7cc8ff', 'line-width': 7, 'line-blur': 7, 'line-opacity': 0.4 } } as any,
    { id: 'route-done', type: 'line', filter: ['==', ['get', 'k'], 'done'], layout: { 'line-cap': 'round' }, paint: { 'line-color': '#bfe3ff', 'line-width': 1.8, 'line-opacity': 0.8 } } as any,
    { id: 'route-ahead', type: 'line', filter: ['==', ['get', 'k'], 'ahead'], paint: { 'line-color': '#f2b266', 'line-width': 1.8, 'line-dasharray': [2, 2.5] } } as any,
    { id: 'route-end', type: 'circle', filter: ['==', ['get', 'k'], 'end'], paint: { 'circle-radius': 4.5, 'circle-color': '#0b1f3d', 'circle-stroke-color': '#f2b266', 'circle-stroke-width': 2 } } as any,
  ]} />
}
function Night({ t }: { t: number }) {
  const m = Math.floor(t / 300), data = useMemo(() => night(m * 300), [m])
  return <GeoLayer id="night" data={data} before="lights" layers={[{ id: 'night-l', type: 'fill', paint: { 'fill-color': '#01040c', 'fill-antialias': false, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 0, 0.16, 4, 0.13, 7, 0] } } as any]} />
}

const CHIPS: { kind: Kind; label: string }[] = [{ kind: 'helicopter', label: 'Helicopters' }, { kind: 'military', label: 'Military' }, { kind: 'cargo', label: 'Cargo' }]
const LEGEND = {
  flow: [['Arriving or descending', FLOW_COLOR.arrival], ['Departing or climbing', FLOW_COLOR.departure], ['Level', FLOW_COLOR.overflight]],
  role: [['Passenger', ROLE.passenger], ['Cargo', ROLE.cargo], ['Military', ROLE.military], ['Helicopter', ROLE.helicopter], ['Other', ROLE.other]],
} as const

export default function Live() {
  const t = useTraffic()
  const wx = useWeather()
  const aero = useAero()
  const off = useOfficial()
  const s = useSettings()
  const now = useNow()
  const [q, setQ] = useSearchParams()
  const sel = q.get('sel')
  const [hover, setHover] = useState<{ hex: string; x: number; y: number } | null>(null)
  const [menu, setMenu] = useState<'layers' | 'filter' | null>(null)
  const [tab, setTab] = useState<'wire' | 'weather'>('wire')
  const [sheet, setSheet] = useState(false)
  const three = q.get('view') ? q.get('view') === '3d' : !s.flat
  const [follow, setFollow] = useState(false), [orbit, setOrbit] = useState(false)
  const [paths, setPaths] = useState(q.get('paths') === '1'), [pday, setPday] = useState(DAYS[0]), [minute, setMinute] = useState(1440), [pstate, setPstate] = useState('loading')
  const show = q.get('show')
  const [f, setF] = useState<Filter>(CLEAR)
  // A link such as /?show=cargo,military sets the filter.
  useEffect(() => { if (show !== null) { const k = show.split(',').filter((x): x is Kind => KINDS.some((y) => y.id === x)); setF({ ...CLEAR, kinds: k, alert: show === 'emergency' }) } }, [show])
  // A link such as /?day=2026-12-22&t=4862 opens the recording at that second.
  const day = q.get('day'), from = q.get('t')
  useEffect(() => { if (day && DAYS.includes(day)) startRecorded(day, 'Recorded traffic', from && +from >= 0 && +from < 86400 ? +from : undefined) }, [day, from])
  useEffect(() => { document.title = 'Live flight map | Northstar Airspace' }, [])
  const on = useMemo(() => Object.fromEntries(OVERLAYS.map((o) => [o.id, s.overlays[o.id] ?? o.on])), [s.overlays])
  const names = useLoad(airlines), pass = useMemo(() => matcher(f, names), [f, names])
  const shown = useMemo(() => t.fleet.filter(pass), [t.fleet, pass])
  const tally = useMemo(() => { const n: Record<string, number> = { alert: 0 }; for (const a of t.fleet) { if (a.alert) n.alert++; if (!a.ground) for (const k of kindsOf(a)) n[k] = (n[k] ?? 0) + 1 } return n }, [t.fleet])
  const put = useCallback((k: string, v: string | null) => setQ((p) => { const n = new URLSearchParams(p); if (v) n.set(k, v); else n.delete(k); return n }, { replace: true }), [setQ])
  const pick = useCallback((hex: string | null) => { put('sel', hex); if (hex) setSheet(false); else setFollow(false) }, [put])
  const me = sel ? t.fleet.find((a) => a.hex === sel) : undefined
  const route = useRoute(me)
  const [ptab, setPtab] = useState<Tab>('overview'), safe = ptab === 'safety' && !!me, reach = useGlide(safe ? me : undefined)
  const [hz, setHz] = useState<Hazard | null>(null), hzOn = on.hazards || q.get('hazards') === '1'
  const h = hover && t.fleet.find((a) => a.hex === hover.hex)
  const active = isActive(f)
  const view = (v: '2d' | '3d') => { put('view', null); setSettings({ flat: v === '2d' }); setOrbit(false) }
  const yyz = wx.places.CYYZ
  const insights = localInsights({ traffic: t, wx: yyz, aloft: wx.aloft, aero, official: off })
  const ob = latest(off, 'CYYZ')
  const n = (k: string) => shown.filter((a) => a.flow.kind === k).length
  const only = (k: Kind) => f.kinds.length === 1 && f.kinds[0] === k
  const dock = <>
    <div className="flex items-center justify-between gap-2 border-b border-line">
      <div className="tabs !border-0" role="tablist">{([['wire', 'Northstar Wire'], ['weather', 'GTHA weather']] as const).map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>)}</div>
      <button className="btn !min-h-0 !border-0 !bg-transparent !p-1" aria-label="Fold the live bar away" onClick={() => { setSheet(false); if (innerWidth >= 768) setSettings({ dock: false }) }}><X size={17} /></button>
    </div>
    <div className="min-h-0 flex-1 overflow-y-auto pt-2.5">{tab === 'wire' ? <Wire pick={pick} /> : <>
      <h2 className="text-[20px]">Weather at Pearson</h2>
      {ob || yyz ? <>
              <div className="mt-1 flex items-center gap-3">{yyz && <WxIcon kind={wmo(yyz.current.weather_code)[1]} night={!yyz.current.is_day} size={76} />}<div><div className="font-serif text-[44px] leading-none">{int(ob?.temp ?? yyz?.current.temperature_2m)}°</div>{yyz && <div className="text-[14px] text-mute">{wmo(yyz.current.weather_code)[0]}, feels {int(yyz.current.apparent_temperature)}°</div>}</div></div>
              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
                {ob ? <><Stat label="Wind" value={`${compass(ob.wd)} ${int(ob.ws)}`} unit="kt" /><Stat label="Gusts" value={int(ob.gust)} unit={Number.isFinite(ob.gust) ? 'kt' : ''} /><Stat label="Ceiling" value={ob.ceilingFt ? int(ob.ceilingFt) : 'None'} unit={ob.ceilingFt ? 'ft' : ''} /><Stat label="Visibility" value={fix(ob.visKm, 0)} unit="km" /></>
                  : yyz && <><Stat label="Wind" value={`${compass(yyz.current.wind_direction_10m)} ${int(yyz.current.wind_speed_10m)}`} unit="km/h" /><Stat label="Pressure" value={fix(yyz.current.pressure_msl / 10, 1)} unit="kPa" /></>}
              </div>
              <div className="mt-3 flex items-center justify-between gap-3 text-[13px] text-dim">{ob ? <Reported>Station, {ago(now - ob.t)}</Reported> : <span>{wx.source}, {ago(now - wx.updated)}</span>}<Link className="link" to="/weather">Full weather</Link></div>
              {!!off.alerts?.length && <div className="mt-3 text-[14px]"><Alerts compact /></div>}
            </> : <p className="mt-2 text-[14px] text-mute">{wx.loading ? 'Loading the weather…' : 'No weather source answered. Trying again automatically.'}</p>}
            {aero.stations.CYYZ?.metar && <div className="mt-3 border-t border-line pt-3"><div className="lab">METAR{aero.stations.CYYZ.metarTime && `, ${ago(now - aero.stations.CYYZ.metarTime)}`}</div><div className="text-[14px] leading-snug">{aero.stations.CYYZ.metar.raw}</div></div>}
            <div className="mt-4 border-t border-line pt-3"><div className="mb-1 flex items-baseline justify-between"><h2 className="text-[19px]">Insights</h2><span className="text-[13px] text-dim">{clock(t.t)}</span></div>
              {insights.map((i) => <details key={i.id} className="border-b border-line py-2 last:border-0"><summary className="flex items-start gap-2 text-[14px]"><ChevronDown size={15} className="mt-1 shrink-0 text-dim" />{i.title}</summary>
                <p className="mt-1.5 pl-[23px] text-[14px] text-mute">{i.body}</p><p className="mt-1 pl-[23px] text-[13px] text-dim">{i.kind === 'observed' ? <Reported>Observed</Reported> : <Estimated>Inferred, {i.confidence} confidence</Estimated>}<br />{i.source}, {clock(i.time)}</p></details>)}
              {!insights.length && <p className="text-[14px] text-mute">Insights appear once traffic or weather data arrives.</p>}
            </div>
    </>}</div>
  </>
  return (
    <div className="flex h-full flex-col">
      <div className="stars relative min-h-0 flex-1">
        <MapView globe={three} bounds={GTHA_BOX} padding={{ top: 20, bottom: 20, left: 20, right: 20 }} labels={on.labels} airports={on.airports} landmarks={on.landmarks} className="h-full w-full" label="World map of aircraft, opening on the Greater Toronto and Hamilton Area">
          <LayerVis on={on} />
          <Fleet filter={pass} selected={sel} onSelect={pick} onHover={setHover} trails={on.trails} three={three} tint={s.tint} />
          <CityLights />
          {on.night && <Night t={t.t} />}
          {on.airports && <WorldAirports />}
          {on.airports && <HubTags />}
          {on.radar && <Radar snow={(yyz?.current.temperature_2m ?? 0) < 2} />}
          {hzOn && <HazardLayer onPick={setHz} />}
          {safe && me && reach && <GlideLayer a={me} r={reach} />}
          {on.wind && <WindArrows />}
          {me && route.state === 'ok' && route.route.fits && <RouteLine r={route.route} lat={me.lat} lon={me.lon} />}
          {paths && <DayPaths day={pday} minute={minute} three={three} onState={setPstate} />}
          <Camera three={three} follow={follow && me ? me : null} orbit={orbit && three} stop={() => { setFollow(false); setOrbit(false) }} />
          <Pilot at={q.get('at')} sel={sel} three={three} />
        </MapView>
        <Snow density={0.5} />
        <div className={(menu ? 'z-30' : 'z-20') + ' pointer-events-none absolute left-3 top-3 flex max-w-[calc(100%-24px)] flex-col items-start gap-2 md:max-w-[calc(100%-370px)] [&>*]:pointer-events-auto'}>
          <div className="flex flex-wrap gap-2">
            <div className="flex overflow-hidden rounded-[9px] border border-[rgb(142_184_235/.25)] bg-[#0b1a30]/90" role="group" aria-label="Map view">{([['2d', '2D', MapIcon], ['3d', '3D', Box]] as const).map(([v, l, Icon]) => <button key={v} aria-pressed={three === (v === '3d')} onClick={() => view(v)} className={'inline-flex min-h-[34px] items-center gap-1.5 px-3 ' + (three === (v === '3d') ? 'bg-accent/35 text-white' : 'text-mute hover:bg-accent/15')}><Icon size={15} />{l}</button>)}</div>
            <button className="btn !bg-[#0b1a30]/90" aria-expanded={menu === 'filter'} data-on={active} onClick={() => setMenu(menu === 'filter' ? null : 'filter')}><ListFilter size={16} />Filter{active && ' on'}</button>
            <button className="btn !bg-[#0b1a30]/90" aria-expanded={menu === 'layers'} onClick={() => setMenu(menu === 'layers' ? null : 'layers')}><Layers size={16} />Layers</button>
            <button className="btn !bg-[#0b1a30]/90" title="Return to Toronto and Hamilton" onClick={() => dispatchEvent(new Event('northstar-home'))}><House size={16} />GTHA</button>
            <button className="btn !bg-[#0b1a30]/90" title="See the whole world" onClick={() => { if (t.mode === 'live' && t.world.status === 'down') startRecorded(WORLD_DAYS[0], 'The worldwide live feed is not answering, so this is recorded traffic.'); put('at', null); setTimeout(() => put('at', `30,-30,${innerWidth < 700 ? 0.7 : 1.9}`)) }}><Globe size={16} />World</button>
            <button className="btn !bg-[#0b1a30]/90 max-md:hidden" aria-pressed={paths} onClick={() => { setPaths(!paths); if (!paths) dispatchEvent(new Event('northstar-home')) }}><RouteIcon size={16} />Day paths</button>
            {three && s.motion && <button className="btn !bg-[#0b1a30]/90 max-md:hidden" aria-pressed={orbit} onClick={() => { setOrbit(!orbit); setFollow(false) }}><Rotate3d size={16} />Orbit</button>}
          </div>
          {!menu && <div className="flex max-w-full gap-1.5 overflow-x-auto [scrollbar-width:none] md:flex-wrap" role="group" aria-label="Quick filters">
            {CHIPS.map((c) => <button key={c.kind} className="btn shrink-0 !min-h-[29px] !rounded-full !bg-[#0b1a30]/85 !px-3 !py-0 text-[13px]" aria-pressed={only(c.kind)} onClick={() => setF({ ...CLEAR, kinds: only(c.kind) ? [] : [c.kind] })}>{c.label}<span className="text-dim">{int(tally[c.kind] ?? 0)}</span></button>)}
            <button className="btn shrink-0 !min-h-[29px] !rounded-full !bg-[#0b1a30]/85 !px-3 !py-0 text-[13px]" aria-pressed={f.alert} onClick={() => setF({ ...CLEAR, alert: !f.alert })}><i className="h-2 w-2 rounded-full" style={{ background: ALERT }} />Emergency codes<span className="text-dim">{tally.alert}</span></button>
          </div>}
          {hzOn && !menu && (hz ? <HazardCard h={hz} close={() => setHz(null)} /> : <div className="flex max-w-full flex-wrap gap-x-3 gap-y-1 rounded-lg bg-[#0b1a30]/85 px-3 py-1.5 text-[13px] text-mute">{Object.entries(HAZARDS).filter(([k]) => k !== 'other').map(([k, v]) => <span key={k} className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-[3px]" style={{ background: v.color }} />{v.label}</span>)}</div>)}
          {paths && !menu && <PathsPanel day={pday} setDay={setPday} minute={minute} setMinute={setMinute} state={pstate} close={() => setPaths(false)} />}
          {menu === 'layers' && <div className="panel enter w-[265px] overflow-y-auto !bg-[#0b1a30]/95 p-3" style={{ maxHeight: 'calc(100dvh - 210px)' }}>
            <label className="mb-2 grid gap-1 text-[14px]"><span className="lab">Colour aircraft by</span><select className="field" value={s.tint} onChange={(e) => setSettings({ tint: e.target.value as typeof s.tint })}><option value="flow">Climbing, descending or level</option><option value="altitude">Altitude</option><option value="role">Role: passenger, cargo, military</option></select></label>
            {OVERLAYS.map((o) => <label key={o.id} className="flex cursor-pointer items-center gap-2.5 py-1 text-[14px]"><input type="checkbox" className="h-4 w-4 accent-[#4aa8f0]" checked={o.id === 'hazards' ? hzOn : on[o.id]} onChange={(e) => { if (o.id === 'hazards') { put('hazards', null); setHz(null) } setSettings({ overlays: { ...s.overlays, [o.id]: e.target.checked } }) }} />{o.label}</label>)}
            <button className="btn mt-2 w-full justify-center md:hidden" aria-pressed={paths} onClick={() => { setPaths(!paths); setMenu(null); if (!paths) dispatchEvent(new Event('northstar-home')) }}><RouteIcon size={16} />Day paths</button>
            {three && <p className="mt-2 text-[13px] text-dim">Heights are drawn {exaggeration(9)} times larger near the ground and {exaggeration(2)} times on the globe. <span className="max-md:hidden">Hold Ctrl or the right button and drag to turn.</span><span className="md:hidden">Turn and tilt with two fingers.</span></p>}
          </div>}
          {menu === 'filter' && <FilterPanel f={f} set={setF} fleet={t.fleet} shown={shown.length} close={() => setMenu(null)} />}
        </div>
        {t.mode === 'recorded' && <div className="panel absolute bottom-3 left-3 z-20 max-w-[calc(100%-70px)] !bg-[#0b1a30]/90 p-3">
          <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px]"><span className="text-est">Recorded traffic, {longDate(t.day + 'T12:00Z')}</span><button className="link" onClick={startLive}>Try the live feed</button></div>
          <Playback />
          {(on.radar || on.wind) && <p className="mt-1 text-[13px] text-est">{on.radar ? 'Radar' : 'Wind'} on the map is from now, not from the recorded day.</p>}
          {t.message !== 'Recorded traffic' && <p className={(paths ? 'max-md:hidden ' : '') + 'mt-1 text-[13px] text-mute'}>{t.message} <Link className="link" to="/about#settings">Set up live data</Link></p>}
          {!WORLD_DAYS.includes(t.day) && <p className="mt-1 text-[13px] text-mute">This day covers the GTHA only. <button className="link" onClick={() => startRecorded(WORLD_DAYS[0])}>Open the worldwide day</button></p>}
        </div>}
        {t.mode === 'live' && !!t.copyOf && <div className="panel absolute bottom-3 left-3 z-20 max-w-[min(420px,calc(100%-70px))] !bg-[#0b1a30]/92 p-3 text-[14px]"><span className="text-est">Saved copy, {ago(now - t.copyOf)}.</span> The live feed is not answering, so every aircraft stands where it was last reported. <Link className="link" to="/status">Source health</Link></div>}
        {t.mode === 'live' && !t.copyOf && (t.status !== 'ok' || t.world.status === 'down') && <div className="panel absolute bottom-3 left-3 z-20 max-w-[min(420px,calc(100%-70px))] !bg-[#0b1a30]/90 p-3 text-[14px]">{t.status !== 'ok' ? t.message : 'The worldwide live feed is not answering, so only the area around the map centre is live'}. <button className="link" onClick={() => startRecorded(WORLD_DAYS[0])}>Show a recorded day worldwide</button> <Link className="link" to="/status">Source health</Link></div>}
        {h && hover && <div className="panel pointer-events-none absolute z-30 w-[220px] !bg-[#0b1a30] p-3 text-[14px]" style={{ left: Math.min(hover.x + 14, innerWidth - 500), top: Math.max(8, hover.y - 40) }}>
          <div className="font-semibold">{h.cs || h.reg || h.hex.toUpperCase()}</div>
          <div className="text-[13px] text-mute">{typeOf(h.type)?.icao[0] === h.type ? typeOf(h.type)!.name : TYPE_NAME[h.type] ?? h.desc ?? (h.type || 'Type not reported')}{h.reg && `, ${h.reg}`}</div>
          <div className="mt-1.5 flex justify-between"><span>{h.ground ? 'On ground' : `${int(h.alt)} ft`}</span><span>{int(h.gs)} kt</span></div>
          {h.alert && <div className="mt-1 text-[13px] text-bad">Emergency code {h.squawk}</div>}
          <div className="mt-1 text-[13px] text-dim">Reported {ago(t.t - h.t)}</div>
        </div>}
        {me ? <AircraftPanel tab={ptab} setTab={setPtab} reach={reach} a={me} route={route} close={() => pick(null)} follow={follow} three={three} onFollow={() => { setFollow(!follow); setOrbit(false) }} /> : s.dock ? (
          <aside aria-label="Live bar" className="panel absolute right-3 top-3 z-20 hidden h-[calc(100%-130px)] w-[338px] flex-col !bg-[#0b1a30]/88 px-4 pb-2 pt-1.5 md:flex">{dock}</aside>
        ) : <button className="btn absolute right-3 top-3 z-20 !bg-[#0b1a30]/90 max-md:hidden" onClick={() => setSettings({ dock: true })}><Newspaper size={16} />Live bar</button>}
        {!me && (sheet ? <aside aria-label="Live bar" className="panel enter absolute inset-x-2 bottom-2 z-30 flex h-[60%] flex-col !bg-[#0b1a30]/97 px-4 pb-2 pt-1.5 md:hidden">{dock}</aside>
          : <button className="btn absolute right-2.5 top-1/2 z-20 !bg-[#0b1a30]/92 !px-2.5 md:hidden" aria-label="Open the live bar" onClick={() => setSheet(true)}><Newspaper size={18} />{tally.alert > 0 && <i className="h-2 w-2 rounded-full" style={{ background: ALERT }} />}</button>)}
      </div>
      <div className="relative z-10 shrink-0 overflow-hidden border-t border-line bg-[#07132a]">
        <div className="relative flex gap-x-9 gap-y-2 overflow-x-auto px-5 py-3">
          <div className="shrink-0"><div className="font-serif text-[25px] leading-none">{int(shown.length)}</div><div className="mt-1 text-[13px] text-mute">{active ? 'Match the filter' : 'Aircraft tracked'}</div></div>
          {s.tint === 'altitude' ? <div className="w-[230px] shrink-0 self-center"><div className="h-2 rounded-full" style={{ background: `linear-gradient(90deg, ${RAMP.join(',')})` }} /><div className="mt-1 flex justify-between text-[12px] text-dim">{RAMP_FT.map((x) => <span key={x}>{x ? `${x / 1000}k` : '0 ft'}</span>)}</div></div>
            : s.tint === 'role' ? LEGEND.role.map(([l, c]) => <div key={l} className="flex shrink-0 items-center gap-1.5 self-center text-[13px] text-mute"><i className="h-2 w-2 rounded-full" style={{ background: c }} />{l}</div>)
            : LEGEND.flow.map(([l, c], i) => <div key={l} className="shrink-0"><div className="font-serif text-[25px] leading-none">{int(n(['arrival', 'departure', 'overflight'][i]))}</div><div className="mt-1 flex items-center gap-1.5 text-[13px] text-mute"><i className="h-2 w-2 rounded-full" style={{ background: c }} />{l}</div></div>)}
          <div className="shrink-0"><div className="text-[15px]">{t.mode === 'live' ? (t.updated ? `Updated ${ago(now - t.updated)}` : 'Waiting for data') : `Showing ${clock(t.t)} Toronto time`}</div><div className="mt-1 text-[13px] text-mute">{t.provider || 'No feed yet'}{t.mode === 'live' && t.world.updated > 0 && `, worldwide ${ago(now - t.world.updated)}`}</div></div>
          <p className="ml-auto min-w-[24ch] max-w-[44ch] self-center text-[13px] leading-snug text-dim max-xl:hidden">Educational and experimental. Not for navigation, flight planning or air traffic control. <Link className="link" to="/about">Full notice</Link></p>
        </div>
      </div>
    </div>
  )
}
