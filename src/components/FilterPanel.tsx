import { useMemo, useState } from 'react'
import { X } from 'lucide-react'
import { ALT_TOP, CLEAR, KINDS, SPEED_TOP, type Filter } from '@/lib/filter'
import { CARGO, airlineOf } from '@/data/fleet'
import type { Aircraft } from '@/services/traffic'
import { int } from '@/lib/format'

/** Two handles on one track. */
export function Range({ label, value, set, max, step, unit }: { label: string; value: [number, number]; set: (v: [number, number]) => void; max: number; step: number; unit: string }) {
  const [a, b] = value
  return <div role="group" aria-label={label}>
    <div className="flex justify-between"><span className="lab">{label}</span><span className="text-[13px]">{a === 0 && b === max ? 'Any' : `${int(a)} to ${b === max ? `${int(max)}+` : int(b)} ${unit}`}</span></div>
    <div className="twin relative mt-1 h-7">
      <div className="absolute left-0 right-0 top-3 h-1 rounded-full bg-[#22395a]"><i className="absolute h-1 rounded-full bg-accent" style={{ left: `${(a / max) * 100}%`, right: `${100 - (b / max) * 100}%` }} /></div>
      <input type="range" aria-label={`${label}, lowest`} min={0} max={max} step={step} value={a} onChange={(e) => set([Math.min(+e.target.value, b - step), b])} />
      <input type="range" aria-label={`${label}, highest`} min={0} max={max} step={step} value={b} onChange={(e) => set([a, Math.max(+e.target.value, a + step)])} />
    </div>
  </div>
}

export function FilterPanel({ f, set, fleet, shown, close }: { f: Filter; set: (f: Filter) => void; fleet: Aircraft[]; shown: number; close: () => void }) {
  const [find, setFind] = useState('')
  const ops = useMemo(() => { const m = new Map<string, number>(); for (const a of fleet) if (a.cargo) { const k = airlineOf(a.cs); m.set(k, (m.get(k) ?? 0) + 1) } return m }, [fleet])
  const flip = <T,>(l: T[], x: T) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x])
  const list = Object.entries(CARGO).filter(([k, n]) => !find || (n + k).toLowerCase().includes(find.toLowerCase())).sort((a, b) => (ops.get(b[0]) ?? 0) - (ops.get(a[0]) ?? 0) || a[1].localeCompare(b[1]))
  return <div className="panel enter w-[300px] max-w-full overflow-y-auto !bg-[#0b1a30]/95 p-3.5 text-[14px]" style={{ maxHeight: 'min(620px, calc(100dvh - 210px))' }}>
    <div className="flex items-center justify-between"><h2 className="text-[19px]">Filter aircraft</h2><button className="btn !min-h-0 !border-0 !bg-transparent !p-1" aria-label="Close filters" onClick={close}><X size={17} /></button></div>
    <p className="text-[13px] text-mute" aria-live="polite">{int(shown)} of {int(fleet.length)} shown</p>
    <div className="mt-2.5 grid gap-0.5">{KINDS.map((k) => <label key={k.id} className="flex cursor-pointer items-center gap-2.5 py-0.5"><input type="checkbox" className="h-4 w-4 accent-[#4aa8f0]" checked={f.kinds.includes(k.id)} onChange={() => set({ ...f, kinds: flip(f.kinds, k.id) })} />{k.label}</label>)}</div>
    {f.kinds.includes('cargo') && <div className="mt-2.5 rounded-lg border border-line p-2.5">
      <div className="flex items-center justify-between"><span className="lab">Cargo airlines</span>{!!f.operators.length && <button className="link text-[13px]" onClick={() => set({ ...f, operators: [] })}>All</button>}</div>
      <input className="field mt-1 w-full !min-h-[32px] text-[13px]" placeholder="Polar, Kalitta, Cargolux…" aria-label="Find a cargo airline" value={find} onChange={(e) => setFind(e.target.value)} />
      <div className="mt-1.5 max-h-[150px] overflow-y-auto">{list.map(([k, n]) => <label key={k} className="flex cursor-pointer items-center gap-2 py-0.5 text-[13px]"><input type="checkbox" className="h-3.5 w-3.5 accent-[#4aa8f0]" checked={f.operators.includes(k)} onChange={() => set({ ...f, operators: flip(f.operators, k) })} /><span className="flex-1 truncate">{n}</span><span className="text-dim">{ops.get(k) ?? 0}</span></label>)}</div>
    </div>}
    <div className="mt-3 grid gap-3">
      <Range label="Altitude" value={f.alt} set={(alt) => set({ ...f, alt })} max={ALT_TOP} step={1000} unit="ft" />
      <Range label="Ground speed" value={f.speed} set={(speed) => set({ ...f, speed })} max={SPEED_TOP} step={20} unit="kt" />
      <label className="grid gap-1"><span className="lab">Airline name or code</span><input className="field" placeholder="Air Canada, or ACA" value={f.line} onChange={(e) => set({ ...f, line: e.target.value })} /></label>
      <label className="grid gap-1"><span className="lab">Type code</span><input className="field" placeholder="B77W, A388, C172" value={f.type} onChange={(e) => set({ ...f, type: e.target.value })} /></label>
      <label className="grid gap-1"><span className="lab">Phase (inferred)</span><select className="field" value={f.phase} onChange={(e) => set({ ...f, phase: e.target.value as Filter['phase'] })}><option value="all">Any</option><option value="departure">Climbing or departing</option><option value="arrival">Descending or arriving</option><option value="overflight">Level</option></select></label>
      <label className="grid gap-1"><span className="lab">GTHA airport (inferred)</span><select className="field" value={f.ap} onChange={(e) => set({ ...f, ap: e.target.value })}><option value="all">Any</option><option value="CYYZ">Pearson</option><option value="CYTZ">Billy Bishop</option><option value="CYHM">Hamilton</option></select></label>
      <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-[#4aa8f0]" checked={f.alert} onChange={(e) => set({ ...f, alert: e.target.checked })} />Emergency codes only</label>
      <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-[#4aa8f0]" checked={f.ground} onChange={(e) => set({ ...f, ground: e.target.checked })} />Show aircraft on the ground</label>
      <button className="btn justify-center" onClick={() => set(CLEAR)}>Clear filters</button>
      <p className="text-[13px] text-dim">Military covers only aircraft that transmit. Cargo means airlines that fly only freight, plus freighter types at passenger airlines.</p>
    </div>
  </div>
}
