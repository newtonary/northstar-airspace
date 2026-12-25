import { useEffect, useMemo, useState } from 'react'
import { drilled, firstOf, fetchJson, report, type SourceId } from './health'
import { useOfficial } from './official'
import { getTraffic, isHome, useTraffic, type Aircraft } from './traffic'
import { CARGO, SQUAWKS, airlineOf, TYPE_NAME } from '@/data/fleet'
import { SIZE } from '@/lib/planform'
import { int } from '@/lib/format'

/** Public accounts shown in the wire, read through Bluesky's open API. */
export const ACCOUNTS = [
  { handle: 'flightradar24.com', name: 'Flightradar24' }, { handle: 'avherald.com', name: 'The Aviation Herald' }, { handle: 'theaviationist.com', name: 'The Aviationist' }, { handle: 'aviationsafety.bsky.social', name: 'Aviation Safety Network' },
] as const
export interface Post { kind: 'post'; id: string; t: number; name: string; handle: string; avatar?: string; text: string; url: string; link?: { url: string; title: string }; image?: { src: string; alt: string } }
export interface Event { kind: 'event'; id: string; t: number; tone: 'alert' | 'weather' | 'fleet' | 'record'; title: string; body: string; hex?: string; to?: string }
export type Item = Post | Event

export function parsePosts(j: any): Post[] {
  return (j.feed ?? []).flatMap((f: any): Post[] => {
    const p = f.post, r = p?.record
    // Reposts and replies would show someone else's words under this account's name.
    if (!p || f.reason || r?.reply || !String(r?.text ?? '').trim()) return []
    const e = p.embed ?? {}, im = e.images?.[0] ?? e.media?.images?.[0], x = e.external ?? e.media?.external
    return [{ kind: 'post', id: p.uri, t: Date.parse(r.createdAt) / 1000, name: p.author.displayName || p.author.handle, handle: p.author.handle, avatar: safe(p.author.avatar), text: String(r.text), url: `https://bsky.app/profile/${p.author.handle}/post/${String(p.uri).split('/').pop()}`,
      ...(x && safe(x.uri) && { link: { url: x.uri, title: x.title || x.uri } }), ...(im && safe(im.thumb) && { image: { src: im.thumb, alt: im.alt || 'Picture attached to the post' } }) }]
  })
}
const safe = (u: unknown) => (typeof u === 'string' && u.startsWith('https://') ? u : undefined)

const HOSTS: [SourceId, string][] = [['bluesky', 'public.api.bsky.app'], ['bluesky-2', 'api.bsky.app']]
let posts: Post[] = [], asked = 0
async function load() {
  const got = await Promise.allSettled(ACCOUNTS.map((a) => firstOf(HOSTS.map(([id, host]) => ({ id, get: () => fetchJson(id, `https://${host}/xrpc/app.bsky.feed.getAuthorFeed?actor=${a.handle}&limit=12&filter=posts_no_replies`, { retry: false }) }))).then(parsePosts)))
  const all = got.flatMap((g) => (g.status === 'fulfilled' ? g.value : []))
  if (all.length) posts = [...new Map(all.map((p) => [p.id, p])).values()].sort((a, b) => b.t - a.t).slice(0, 40)
  if (all.length) try { localStorage.setItem('northstar.posts', JSON.stringify(posts.slice(0, 20))) } catch { /* full */ }
  else if (!posts.length && !drilled('posts-saved')) try { posts = JSON.parse(localStorage.getItem('northstar.posts') ?? '[]'); report('posts-saved', posts.length > 0, 0, 'nothing saved yet') } catch { /* damaged copy */ }
}
export function usePosts() {
  const [p, set] = useState(posts)
  useEffect(() => {
    let on = true
    const go = () => { if (document.hidden || Date.now() - asked < 240_000) return; asked = Date.now(); load().then(() => on && set(posts), () => {}) }
    go(); const i = setInterval(go, 60_000)
    return () => { on = false; clearInterval(i) }
  }, [])
  return p
}

const label = (a: Aircraft) => a.cs || a.reg || a.hex.toUpperCase()
const type = (a: Aircraft) => TYPE_NAME[a.type] ?? a.desc ?? a.type ?? 'unknown type'
/** Things worth noticing in the traffic right now. Every line comes from a position report on this page. */
export function notice(fleet: Aircraft[], t: number): Event[] {
  const out: Event[] = [], air = fleet.filter((a) => !a.ground && a.alt > 500)
  for (const a of fleet) if (a.alert) { const s = SQUAWKS[a.squawk ?? '']; out.push({ kind: 'event', id: 'sq-' + a.hex, t: a.t, tone: 'alert', title: `${label(a)} is sending ${a.squawk ?? 'an emergency status'}${s ? `, ${s.name.toLowerCase()}` : ''}`, body: `${type(a)} at ${int(a.alt)} ft. A code can be set by mistake, so this alone does not confirm an emergency.`, hex: a.hex }) }
  const top = (f: (a: Aircraft) => number, from = air) => from.reduce<Aircraft | null>((m, a) => (!m || f(a) > f(m) ? a : m), null)
  if (air.length > 400) {
    const jets = air.filter((a) => a.klass === 'airliner' && a.gs < 760 && a.alt > 20000), fast = top((a) => a.gs, jets)
    if (fast) out.push({ kind: 'event', id: 'fast', t: fast.t, tone: 'record', title: `Fastest airliner: ${label(fast)}, ${int(fast.gs)} kt over the ground`, body: `${type(fast)}. Anything much above 520 kt is riding a tailwind, not flying faster through the air.`, hex: fast.hex })
    const high = top((a) => a.alt, air.filter((a) => a.klass !== 'other' && a.klass !== 'unknown' && !a.mil && a.alt < 52000))
    if (high) out.push({ kind: 'event', id: 'high', t: high.t, tone: 'record', title: `Highest: ${label(high)} at ${int(high.alt)} ft`, body: `${type(high)}. Few civil aircraft are certified above 45,000 ft.`, hex: high.hex })
    const cargo = air.filter((a) => a.cargo), by = new Map<string, number>()
    for (const a of cargo) by.set(airlineOf(a.cs), (by.get(airlineOf(a.cs)) ?? 0) + 1)
    const lead = [...by].sort((a, b) => b[1] - a[1]).filter(([k]) => CARGO[k]).slice(0, 3)
    if (cargo.length > 20) out.push({ kind: 'event', id: 'cargo', t, tone: 'fleet', title: `${int(cargo.length)} freighters in the air`, body: `Most from ${lead.map(([k, n]) => `${CARGO[k]} (${n})`).join(', ')}.`, to: '/?show=cargo&at=30,-40,1.9' })
    const mil = air.filter((a) => a.mil)
    if (mil.length > 5) out.push({ kind: 'event', id: 'mil', t, tone: 'fleet', title: `${int(mil.length)} military aircraft can be seen`, body: 'Only those that choose to transmit. Many do not.', to: '/?show=military&at=40,-60,1.9' })
  }
  const giant = top((a) => SIZE[a.shape], air.filter((a) => isHome(a.lat, a.lon) && SIZE[a.shape] > 58))
  if (giant) out.push({ kind: 'event', id: 'giant-' + giant.hex, t: giant.t, tone: 'fleet', title: `Largest over the GTHA: ${label(giant)}`, body: `${type(giant)}, ${int(giant.alt)} ft.`, hex: giant.hex })
  for (const a of air.filter((a) => a.mil && isHome(a.lat, a.lon)).slice(0, 3)) out.push({ kind: 'event', id: 'mh-' + a.hex, t: a.t, tone: 'fleet', title: `Military aircraft near the GTHA: ${label(a)}`, body: `${type(a)}, ${int(a.alt)} ft.`, hex: a.hex })
  return out
}
export function useWire(show: 'all' | 'events' | 'posts') {
  const t = useTraffic(), off = useOfficial(), p = usePosts()
  // Recomputing for every position report would make the list jump, so it settles every ten seconds.
  const beat = Math.floor(Date.now() / 10000)
  const events = useMemo(() => notice(getTraffic().fleet, getTraffic().t), [beat, t.mode, t.status, t.world.status]) // eslint-disable-line react-hooks/exhaustive-deps
  const wx: Event[] = t.mode === 'live' ? (off.alerts ?? []).slice(0, 3).map((a) => ({ kind: 'event', id: 'wx-' + a.name, t: a.issued, tone: 'weather', title: a.name, body: `${a.areas.slice(0, 3).join(', ')}. Environment and Climate Change Canada.`, to: '/weather' })) : []
  const order = { alert: 0, weather: 1, fleet: 2, record: 3 }
  return { events: show === 'posts' ? [] : [...events, ...wx].sort((a, b) => order[a.tone] - order[b.tone]), posts: show === 'events' ? [] : p }
}
