import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Box, Pause, Play, RotateCcw, Rotate3d } from 'lucide-react'
import { Notice, Page, Panel, Reported, Stat, To } from '@/components/ui'
import { Chart, SERIES } from '@/components/Chart'
import { fc, GeoLayer, line, MapView, useMap } from '@/components/MapView'
import { Fleet } from '@/components/Fleet'
import { Camera } from '@/components/Flights3D'
import { Symbol } from '@/components/Symbol'
import { AircraftPhoto } from '@/components/AircraftPhoto'
import { incidents, moments, type Incident } from '@/services/events'
import { getTraffic, setFine, setPlayback, simNow, startLive, startRecorded, useTraffic } from '@/services/traffic'
import { useAsync } from '@/services/archive'
import { SQUAWKS, TYPE_NAME } from '@/data/fleet'
import { clock, deg3, int, longDate, signed } from '@/lib/format'
import { useSettings } from '@/lib/settings'

const everyone = () => true
const LEAD = 45
/** Longer than this without a report and the receivers had lost the aircraft. */
const GAP = 90
const pieces = (p: Incident['pts']) => { const out = [[p[0]]]; for (let i = 1; i < p.length; i++) if (p[i].t - p[i - 1].t > GAP) out.push([p[i]]); else out.at(-1)!.push(p[i]); return out }

/** The ground track, bright where the code was being sent. */
function Path({ x }: { x: Incident }) {
  const map = useMap()!
  const data = useMemo(() => fc([...pieces(x.pts).map((s) => line(s.map((p) => [p.lon, p.lat]), { k: 'all' })), ...x.pts.slice(1).flatMap((p, i) => (p.t - x.pts[i].t > GAP ? [line([[x.pts[i].lon, x.pts[i].lat], [p.lon, p.lat]], { k: 'gap' })] : [])), ...x.alerts.map((a) => line(x.pts.filter((p) => p.t >= a.t0 && p.t <= a.t1).map((p) => [p.lon, p.lat]), { k: 'code' }))].filter((f) => (f.geometry as GeoJSON.LineString).coordinates.length > 1)), [x])
  useEffect(() => { const p = x.pts.find((q) => q.t >= x.alerts[0].t0 - LEAD) ?? x.pts[0]; map.jumpTo({ center: [p.lon, p.lat], zoom: 8.6 }) }, [map, x])
  return <GeoLayer id="incident" data={data} before="fleet" layers={[
    { id: 'incident-all', type: 'line', filter: ['==', ['get', 'k'], 'all'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#8ecbff', 'line-width': 2, 'line-opacity': 0.55 } } as any,
    { id: 'incident-gap', type: 'line', filter: ['==', ['get', 'k'], 'gap'], paint: { 'line-color': '#f2b266', 'line-width': 1.6, 'line-dasharray': [2, 3], 'line-opacity': 0.8 } } as any,
    { id: 'incident-glow', type: 'line', filter: ['==', ['get', 'k'], 'code'], paint: { 'line-color': '#ff6b66', 'line-width': 12, 'line-blur': 10, 'line-opacity': 0.6 } } as any,
    { id: 'incident-code', type: 'line', filter: ['==', ['get', 'k'], 'code'], layout: { 'line-cap': 'round' }, paint: { 'line-color': '#ff9a90', 'line-width': 3 } } as any,
  ]} />
}

export default function EmergencyReplay() {
  const [q, setQ] = useSearchParams(), { data, error } = useAsync(() => incidents(), []), t = useTraffic(), { motion } = useSettings()
  const x = data?.find((e) => e.hex === q.get('hex')) ?? data?.[0]
  const [now, setNow] = useState(0), [follow, setFollow] = useState(true), [three, setThree] = useState(true), wasLive = useRef(getTraffic().mode === 'live')
  useEffect(() => () => { setFine(null); if (wasLive.current) startLive() }, [])
  useEffect(() => {
    if (!x) return
    setFine(x); setFollow(true)
    startRecorded(x.day, 'Recorded traffic', Math.max(x.pts[0].t + 2, x.alerts[0].t0 - LEAD) - x.d0)
    setPlayback({ speed: 5, playing: true })
  }, [x])
  const end = x?.pts.at(-1)!.t ?? 0, start = x?.pts[0].t ?? 0
  useEffect(() => {
    if (!x) return
    let raf = 0, last = 0
    const loop = (n: number) => { raf = requestAnimationFrame(loop); if (n - last < 90) return; last = n; const s = simNow(); setNow(s); if (s >= end - 1 && getTraffic().playing) setPlayback({ playing: false, at: end - 1 - x.d0 }) }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [x, end])
  if (error) return <Page title="Emergency Replay"><Notice tone="warn">The recorded tracks could not be loaded.</Notice></Page>
  if (!x) return <Page title="Emergency Replay"><p className="text-mute">Loading…</p></Page>
  const i = Math.max(1, x.pts.findIndex((p) => p.t > now)), a = x.pts[i - 1], b = x.pts[i] ?? a, k = b.t > a.t ? Math.min(1, Math.max(0, (now - a.t) / (b.t - a.t))) : 0
  const alt = a.alt + (b.alt - a.alt) * k, gs = a.gs + (b.gs - a.gs) * k, gap = b.t - a.t > GAP, next = x.alerts.find((e) => e.t0 > now), on = x.alerts.find((e) => now >= e.t0 && now <= e.t1), me = t.fleet.find((f) => f.hex === x.hex), min = (s: number) => (s - x.alerts[0].t0) / 60
  const to = (s: number) => setPlayback({ at: Math.max(start + 1, Math.min(end - 1, s)) - x.d0 }), bands = x.alerts.map((e) => ({ from: min(e.t0), to: min(e.t1), label: e.code, color: '#ff6b66' })), xr: [number, number] = [min(start), min(end)]
  const G = ({ title, unit, f, color, area, last }: { last?: boolean; title: string; unit: string; f: (p: Incident['pts'][0]) => number; color: string; area?: boolean }) => <div><div className="flex items-baseline justify-between text-[14px]"><span className="text-mute">{title}</span><span className="text-[13px] text-dim">{unit}</span></div>
    <Chart label={`${title} during the replay`} height={last ? 144 : 128} x={xr} bands={bands} cursor={min(now)} series={[{ name: title, data: pieces(x.pts).flatMap((s): [number, number | null][] => [...s.map((p): [number, number] => [min(p.t), f(p)]), [min(s.at(-1)!.t) + 0.01, null]]), color, area: area && pieces(x.pts).length === 1 }]} yFmt={(v) => int(v)} xLabel={last ? 'Minutes from the first code' : undefined} xFmt={(v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(+v.toFixed(1))}`} /></div>
  return <Page wide title="Emergency Replay" deck={`Real flights that sent an emergency code on ${longDate(x.day + 'T12:00Z')}, flown again in three dimensions among the traffic that was around them.`}>
    <div className="mb-4 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Recorded emergencies">{data!.map((e) => <button key={e.hex} aria-pressed={e === x} onClick={() => setQ({ hex: e.hex }, { replace: true })} className="btn shrink-0 !items-center !py-2 text-left"><Symbol type={e.type} size={30} color={e === x ? '#ff9a90' : '#9fb8d8'} /><span><span className="block leading-tight">{e.cs || e.reg || e.hex.toUpperCase()}</span><span className="block text-[13px] leading-tight text-dim">{[...new Set(e.alerts.map((c) => c.code))].join(', ')}{e.type && `, ${e.type}`}</span></span></button>)}</div>
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(360px,1fr)]">
      <section className="panel stars relative h-[480px] overflow-hidden xl:h-[680px]" aria-label="Replay map">
        <MapView key="replay" globe={three} center={[x.pts[0].lon, x.pts[0].lat]} zoom={8.6} labels={false} airports={false} className="h-full w-full" label={`Replay of ${x.cs || x.reg}`}>
          <Path x={x} />
          <Fleet filter={everyone} selected={x.hex} onSelect={() => {}} onHover={() => {}} trails three={three} tint="flow" />
          <Camera three={three} follow={follow && me ? me : null} orbit={false} stop={() => setFollow(false)} />
        </MapView>
        <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-wrap items-start justify-between gap-2">
          <div className="rounded-xl bg-[#07132a]/80 px-4 py-2.5 backdrop-blur-sm"><div className="font-serif text-[27px] leading-none">{int(alt)} <span className="text-[15px] text-mute">ft</span></div><div className={'mt-1 text-[14px] ' + (gap ? 'text-est' : 'text-mute')}>{gap ? 'Out of receiver range, estimated' : `${int(gs)} kt, ${signed(a.vr)} ft/min`}</div></div>
          <div className={'rounded-xl px-4 py-2.5 text-right transition-colors ' + (on ? 'bg-[#5c1a22]/90' : 'bg-[#07132a]/80')}><div className={'font-serif text-[27px] leading-none ' + (on ? 'text-white' : 'text-dim')}>{on?.code ?? 'No code'}</div><div className="mt-1 text-[14px] text-mute">{on ? SQUAWKS[on.code]?.name : next ? `${next === x.alerts[0] ? '' : 'again '}in ${next.t0 - now > 100 ? `${Math.round((next.t0 - now) / 60)} min` : `${Math.ceil(next.t0 - now)} s`}` : 'code ended'}</div></div>
        </div>
        <div className="absolute bottom-3 left-3 right-14 rounded-xl border border-line bg-[#07132a]/90 px-3 py-2.5">
          <div className="relative mx-2 mb-0.5 h-1.5">{x.alerts.map((e) => <i key={e.t0} className="absolute h-full min-w-[5px] rounded-full bg-[#ff6b66]" style={{ left: `${((e.t0 - start) / (end - start)) * 100}%`, width: `${((e.t1 - e.t0) / (end - start)) * 100}%` }} />)}</div>
          <input type="range" aria-label="Time in the replay" min={start + 1} max={end - 1} step={1} value={now} onChange={(e) => to(+e.target.value)} />
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[14px]">
            <button className="btn" onClick={() => { if (now >= end - 2) to(x.alerts[0].t0 - LEAD); setPlayback({ playing: !t.playing }) }}>{t.playing ? <Pause size={16} /> : <Play size={16} />}{t.playing ? 'Pause' : 'Play'}</button>
            {[1, 5, 20].map((v) => <button key={v} className="btn !px-2.5" aria-pressed={t.speed === v} onClick={() => setPlayback({ speed: v })}>{v}×</button>)}
            <button className="btn !px-2.5" title="Back to just before the code" aria-label="Back to just before the code" onClick={() => { to(x.alerts[0].t0 - LEAD); setPlayback({ playing: true }) }}><RotateCcw size={15} /></button>
            <span className="ml-auto flex items-center gap-2"><button className="btn !px-2.5" aria-pressed={follow} onClick={() => setFollow(!follow)}><Rotate3d size={15} />Follow</button><button className="btn !px-2.5" aria-pressed={three} onClick={() => setThree(!three)}><Box size={15} />3D</button><span className="tabular-nums text-mute max-sm:hidden">{clock(now, true)}</span></span>
          </div>
        </div>
      </section>
      <Panel title={x.cs || x.reg || x.hex.toUpperCase()} aside={<Reported>Sent by the aircraft</Reported>}>
        <p className="-mt-2 mb-3 text-[14px] text-mute">{TYPE_NAME[x.type] ?? x.type}{x.reg && `, ${x.reg}`}{x.mil && ', military'}. Time zero is the first code.</p>
        <div className="space-y-3"><G title="Altitude" unit="ft" f={(p) => p.alt} color={SERIES[0]} area /><G title="Ground speed" unit="kt" f={(p) => p.gs} color={SERIES[2]} /><G title="Vertical rate" unit="ft/min" f={(p) => p.vr} color={SERIES[1]} last /></div>
        <div className="mt-3 grid grid-cols-3 gap-3 border-t border-line pt-3"><Stat label="Track" value={deg3(a.trk)} /><Stat label="Toronto time" value={clock(now, true)} /><Stat label="Altitude change" value={signed(alt - x.pts[0].alt)} unit="ft" note="since the track began" /></div>
      </Panel>
    </div>
    <div className="mt-4 grid items-start gap-4 lg:grid-cols-[1fr_380px]">
      <Panel title="What the numbers show" aside="Press one to go there"><ol className="grid gap-x-8 sm:grid-cols-2">{moments(x).map((m) => <li key={m.label + m.t} className="border-b border-line"><button className="flex w-full items-start gap-3 py-2.5 text-left hover:bg-accent/10" onClick={() => to(m.t - 4)}><span className="w-[70px] shrink-0 pt-px text-[14px] tabular-nums text-ice">{clock(m.t, true)}</span><span><span className="block text-[15px]">{m.label}</span><span className="block text-[14px] text-mute">{m.body}</span></span></button></li>)}</ol>
        <p className="mt-3 text-[14px] text-dim">A code says that a crew asked for attention, or set a switch by mistake. The recording holds position, height and speed, not the reason, so this page gives none. A dashed amber line joins positions more than 90 seconds apart, where no receiver heard the aircraft. Heights on the map are drawn larger than life. {motion ? '' : 'Motion is off, so the camera moves in steps.'} <To to="/emergencies">All emergency codes</To></p></Panel>
      <section className="panel overflow-hidden"><AircraftPhoto reg={x.reg} hex={x.hex} type={x.type} /><p className="p-4 pt-2 text-[14px] text-mute">Read next: <To to="/articles/cabin-pressure-loss">When the Cabin Loses Pressure</To> and <To to="/articles/gliding-an-airliner">How an Airliner Glides</To>.</p></section>
    </div>
  </Page>
}
