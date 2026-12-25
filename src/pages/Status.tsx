import { useMemo } from 'react'
import { FlaskConical, RefreshCw } from 'lucide-react'
import { Page, Panel, To } from '@/components/ui'
import { setDrill, SOURCES, useDrill, useHealth, wakeAll, type Health, type SourceId } from '@/services/health'
import { reconnect, useTraffic } from '@/services/traffic'
import { loadAero, reloadWeather, useAero, useNow, useWeather } from '@/services/weather'
import { latest, reloadOfficial, useOfficial } from '@/services/official'
import { loadHazards, useHazards } from '@/services/hazards'
import { getSettings } from '@/lib/settings'
import { ago } from '@/lib/format'

/** Layers that are part of the site or of this browser, which cannot be switched off from here. */
const FIXED = new Set<SourceId>(['tiles-saved', 'gta-map', 'land', 'plain', 'type-photo', 'drawing', 'events'])
const GROUPS = [...new Set(SOURCES.map((s) => s.group))]
export type Standing = 'up' | 'ready' | 'down' | 'off'
/** Whether a layer could answer now: seen working, not yet needed, failing, or switched off by a person. */
export const standing = (id: SourceId, h: Partial<Record<SourceId, Health>>, off: ReadonlySet<SourceId>, relay = true): Standing =>
  off.has(id) || (!relay && id.startsWith('relay')) ? 'off' : !h[id] ? 'ready' : h[id]!.streak ? 'down' : 'up'
/** Layers standing for one feed, and how many separate networks they come through. */
export function safety(group: string, h: Partial<Record<SourceId, Health>>, off: ReadonlySet<SourceId>, relay = true) {
  const all = SOURCES.filter((s) => s.group === group), ok = all.filter((s) => ['up', 'ready'].includes(standing(s.id, h, off, relay)))
  return { of: all.length, factor: ok.length, paths: new Set(ok.map((s) => s.via)).size }
}
const LOOK: Record<Standing, [string, string]> = { up: ['#4fd39a', 'Working'], ready: ['#7fb2e0', 'Ready, not needed yet'], down: ['#f2b266', 'Failing'], off: ['#5a6f8f', 'Switched off'] }

export default function Status() {
  const h = useHealth(), off = useDrill(), now = useNow(5000), t = useTraffic(), wx = useWeather(), aero = useAero(), obs = useOfficial(), hz = useHazards()
  const relay = !!(getSettings().relay || import.meta.env.VITE_RELAY_URL), ob = latest(obs, 'CYYZ')
  const using: Record<string, string> = {
    'Live aircraft': t.mode === 'live' && t.status === 'ok' ? (t.copyOf ? `Saved copy, ${ago(now - t.copyOf)}` : `Live from ${t.provider}, ${ago(now - t.updated)}`) : t.mode === 'recorded' ? `Playing the recording of ${t.day}` : t.message,
    Forecast: wx.updated ? `${wx.source}, ${ago(now - wx.updated)}` : wx.loading ? 'Loading' : 'No forecast available',
    'Airport observations': ob ? `Pearson read ${ago(now - ob.t)}${aero.updated ? `, METAR from ${aero.source}` : ''}` : obs.error ? 'No reading available' : 'Loading',
    'Public warnings': obs.alerts ? `${obs.alerts.length || 'No'} alert${obs.alerts.length === 1 ? '' : 's'} in force` : 'Loading',
    'Hazards aloft': hz.list ? `${hz.list.length} areas worldwide, ${ago(now - hz.updated)}` : hz.error ?? 'Loading',
    'Aircraft photos': 'Asked for when you select an aircraft', 'Usual routes': 'Asked for when you select an aircraft',
  }
  const all = useMemo(() => GROUPS.map((g) => ({ g, ...safety(g, h, off, relay) })), [h, off, relay]), main = all.filter((x) => x.of >= 5), low = main.reduce((a, b) => (b.factor < a.factor ? b : a))
  const flip = (id: SourceId) => { const n = new Set(off); if (n.has(id)) n.delete(id); else n.add(id); setDrill(n) }
  /** Take out the first working layer of one feed. */
  const strike = (g: string) => { const s = SOURCES.find((x) => x.group === g && !FIXED.has(x.id) && standing(x.id, h, off, relay) !== 'off'); if (s) flip(s.id) }
  return (
    <Page title="Data Health" deck="Every outside source can fail. This page shows how many could fail before you would notice, and lets you break them to check."
      actions={<button className="btn" onClick={() => { wakeAll(); reconnect(); reloadWeather(); loadAero(); reloadOfficial(); loadHazards() }}><RefreshCw size={15} />Check all now</button>}>
      <section className="panel mb-4 grid gap-6 p-6 md:grid-cols-[minmax(200px,auto)_1fr] md:items-center">
        <div><div className="font-serif text-[86px] leading-[0.85]">{low.factor}</div><div className="mt-3 text-[15px] text-mute">Lowest factor of safety among the eight main feeds<span className="block text-dim">{low.g}</span></div></div>
        <div>
          <p className="max-w-[62ch] text-[16px]">In a structure, the factor of safety is the load it can carry divided by the load it must carry. Here the load is one: a single working source is enough. The factor is the number of layers standing, and the design target is five.</p>
          <p className="mt-3 max-w-[62ch] text-[15px] text-mute">Layers that share a network can fail together, so each feed also shows how many separate networks stand behind it. That second number is the more honest one. <To to="/articles/factor-of-safety">Why redundancy is not simple counting</To></p>
          <div className="mt-4 flex flex-wrap items-center gap-2"><FlaskConical size={17} className="text-ice" /><span className="mr-1 text-[15px]">Failure drill</span>
            <button className="btn text-[14px]" onClick={() => strike('Live aircraft')}>Break the aircraft feed</button><button className="btn text-[14px]" onClick={() => strike('Forecast')}>Break the forecast</button>
            <button className="btn text-[14px]" onClick={() => setDrill(SOURCES.filter((s) => s.via === 'Cloudflare').map((s) => s.id))}>Lose Cloudflare</button><button className="btn text-[14px]" onClick={() => setDrill(SOURCES.filter((s) => s.via === 'GitHub').map((s) => s.id))}>Lose GitHub</button>
            {off.size > 0 && <button className="btn text-[14px]" data-on onClick={() => setDrill([])}>End the drill</button>}</div>
          {off.size > 0 && <p className="mt-3 text-[14px] text-est">Drill running: {off.size} source{off.size > 1 ? 's are' : ' is'} switched off in this tab only. Open the map or the weather to see what took over. It ends when you close or reload the page.</p>}
        </div>
      </section>
      <div className="grid gap-4 xl:grid-cols-2">{all.map(({ g, of, factor, paths }) => (
        <Panel key={g} title={<span className="flex items-center gap-3">{g}<span className="flex gap-1" role="img" aria-label={`${factor} of ${of} layers standing`}>{SOURCES.filter((s) => s.group === g).map((s) => <i key={s.id} className="h-3 w-3 rounded-[3px] transition-colors" style={{ background: LOOK[standing(s.id, h, off, relay)][0] }} />)}</span></span>}
          aside={of > 1 && <span title="Layers standing, and the separate networks they come through"><b className="font-serif text-[20px] font-medium text-ink">{factor}</b> standing, {paths} network{paths === 1 ? '' : 's'}</span>}>
          {using[g] && <p className="-mt-2 mb-2 text-[14px] text-mute">Now: {using[g]}</p>}
          <ol>{SOURCES.filter((s) => s.group === g).map((s, i) => {
            const x = h[s.id], st = standing(s.id, h, off, relay), ms = x?.ms.length ? [...x.ms].sort((a, b) => a - b)[x.ms.length >> 1] : 0
            const says = st === 'down' ? (x!.until > now * 1000 ? `Resting: ${x!.note}` : `Failing: ${x!.note}`) : st === 'up' ? `Working, ${ago(now - x!.lastOk)}${ms ? `, ${ms} ms` : ''}` : FIXED.has(s.id) ? 'Always there' : s.id.startsWith('relay') && !relay ? 'Not set up' : LOOK[st][1]
            return <li key={s.id} className="flex items-start gap-3 border-b border-line py-2 last:border-0"><span className="mt-[3px] w-4 shrink-0 text-right text-[13px] text-dim">{i + 1}</span><i className="mt-[7px] h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: LOOK[st][0] }} />
              <span className="min-w-0 flex-1 text-[15px] leading-snug">{s.name}<span className="block text-[13px] text-dim">{says}. {s.via}, {/^\d/.test(s.every) ? `every ${s.every}` : s.every}</span></span>
              {!FIXED.has(s.id) && (relay || !s.id.startsWith('relay')) && <button role="switch" aria-checked={!off.has(s.id)} aria-label={`${s.name}: ${off.has(s.id) ? 'switched off' : 'on'}`} onClick={() => flip(s.id)} className={'relative mt-0.5 h-[20px] w-[36px] shrink-0 rounded-full transition-colors ' + (off.has(s.id) ? 'bg-[#22395a]' : 'bg-accent/70')}><span className={'absolute top-[2px] h-4 w-4 rounded-full bg-white transition-[left] ' + (off.has(s.id) ? 'left-[2px]' : 'left-[18px]')} /></button>}</li>
          })}</ol>
        </Panel>))}</div>
      <div className="mt-8 grid gap-8 text-[15px] text-mute md:grid-cols-3">
        <div><h2 className="mb-2 text-[20px] text-ink">When a source fails</h2><p>A dropped connection is retried once. After three failures in a row the source rests, first for 30 seconds and then for longer, and the next layer takes over. A sleeping source is woken when it is due.</p></div>
        <div><h2 className="mb-2 text-[20px] text-ink">What the layers share</h2><p>Live aircraft all begin with adsb.lol’s volunteers. If their network went down, the live layers would fail together and the site would fall back to recorded days, clearly labelled. Counting layers cannot hide that.</p></div>
        <div><h2 className="mb-2 text-[20px] text-ink">What is never hidden</h2><p>Old data keeps its real time and turns amber. Saved copies say how old they are. Recorded traffic is always labelled. {!relay && <To to="/about#settings">Connect live aircraft</To>}</p></div>
      </div>
    </Page>
  )
}
