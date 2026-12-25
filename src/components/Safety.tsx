import { useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Estimated, Notice, Stat } from './ui'
import { fc, GeoLayer, line, point, useMap } from './MapView'
import { glide, gliderOf, options, ringOf, SAFE_FT, usefulTime } from '@/lib/glide'
import { airports, useLoad } from '@/services/routes'
import { useWeather, windAt } from '@/services/weather'
import { inside, useHazards } from '@/services/hazards'
import { getTraffic, isHome, positionAt, simNow, type Aircraft } from '@/services/traffic'
import { AIRPORT_LINK } from '@/data/places'
import { compass, fix, int } from '@/lib/format'
import { getSettings } from '@/lib/settings'

/** The engine-out glide from here and the airports around it. Shared by the panel and the map. */
export function useGlide(raw: Aircraft | undefined) {
  // Start from where the symbol is drawn, which can be a few minutes ahead of the last report.
  const a = raw && { ...raw, ...positionAt(raw, simNow(), true) }
  const fields = useLoad(airports), { aloft } = useWeather()
  return useMemo(() => {
    if (!a || a.ground || !fields) return null
    // Wind: what the aircraft reports, easing to nothing at the ground, or the forecast near Toronto today.
    const here = getTraffic().mode === 'live' && isHome(a.lat, a.lon) && aloft.length > 1
    const wind = (ft: number) => (here ? windAt(ft, aloft) : a.ws !== undefined && a.wd !== undefined ? { ws: a.ws * Math.min(1, ft / Math.max(3000, a.alt)), wd: a.wd } : null)
    const g = gliderOf(a.type, a.klass, a.shape), all = [...fields.values()]
    // Aim to be 1,500 ft over the ground, high enough to turn onto a runway. The nearest field stands in for the ground.
    const near = all.reduce((b, f) => { const d = Math.abs(f.lat - a.lat) + Math.abs(f.lon - a.lon); return d < b.d ? { d, elev: f.elev } : b }, { d: 4, elev: 0 })
    const down = glide(g, a.alt, near.elev, wind), useful = glide(g, a.alt, near.elev + 1500, wind), list = options(a, g, down, all)
    return { at: { lat: a.lat, lon: a.lon }, g, down, useful, list, windFrom: here ? 'forecast' : a.ws !== undefined ? 'reported' : 'none' }
  }, [a?.hex, Math.round((a?.alt ?? 0) / 300), Math.round((a?.lat ?? 0) * 30), Math.round((a?.lon ?? 0) * 30), fields, aloft]) // eslint-disable-line react-hooks/exhaustive-deps
}
type G = NonNullable<ReturnType<typeof useGlide>>
const pickOf = (r: G) => { const fit = r.list.filter((o) => o.fits), gl = fit.filter((o) => o.over > 1500); return { fit, gl, best: gl[0] } }

export function GlideLayer({ a: { hex }, r }: { a: Aircraft; r: G }) {
  const map = useMap()!, a = r.at
  // Show the whole reach once, beside the panel.
  useEffect(() => {
    const p = ringOf(r.useful, a.lat, a.lon), x = p.map((q) => q[0]), y = p.map((q) => q[1]), wide = innerWidth > 1000
    map.fitBounds([[Math.min(...x), Math.min(...y)], [Math.max(...x), Math.max(...y)]], { padding: { top: 120, bottom: wide ? 40 : innerHeight * 0.55, left: 40, right: wide ? 430 : 40 }, maxZoom: 10, pitch: map.getPitch(), bearing: map.getBearing(), duration: getSettings().motion ? 1400 : 0 })
  }, [map, hex]) // eslint-disable-line react-hooks/exhaustive-deps
  const data = useMemo(() => {
    const { fit, gl } = pickOf(r), show = [...new Set([...gl.slice(0, 5), ...fit.slice(0, 3)])]
    const ring = ringOf(r.useful, a.lat, a.lon)
    return fc([{ type: 'Feature', properties: { k: 'area' }, geometry: { type: 'Polygon', coordinates: [ring] } }, line(ring, { k: 'ring' }), ...show.flatMap((o) => { const ok = o.over > 1500; return [line([[a.lon, a.lat], [o.f.lon, o.f.lat]], { k: ok ? 'yes' : 'no' }), point(o.f.lon, o.f.lat, { k: ok ? 'field' : 'far', n: o.f.iata || o.f.icao })] })])
  }, [r]) // eslint-disable-line react-hooks/exhaustive-deps
  const is = (k: string) => ['==', ['get', 'k'], k]
  return <GeoLayer id="glide" data={data} before="fleet" layers={[
    { id: 'glide-a', type: 'fill', filter: is('area'), paint: { 'fill-color': '#4fd39a', 'fill-opacity': 0.09 } } as any,
    { id: 'glide-glow', type: 'line', filter: is('ring'), paint: { 'line-color': '#4fd39a', 'line-width': 9, 'line-blur': 9, 'line-opacity': 0.45 } } as any,
    { id: 'glide-r', type: 'line', filter: is('ring'), paint: { 'line-color': '#9df0c8', 'line-width': 1.6 } } as any,
    { id: 'glide-y', type: 'line', filter: is('yes'), paint: { 'line-color': '#9df0c8', 'line-width': 1.4, 'line-opacity': 0.8 } } as any,
    { id: 'glide-n', type: 'line', filter: is('no'), paint: { 'line-color': '#f2b266', 'line-width': 1.2, 'line-dasharray': [2, 3], 'line-opacity': 0.8 } } as any,
    { id: 'glide-f', type: 'circle', filter: ['in', ['get', 'k'], ['literal', ['field', 'far']]], paint: { 'circle-radius': 5, 'circle-color': '#07132a', 'circle-stroke-width': 2, 'circle-stroke-color': ['case', is('field'), '#9df0c8', '#f2b266'] } } as any,
  ]} />
}

export function SafetyTab({ a, r }: { a: Aircraft; r: ReturnType<typeof useGlide> }) {
  const hz = useHazards()
  if (a.ground) return <Notice>This aircraft is on the ground. Its glide appears once it is airborne.</Notice>
  if (!r) return <p className="text-mute">Loading the airport list…</p>
  const { fit, gl, best } = pickOf(r), rows = [...new Set([...gl.slice(0, 4), ...fit.slice(0, 4)])].sort((x, y) => x.nm - y.nm).slice(0, 6), tuc = usefulTime(a.alt), heli = a.klass === 'helicopter'
  const near = (hz.list ?? []).filter((h) => inside(h, a.lat, a.lon)), hit = near.filter((h) => a.alt >= h.low && !(a.alt > h.top))
  return <>
    <div className="mb-3"><Estimated>If every engine stopped now. A model, not a warning.</Estimated></div>
    <div className="grid grid-cols-3 gap-3">
      <Stat est label="Glide distance" value={int(r.useful.still)} unit="nm" /><Stat est label="Time in the air" value={int(r.down.minutes)} unit="min" /><Stat est label="Glide ratio" value={`${fix(r.g.ld, 0)} : 1`} />
      <Stat est label="Best speed" value={int(r.g.eas)} unit="kt indicated" /><Stat est label={heli ? 'Space needed' : 'Runway needed'} value={heli ? 'A clear field' : int(r.g.need)} unit={heli ? '' : 'ft'} /><Stat est label="Within reach" value={int(gl.length)} unit={gl.length === 1 ? 'airport' : 'airports'} />
    </div>
    <h3 className="mt-5 text-[18px]">Closest places to land</h3>
    {rows.length ? <ul className="mt-1">{rows.map((o) => { const ok = o.over > 1500, to = AIRPORT_LINK[o.f.icao]; return <li key={o.f.icao} className="flex items-center gap-3 border-b border-line py-2 last:border-0">
      <span className="h-9 w-1 shrink-0 rounded-full" style={{ background: ok ? '#4fd39a' : '#f2b266' }} /><span className="w-[46px] shrink-0 font-serif text-[18px]">{o.f.iata || o.f.icao}</span>
      <span className="min-w-0 flex-1 text-[14px]"><span className="block truncate" title={o.f.name}>{to ? <Link className="hover:text-ice" to={to}>{o.f.city || o.f.name}</Link> : o.f.city || o.f.name}</span><span className="block text-[13px] text-dim">{int(o.nm)} nm {compass(o.brg)}, {int(Math.abs(o.f.rwy))} ft {o.f.rwy > 0 ? 'paved' : 'unpaved'}</span></span>
      <span className="shrink-0 text-right text-[13px]"><span className={ok ? 'text-good' : 'text-est'}>{ok ? `${int(Math.round(o.over / 100) * 100)} ft spare` : 'Needs power'}</span><span className="block text-dim">{Math.max(1, Math.round(o.minutes))} min powered</span></span></li> })}</ul>
      : <p className="mt-1 text-[14px] text-mute">No suitable runway within 250 nautical miles. Out here twin-engine aircraft rely on rules (ETOPS) that limit how far they may be from one.</p>}
    <p className="mt-2 text-[13px] text-dim">{best ? `Green can be reached in a glide with at least 1,500 ft left for turning onto the runway.` : 'Nothing suitable can be reached in a glide from here, which is normal at low height or far from land.'} The green ring on the map shows the reach{r.windFrom === 'none' ? ' in still air' : `, moved by the ${r.windFrom} wind`}.</p>
    <div className="mt-4 border-t border-line pt-3 text-[14px]"><h3 className="text-[18px]">If the cabin lost pressure</h3><p className="mt-1 text-mute">{tuc === Infinity ? 'At this height people can breathe without masks for a long while.' : `Without oxygen, a person at ${int(a.alt)} ft can think clearly for about ${tuc > 100 ? `${Math.round(tuc / 60)} minutes` : `${Math.round(tuc / 5) * 5} seconds`}. Masks come first, then a descent to ${int(SAFE_FT)} ft, about ${Math.max(1, Math.round((a.alt - SAFE_FT) / 6000))} minutes at 6,000 ft/min.`}</p></div>
    {hz.list && <div className="mt-4 border-t border-line pt-3 text-[14px]"><h3 className="text-[18px]">Hazard areas</h3><p className={'mt-1 ' + (hit.length ? 'text-est' : 'text-mute')}>{hit.length ? `Inside a published area: ${[...new Set(hit.map((h) => h.what.toLowerCase()))].join(', ')}.` : near.length ? `Above or below a published area: ${near[0].what.toLowerCase()}, ${near[0].low ? int(near[0].low) : 'ground'} to ${int(near[0].top)} ft.` : 'No published hazard area at this position.'}</p></div>}
    <p className="mt-4 text-[13px] text-dim">{r.g.how === 'polar' ? 'Glide ratio from the type’s drag polar, cut by 14% for stopped engines.' : 'Typical glide ratio for this class of aircraft.'} {a.klass !== 'helicopter' && 'Runway lengths are from OurAirports.'} <Link className="link" to="/articles/gliding-an-airliner">How an airliner glides</Link></p>
  </>
}
