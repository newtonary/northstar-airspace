import { AIRPORTS, LANDMARKS as GTHA } from './airports'

/** The world hubs and their landmarks live in their own files. They are optional here so that the map stands on its own. */
export interface Hub { icao: string; iata: string; short: string; city: string; lat: number; lon: number; rank: number }
export interface Landmark { name: string; lat: number; lon: number; ap: string; kind: string; minor?: boolean }
const files = import.meta.glob(['./hubs.ts', './landmarks.ts'], { eager: true }) as Record<string, any>
export const HUBS: Hub[] = files['./hubs.ts']?.HUBS ?? []
export const hubPath = (h: Hub): string => files['./hubs.ts']?.hubPath?.(h) ?? `/airports/world/${h.iata.toLowerCase()}`
export const LANDMARKS: Landmark[] = [...GTHA.map((l) => ({ ...l, ap: 'YYZ', kind: l.name === 'CN Tower' ? 'cntower' : 'district' })), ...((files['./landmarks.ts']?.WORLD_LANDMARKS ?? []) as Landmark[]).filter((l) => l.ap !== 'YYZ')]
export const AIRPORT_LINK: Record<string, string> = Object.fromEntries([...HUBS.map((h) => [h.icao, hubPath(h)]), ...AIRPORTS.map((a) => [a.icao, `/airports/${a.icao.toLowerCase()}`])])
