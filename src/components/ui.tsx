import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Plane } from 'lucide-react'
import photos from '@/data/photos.json'
import remote from '../../scripts/photos.list.json'
import { asset } from '@/lib/format'

/** Marks where a number comes from. Reported values come from the aircraft or station; estimates are computed here. */
export const Reported = ({ children = 'Reported' }: { children?: ReactNode }) => <span className="inline-flex items-center gap-1.5 text-[13px] text-ice"><i className="h-2 w-2 rotate-45 bg-ice" />{children}</span>
export const Estimated = ({ children = 'Estimated' }: { children?: ReactNode }) => <span className="inline-flex items-center gap-1.5 text-[13px] text-est"><i className="h-2 w-2 rounded-full border-2 border-est" />{children}</span>

export function Stat({ label, value, unit, est, note }: { label: string; value: ReactNode; unit?: string; est?: boolean; note?: string }) {
  return (
    <div title={note}>
      <div className="lab flex items-center gap-1.5">{label}{est && <i aria-label="estimated" className="h-1.5 w-1.5 rounded-full border border-est" />}</div>
      <div className={'text-[17px] leading-snug ' + (est ? 'text-[#ffdcae]' : '')}>{value}{unit && <span className="ml-1 text-[13px] text-mute">{unit}</span>}</div>
      {note && <div className="text-[13px] leading-snug text-dim">{note}</div>}
    </div>
  )
}

export function Page({ title, deck, children, actions, wide }: { title: string; deck?: ReactNode; children: ReactNode; actions?: ReactNode; wide?: boolean }) {
  useEffect(() => { document.title = `${title} | Northstar Airspace` }, [title])
  return (
    <div className={'enter mx-auto w-full px-4 pb-16 pt-8 sm:px-8 ' + (wide ? 'max-w-[1500px]' : 'max-w-[1240px]')}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-[68ch]"><h1 className="text-[34px] sm:text-[42px]">{title}</h1>{deck && <p className="mt-2 text-[17px] text-mute">{deck}</p>}</div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <div className="mt-7">{children}</div>
    </div>
  )
}

export const Panel = ({ title, aside, children, className = '' }: { title?: ReactNode; aside?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={'panel p-5 ' + className}>
    {(title || aside) && <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-[21px]">{title}</h2>{aside && <div className="text-[13px] text-dim">{aside}</div>}</div>}
    {children}
  </section>
)

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: readonly { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return <div className="tabs" role="tablist">{tabs.map((t) => <button key={t.id} role="tab" aria-selected={t.id === value} onClick={() => onChange(t.id)}>{t.label}</button>)}</div>
}

export function Slider({ label, value, set, min, max, step = 1, unit = '', fmt }: { label: string; value: number; set: (v: number) => void; min: number; max: number; step?: number; unit?: string; fmt?: (v: number) => string }) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-3 text-[14px]"><span className="text-mute">{label}</span><span>{fmt ? fmt(value) : value.toLocaleString('en-CA')} {unit}</span></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(+e.target.value)} />
    </label>
  )
}

type Credit = { author: string; license: string; licenseUrl?: string; file?: string }
const LOCAL = photos as Record<string, Credit & { w: number; h: number }>
const REMOTE = remote as Record<string, string>
const credits = new Map<string, Promise<Credit | null>>()

/** Ask Wikimedia Commons for the author and licence of a photo that is not bundled. */
function remoteCredit(file: string) {
  if (!credits.has(file)) {
    const u = `https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&prop=imageinfo&iiprop=extmetadata&titles=${encodeURIComponent('File:' + file)}`
    credits.set(file, fetch(u).then((r) => r.json()).then((j) => {
      const m = (Object.values(j.query.pages)[0] as any).imageinfo[0].extmetadata
      const txt = (h?: string) => new DOMParser().parseFromString(h ?? '', 'text/html').body.textContent?.trim() ?? ''
      return { author: txt(m.Artist?.value), license: txt(m.LicenseShortName?.value), licenseUrl: m.LicenseUrl?.value }
    }).catch(() => null))
  }
  return credits.get(file)!
}

export const hasPhoto = (id: string) => id in LOCAL || id in REMOTE

export function Photo({ id, alt, className = '', ratio = '16/9', caption, credit = true, onFail }: { onFail?: () => void; id: string; alt: string; className?: string; ratio?: string; caption?: ReactNode; credit?: boolean }) {
  const local = LOCAL[id]
  const file = local?.file ?? REMOTE[id]
  const [c, setC] = useState<Credit | null>(local ?? null)
  const [ok, setOk] = useState(true)
  useEffect(() => {
    setOk(true)
    if (local) { setC(local); return }
    let on = true
    setC(null)
    if (file) remoteCredit(file).then((x) => on && setC(x))
    return () => { on = false }
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!file) return null
  const page = `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replace(/ /g, '_'))}`
  const src = local ? asset(`photos/${id}.webp`) : `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=1280`
  // A photograph that cannot be loaded should not leave a large hole in the page.
  if (!ok && credit) return <p className={className + ' text-[14px] text-dim'}>Photograph not loaded. <a className="link" href={page} target="_blank" rel="noreferrer">See it on Wikimedia Commons</a></p>
  return (
    <figure className={className}>
      <div className="overflow-hidden rounded-xl bg-[#0b1a30]" style={{ aspectRatio: ratio }}>
        {ok ? <img src={src} alt={alt} loading="lazy" className="h-full w-full object-cover" onError={() => { setOk(false); onFail?.() }} />
          : <div className="grid h-full place-items-center bg-gradient-to-br from-[#12294b] to-[#0a1830]"><Plane size={44} strokeWidth={1} className="text-ice/40" aria-label="Photograph not loaded" /></div>}
      </div>
      {(caption || credit) && <figcaption className="mt-1.5 text-[13px] leading-snug text-dim">{caption && <span className="text-mute">{caption} </span>}
        {credit && <a href={page} target="_blank" rel="noreferrer" className="hover:text-ice">Photo: {c?.author || 'Wikimedia Commons'}{c?.license && `, ${c.license}`}</a>}</figcaption>}
    </figure>
  )
}

export const Ext = ({ href, children }: { href: string; children: ReactNode }) => <a className="link" href={href} target="_blank" rel="noreferrer">{children}</a>
export const To = ({ to, children }: { to: string; children: ReactNode }) => <Link className="link" to={to}>{children}</Link>

export function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warn' }) {
  return <div className={'rounded-xl px-4 py-3 text-[14px] ' + (tone === 'warn' ? 'bg-est/12 text-[#ffdfb4]' : 'bg-accent/10 text-[#cfe3f8]')}>{children}</div>
}

/** Width of an element, tracked. */
export function useWidth<T extends Element>() {
  const ref = useRef<T>(null)
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setW(el.clientWidth))
    ro.observe(el); setW(el.clientWidth)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}
