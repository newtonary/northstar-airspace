import { useEffect, useMemo, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { Estimated, Notice, Page, Panel, Reported, Stat, To } from '@/components/ui'
import { Chart, SERIES } from '@/components/Chart'
import { fc, GeoLayer, line, MapView, Marker, useMap } from '@/components/MapView'
import { SHAPES, shapeFor } from '@/components/icons'
import { DAYS } from '@/data/days'
import { AIRPORTS, airport } from '@/data/airports'
import { endsFor, runwayEnd } from '@/data/runways'
import { typeOf } from '@/data/aircraft'
import { approachStats, derive, findLanding, PHASE_LABEL, type Flight, type Phase } from '@/lib/flight'
import { turnRadius } from '@/lib/aero'
import { KT_MS, project } from '@/lib/geo'
import { clock, deg3, dur, fix, int, longDate, signed } from '@/lib/format'
import { approachTracks, dayIndex, useAsync, type ApproachRow } from '@/services/archive'
import { recordedFlights } from '@/services/recorder'
import { useSettings } from '@/lib/settings'

const PHASE_COLOR: Record<Phase, string> = { arrival: '#5d7ba5', downwind: SERIES[3], base: SERIES[1], intercept: SERIES[2], final: '#8ecbff' }
const MINE = 'browser'

async function mine(): Promise<{ rows: ApproachRow[]; tracks: Record<string, Flight> }> {
  const rows: ApproachRow[] = [], tracks: Record<string, Flight> = {}
  for (const f of await recordedFlights()) {
    for (const ap of AIRPORTS) {
      const l = findLanding(f.pts, endsFor(ap.icao))
      if (!l) continue
      const s = approachStats(f.pts, l), t = f.pts[l.i].t, id = `${f.hex}-${Math.round(t)}`
      rows.push({ id, cs: f.cs, reg: f.reg, type: f.type, ap: ap.icao, rwy: l.runway.id, t, finalNm: s.finalNm, dur: s.durationS, gs: Math.round(s.gsFinal), vs: Math.round(s.vsFinal), ang: s.angle, alt: s.interceptAlt, turn: s.minTurnNm, bank: s.maxBank })
      tracks[id] = { ...f, pts: f.pts.slice(0, l.i + 1) }
      break
    }
  }
  return { rows, tracks }
}

function Fit({ k, box }: { k: string; box: [[number, number], [number, number]] }) {
  const map = useMap()
  const { motion } = useSettings()
  useEffect(() => { map?.fitBounds(box, { padding: 40, duration: motion ? 700 : 0 }) }, [map, k]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

const bins = (xs: number[], lo: number, hi: number, w: number): [number, number][] => Array.from({ length: Math.round((hi - lo) / w) }, (_, i) => [lo + (i + 0.5) * w, xs.filter((x) => x >= lo + i * w && x < lo + (i + 1) * w).length])
const median = (xs: number[]) => (xs.length ? [...xs].sort((a, b) => a - b)[xs.length >> 1] : NaN)

export default function Approach() {
  const q = useMemo(() => new URLSearchParams(location.search), [])
  const [day, setDay] = useState(q.get('day') ?? DAYS[0])
  const [ap, setAp] = useState(q.get('ap') ?? 'CYYZ')
  const [rwy, setRwy] = useState(q.get('rwy') ?? '24L')
  const [type, setType] = useState('')
  const [id, setId] = useState(q.get('id') ?? '')
  const [other, setOther] = useState('')
  const [axis, setAxis] = useState<'d' | 't'>('d')
  const [i, setI] = useState(0)
  const [play, setPlay] = useState(false)
  const { motion } = useSettings()

  const src = useAsync(async () => {
    if (day === MINE) return { ...(await mine()), day0: 0, winds: [] }
    const ix = await dayIndex(day)
    return { rows: ix.approaches, tracks: null, day0: ix.day0, winds: ix.winds }
  }, [day])
  const rows = src.data?.rows ?? []
  const ends = useMemo(() => {
    const m = new Map<string, number>()
    rows.forEach((r) => r.ap === ap && m.set(r.rwy, (m.get(r.rwy) ?? 0) + 1))
    return [...m].sort((a, b) => b[1] - a[1])
  }, [rows, ap])
  const R = ends.some(([r]) => r === rwy) ? rwy : ends[0]?.[0] ?? ''
  const list = rows.filter((r) => r.ap === ap && r.rwy === R)
  const types = [...new Set(list.map((r) => r.type).filter(Boolean))].sort()
  const shown = list.filter((r) => !type || r.type === type)
  const trk = useAsync(async () => (!R || !src.data ? {} : src.data.tracks ?? approachTracks(day, ap, R)), [day, ap, R, src.data])
  const row = shown.find((r) => r.id === id) ?? shown.find((r) => r.type && r.turn && r.bank > 15 && r.finalNm > 5 && r.finalNm < 11) ?? shown[0]
  const f = row && trk.data?.[row.id]
  const g = other && other !== row?.id ? trk.data?.[other] : undefined
  const end = R ? runwayEnd(ap, R) : null
  const d = useMemo(() => (f && end ? derive(f.pts, end) : null), [f, end])
  const e = useMemo(() => (g && end ? derive(g.pts, end) : null), [g, end])
  const n = f?.pts.length ?? 0
  // Start each replay where the aircraft is 25 nm of flying from the threshold.
  const first = d ? Math.max(0, d.toGo.findIndex((x) => x <= 40)) : 0
  useEffect(() => { setI(first); setPlay(false) }, [f, first])
  const at = Math.min(Math.max(i, 0), Math.max(0, n - 1))
  const t0 = f?.pts[n - 1]?.t ?? 0
  const raf = useRef(0)
  useEffect(() => {
    if (!play || !f) return
    let sim = f.pts[at >= n - 1 ? first : at].t, last = performance.now()
    const loop = (now: number) => {
      sim += ((now - last) / 1000) * 15; last = now
      let k = f.pts.findIndex((p) => p.t > sim)
      if (k < 0) k = n
      setI(k - 1)
      if (k >= n) { setPlay(false); return }
      raf.current = requestAnimationFrame(loop)
    }
    raf.current = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf.current)
  }, [play, f]) // eslint-disable-line react-hooks/exhaustive-deps

  const X = (F: Flight, D: { toGo: number[] }, k: number) => (axis === 'd' ? D.toGo[k] : (F.pts[k].t - F.pts.at(-1)!.t) / 60)
  const far = axis === 'd' ? 40 : f ? (f.pts[first].t - t0) / 60 : -12
  const xr: [number, number] = [axis === 'd' ? Math.min(far, d?.toGo[0] ?? 40) : far, 0]
  const ser = (F: Flight | undefined, D: typeof d, v: (k: number) => number | null | undefined): [number, number | null][] => (F && D ? F.pts.map((_, k) => [X(F, D, k), v(k) ?? null] as [number, number | null]).filter((p) => (axis === 'd' ? p[0] <= xr[0] : p[0] >= xr[0])) : [])
  const cursor = f && d ? X(f, d, at) : null
  const onCursor = (x: number | null) => { if (x === null || !f || !d || play) return; let b = 0; for (let k = 1; k < n; k++) if (Math.abs(X(f, d, k) - x) < Math.abs(X(f, d, b) - x)) b = k; setI(b) }
  const p = f?.pts[at]
  const wind = p && src.data ? src.data.winds.filter((w) => w.h === Math.floor(((p.t - src.data!.day0) / 3600) % 24)).sort((a, b) => Math.abs(a.alt - p.alt) - Math.abs(b.alt - p.alt))[0] : undefined
  const bands = useMemo(() => {
    if (!f || !d) return []
    const out: { from: number; to: number; label: string; color: string }[] = []
    let s = first
    for (let k = first + 1; k <= n; k++) if (k === n || d.phase[k] !== d.phase[s]) { out.push({ from: X(f, d, s), to: X(f, d, Math.min(k, n - 1)), label: PHASE_LABEL[d.phase[s]], color: PHASE_COLOR[d.phase[s]] }); s = k }
    return out
  }, [f, d, axis, first]) // eslint-disable-line react-hooks/exhaustive-deps

  const geo = useMemo(() => {
    if (!end) return null
    const c = (nm: number) => { const [la, lo] = project(end.lat, end.lon, end.hdg + 180, nm); return [lo, la] as [number, number] }
    const ticks = [2, 4, 6, 8, 10, 12].map((m) => { const [la, lo] = project(end.lat, end.lon, end.hdg + 180, m); const a = project(la, lo, end.hdg + 90, 0.25), b = project(la, lo, end.hdg - 90, 0.25); return line([[a[1], a[0]], [b[1], b[0]]]) })
    return fc([line([c(0), c(14)]), ...ticks])
  }, [end])
  const others = useMemo(() => fc(shown.slice(0, 120).flatMap((r) => { const F = trk.data?.[r.id]; return F && F.pts.length > 1 ? [line(F.pts.map((q) => [q.lon, q.lat]))] : [] })), [trk.data, shown.length, type]) // eslint-disable-line react-hooks/exhaustive-deps
  const main = useMemo(() => {
    if (!f || !d) return fc([])
    const segs = []; let s = first
    for (let k = first + 1; k <= n; k++) if (k === n || d.phase[k] !== d.phase[s]) { segs.push(line(f.pts.slice(s, Math.min(k + 1, n)).map((q) => [q.lon, q.lat]), { c: PHASE_COLOR[d.phase[s]] })); s = k }
    return fc(segs)
  }, [f, d, first]) // eslint-disable-line react-hooks/exhaustive-deps
  const box = useMemo((): [[number, number], [number, number]] => {
    const c = airport(ap)!
    if (!f) return [[c.lon - 0.5, c.lat - 0.3], [c.lon + 0.5, c.lat + 0.3]]
    const ps = f.pts.slice(first)
    return [[Math.min(...ps.map((q) => q.lon)), Math.min(...ps.map((q) => q.lat))], [Math.max(...ps.map((q) => q.lon)), Math.max(...ps.map((q) => q.lat))]]
  }, [f, ap, first])
  const name = (r: ApproachRow) => `${clock(r.t)}  ${r.cs || r.reg || 'Unidentified'}${r.type ? `, ${r.type}` : ''}`
  const angs = shown.filter((r) => r.finalNm >= 4 && r.ang > 1 && r.ang < 7).map((r) => r.ang)
  const T = row && typeOf(row.type)

  return (
    <Page wide title="Approach & Landing Analysis" deck="Replay real arrivals. Pick a runway and a flight, then scrub the charts to follow it down.">
      <div className="mb-5 flex flex-wrap items-end gap-3 text-[14px]">
        <label><span className="lab block">Day</span><select className="field" value={day} onChange={(x) => { setDay(x.target.value); setId(''); setOther('') }}>{DAYS.map((x) => <option key={x} value={x}>{longDate(x + 'T12:00Z')}</option>)}<option value={MINE}>Recorded by this browser</option></select></label>
        <label><span className="lab block">Airport</span><select className="field" value={ap} onChange={(x) => { setAp(x.target.value); setId(''); setOther(''); setType('') }}>{AIRPORTS.map((a) => <option key={a.icao} value={a.icao}>{a.short} ({a.icao})</option>)}</select></label>
        <label><span className="lab block">Runway</span><select className="field" value={R} onChange={(x) => { setRwy(x.target.value); setId(''); setOther(''); setType('') }}>{ends.map(([r, c]) => <option key={r} value={r}>{r} ({c} landings)</option>)}</select></label>
        <label><span className="lab block">Aircraft type</span><select className="field" value={type} onChange={(x) => { setType(x.target.value); setId('') }}><option value="">All types</option>{types.map((x) => <option key={x}>{x}</option>)}</select></label>
        <label><span className="lab block">Flight</span><select className="field max-w-[250px]" value={row?.id ?? ''} onChange={(x) => setId(x.target.value)}>{shown.map((r) => <option key={r.id} value={r.id}>{name(r)}</option>)}</select></label>
        <label><span className="lab block">Compare with</span><select className="field max-w-[250px]" value={other} onChange={(x) => setOther(x.target.value)}><option value="">None</option>{list.filter((r) => r.id !== row?.id).map((r) => <option key={r.id} value={r.id}>{name(r)}</option>)}</select></label>
      </div>
      {(src.error || trk.error) && <Notice tone="warn">The recorded data could not be loaded. {src.error ?? trk.error}</Notice>}
      {!src.loading && !rows.length && <Notice>{day === MINE ? 'Nothing yet. When live data is connected and the map is open, Northstar keeps the arrivals it sees in this browser, and they appear here.' : 'No landings were found for this day.'}</Notice>}
      {!src.loading && rows.length > 0 && !ends.length && <Notice>No landings at {airport(ap)!.short} were found in this recording.</Notice>}
      {f && d && p && row && end && (
        <>
          <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
            <div className="panel relative h-[440px] overflow-hidden xl:h-auto xl:min-h-[540px]">
              <MapView bounds={box} label={`Approach track to runway ${R}`}>
                <Fit k={row.id} box={box} />
                {geo && <GeoLayer id="cl" data={geo} layers={[{ id: 'cl', type: 'line', paint: { 'line-color': '#e9f1fc', 'line-opacity': 0.55, 'line-width': 1.2, 'line-dasharray': [4, 3] } }]} />}
                <GeoLayer id="ot" data={others} layers={[{ id: 'ot', type: 'line', paint: { 'line-color': '#5f9fe0', 'line-opacity': 0.13, 'line-width': 1 } }]} />
                {g && <GeoLayer id="cmp" data={fc([line(g.pts.map((x) => [x.lon, x.lat]))])} layers={[{ id: 'cmp', type: 'line', paint: { 'line-color': '#c9d8ea', 'line-width': 2, 'line-dasharray': [2, 1.5], 'line-opacity': 0.8 } }]} />}
                <GeoLayer id="mn" data={main} layers={[{ id: 'mn-glow', type: 'line', paint: { 'line-color': ['get', 'c'], 'line-width': 9, 'line-blur': 8, 'line-opacity': 0.5 } }, { id: 'mn', type: 'line', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-width': 3 } }]} />
                <Marker lat={p.lat} lon={p.lon} z={5}><svg width="38" height="38" viewBox="0 0 64 64" style={{ transform: `rotate(${p.trk}deg)`, filter: 'drop-shadow(0 0 6px #8ecbff)' }}><path d={SHAPES[shapeFor(row.type)]} fill="#fff" /></svg></Marker>
              </MapView>
              <div className="absolute bottom-3 left-3 right-14 z-10 flex items-center gap-3 rounded-xl border border-line bg-[#0b1a30]/90 px-3 py-2">
                <button className="btn" onClick={() => { if (!motion) { setI(Math.min(n - 1, at + 10)); return } if (at >= n - 1) setI(first); setPlay(!play) }}>{play ? <Pause size={16} /> : <Play size={16} />}{motion ? (play ? 'Pause' : 'Replay') : 'Step'}</button>
                <input type="range" aria-label="Position in the approach" min={first} max={n - 1} value={at} onChange={(x) => { setPlay(false); setI(+x.target.value) }} />
                <span className="w-[64px] shrink-0 text-right text-[14px]">{clock(p.t, true)}</span>
              </div>
              <div className="absolute left-3 top-3 z-10 flex flex-wrap gap-x-3 gap-y-1 rounded-lg bg-[#0b1a30]/85 px-3 py-1.5 text-[13px] text-mute">{(Object.keys(PHASE_LABEL) as Phase[]).map((k) => <span key={k} className="inline-flex items-center gap-1.5"><i className="h-[3px] w-4 rounded" style={{ background: PHASE_COLOR[k] }} />{PHASE_LABEL[k]}</span>)}</div>
            </div>
            <Panel title={row.cs || row.reg || 'Unidentified'} aside={`${T?.name ?? (row.type || 'Type not reported')}${row.reg ? `, ${row.reg}` : ''}`}>
              <p className="-mt-2 mb-4 text-[14px] text-mute">Landed {R} at {airport(ap)!.short}, {clock(row.t)} Toronto time.</p>
              <div className="mb-2 flex items-center justify-between"><b className="font-serif text-[20px] font-medium" style={{ color: PHASE_COLOR[d.phase[at]] }}>{PHASE_LABEL[d.phase[at]]}</b><span className="text-[14px] text-mute">{d.toGo[at].toFixed(1)} nm to go</span></div>
              <div className="grid grid-cols-3 gap-x-3 gap-y-3 border-y border-line py-4">
                <Stat label="Altitude" value={int(p.msl ?? p.alt)} unit="ft" /><Stat label="Ground speed" value={int(p.gs)} unit="kt" /><Stat label="Vertical" value={signed(p.vr)} unit="fpm" />
                <Stat label="Track" value={deg3(p.trk)} /><Stat label="Indicated" value={int(p.ias)} unit={p.ias ? 'kt' : ''} /><Stat label="Reported roll" value={p.roll === undefined ? 'n/a' : `${Math.abs(p.roll)}° ${p.roll > 1 ? 'R' : p.roll < -1 ? 'L' : ''}`} />
                <Stat est label="Bank" value={`${Math.abs(d.bank[at]).toFixed(0)}°`} /><Stat est label="Turn radius" value={Math.abs(d.rate[at]) > 0.4 ? (turnRadius(p.gs * KT_MS, Math.abs(d.bank[at])) / 1852).toFixed(1) : 'straight'} unit={Math.abs(d.rate[at]) > 0.4 ? 'nm' : ''} /><Stat est label="Wind here" value={wind ? `${deg3(wind.wd)} ${wind.ws}` : 'n/a'} unit={wind ? 'kt' : ''} />
              </div>
              <h3 className="mb-2 mt-4 text-[18px]">Whole approach</h3>
              <div className="grid grid-cols-2 gap-3">
                <Stat label="Final segment" value={fix(row.finalNm)} unit="nm" /><Stat label="Time on final" value={dur(row.dur)} unit="min" />
                <Stat est label="Path angle" value={fix(row.ang, 2)} unit="°" /><Stat label="Speed, last 5 nm" value={int(row.gs)} unit="kt" />
                <Stat label="Descent rate" value={int(-row.vs)} unit="fpm" /><Stat label="Joined final at" value={int(row.alt)} unit="ft" />
                <Stat est label="Tightest turn" value={row.turn ? fix(row.turn) : 'n/a'} unit={row.turn ? 'nm radius' : ''} /><Stat est label="Steepest bank" value={row.bank ? row.bank.toFixed(0) : 'n/a'} unit={row.bank ? '°' : ''} />
              </div>
              <div className="mt-4 flex gap-4"><Reported /><Estimated /></div>
              {T && <p className="mt-3 text-[14px]"><To to={`/hub/fuel?type=${T.id}`}>Fuel analysis for the {T.name}</To></p>}
            </Panel>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-2 text-[14px]"><span className="text-mute">Plot against</span><button className="btn" aria-pressed={axis === 'd'} onClick={() => setAxis('d')}>Distance to go</button><button className="btn" aria-pressed={axis === 't'} onClick={() => setAxis('t')}>Time to landing</button>{g && <span className="text-mute">Dashed: {list.find((r) => r.id === other)?.cs || 'comparison'}</span>}</div>
          <div className="mt-3 grid gap-5 lg:grid-cols-2">
            {([
              ['Altitude', 'ft', (F: Flight, k: number) => F.pts[k].msl ?? F.pts[k].alt], ['Ground speed', 'kt', (F: Flight, k: number) => F.pts[k].gs],
              ['Vertical rate', 'ft/min', (F: Flight, k: number) => F.pts[k].vr], ['Bank angle', '°', null],
            ] as const).map(([title, unit, v]) => (
              <Panel key={title} title={title} aside={title === 'Bank angle' ? 'right positive' : undefined}>
                <Chart label={`${title} during the approach`} height={215} x={xr} bands={bands} cursor={cursor} onCursor={onCursor} yLabel={unit} xLabel={axis === 'd' ? 'Distance to go along the track (nm)' : 'Minutes to landing'}
                  xFmt={(x) => (axis === 'd' ? x.toFixed(0) : x.toFixed(0))} yFmt={(y) => Math.round(y).toLocaleString('en-CA')}
                  series={v ? [
                    { name: row.cs || 'Selected', data: ser(f, d, (k) => v(f, k)), color: SERIES[0] },
                    ...(title === 'Altitude' && axis === 'd' ? [{ name: '3° path', data: [[12, end.elev + 12 * 318.4 + 50], [0, end.elev + 50]] as [number, number][], color: '#7f96b6', dash: true }] : []),
                    ...(g && e ? [{ name: list.find((r) => r.id === other)?.cs || 'Comparison', data: ser(g, e, (k) => v(g, k)), color: '#c9d8ea', dash: true }] : []),
                  ] : [
                    { name: 'Estimated from track and speed', data: ser(f, d, (k) => d.bank[k]), color: SERIES[1] },
                    ...(f.pts.some((x) => x.roll !== undefined) ? [{ name: 'Reported by the aircraft', data: ser(f, d, (k) => f.pts[k].roll), color: SERIES[0] }] : []),
                  ]} />
              </Panel>
            ))}
          </div>
          <div className="mt-5 grid gap-5 lg:grid-cols-3">
            <Panel title="Path angle" aside={`${angs.length} landings, median ${fix(median(angs), 2)}°`}><Chart label="Distribution of final approach angle" height={200} x={[2, 5]} series={[{ name: 'Landings', data: bins(angs, 2, 5, 0.15), bars: true }]} xFmt={(v) => v.toFixed(1)} xLabel="Final approach angle (°)" yFmt={(v) => v.toFixed(0)} /></Panel>
            <Panel title="Speed on final" aside={`median ${int(median(shown.map((r) => r.gs)))} kt`}><Chart label="Distribution of ground speed on final" height={200} x={[90, 190]} series={[{ name: 'Landings', data: bins(shown.map((r) => r.gs), 90, 190, 5), bars: true }]} xLabel="Ground speed, last 5 nm (kt)" yFmt={(v) => v.toFixed(0)} xFmt={(v) => v.toFixed(0)} /></Panel>
            <Panel title="Runway use through the day" aside="Toronto time"><RunwayUse rows={rows.filter((r) => r.ap === ap)} /></Panel>
          </div>
          <Panel title="How this is worked out" className="mt-5">
            <div className="grid gap-x-10 gap-y-3 text-[15px] text-mute md:grid-cols-2">
              <p>A landing is matched to a runway when the aircraft holds the extended centreline within 0.35 nm and 12° while descending to the field. The path angle is a straight-line fit of height against distance between 1 and 5 nm out.</p>
              <p>Phases come only from position and track relative to the runway. They describe the shape of the path, not the clearance the crew was given. Bank assumes a coordinated turn in still air, φ = tan⁻¹(Vω/g).</p>
              <p>Altitude is height above sea level from satellite positioning where the aircraft sends it, and pressure altitude otherwise. Winds are averages of many aircraft in the same hour and 3,000 ft layer. Each recorded day runs midnight to midnight UTC, so it begins at 7 or 8 p.m. the evening before in Toronto.</p>
              <p>Read more in <To to="/articles/physics-of-landing">The Physics of a Commercial Aircraft Landing</To> and <To to="/articles/runway-alignment">How Aircraft Approach and Align With Runways</To>. Positions: adsb.lol, ODbL.</p>
            </div>
          </Panel>
        </>
      )}
    </Page>
  )
}

function RunwayUse({ rows }: { rows: ApproachRow[] }) {
  const h = (t: number) => +new Date(t * 1000).toLocaleString('en-CA', { timeZone: 'America/Toronto', hour: '2-digit', hourCycle: 'h23' })
  const use = [...rows.reduce((m, r) => m.set(r.rwy, [...(m.get(r.rwy) ?? []), h(r.t)]), new Map<string, number[]>())].sort((a, b) => b[1].length - a[1].length).slice(0, 5)
  const top = Math.max(1, ...use.flatMap(([, hs]) => Array.from({ length: 24 }, (_, k) => hs.filter((x) => x === k).length)))
  return (
    <div role="img" aria-label="Landings by runway and hour">
      {use.map(([r, hs]) => (
        <div key={r} className="mb-1 flex items-center gap-2 text-[13px]"><span className="w-8 shrink-0">{r}</span>
          <div className="grid flex-1 grid-cols-[repeat(24,1fr)] gap-[2px]">{Array.from({ length: 24 }, (_, k) => { const c = hs.filter((x) => x === k).length; return <i key={k} title={`${k}:00, ${c} landings on ${r}`} className="h-6 rounded-[2px]" style={{ background: c ? `rgb(74 168 240 / ${0.2 + (0.8 * c) / top})` : 'rgb(142 184 235 / .06)' }} /> })}</div>
        </div>))}
      <div className="ml-10 flex justify-between text-[12px] text-dim"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
      <p className="mt-2 text-[13px] text-dim">Brighter means more landings. The busiest square is {top} an hour.</p>
    </div>
  )
}
