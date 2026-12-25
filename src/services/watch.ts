import { useSyncExternalStore } from 'react'
import type { Aircraft } from './traffic'

/** Aircraft a person follows, by registration, flight or transponder address. Kept in this browser only. */
export interface Watched { key: string; type?: string; hex?: string; added: number; seen?: { t: number; cs: string; lat: number; lon: number; alt: number } }
const KEY = 'northstar.watch'
let list: Watched[] = (() => { try { const j = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(j) ? j.filter((w) => typeof w?.key === 'string') : [] } catch { return [] } })()
const subs = new Set<() => void>()
const put = (l: Watched[]) => { list = l; try { localStorage.setItem(KEY, JSON.stringify(l)) } catch { /* storage is off or full */ } subs.forEach((f) => f()) }
export const clean = (s: string) => s.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 10)
export const watchKey = (a: Pick<Aircraft, 'reg' | 'hex'>) => a.reg || a.hex.toUpperCase()
const bare = (s: string) => s.replace(/-/g, '')
export const matches = (w: Watched, a: Pick<Aircraft, 'reg' | 'hex' | 'cs'>) => { const k = bare(w.key); return bare(a.reg) === k || a.hex.toUpperCase() === k || a.cs === k }
export const toggleWatch = (key: string, more: Partial<Watched> = {}) => put(list.some((w) => w.key === key) ? list.filter((w) => w.key !== key) : [{ key, added: Date.now() / 1000, ...more }, ...list].slice(0, 60))
/** Note where each watched aircraft was last seen, at most once a minute. */
export function noteSeen(fleet: Aircraft[]) {
  if (!list.length) return
  let changed = false
  const next = list.map((w) => {
    const a = fleet.find((x) => matches(w, x))
    if (!a || a.from === 'archive' || a.from === 'day' || (w.seen && a.t - w.seen.t < 60)) return w
    changed = true
    return { ...w, hex: a.hex, type: a.type || w.type, seen: { t: a.t, cs: a.cs, lat: a.lat, lon: a.lon, alt: a.ground ? 0 : a.alt } }
  })
  if (changed) put(next)
}
export function useWatch() {
  const l = useSyncExternalStore((f) => (subs.add(f), () => { subs.delete(f) }), () => list)
  return { list: l, has: (a: Pick<Aircraft, 'reg' | 'hex' | 'cs'>) => l.some((w) => matches(w, a)), toggle: toggleWatch }
}
export const watching = () => list
