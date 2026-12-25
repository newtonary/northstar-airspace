import { useEffect, useRef } from 'react'
import type * as ml from 'maplibre-gl'
import { fc, line, point, useMap } from './MapView'
import { SHAPES, shapeFor } from './icons'
import { getTraffic, positionAt, simNow, type Aircraft } from '@/services/traffic'
import { getSettings } from '@/lib/settings'

export const FLOW_COLOR = { arrival: '#7cc8ff', departure: '#c2acff', overflight: '#dfeaf8', ground: '#6f88a8' } as const

function addIcons(map: ml.Map) {
  for (const [s, d] of Object.entries(SHAPES)) for (const [f, c] of Object.entries({ ...FLOW_COLOR, selected: '#ffffff' })) {
    const id = `ac-${s}-${f}`
    if (map.hasImage(id)) continue
    const cv = document.createElement('canvas')
    cv.width = cv.height = 96
    const g = cv.getContext('2d')!
    g.translate(16, 16)
    g.shadowColor = f === 'selected' ? '#ffd9a0' : c
    g.shadowBlur = f === 'ground' ? 0 : 13
    g.fillStyle = c
    const p = new Path2D(d)
    g.fill(p)
    if (f !== 'ground') g.fill(p)
    g.shadowBlur = 0
    g.lineWidth = 1.4; g.strokeStyle = '#04101f'; g.stroke(p)
    map.addImage(id, g.getImageData(0, 0, 96, 96), { pixelRatio: 2 })
  }
}

/** Draws every aircraft, its trail and a projected track. Runs on its own clock, outside React. */
export function AircraftLayer({ filter, selected, onSelect, onHover, trails }: {
  filter: (a: Aircraft) => boolean; selected: string | null; onSelect: (hex: string | null) => void; onHover: (h: { hex: string; x: number; y: number } | null) => void; trails: boolean
}) {
  const map = useMap()!
  const st = useRef({ filter, selected, trails })
  st.current = { filter, selected, trails }
  useEffect(() => {
    addIcons(map)
    const e = fc([])
    for (const s of ['ac-trails', 'ac-sel', 'ac-pts']) map.addSource(s, { type: 'geojson', data: e })
    map.addLayer({ id: 'ac-trail-l', type: 'line', source: 'ac-trails', layout: { 'line-cap': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 1, 13, 2.4], 'line-opacity': ['get', 'o'] } })
    map.addLayer({ id: 'ac-sel-glow', type: 'line', source: 'ac-sel', filter: ['==', ['get', 'k'], 'path'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#7cc8ff', 'line-width': 9, 'line-blur': 8, 'line-opacity': 0.55 } })
    map.addLayer({ id: 'ac-sel-l', type: 'line', source: 'ac-sel', filter: ['==', ['get', 'k'], 'path'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#dff1ff', 'line-width': 2.2 } })
    map.addLayer({ id: 'ac-sel-p', type: 'line', source: 'ac-sel', filter: ['==', ['get', 'k'], 'proj'], paint: { 'line-color': '#f2b266', 'line-width': 1.6, 'line-dasharray': [2, 2.5] } })
    map.addLayer({ id: 'ac-sel-d', type: 'circle', source: 'ac-sel', filter: ['==', ['get', 'k'], 'rep'], paint: { 'circle-radius': 2.6, 'circle-color': '#8ecbff', 'circle-stroke-width': 1, 'circle-stroke-color': '#04101f' } })
    map.addLayer({ id: 'ac-l', type: 'symbol', source: 'ac-pts', layout: {
      'icon-image': ['get', 'i'], 'icon-rotate': ['get', 'r'], 'icon-rotation-alignment': 'map', 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'symbol-sort-key': ['get', 'z'],
      'icon-size': ['interpolate', ['linear'], ['zoom'], 7, ['*', 0.45, ['get', 's']], 10, ['*', 0.8, ['get', 's']], 14, ['*', 1.3, ['get', 's']]] } })
    const src = (id: string) => map.getSource(id) as ml.GeoJSONSource
    const draw = () => {
      const { filter, selected, trails } = st.current
      const t = simNow()
      const smooth = getSettings().motion
      const pts: GeoJSON.Feature[] = [], tr: GeoJSON.Feature[] = [], sel: GeoJSON.Feature[] = []
      for (const a of getTraffic().aircraft) {
        const me = a.hex === selected
        if (!me && !filter(a)) continue
        const p = positionAt(a, t, smooth)
        const sh = shapeFor(a.type, a.category)
        pts.push(point(p.lon, p.lat, { hex: a.hex, i: `ac-${sh}-${me ? 'selected' : a.flow.kind}`, r: p.trk, s: sh === 'wide' ? 1.15 : sh === 'light' || sh === 'heli' ? 0.72 : a.ground ? 0.7 : 0.95, z: me ? 9 : a.ground ? 0 : 1 }))
        if (me) {
          const path = a.trail.map((q) => [q.lon, q.lat] as [number, number])
          sel.push(line([...path, [p.lon, p.lat]], { k: 'path' }))
          for (const q of a.trail.slice(-60)) sel.push(point(q.lon, q.lat, { k: 'rep' }))
          if (!a.ground && a.gs > 50) {
            const to = positionAt({ ...a, ...{ next: undefined }, t: t - 25, lat: p.lat, lon: p.lon, trk: p.trk, gs: a.gs * 3.6 }, t, true)
            sel.push(line([[p.lon, p.lat], [to.lon, to.lat]], { k: 'proj' }))
          }
        } else if (trails && a.trail.length > 1 && !a.ground) {
          const cut = a.trail.filter((q) => q.t > t - 300)
          const c = FLOW_COLOR[a.flow.kind]
          const mid = Math.floor(cut.length / 2)
          if (cut.length > 3) tr.push(line(cut.slice(0, mid + 1).map((q) => [q.lon, q.lat]), { c, o: 0.22 }))
          if (cut.length > 1) tr.push(line([...cut.slice(cut.length > 3 ? mid : 0).map((q) => [q.lon, q.lat] as [number, number]), [p.lon, p.lat]], { c, o: 0.6 }))
        }
      }
      src('ac-pts').setData(fc(pts)); src('ac-trails').setData(fc(tr)); src('ac-sel').setData(fc(sel))
    }
    let raf = 0, last = 0
    const loop = (n: number) => {
      raf = requestAnimationFrame(loop)
      if (n - last < (getSettings().motion ? 80 : 1000)) return
      last = n; draw()
    }
    raf = requestAnimationFrame(loop)
    const box = (p: ml.Point) => map.queryRenderedFeatures([[p.x - 7, p.y - 7], [p.x + 7, p.y + 7]], { layers: ['ac-l'] })[0]?.properties.hex as string | undefined
    const click = (ev: ml.MapMouseEvent) => onSelect(box(ev.point) ?? null)
    const move = (ev: ml.MapMouseEvent) => { const h = box(ev.point); map.getCanvas().style.cursor = h ? 'pointer' : ''; onHover(h ? { hex: h, x: ev.point.x, y: ev.point.y } : null) }
    const out = () => onHover(null)
    map.on('click', click); map.on('mousemove', move); map.on('mouseout', out)
    return () => {
      cancelAnimationFrame(raf)
      map.off('click', click); map.off('mousemove', move); map.off('mouseout', out)
      if (!(map as any).style) return
      for (const l of ['ac-l', 'ac-sel-d', 'ac-sel-p', 'ac-sel-l', 'ac-sel-glow', 'ac-trail-l']) if (map.getLayer(l)) map.removeLayer(l)
      for (const s of ['ac-trails', 'ac-sel', 'ac-pts']) if (map.getSource(s)) map.removeSource(s)
    }
  }, [map]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}
