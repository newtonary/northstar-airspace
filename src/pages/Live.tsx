import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ChevronDown, Layers, ListFilter, Pause, Play, SkipForward, X } from 'lucide-react'
import { GeoLayer, MapView, fc, point, useMap } from '@/components/MapView'
import { AircraftLayer, FLOW_COLOR } from '@/components/AircraftLayer'
import { AircraftPanel } from '@/components/AircraftPanel'
import { WxIcon } from '@/components/WxIcon'
import { Estimated, Reported, Stat } from '@/components/ui'
import { NightScene, Snow } from '@/components/Sky'
import { secondOfDay, setPlayback, startLive, startRecorded, useTraffic, type Aircraft } from '@/services/traffic'
import { useAero, useNow, useWeather, wmo } from '@/services/weather'
import { localInsights } from '@/lib/insights'
import { ago, clock, compass, fix, int, longDate } from '@/lib/format'
import { setSettings, useSettings } from '@/lib/settings'
import { AIRCRAFT, isTransport, typeOf } from '@/data/aircraft'
import { DAYS } from '@/data/days'
import { PLACES } from '@/data/airports'

const OVERLAYS = [
  { id: 'trails', label: 'Flight trails, last 5 min', on: true },
  { id: 'labels', label: 'City names', on: true },
  { id: 'airports', label: 'Airport tags', on: true },
  { id: 'landmarks', label: 'Landmarks', on: true },
  { id: 'highways', label: 'Highways', on: true },
  { id: 'streets', label: 'City streets', on: true },
  { id: 'wind', label: 'Forecast wind arrows', on: false },
  { id: 'radar', label: 'Weather radar', on: false },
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

function Playback() {
  const t = useTraffic()
  if (t.mode !== 'recorded') return null
  const s = Math.round(secondOfDay())
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button className="btn !px-2" aria-label={t.playing ? 'Pause' : 'Play'} onClick={() => setPlayback({ playing: !t.playing })}>{t.playing ? <Pause size={16} /> : <Play size={16} />}</button>
      <button className="btn !px-2.5 text-[13px]" onClick={() => setPlayback({ speed: { 1: 5, 5: 20, 20: 60, 60: 1 }[t.speed] ?? 1 })} title="Playback speed"><SkipForward size={14} />{t.speed}×</button>
      <input aria-label="Time of day" type="range" min={0} max={86340} step={60} value={s} onChange={(e) => setPlayback({ at: +e.target.value })} className="!w-[150px] sm:!w-[210px]" />
      <span className="text-[14px]">{clock(t.t, true)}</span>
      <select aria-label="Recorded day" className="field !min-h-[32px] text-[13px]" value={t.day} onChange={(e) => startRecorded(e.target.value)}>{DAYS.map((d) => <option key={d} value={d}>{new Date(d + 'T12:00Z').toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' })}</option>)}</select>
    </div>
  )
}

export default function Live() {
  const t = useTraffic()
  const wx = useWeather()
  const aero = useAero()
  const s = useSettings()
  const now = useNow()
  const [q, setQ] = useSearchParams()
  const sel = q.get('sel')
  const [hover, setHover] = useState<{ hex: string; x: number; y: number } | null>(null)
  const [menu, setMenu] = useState<'layers' | 'filter' | null>(null)
  const [side, setSide] = useState(true)
  const [f, setF] = useState({ flow: 'all', ap: 'all', type: 'all', cls: 'all', ground: false })
  useEffect(() => { document.title = 'Live flight map | Northstar Airspace' }, [])
  const on = useMemo(() => Object.fromEntries(OVERLAYS.map((o) => [o.id, s.overlays[o.id] ?? o.on])), [s.overlays])
  const pass = useMemo(() => (a: Aircraft) =>
    (f.ground || !a.ground) && (f.flow === 'all' || a.flow.kind === f.flow) && (f.ap === 'all' || a.flow.ap === f.ap) &&
    (f.type === 'all' || typeOf(a.type)?.id === f.type) && (f.cls === 'all' || (f.cls === 'transport') === isTransport(a.type)), [f])
  const shown = t.aircraft.filter(pass)
  const pick = (hex: string | null) => setQ(hex ? { sel: hex } : {}, { replace: true })
  const me = sel ? t.aircraft.find((a) => a.hex === sel) : undefined
  const h = hover && t.aircraft.find((a) => a.hex === hover.hex)
  const active = f.flow !== 'all' || f.ap !== 'all' || f.type !== 'all' || f.cls !== 'all'
  const yyz = wx.places.CYYZ
  const insights = localInsights({ traffic: t, wx: yyz, aloft: wx.aloft, aero })
  const n = (k: string) => shown.filter((a) => a.flow.kind === k).length
  return (
    <div className="flex h-full flex-col">
      <div className="relative min-h-0 flex-1">
        <MapView bounds={[[-80.12, 43.13], [-79.12, 43.98]]} padding={{ top: 20, bottom: 20, left: 20, right: 20 }} labels={on.labels} airports={on.airports} landmarks={on.landmarks} className="h-full w-full">
          <LayerVis on={on} />
          {on.radar && <Radar snow={(yyz?.current.temperature_2m ?? 0) < 2} />}
          {on.wind && <WindArrows />}
          <AircraftLayer filter={pass} selected={sel} onSelect={pick} onHover={setHover} trails={on.trails} />
        </MapView>
        <Snow density={0.7} />
        <div className="absolute left-3 top-3 z-20 flex max-w-[calc(100%-24px)] flex-col items-start gap-2">
          <div className="flex flex-wrap gap-2">
            <button className="btn !bg-[#0b1a30]/90" aria-expanded={menu === 'layers'} onClick={() => setMenu(menu === 'layers' ? null : 'layers')}><Layers size={16} />Layers</button>
            <button className="btn !bg-[#0b1a30]/90" aria-expanded={menu === 'filter'} data-on={active} onClick={() => setMenu(menu === 'filter' ? null : 'filter')}><ListFilter size={16} />Filter{active && ' on'}</button>
          </div>
          {menu === 'layers' && <div className="panel enter w-[250px] p-3">
            {OVERLAYS.map((o) => <label key={o.id} className="flex cursor-pointer items-center gap-2.5 py-1 text-[14px]"><input type="checkbox" className="h-4 w-4 accent-[#4aa8f0]" checked={on[o.id]} onChange={(e) => setSettings({ overlays: { ...s.overlays, [o.id]: e.target.checked } })} />{o.label}</label>)}
          </div>}
          {menu === 'filter' && <div className="panel enter grid w-[270px] gap-2.5 p-3 text-[14px]">
            {([['Direction (inferred)', 'flow', [['all', 'All'], ['arrival', 'Arrivals'], ['departure', 'Departures'], ['overflight', 'Overflights']]],
              ['Airport (inferred)', 'ap', [['all', 'Any'], ['CYYZ', 'Pearson'], ['CYTZ', 'Billy Bishop'], ['CYHM', 'Hamilton']]],
              ['Class', 'cls', [['all', 'All'], ['transport', 'Airliners and freighters'], ['other', 'Light, business and other']]],
              ['Aircraft type', 'type', [['all', 'Any'], ...AIRCRAFT.map((a) => [a.id, a.name])]]] as const).map(([l, k, opts]) => (
              <label key={k} className="grid gap-1"><span className="lab">{l}</span><select className="field" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })}>{opts.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>))}
            <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-[#4aa8f0]" checked={f.ground} onChange={(e) => setF({ ...f, ground: e.target.checked })} />Show aircraft on the ground</label>
            <button className="btn justify-center" onClick={() => setF({ flow: 'all', ap: 'all', type: 'all', cls: 'all', ground: false })}>Clear filters</button>
          </div>}
        </div>
        {t.mode === 'recorded' && <div className="panel absolute bottom-3 left-3 z-20 max-w-[calc(100%-70px)] !bg-[#0b1a30]/90 p-3">
          <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px]"><span className="text-est">Recorded traffic, {longDate(t.day + 'T12:00Z')}</span><button className="link" onClick={startLive}>Try the live feed</button></div>
          <Playback />
          {t.message !== 'Recorded traffic' && <p className="mt-1 max-w-[46ch] text-[13px] text-mute">{t.message} <Link className="link" to="/about#settings">Set up live data</Link></p>}
        </div>}
        {t.mode === 'live' && t.status !== 'ok' && <div className="panel absolute bottom-3 left-3 z-20 p-3 text-[14px]">{t.message}. <button className="link" onClick={() => startRecorded()}>Show recorded traffic</button></div>}
        {h && hover && <div className="panel pointer-events-none absolute z-30 w-[210px] !bg-[#0b1a30] p-3 text-[14px]" style={{ left: Math.min(hover.x + 14, innerWidth - 480), top: Math.max(8, hover.y - 40) }}>
          <div className="font-semibold">{h.cs || h.reg || h.hex.toUpperCase()}</div>
          <div className="text-[13px] text-mute">{typeOf(h.type)?.name ?? (h.type || 'Type not reported')}{h.reg && `, ${h.reg}`}</div>
          <div className="mt-1.5 flex justify-between"><span>{h.ground ? 'On ground' : `${int(h.alt)} ft`}</span><span>{int(h.gs)} kt</span></div>
          <div className="mt-1 text-[13px] text-dim">Reported {ago(t.t - h.t)}</div>
        </div>}
        {me ? <AircraftPanel a={me} close={() => pick(null)} /> : side ? (
          <aside className="panel absolute right-3 top-3 z-20 hidden max-h-[calc(100%-90px)] w-[322px] overflow-y-auto p-4 md:block">
            <div className="flex items-center justify-between"><h2 className="text-[21px]">Weather at Pearson</h2><button className="btn !min-h-0 !border-0 !bg-transparent !p-1" aria-label="Hide panel" onClick={() => setSide(false)}><X size={17} /></button></div>
            {yyz ? <>
              <div className="mt-1 flex items-center gap-3"><WxIcon kind={wmo(yyz.current.weather_code)[1]} night={!yyz.current.is_day} size={76} /><div><div className="font-serif text-[44px] leading-none">{Math.round(yyz.current.temperature_2m)}°</div><div className="text-[14px] text-mute">{wmo(yyz.current.weather_code)[0]}, feels {Math.round(yyz.current.apparent_temperature)}°</div></div></div>
              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
                <Stat label="Wind" value={`${compass(yyz.current.wind_direction_10m)} ${Math.round(yyz.current.wind_speed_10m)}`} unit="km/h" /><Stat label="Gusts" value={Math.round(yyz.current.wind_gusts_10m)} unit="km/h" />
                <Stat label="Pressure" value={fix(yyz.current.pressure_msl / 10, 1)} unit="kPa" /><Stat label="Visibility" value={fix((yyz.current.visibility ?? NaN) / 1000, 0)} unit="km" />
              </div>
              <div className="mt-3 flex items-center justify-between text-[13px] text-dim"><span>Open-Meteo, {ago(now - wx.updated)}</span><Link className="link" to="/weather">Full forecast</Link></div>
            </> : <p className="mt-2 text-[14px] text-mute">{wx.loading ? 'Loading the forecast…' : `The forecast could not be loaded. ${wx.error ?? ''}`}</p>}
            {aero.stations.CYYZ?.metar && <div className="mt-3 border-t border-line pt-3"><div className="lab">METAR</div><div className="text-[14px] leading-snug">{aero.stations.CYYZ.metar.raw}</div></div>}
            <div className="mt-4 border-t border-line pt-3"><div className="mb-1 flex items-baseline justify-between"><h2 className="text-[19px]">Insights</h2><span className="text-[13px] text-dim">{clock(t.t)}</span></div>
              {insights.map((i) => <details key={i.id} className="border-b border-line py-2 last:border-0"><summary className="flex items-start gap-2 text-[14px]"><ChevronDown size={15} className="mt-1 shrink-0 text-dim" />{i.title}</summary>
                <p className="mt-1.5 pl-[23px] text-[14px] text-mute">{i.body}</p><p className="mt-1 pl-[23px] text-[13px] text-dim">{i.kind === 'observed' ? <Reported>Observed</Reported> : <Estimated>Inferred, {i.confidence} confidence</Estimated>}<br />{i.source}, {clock(i.time)}</p></details>)}
              {!insights.length && <p className="text-[14px] text-mute">Insights appear once traffic or weather data arrives.</p>}
            </div>
          </aside>
        ) : <button className="btn absolute right-3 top-3 z-20 !bg-[#0b1a30]/90 max-md:hidden" onClick={() => setSide(true)}>Weather and insights</button>}
      </div>
      <div className="relative z-10 shrink-0 overflow-hidden border-t border-line bg-[#07132a]">
        <NightScene star={false} className="opacity-60" />
        <div className="relative flex gap-x-9 gap-y-2 overflow-x-auto px-5 py-3">
          {([['Aircraft shown', shown.length, null], ['Arrivals', n('arrival'), FLOW_COLOR.arrival], ['Departures', n('departure'), FLOW_COLOR.departure], ['Overflights and local', n('overflight'), FLOW_COLOR.overflight]] as const).map(([l, v, c]) => (
            <div key={l} className="shrink-0"><div className="font-serif text-[25px] leading-none">{v}</div><div className="mt-1 flex items-center gap-1.5 text-[13px] text-mute">{c && <i className="h-2 w-2 rounded-full" style={{ background: c }} />}{l}</div></div>))}
          <div className="shrink-0"><div className="text-[15px]">{t.mode === 'live' ? (t.updated ? `Updated ${ago(now - t.updated)}` : 'Waiting for data') : `Showing ${clock(t.t)} Toronto time`}</div><div className="mt-1 text-[13px] text-mute">{t.provider || 'No feed yet'}, within 50 nm</div></div>
          <p className="ml-auto max-w-[44ch] shrink-0 self-center text-[13px] leading-snug text-dim max-xl:hidden">Educational and experimental. Not for navigation, flight planning or air traffic control. <Link className="link" to="/about">Full notice</Link></p>
        </div>
      </div>
    </div>
  )
}
