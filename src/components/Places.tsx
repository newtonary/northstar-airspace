import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { GeoLayer, Marker, useMap } from './MapView'
import { AIRPORTS } from '@/data/airports'
import { AIRPORT_LINK, HUBS, LANDMARKS, hubPath, type Landmark } from '@/data/places'
import { airports, useLoad } from '@/services/routes'
import { distNm } from '@/lib/geo'
import { asset } from '@/lib/format'

/** Centre and zoom, updated when the map comes to rest. */
function useRest() {
  const map = useMap()!
  const get = () => { const c = map.getCenter(); return { lat: c.lat, lon: c.lng, zoom: map.getZoom() } }
  const [v, set] = useState(get)
  useEffect(() => { const f = () => set(get()); map.on('moveend', f); return () => { map.off('moveend', f) } }, [map]) // eslint-disable-line react-hooks/exhaustive-deps
  return v
}

/** Cities as points of light when the planet is in view, sized by population (Natural Earth). */
export function CityLights() {
  const pts = useLoad(cities), data = useMemo(() => ({ type: 'FeatureCollection' as const, features: (pts ?? []).map(([lon, lat, k]) => ({ type: 'Feature' as const, properties: { r: Math.min(1, Math.log10(k / 60) / 2.4) }, geometry: { type: 'Point' as const, coordinates: [lon, lat] } })) }), [pts])
  const size = (a: number, b: number): any => ['+', a, ['*', b, ['get', 'r']]]
  return <GeoLayer id="lights" data={data} before="street-l" layers={[{ id: 'lights', type: 'circle', maxzoom: 7.5, paint: { 'circle-color': '#ffc27d', 'circle-blur': 1, 'circle-opacity': ['interpolate', ['linear'], ['zoom'], 0, 0.75, 4, 0.6, 7.5, 0], 'circle-radius': ['interpolate', ['linear'], ['zoom'], 0, size(0.5, 2.6), 3, size(1.2, 6), 7, size(5, 26)] } } as any]} />
}
const cities = () => fetch(asset('world/cities.json')).then((r) => r.json() as Promise<[number, number, number][]>)

/** Every large and medium airport in the world as a quiet dot, named as you come closer. */
export function WorldAirports() {
  const map = useMap()!, all = useLoad(airports), [data, setData] = useState<GeoJSON.FeatureCollection | null>(null)
  const names = !!map.getStyle()?.glyphs
  useEffect(() => {
    if (!all) return
    const own = new Set([...AIRPORTS.map((a) => a.icao as string), ...HUBS.map((h) => h.icao)])
    setData({ type: 'FeatureCollection', features: [...all.values()].filter((a) => !own.has(a.icao)).map((a) => ({ type: 'Feature', properties: { n: a.iata || a.icao, full: a.name, s: a.size }, geometry: { type: 'Point', coordinates: [a.lon, a.lat] } })) })
  }, [all])
  const size = (big: number, mid: number, small: number): any => ['match', ['get', 's'], 2, big, 1, mid, small]
  if (!data) return null
  return <GeoLayer id="fields" data={data} before="fleet" layers={[
    { id: 'field-dot', type: 'circle', minzoom: 4.5, filter: ['any', ['==', ['get', 's'], 2], ['>=', ['zoom'], 7]], paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 4.5, size(1.6, 1, 0.6), 9, size(4, 3, 2)], 'circle-color': '#0b1f3d', 'circle-stroke-color': '#8ecbff', 'circle-stroke-width': 1, 'circle-stroke-opacity': 0.75 } } as any,
    ...(names ? [{ id: 'field-name', type: 'symbol', minzoom: 5.6, filter: ['any', ['==', ['get', 's'], 2], ['>=', ['zoom'], 8]], layout: { 'text-field': ['step', ['zoom'], ['get', 'n'], 10.5, ['get', 'full']], 'text-font': ['Noto Sans Regular'], 'text-size': 11.5, 'text-offset': [0, 0.9], 'text-anchor': 'top', 'text-max-width': 9, 'symbol-sort-key': ['-', 0, ['get', 's']] }, paint: { 'text-color': '#8ecbff', 'text-halo-color': '#050c1a', 'text-halo-width': 1.3 } } as any] : []),
  ]} />
}

/** Tags for the airports that have a page here. The GTHA three are always tagged by the map itself. */
export function HubTags() {
  const v = useRest()
  const near = HUBS.filter((h) => !AIRPORT_LINK[h.icao]?.startsWith('/airports/cy') && (v.zoom < 4.6 ? h.rank <= (v.zoom < 3 ? 12 : 26) : distNm(v.lat, v.lon, h.lat, h.lon) < 14000 / 2 ** (v.zoom - 1)))
  // Far out, a tag that would sit on a busier one, or on Toronto's, waits until you come closer.
  const px = (512 * 2 ** v.zoom) / 21600, list = [] as typeof near
  if (v.zoom < 4.6) for (const h of [...near].sort((a, b) => a.rank - b.rank)) { if ([AIRPORTS[0], ...list].every((o) => distNm(o.lat, o.lon, h.lat, h.lon) * px > 46)) list.push(h) }
  else list.push(...near)
  return <>{list.map((h) => <Marker key={h.icao} lat={h.lat} lon={h.lon} anchor="bottom" z={3}>
    <Link to={hubPath(h)} title={`${h.short}: airport page`} className={'mb-2 block rounded-md border border-[#8ecbff66] bg-[#0b1f3d]/90 text-center leading-tight shadow-[0_0_14px_rgb(74_168_240/.35)] hover:border-ice ' + (v.zoom < 4.6 ? 'px-1 text-[11px]' : 'px-2 py-0.5 text-[13px]')}>{v.zoom < 6 ? h.iata : <>{h.icao}{v.zoom > 8 && <span className="block text-[11px] text-mute">{h.short}</span>}</>}</Link>
  </Marker>)}</>
}

/** Small drawings in one hand, so that a skyline reads the same in every city. */
const GLYPH: Record<string, string> = {
  tower: 'M8 1v3M8 4 5.500 21h5zM6.500 13h3', bridge: 'M1 17h20M5 7v11M17 7v11M1 14Q5 9 5 7q6 11 12 0 0 2 4 7', monument: 'M3 20h14M5 20V9m4 11V9m4 11V9M3 9h14L10 4z', temple: 'M2 20h16M4 20v-6m12 6v-6M2 14h16l-3-4H5zM6 10h8l-4-6z', stadium: 'M2 13c0-7 18-7 18 0s-18 7-18 0zm4 0c0-3 10-3 10 0s-10 3-10 0z',
  nature: 'M1 19 8 6l4 7 2-3 6 9zM6 9.500l2 2 1.500-2', palace: 'M2 20V10l3-3 3 3v10m0-7h6m0 7V10l3-3 3 3v10M2 20h18', district: 'M2 20V12h4v8m0 0V6h5v14m0 0v-9h4v9m0 0v-6h4v6M1 20h19',
}
function Mark({ l }: { l: Landmark }) {
  if (l.kind === 'cntower') return <div className="place flex -translate-x-[9px] -translate-y-[24px] items-end gap-1 text-[13px]"><svg width="18" height="52" viewBox="0 0 18 52" aria-hidden><path d="M8.400 0h1.200v14h1v5h-3.200v-5h1zM3.500 21c0-2 11-2 11 0l-2.500 4h-6zM7.500 25h3l1.800 27H5.700z" fill="#ffcf9a" /><circle cx="9" cy="1" r="1.500" fill="#ff8d85" /></svg>CN Tower</div>
  return <div className="place flex items-center gap-1.5 text-[13px]"><svg width="21" height="22" viewBox="0 0 21 22" fill="rgb(5 12 26 / .55)" stroke="#ffcf9a" strokeWidth="1.400" strokeLinejoin="round" strokeLinecap="round" aria-hidden><path d={GLYPH[l.kind] ?? GLYPH.district} /></svg>{l.name}</div>
}
export function Landmarks() {
  const v = useRest()
  const list = LANDMARKS.filter((l) => v.zoom >= (l.kind === 'cntower' ? 8.5 : l.minor ? 12 : 9.6) && distNm(v.lat, v.lon, l.lat, l.lon) < 60000 / 2 ** v.zoom + 8)
  return <>{list.map((l) => <Marker key={l.name + l.ap} lat={l.lat} lon={l.lon} anchor="left" z={2}><Mark l={l} /></Marker>)}</>
}
