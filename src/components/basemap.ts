import type * as ml from 'maplibre-gl'
import { asset } from '@/lib/format'
import { drilled, fetchJson, report } from '@/services/health'

type Exp = any
const z = (...s: number[]): Exp => ['interpolate', ['exponential', 1.5], ['zoom'], ...s]
export const GTHA_BOX: [[number, number], [number, number]] = [[-80.12, 43.13], [-79.12, 43.98]]
const box = (w: number, s: number, e: number, n: number): GeoJSON.Polygon => ({ type: 'Polygon', coordinates: [[[w, s], [e, s], [e, n], [w, n], [w, s]]] })

/**
 * World map tiles come from OpenFreeMap (OpenStreetMap data, no key). If it does not answer, the map falls back to files stored
 * with the site: coastlines for the world and the detailed GTHA map.
 */
export interface Base { tiles: string[] | null; attribution: string }
let asked: Promise<Base> | null = null
export function basemap(): Promise<Base> {
  if (drilled('tiles')) return Promise.resolve({ tiles: null, attribution: '' })
  asked ??= fetchJson('tiles', 'https://tiles.openfreemap.org/planet', { timeout: 6000 }).then((j): Base => ({ tiles: j.tiles, attribution: j.attribution }))
    .catch((): Base => { asked = null; report('gta-map', true); report('land', true); return { tiles: null, attribution: '' } })
  return asked
}

/** Night view: roads read as city lights, warm normally, cooler in Winter Mode. The same layers are drawn from either source. */
export function style(winter: boolean, base: Base): ml.StyleSpecification {
  const world = !!base.tiles, src = world ? 'osm' : 'gta'
  const land = winter ? '#0b1b35' : '#0a1527', sea = winter ? '#050f24' : '#040b19', shore = winter ? '#6fb4ee' : '#2f5d92'
  const hot = winter ? '#ffd2a0' : '#ffb066', warm = winter ? '#a9bfe0' : '#d08d55', street = winter ? '#5c80b4' : '#8a6a55'
  const L = (layer: string) => ({ source: src, 'source-layer': layer })
  const kind = (...k: string[]): Exp => ['in', ['get', world ? 'class' : 'k'], ['literal', k]]
  const geo = (g: 'line' | 'area'): Exp => (world ? ['in', ['geometry-type'], ['literal', g === 'line' ? ['LineString', 'MultiLineString'] : ['Polygon', 'MultiPolygon']]] : ['==', ['get', 'p'], g === 'line' ? 0 : 1])
  const road = (id: string, k: string[], color: string, w: Exp, o: Exp, blur?: Exp): ml.LayerSpecification => ({
    id, type: 'line', ...L(world ? 'transportation' : 'roads'), filter: kind(...k), layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': color, 'line-width': w, 'line-opacity': o, ...(blur && { 'line-blur': blur }) },
  })
  const aero = (id: string, k: string[], g: 'line' | 'area', paint: Exp): ml.LayerSpecification => ({ id, type: g === 'line' ? 'line' : 'fill', ...L(world ? 'aeroway' : 'aero'), filter: ['all', kind(...k), geo(g)], paint })
  const name: Exp = ['coalesce', ['get', 'name_en'], ['get', 'name:latin'], ['get', 'name']]
  const outside: Exp = ['!', ['within', box(-80.3, 42.95, -78.9, 44.05)]]
  const text = (id: string, filter: Exp, size: Exp, color: string, minzoom: number, maxzoom: number, extra: Exp = {}): ml.LayerSpecification => ({
    id, type: 'symbol', source: 'osm', 'source-layer': 'place', minzoom, maxzoom, filter,
    layout: { 'text-field': name, 'text-font': ['Noto Sans Regular'], 'text-size': size, 'text-max-width': 7, 'symbol-sort-key': ['coalesce', ['get', 'rank'], 99], ...extra }, paint: { 'text-color': color, 'text-halo-color': '#050c1a', 'text-halo-width': 1.3 },
  })
  return {
    version: 8,
    ...(world && { glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf' }),
    sources: world
      ? { land: { type: 'geojson', data: asset('world/land.json') }, osm: { type: 'vector', tiles: base.tiles!, maxzoom: 14, attribution: base.attribution } }
      : { land: { type: 'geojson', data: asset('world/land.json'), attribution: 'Natural Earth' }, gta: { type: 'vector', url: 'pmtiles://' + new URL(asset('map/gta.pmtiles'), location.href).href, attribution: '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>, <a href="https://overturemaps.org">Overture Maps</a>' } },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': world ? ['interpolate', ['linear'], ['zoom'], 3.4, sea, 4, land] : sea } },
      // Map tiles stop at 85 degrees. Drawing the land over open sea when far out leaves the North Pole as ocean and Antarctica whole.
      { id: 'land', type: 'fill', source: 'land', ...(world && { maxzoom: 5 }), paint: { 'fill-color': land, 'fill-antialias': false } },
      ...(world ? [{ id: 'ice', type: 'fill', ...L('landcover'), filter: kind('ice'), paint: { 'fill-color': winter ? '#1c3b66' : '#142a47', 'fill-opacity': 0.7 } }] as ml.LayerSpecification[] : []),
      { id: 'green', type: 'fill', ...L(world ? 'landcover' : 'green'), ...(world && { filter: kind('wood', 'grass'), minzoom: 7 }), paint: { 'fill-color': winter ? '#10274a' : '#0b1c2c', 'fill-opacity': world ? 0.55 : 0.8 } },
      ...(world ? [{ id: 'town', type: 'fill', ...L('landuse'), filter: kind('residential', 'suburb', 'neighbourhood'), minzoom: 5, paint: { 'fill-color': hot, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 5, 0.2, 9, 0.07, 12, 0.02] } }] as ml.LayerSpecification[] : []),
      { id: 'water', type: 'fill', ...L('water'), ...(!world && { filter: kind('area') }), paint: { 'fill-color': sea } },
      { id: 'shore', type: 'line', ...L('water'), ...(!world && { filter: kind('area') }), paint: { 'line-color': shore, 'line-width': z(1, 0.6, 7, 0.6, 12, 1.2), 'line-opacity': winter ? 0.5 : 0.45 } },
      { id: 'rivers', type: 'line', ...L(world ? 'waterway' : 'water'), ...(world ? { minzoom: 8 } : { filter: kind('line') }), paint: { 'line-color': '#1d3f6b', 'line-width': z(9, 0.4, 13, 2) } },
      ...(world ? [
        { id: 'border', type: 'line', ...L('boundary'), filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': '#6d95c6', 'line-width': z(1, 0.5, 6, 1.1), 'line-opacity': 0.5 } },
        { id: 'region', type: 'line', ...L('boundary'), minzoom: 3.5, filter: ['all', ['==', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': '#5d82b0', 'line-width': 0.6, 'line-opacity': 0.35, 'line-dasharray': [3, 3] } },
      ] as ml.LayerSpecification[] : []),
      road('street-l', world ? ['minor', 'service'] : ['street'], street, z(11, 0.35, 14, 1.6), z(11, 0.28, 13, 0.55)),
      road('tertiary-l', ['tertiary'], street, z(10, 0.4, 14, 2), z(10, 0.35, 13, 0.6)),
      road('secondary-l', ['secondary'], warm, z(9, 0.4, 14, 2.6), z(9, 0.28, 13, 0.6)),
      road('primary-glow', ['primary', 'trunk'], hot, z(8, 1.5, 13, 9), 0.1, z(8, 1.5, 13, 7)),
      road('primary-l', world ? ['primary', 'trunk'] : ['primary', 'trunk', 'link'], warm, z(6, 0.3, 8, 0.5, 14, 3), z(6, 0.2, 8, 0.4, 13, 0.75)),
      road('motorway-glow', ['motorway'], hot, z(5, 1.5, 6, 3, 10, 9, 13, 20), 0.2, z(5, 1.5, 6, 3, 10, 8, 13, 16)),
      road('motorway-l', ['motorway'], hot, z(4, 0.35, 6, 0.6, 10, 1.3, 14, 4), z(4, 0.35, 7, 0.85)),
      aero('aerodrome', ['aerodrome'], 'area', { 'fill-color': '#1a3c6a', 'fill-opacity': 0.45 }),
      aero('apron', ['apron'], 'area', { 'fill-color': '#2b507f', 'fill-opacity': 0.6 }),
      aero('taxi', ['taxiway', 'taxilane'], 'line', { 'line-color': '#5d8cc2', 'line-width': z(11, 0.4, 15, 5), 'line-opacity': 0.7 }),
      aero('runway-glow', ['runway'], 'line', { 'line-color': '#9fd4ff', 'line-width': z(9, 4, 14, 26), 'line-opacity': 0.22, 'line-blur': z(9, 4, 14, 18) }),
      aero('runway-l', ['runway'], 'line', { 'line-color': '#e3f1ff', 'line-width': z(9, 1.2, 12, 3, 15, 14) }),
      ...(world ? [
        text('t-village', ['all', kind('town', 'village', 'suburb'), outside], z(9, 10.5, 14, 14), '#8fa9c9', 9.5, 16),
        text('t-city', ['all', kind('city'), outside], ['interpolate', ['linear'], ['zoom'], 3, 10.5, 7, 14, 11, 19], '#d5e3f5', 3.2, 14),
        text('t-state', kind('state', 'province'), 11, '#6485ae', 4.5, 8, { 'text-transform': 'uppercase', 'text-letter-spacing': 0.12 }),
        text('t-country', kind('country'), ['interpolate', ['linear'], ['zoom'], 1, 9.5, 6, 17], '#9dbbe0', 1.4, 7, { 'text-letter-spacing': 0.08 }),
      ] : []),
    ],
  }
}
