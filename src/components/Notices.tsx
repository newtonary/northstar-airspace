import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Siren, Star, X } from 'lucide-react'
import { getTraffic, useTraffic, type Aircraft } from '@/services/traffic'
import { matches, noteSeen, watching } from '@/services/watch'
import { SQUAWKS } from '@/data/fleet'
import { setSettings, useSettings } from '@/lib/settings'
import { int } from '@/lib/format'

interface Note { id: string; kind: 'emergency' | 'watched'; hex: string; title: string; body: string; at: number }
/** Small notices, on any page, when a new emergency code or a watched aircraft shows up on the live feed. */
export function Notices() {
  const t = useTraffic(), s = useSettings(), [list, setList] = useState<Note[]>([]), known = useRef<Set<string> | null>(null), since = useRef(new Map<string, number>())
  useEffect(() => {
    if (t.mode !== 'live' || t.status !== 'ok' || t.copyOf || !t.fleet.length) return
    noteSeen(t.fleet)
    const name = (a: Aircraft) => a.cs || a.reg || a.hex.toUpperCase(), found: Note[] = [], w = watching(), now = Date.now()
    for (const a of t.fleet) {
      if (a.alert && !a.ground && a.squawk) {
        // Codes are often dialled in passing, so wait for one to last 20 seconds before saying anything.
        const k = `e-${a.hex}-${a.squawk}`; if (!since.current.has(k)) since.current.set(k, now)
        if (now - since.current.get(k)! >= 20_000) found.push({ id: k, kind: 'emergency', hex: a.hex, title: `${name(a)} is sending ${a.squawk}`, body: `${SQUAWKS[a.squawk]?.name ?? 'Emergency status'}, ${int(a.alt)} ft. Not confirmed.`, at: now })
      }
      if (w.length && w.some((x) => matches(x, a))) found.push({ id: `w-${a.hex}`, kind: 'watched', hex: a.hex, title: `${name(a)} is on the map`, body: `From your watchlist, ${a.ground ? 'on the ground' : `${int(a.alt)} ft`}.`, at: now })
    }
    // Whatever was already going on when the page opened is on the Emergencies page, not news.
    if (!known.current) { if (t.world.status === 'connecting') return; known.current = new Set(found.filter((n) => n.kind === 'emergency').map((n) => n.id)); for (const a of t.fleet) if (a.alert) known.current.add(`e-${a.hex}-${a.squawk}`) }
    const fresh = found.filter((n) => !known.current!.has(n.id) && (n.kind === 'watched' || s.alerts))
    for (const n of found) known.current.add(n.id)
    if (fresh.length) setList((l) => [...fresh, ...l].slice(0, 3))
  }, [t.fleet]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!list.length) return; const i = setInterval(() => setList((l) => { const k = l.filter((n) => Date.now() - n.at < 25_000); return k.length === l.length ? l : k }), 2000); return () => clearInterval(i) }, [list.length])
  if (!list.length) return null
  return <div data-noprint className="pointer-events-none fixed inset-x-3 bottom-[88px] z-50 flex flex-col items-start gap-2 lg:left-[280px] lg:right-auto" role="status">{list.map((n) => {
    const I = n.kind === 'emergency' ? Siren : Star
    return <div key={n.id} className={'panel enter pointer-events-auto flex w-full max-w-[370px] items-start gap-3 !bg-[#0b1a30]/97 p-3 ' + (n.kind === 'emergency' ? '!border-[#ff6b66]/50' : '')}><I size={20} className={'mt-0.5 shrink-0 ' + (n.kind === 'emergency' ? 'text-bad' : 'text-est')} />
      <div className="min-w-0 flex-1 text-[14px]"><div className="font-medium">{n.title}</div><div className="text-mute">{n.body}</div><div className="mt-1 flex gap-4"><Link className="link" to={`/?sel=${n.hex}`} onClick={() => setList((l) => l.filter((x) => x.id !== n.id))}>{getTraffic().fleet.some((a) => a.hex === n.hex) ? 'Show it' : 'Open the map'}</Link>{n.kind === 'emergency' && <button className="text-dim hover:text-ink" onClick={() => { setSettings({ alerts: false }); setList((l) => l.filter((x) => x.kind !== 'emergency')) }}>Turn these off</button>}</div></div>
      <button aria-label="Dismiss" className="text-dim hover:text-ink" onClick={() => setList((l) => l.filter((x) => x.id !== n.id))}><X size={16} /></button></div> })}</div>
}
