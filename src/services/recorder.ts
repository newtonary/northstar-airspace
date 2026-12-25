import type { Flight, Pt } from '@/lib/flight'
import type { Aircraft } from './traffic'

/**
 * Keeps live trajectories below 15,000 ft in this browser (IndexedDB) for three days, so that the approach
 * and holding pages can analyse traffic that was actually observed here. Nothing is uploaded.
 */
const DB = 'northstar', STORE = 'flights', KEEP_S = 3 * 86400
let db: Promise<IDBDatabase> | null = null

function open() {
  db ??= new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' }).createIndex('end', 'end')
    r.onsuccess = () => ok(r.result)
    r.onerror = () => no(r.error)
  })
  return db
}

interface Rec extends Flight { id: string; end: number }
const active = new Map<string, Rec>()
let lastSave = 0

export function record(list: Aircraft[]) {
  if (typeof indexedDB === 'undefined') return
  for (const a of list) {
    if (a.alt > 15000 && !active.has(a.hex)) continue
    const p = a.trail.at(-1)
    if (!p) continue
    let r = active.get(a.hex)
    if (!r || p.t - r.end > 600) { r = { id: `${a.hex}-${Math.round(p.t)}`, hex: a.hex, cs: a.cs, reg: a.reg, type: a.type, pts: [], end: 0 }; active.set(a.hex, r) }
    if (p.t > r.end) { r.pts.push({ ...p } as Pt); r.end = p.t; r.cs ||= a.cs }
  }
  if (Date.now() - lastSave > 30000) { lastSave = Date.now(); void save() }
}

async function save() {
  try {
    const d = await open()
    const tx = d.transaction(STORE, 'readwrite')
    const st = tx.objectStore(STORE)
    const now = Date.now() / 1000
    for (const [k, r] of active) {
      if (r.pts.length > 4) st.put(r)
      if (now - r.end > 700) active.delete(k)
    }
    st.index('end').openCursor(IDBKeyRange.upperBound(now - KEEP_S)).onsuccess = (e) => {
      const c = (e.target as IDBRequest<IDBCursorWithValue | null>).result
      if (c) { c.delete(); c.continue() }
    }
  } catch { /* storage disabled or full: recording is optional */ }
}

export async function recordedFlights(): Promise<Flight[]> {
  try {
    const d = await open()
    return await new Promise((ok, no) => {
      const r = d.transaction(STORE).objectStore(STORE).getAll()
      r.onsuccess = () => ok(r.result as Flight[])
      r.onerror = () => no(r.error)
    })
  } catch { return [] }
}
export async function clearRecorded() {
  active.clear()
  const d = await open()
  d.transaction(STORE, 'readwrite').objectStore(STORE).clear()
}
