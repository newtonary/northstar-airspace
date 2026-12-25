import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CloudSnow, ExternalLink, Plane, Siren, Trophy } from 'lucide-react'
import { useWire, type Event, type Post } from '@/services/wire'
import { ago } from '@/lib/format'
import { useNow } from '@/services/weather'
import { useTraffic } from '@/services/traffic'

const ICON = { alert: Siren, weather: CloudSnow, fleet: Plane, record: Trophy }, TONE = { alert: 'text-bad', weather: 'text-est', fleet: 'text-ice', record: 'text-good' }
function EventRow({ e, pick }: { e: Event; pick: (hex: string) => void }) {
  const nav = useNavigate(), Icon = ICON[e.tone]
  return <button className="flex w-full gap-2.5 border-b border-line py-2.5 text-left last:border-0 hover:bg-accent/10" onClick={() => (e.hex ? pick(e.hex) : e.to && nav(e.to))}>
    <Icon size={16} className={'mt-0.5 shrink-0 ' + TONE[e.tone]} /><span><span className="block text-[14px] leading-snug">{e.title}</span><span className="mt-0.5 block text-[13px] leading-snug text-mute">{e.body}</span></span></button>
}
function PostRow({ p, now }: { p: Post; now: number }) {
  return <article className="border-b border-line py-3 last:border-0">
    <header className="flex items-center gap-2 text-[13px]">{p.avatar && <img src={p.avatar} alt="" width={22} height={22} loading="lazy" className="h-[22px] w-[22px] rounded-full" />}<b className="truncate font-medium">{p.name}</b><span className="ml-auto shrink-0 text-dim">{ago(now - p.t)}</span></header>
    <p className="mt-1.5 whitespace-pre-line break-words text-[14px] leading-snug text-[#d5e2f3]">{p.text}</p>
    {p.image && <a href={p.url} target="_blank" rel="noreferrer"><img src={p.image.src} alt={p.image.alt} loading="lazy" className="mt-2 max-h-[190px] w-full rounded-lg border border-line object-cover" /></a>}
    <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px]"><a className="link inline-flex items-center gap-1" href={p.url} target="_blank" rel="noreferrer">Open on Bluesky<ExternalLink size={12} /></a>{p.link && <a className="link max-w-full truncate" href={p.link.url} target="_blank" rel="noreferrer">{p.link.title}</a>}</div>
  </article>
}
/** The site's own feed: what stands out in the traffic now, then public posts from aviation accounts. */
export function Wire({ pick }: { pick: (hex: string) => void }) {
  const [show, setShow] = useState<'all' | 'events' | 'posts'>('all'), { events, posts } = useWire(show), now = useNow(), t = useTraffic()
  return <div>
    <div className="mb-1 flex gap-1.5" role="group" aria-label="What to show">{([['all', 'All'], ['events', 'On the map'], ['posts', 'News']] as const).map(([k, l]) => <button key={k} className="btn !min-h-[28px] !px-2.5 !py-0.5 text-[13px]" aria-pressed={show === k} onClick={() => setShow(k)}>{l}</button>)}</div>
    {t.mode === 'recorded' && show !== 'posts' && <p className="py-1 text-[13px] text-est">Traffic items describe the recorded day.</p>}
    {events.map((e) => <EventRow key={e.id} e={e} pick={pick} />)}
    {show !== 'events' && posts.length > 0 && <h3 className="mt-3 text-[16px]">From aviation accounts</h3>}
    {posts.map((p) => <PostRow key={p.id} p={p} now={now} />)}
    {!events.length && !posts.length && <p className="py-3 text-[14px] text-mute">Waiting for traffic and posts.</p>}
    {show !== 'events' && posts.length > 0 && <p className="py-2 text-[13px] text-dim">Posts are read from Bluesky’s public API and belong to their authors. Northstar is not connected to them.</p>}
  </div>
}
