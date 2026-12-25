import { airlineOf } from '@/data/fleet'
import type { Aircraft } from '@/services/traffic'

export const KINDS = [
  { id: 'passenger', label: 'Passenger airlines' }, { id: 'cargo', label: 'Cargo airlines' }, { id: 'military', label: 'Military' }, { id: 'helicopter', label: 'Helicopters' },
  { id: 'business', label: 'Business jets' }, { id: 'light', label: 'Light aircraft' }, { id: 'other', label: 'Gliders, balloons, drones' }, { id: 'unknown', label: 'Type not sent' },
] as const
export type Kind = (typeof KINDS)[number]['id']
export interface Filter {
  /** Empty means everything. */
  kinds: Kind[]
  /** Cargo operators by callsign prefix. Empty means all of them. */
  operators: string[]
  alt: [number, number]; speed: [number, number]
  phase: 'all' | 'arrival' | 'departure' | 'overflight'; ap: string; type: string; line: string
  alert: boolean; ground: boolean
}
export const ALT_TOP = 45000, SPEED_TOP = 700
export const CLEAR: Filter = { kinds: [], operators: [], alt: [0, ALT_TOP], speed: [0, SPEED_TOP], phase: 'all', ap: 'all', type: '', line: '', alert: false, ground: false }

/** An aircraft can be several things at once: a C-17 is both military and heavy, a police helicopter only a helicopter. */
export function kindsOf(a: Aircraft): Kind[] {
  const k: Kind[] = []
  if (a.mil) k.push('military')
  if (a.cargo) k.push('cargo')
  if (a.klass === 'helicopter') k.push('helicopter')
  if (k.length) return k
  return [a.klass === 'airliner' || a.klass === 'regional' ? 'passenger' : a.klass]
}
export function matcher(f: Filter, names?: Record<string, string> | null) {
  const kinds = new Set(f.kinds), ops = new Set(f.operators), type = f.type.trim().toUpperCase(), line = f.line.trim().toUpperCase()
  const codes = line && names ? new Set(Object.entries(names).filter(([k, v]) => k === line || (line.length > 2 && v.toUpperCase().includes(line))).map(([k]) => k)) : null
  return (a: Aircraft) => {
    if (f.alert && !a.alert) return false
    if (a.ground && !f.ground) return false
    if (kinds.size && !kindsOf(a).some((k) => kinds.has(k))) return false
    if (ops.size && kinds.has('cargo') && a.cargo && !ops.has(airlineOf(a.cs))) return false
    if (!a.ground && (a.alt < f.alt[0] || (f.alt[1] < ALT_TOP && a.alt > f.alt[1]))) return false
    if (a.gs < f.speed[0] || (f.speed[1] < SPEED_TOP && a.gs > f.speed[1])) return false
    if (f.phase !== 'all' && a.flow.kind !== f.phase) return false
    if (f.ap !== 'all' && a.flow.ap !== f.ap) return false
    if (type && !a.type.startsWith(type)) return false
    if (line && !(codes?.has(airlineOf(a.cs)) || a.cs.startsWith(line))) return false
    return true
  }
}
export const isActive = (f: Filter) => JSON.stringify({ ...f, ground: false }) !== JSON.stringify(CLEAR)
