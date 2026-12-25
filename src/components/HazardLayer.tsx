import { useEffect, useMemo, useState } from 'react'
import { X } from 'lucide-react'
import { fc, GeoLayer, useMap } from './MapView'
import { HAZARDS, useHazards, type Hazard, type HazardKind } from '@/services/hazards'
import { ago, clock, int } from '@/lib/format'

export const levels = (h: Hazard) => `${h.low ? `${int(h.low)} ft` : 'The ground'} to ${Number.isFinite(h.top) ? `${int(h.top)} ft` : 'an unstated height'}`
/** Published areas of dangerous weather and ash, worldwide. Click one to read it. */
export function HazardLayer({ onPick }: { onPick: (h: Hazard | null) => void }) {
  const map = useMap()!, { list } = useHazards()
  const data = useMemo(() => fc((list ?? []).map((h) => ({ type: 'Feature', properties: { id: h.id, c: HAZARDS[h.kind].color, s: h.severe ? 1 : 0 }, geometry: { type: 'MultiPolygon', coordinates: h.rings.map((r) => [r]) } }))), [list])
  useEffect(() => {
    const click = (e: any) => { const f = map.queryRenderedFeatures(e.point, { layers: ['hazard-fill'] })[0]; onPick(f ? list?.find((h) => h.id === f.properties.id) ?? null : null) }
    map.on('click', click)
    return () => { map.off('click', click) }
  }, [map, list]) // eslint-disable-line react-hooks/exhaustive-deps
  return <GeoLayer id="hazards" data={data} before="fleet" layers={[
    { id: 'hazard-fill', type: 'fill', paint: { 'fill-color': ['get', 'c'], 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 1, 0.26, 8, 0.12] } } as any,
    { id: 'hazard-line', type: 'line', paint: { 'line-color': ['get', 'c'], 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.9, 6, 2], 'line-opacity': 0.9, 'line-dasharray': [3, 1.6] } } as any,
  ]} />
}
export function HazardCard({ h, close }: { h: Hazard; close: () => void }) {
  const k = HAZARDS[h.kind]
  return <div className="panel enter w-[310px] !bg-[#0b1a30]/95 p-3.5 text-[14px]"><div className="flex items-start justify-between gap-2"><span className="flex items-center gap-2 font-serif text-[19px]"><i className="h-3 w-3 rounded-[3px]" style={{ background: k.color }} />{h.what}</span><button className="btn !min-h-0 !border-0 !bg-transparent !p-1" aria-label="Close" onClick={close}><X size={16} /></button></div>
    <p className="mt-1">{levels(h)}</p><p className="text-mute">{h.fir}, until {clock(h.to)}{h.move && `, moving ${h.move}`}</p><p className="mt-2 text-mute">{k.why}</p>
    <details className="mt-2"><summary className="cursor-pointer text-[13px] text-dim">The message as sent</summary><p className="mt-1 max-h-[120px] overflow-y-auto whitespace-pre-line text-[12.5px] text-dim">{h.raw}</p></details></div>
}
export function HazardList() {
  const { list, updated, error, via } = useHazards(), [on, setOn] = useState<HazardKind | null>(null)
  if (error) return <p className="text-mute">{error}</p>
  if (!list) return <p className="text-mute">Loading…</p>
  const kinds = (Object.keys(HAZARDS) as HazardKind[]).map((k) => ({ k, n: list.filter((h) => h.kind === k).length })).filter((x) => x.n), pick = on ?? kinds[0]?.k, show = list.filter((h) => h.kind === pick).sort((a, b) => b.top - a.top)
  return <>
    <div className="flex flex-wrap gap-2">{kinds.map(({ k, n }) => <button key={k} className="btn text-[14px]" aria-pressed={k === pick} onClick={() => setOn(k)}><i className="h-2.5 w-2.5 rounded-[3px]" style={{ background: HAZARDS[k].color }} />{HAZARDS[k].label}<span className="text-dim">{n}</span></button>)}</div>
    {pick && <p className="mt-3 text-[15px] text-mute">{HAZARDS[pick].why}</p>}
    <ul className="mt-2 max-h-[300px] overflow-y-auto">{show.map((h) => { const r = h.rings[0], c = [r.reduce((s, p) => s + p[1], 0) / r.length, r.reduce((s, p) => s + p[0], 0) / r.length]; return <li key={h.id} className="border-b border-line last:border-0"><a className="block py-2 hover:bg-accent/10" href={`${import.meta.env.BASE_URL}?hazards=1&view=2d&at=${c[0].toFixed(2)},${(((c[1] + 540) % 360) - 180).toFixed(2)},4.4`}><span className="flex justify-between gap-3 text-[15px]"><span className="truncate">{h.fir}</span><span className="shrink-0 text-[13px] text-dim">until {clock(h.to)}</span></span><span className="block text-[13px] text-dim">{levels(h)}{h.move && `, moving ${h.move}`}</span></a></li> })}</ul>
    <p className="mt-3 text-[13px] text-dim">SIGMET messages from the world’s meteorological watch offices, collected by aviationweather.gov. {via === 'live' ? 'Fetched' : 'Saved copy from'} {ago(Date.now() / 1000 - updated)}. Some offices do not send shapes, so an empty area is not a promise of calm.</p>
  </>
}
