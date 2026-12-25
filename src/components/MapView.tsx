import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import * as ml from 'maplibre-gl'
import { Protocol } from 'pmtiles'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { asset } from '@/lib/format'
import { useSettings } from '@/lib/settings'
import { AIRPORTS, CITIES, LANDMARKS } from '@/data/airports'

let registered = false
function register() {
  if (registered) return
  ml.setWorkerUrl(workerUrl)
  ml.addProtocol('pmtiles', new Protocol().tile)
  registered = true
}

type Exp = any
const z = (...s: number[]): Exp => ['interpolate', ['exponential', 1.5], ['zoom'], ...s]
const isK = (...k: string[]): Exp => ['in', ['get', 'k'], ['literal', k]]

/** Night view of the region: roads read as city lights, warm normally, cooler in Winter Mode. */
function style(winter: boolean): ml.StyleSpecification {
  const hot = winter ? '#ffd2a0' : '#ffb066'
  const warm = winter ? '#a9bfe0' : '#d08d55'
  const street = winter ? '#5c80b4' : '#8a6a55'
  const road = (id: string, k: string[], color: string, w: Exp, o: Exp, blur?: Exp): ml.LayerSpecification => ({
    id, type: 'line', source: 'gta', 'source-layer': 'roads', filter: isK(...k), layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': color, 'line-width': w, 'line-opacity': o, ...(blur && { 'line-blur': blur }) },
  })
  return {
    version: 8,
    sources: { gta: { type: 'vector', url: 'pmtiles://' + new URL(asset('map/gta.pmtiles'), location.href).href, attribution: '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>, <a href="https://overturemaps.org">Overture Maps</a>' } },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': winter ? '#0b1b35' : '#0a1527' } },
      { id: 'green', type: 'fill', source: 'gta', 'source-layer': 'green', paint: { 'fill-color': winter ? '#10274a' : '#0b1c2c', 'fill-opacity': 0.8 } },
      { id: 'water', type: 'fill', source: 'gta', 'source-layer': 'water', filter: isK('area'), paint: { 'fill-color': winter ? '#050f24' : '#040b19' } },
      { id: 'shore', type: 'line', source: 'gta', 'source-layer': 'water', filter: isK('area'), paint: { 'line-color': winter ? '#6fb4ee' : '#2f5d92', 'line-width': z(7, 0.5, 12, 1.2), 'line-opacity': winter ? 0.5 : 0.45 } },
      { id: 'rivers', type: 'line', source: 'gta', 'source-layer': 'water', filter: isK('line'), paint: { 'line-color': '#1d3f6b', 'line-width': z(9, 0.4, 13, 2) } },
      road('street-l', ['street'], street, z(11, 0.35, 14, 1.6), z(11, 0.28, 13, 0.55)),
      road('tertiary-l', ['tertiary'], street, z(10, 0.4, 14, 2), z(10, 0.35, 13, 0.6)),
      road('secondary-l', ['secondary'], warm, z(9, 0.4, 14, 2.6), z(9, 0.28, 13, 0.6)),
      road('primary-glow', ['primary', 'trunk'], hot, z(8, 1.5, 13, 9), 0.1, z(8, 1.5, 13, 7)),
      road('primary-l', ['primary', 'trunk', 'link'], warm, z(8, 0.5, 14, 3), z(8, 0.4, 13, 0.75)),
      road('motorway-glow', ['motorway'], hot, z(6, 3, 10, 9, 13, 20), 0.2, z(6, 3, 10, 8, 13, 16)),
      road('motorway-l', ['motorway'], hot, z(6, 0.6, 10, 1.3, 14, 4), 0.85),
      { id: 'aerodrome', type: 'fill', source: 'gta', 'source-layer': 'aero', filter: ['all', isK('aerodrome'), ['==', ['get', 'p'], 1]], paint: { 'fill-color': '#1a3c6a', 'fill-opacity': 0.45 } },
      { id: 'apron', type: 'fill', source: 'gta', 'source-layer': 'aero', filter: ['all', isK('apron'), ['==', ['get', 'p'], 1]], paint: { 'fill-color': '#2b507f', 'fill-opacity': 0.6 } },
      { id: 'taxi', type: 'line', source: 'gta', 'source-layer': 'aero', filter: ['all', isK('taxiway', 'taxilane'), ['==', ['get', 'p'], 0]], paint: { 'line-color': '#5d8cc2', 'line-width': z(11, 0.4, 15, 5), 'line-opacity': 0.7 } },
      { id: 'runway-glow', type: 'line', source: 'gta', 'source-layer': 'aero', filter: ['all', isK('runway'), ['==', ['get', 'p'], 0]], paint: { 'line-color': '#9fd4ff', 'line-width': z(9, 4, 14, 26), 'line-opacity': 0.22, 'line-blur': z(9, 4, 14, 18) } },
      { id: 'runway-l', type: 'line', source: 'gta', 'source-layer': 'aero', filter: ['all', isK('runway'), ['==', ['get', 'p'], 0]], paint: { 'line-color': '#e3f1ff', 'line-width': z(9, 1.2, 12, 3, 15, 14) } },
    ],
  }
}

const Ctx = createContext<ml.Map | null>(null)
/** The map once its style has loaded. */
export const useMap = () => useContext(Ctx)

export interface MapProps {
  bounds?: ml.LngLatBoundsLike
  center?: [number, number]
  zoom?: number
  padding?: number | ml.PaddingOptions
  className?: string
  children?: ReactNode
  labels?: boolean
  landmarks?: boolean
  airports?: boolean
  interactive?: boolean
  label?: string
}

export function MapView({ bounds, center, zoom, padding = 30, className = 'h-full w-full', children, labels = true, landmarks = false, airports = true, interactive = true, label = 'Map of the Greater Toronto and Hamilton Area' }: MapProps) {
  const box = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<ml.Map | null>(null)
  const [fail, setFail] = useState('')
  const { winter } = useSettings()
  const first = useRef(winter)
  useEffect(() => {
    register()
    let m: ml.Map
    try {
      m = new ml.Map({
        container: box.current!, style: style(winter), ...(bounds ? { bounds, fitBoundsOptions: { padding } } : { center: center ?? [-79.65, 43.58], zoom: zoom ?? 9 }),
        minZoom: 6.5, maxZoom: 16, attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false, interactive, maxBounds: [[-82.2, 42.2], [-77.2, 45.1]],
        cooperativeGestures: false,
      })
    } catch (e) {
      setFail(e instanceof Error ? e.message : 'WebGL is not available')
      return
    }
    m.touchZoomRotate.disableRotation()
    if (interactive) m.addControl(new ml.NavigationControl({ showCompass: false }), 'bottom-right')
    m.on('error', (e) => console.warn('Map:', e.error?.message))
    m.once('load', () => {
      setMap(m)
      // The compact credit opens expanded; fold it so that it does not cover the map.
      box.current?.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show')
      box.current?.querySelector('.maplibregl-ctrl-attrib')?.removeAttribute('open')
    })
    const ro = new ResizeObserver(() => m.resize())
    ro.observe(box.current!)
    return () => { ro.disconnect(); setMap(null); m.remove() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!map || first.current === winter) return
    first.current = winter
    // Repaint the base layers in place so that overlays added by children stay put.
    for (const l of style(winter).layers) for (const [k, v] of Object.entries((l as any).paint ?? {})) map.setPaintProperty(l.id, k as any, v as any)
  }, [winter, map])
  return (
    <div className={'relative overflow-hidden ' + className}>
      <div ref={box} className="!absolute inset-0" role="region" aria-label={label} />
      {fail && <div className="absolute inset-0 grid place-items-center p-6 text-center text-mute">The map needs WebGL, which this browser did not provide. {fail}</div>}
      {map && <Ctx.Provider value={map}>
        {labels && <Labels />}
        {airports && <AirportTags />}
        {landmarks && <Landmarks />}
        {children}
      </Ctx.Provider>}
    </div>
  )
}

export function Marker({ lat, lon, children, anchor = 'center', minZoom = 0, z: zi }: { lat: number; lon: number; children: ReactNode; anchor?: ml.PositionAnchor; minZoom?: number; z?: number }) {
  const map = useMap()!
  const [el] = useState(() => document.createElement('div'))
  useEffect(() => {
    if (zi) el.style.zIndex = String(zi)
    const m = new ml.Marker({ element: el, anchor }).setLngLat([lon, lat]).addTo(map)
    const vis = () => { el.style.display = map.getZoom() >= minZoom ? '' : 'none' }
    vis(); map.on('zoom', vis)
    return () => { map.off('zoom', vis); m.remove() }
  }, [map, lat, lon, anchor, minZoom, el, zi])
  return createPortal(children, el)
}

const Labels = () => <>
  {CITIES.map((c) => <Marker key={c.name} lat={c.lat} lon={c.lon} minZoom={c.big ? 7.5 : 9}><div className={'place font-serif ' + (c.big ? 'text-[18px]' : 'text-[15px] opacity-80')}>{c.name}</div></Marker>)}
  <Marker lat={43.42} lon={-79.33} minZoom={8}><div className="place font-serif text-[17px] italic tracking-[0.12em] !text-[#6f9ccd]">Lake Ontario</div></Marker>
</>

const AirportTags = () => <>{AIRPORTS.map((a) => (
  <Marker key={a.icao} lat={a.lat} lon={a.lon} anchor="bottom" z={3}>
    <div className="pointer-events-none mb-3 rounded-lg border border-[#8ecbff66] bg-[#0b1f3d]/90 px-2 py-0.5 text-center text-[13px] leading-tight shadow-[0_0_18px_rgb(74_168_240/.4)]">{a.icao}</div>
  </Marker>))}</>

const Landmarks = () => <>{LANDMARKS.map((l) => (
  <Marker key={l.name} lat={l.lat} lon={l.lon} anchor="left" minZoom={l.minor ? 12.5 : l.name === 'CN Tower' ? 8.5 : 10.5} z={2}>
    {l.name === 'CN Tower' ? (
      <div className="place flex -translate-x-[9px] -translate-y-[24px] items-end gap-1 text-[13px]"><svg width="18" height="52" viewBox="0 0 18 52" aria-hidden><path d="M8.400 0h1.200v14h1v5h-3.200v-5h1zM3.500 21c0-2 11-2 11 0l-2.500 4h-6zM7.500 25h3l1.800 27H5.700z" fill="#ffcf9a" /><circle cx="9" cy="1" r="1.500" fill="#ff8d85" /></svg>CN Tower</div>
    ) : <div className="place flex items-center gap-1.5 text-[13px]"><i className="h-1.500 w-1.500 rotate-45 bg-[#ffcf9a]" style={{ width: 6, height: 6 }} />{l.name}</div>}
  </Marker>))}</>

/** A GeoJSON source with layers, kept in step with React state. */
export function GeoLayer({ id, data, layers, before }: { id: string; data: GeoJSON.FeatureCollection | GeoJSON.Feature; layers: Omit<ml.LayerSpecification, 'source'>[]; before?: string }) {
  const map = useMap()!
  useEffect(() => {
    if (!map.getSource(id)) map.addSource(id, { type: 'geojson', data })
    for (const l of layers) if (!map.getLayer(l.id)) map.addLayer({ ...l, source: id } as ml.LayerSpecification, before && map.getLayer(before) ? before : undefined)
    return () => {
      if (!(map as any).style) return
      for (const l of layers) if (map.getLayer(l.id)) map.removeLayer(l.id)
      if (map.getSource(id)) map.removeSource(id)
    }
  }, [map, id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { (map.getSource(id) as ml.GeoJSONSource | undefined)?.setData(data as any) }, [map, id, data])
  return null
}

export const line = (coords: [number, number][], props: Record<string, unknown> = {}): GeoJSON.Feature => ({ type: 'Feature', properties: props, geometry: { type: 'LineString', coordinates: coords } })
export const point = (lon: number, lat: number, props: Record<string, unknown> = {}): GeoJSON.Feature => ({ type: 'Feature', properties: props, geometry: { type: 'Point', coordinates: [lon, lat] } })
export const fc = (features: GeoJSON.Feature[]): GeoJSON.FeatureCollection => ({ type: 'FeatureCollection', features })
