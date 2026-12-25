import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import * as ml from 'maplibre-gl'
import { Protocol } from 'pmtiles'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { getSettings, useSettings } from '@/lib/settings'
import { AIRPORTS, CITIES } from '@/data/airports'
import { Landmarks } from './Places'
import { basemap, style, type Base } from './basemap'

let registered = false
function register() {
  if (registered) return
  ml.setWorkerUrl(workerUrl)
  ml.addProtocol('pmtiles', new Protocol().tile)
  registered = true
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
  /** Draw the round Earth when zoomed out, with sky around it. */
  globe?: boolean
  minZoom?: number
}

export function MapView({ bounds, center, zoom, padding = 30, className = 'h-full w-full', children, labels = true, landmarks = false, airports = true, interactive = true, globe = false, minZoom = 0.6, label = 'Map of the Greater Toronto and Hamilton Area' }: MapProps) {
  const box = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<ml.Map | null>(null)
  const [fail, setFail] = useState('')
  const { winter } = useSettings()
  const drawn = useRef(winter), base = useRef<Base>({ tiles: null, attribution: '' })
  useEffect(() => {
    register()
    let m: ml.Map | undefined, gone = false
    const ro = new ResizeObserver(() => m?.resize())
    void basemap().then((b) => {
      if (gone) return
      base.current = b; drawn.current = getSettings().winter
      try {
        m = new ml.Map({
          container: box.current!, style: style(drawn.current, b), ...(bounds ? { bounds, fitBoundsOptions: { padding } } : { center: center ?? [-79.65, 43.58], zoom: zoom ?? 9 }),
          minZoom, maxZoom: 16.5, attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false, interactive, cooperativeGestures: false,
        })
      } catch (e) {
        setFail(e instanceof Error ? e.message : 'WebGL is not available')
        return
      }
      const map = m
      map.touchZoomRotate.disableRotation()
      if (interactive) map.addControl(new ml.NavigationControl({ showCompass: false }), 'bottom-right')
      map.on('error', (e) => console.warn('Map:', e.error?.message))
      map.once('style.load', () => { if (globe) map.setProjection({ type: 'globe' }) })
      map.once('load', () => {
        setMap(map)
        // The compact credit opens expanded; fold it so that it does not cover the map.
        box.current?.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show')
        box.current?.querySelector('.maplibregl-ctrl-attrib')?.removeAttribute('open')
      })
    })
    ro.observe(box.current!)
    return () => { gone = true; ro.disconnect(); setMap(null); m?.remove() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!map || drawn.current === winter) return
    drawn.current = winter
    // Repaint the base layers in place so that overlays added by children stay put.
    for (const l of style(winter, base.current).layers) for (const [k, v] of Object.entries((l as any).paint ?? {})) map.setPaintProperty(l.id, k as any, v as any)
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
    const m = new ml.Marker({ element: el, anchor, opacityWhenCovered: '0' }).setLngLat([lon, lat]).addTo(map)
    const vis = () => { el.style.display = map.getZoom() >= minZoom ? '' : 'none' }
    vis(); map.on('zoom', vis)
    return () => { map.off('zoom', vis); m.remove() }
  }, [map, lat, lon, anchor, minZoom, el, zi])
  return createPortal(children, el)
}

const Labels = () => <>
  {CITIES.map((c) => <Marker key={c.name} lat={c.lat} lon={c.lon} minZoom={c.big ? 8 : 9.4}><div className={'place font-serif ' + (c.big ? 'text-[18px]' : 'text-[15px] opacity-80')}>{c.name}</div></Marker>)}
  <Marker lat={43.42} lon={-79.33} minZoom={8}><div className="place font-serif text-[17px] italic tracking-[0.12em] !text-[#6f9ccd]">Lake Ontario</div></Marker>
</>

const AirportTags = () => <>{AIRPORTS.map((a) => (
  <Marker key={a.icao} lat={a.lat} lon={a.lon} anchor={a.icao === 'CYTZ' ? 'right' : 'bottom'} z={3} minZoom={a.icao === 'CYYZ' ? 0 : 7.4}>
    <div className={(a.icao === 'CYTZ' ? 'mr-2.5' : 'mb-3') + ' pointer-events-none rounded-lg border border-[#8ecbff66] bg-[#0b1f3d]/90 px-2 py-0.5 text-center text-[13px] leading-tight shadow-[0_0_18px_rgb(74_168_240/.4)]'}>{a.icao}</div>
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
