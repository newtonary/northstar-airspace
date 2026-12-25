import { useEffect, useState } from 'react'
import { asset } from '@/lib/format'
import { unpack, type PackedFlight } from '@/lib/codec'
import type { Flight, Hold } from '@/lib/flight'

export interface ApproachRow {
  id: string; cs: string; reg: string; type: string; ap: string; rwy: string; t: number
  finalNm: number; dur: number; gs: number; vs: number; ang: number; alt: number; turn: number | null; bank: number
}
export interface DayIndex {
  date: string; day0: number; flights: number; hourly: number[]; approaches: ApproachRow[]
  winds: { h: number; alt: number; ws: number; wd: number; n: number }[]
}
export interface HoldRow extends Omit<Hold, 'i0' | 'i1'> { t0: number; t1: number; track: PackedFlight }

const cache = new Map<string, Promise<any>>()
export function getJson<T>(path: string): Promise<T> {
  if (!cache.has(path)) {
    const p = fetch(asset(path)).then((r) => { if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`); return r.json() })
    p.catch(() => cache.delete(path))
    cache.set(path, p)
  }
  return cache.get(path)!
}
export const dayIndex = (day: string) => getJson<DayIndex>(`archive/${day}/index.json`)
export const dayHolds = (day: string) => getJson<HoldRow[]>(`archive/${day}/holds.json`)
export async function approachTracks(day: string, ap: string, rwy: string): Promise<Record<string, Flight>> {
  const [ix, j] = await Promise.all([dayIndex(day), getJson<Record<string, PackedFlight>>(`archive/${day}/trk-${ap}-${rwy}.json`)])
  return Object.fromEntries(Object.entries(j).map(([k, f]) => [k, unpack(f, ix.day0)]))
}

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [s, set] = useState<{ data: T | null; error: string | null; loading: boolean }>({ data: null, error: null, loading: true })
  useEffect(() => {
    let on = true
    set((o) => ({ ...o, loading: true, error: null }))
    fn().then((data) => on && set({ data, error: null, loading: false }), (e) => on && set({ data: null, error: String(e.message ?? e), loading: false }))
    return () => { on = false }
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps
  return s
}
