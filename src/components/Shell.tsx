import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { ChevronDown, Menu, Search, Settings2, Snowflake, Wind, X } from 'lucide-react'
import { GROUPS, TOP } from '@/data/nav'
import { ARTICLES } from '@/data/articles'
import { AIRCRAFT } from '@/data/aircraft'
import { setSettings, useSettings } from '@/lib/settings'
import { clock, TZ } from '@/lib/format'
import { useTraffic } from '@/services/traffic'
import { NightScene, Skyline, Snow, Star } from './Sky'

function Switch({ on, set, label, icon: Icon }: { on: boolean; set: (v: boolean) => void; label: string; icon: typeof Wind }) {
  return (
    <button role="switch" aria-checked={on} onClick={() => set(!on)} className="flex w-full items-center gap-2.5 py-1.5 text-left text-[14px]">
      <Icon size={16} className={on ? 'text-ice' : 'text-dim'} />
      <span className="flex-1">{label}</span>
      <span className={'relative h-[20px] w-[36px] rounded-full transition-colors ' + (on ? 'bg-accent' : 'bg-[#22395a]')}>
        <span className={'absolute top-[2px] h-4 w-4 rounded-full bg-white transition-[left] ' + (on ? 'left-[18px]' : 'left-[2px]')} />
      </span>
    </button>
  )
}

const item = ({ isActive }: { isActive: boolean }) =>
  'flex items-center gap-3 rounded-lg px-3 py-2 text-[14.500px] ' + (isActive ? 'bg-accent/20 text-white' : 'text-[#c5d5ea] hover:bg-accent/10')

function Sidebar({ close }: { close: () => void }) {
  const { pathname } = useLocation()
  const s = useSettings()
  const [open, setOpen] = useState<Record<string, boolean>>(() => ({ hub: true }))
  useEffect(() => {
    const g = GROUPS.find((x) => x.items.some((i) => pathname.startsWith(i.to)))
    if (g) setOpen((o) => ({ ...o, [g.id]: true }))
  }, [pathname])
  return (
    <div className="relative flex h-full flex-col overflow-hidden border-r border-line bg-[#07132a]">
      <NavLink to="/" onClick={close} className="flex items-center gap-3 px-5 pb-4 pt-5">
        <Star size={34} />
        <span>
          <span className="block font-serif text-[21px] leading-none">Northstar Airspace</span>
          <span className="mt-1 block text-[13px] leading-tight text-dim">Toronto and Hamilton</span>
        </span>
      </NavLink>
      <nav aria-label="Main" className="relative z-10 flex-1 overflow-y-auto px-3 pb-16 [mask-image:linear-gradient(#000_calc(100%-56px),transparent)]">
        {TOP.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} className={item} onClick={close}><Icon size={17} className="text-ice" />{label}</NavLink>
        ))}
        {GROUPS.map((g) => (
          <div key={g.id} className="mt-1">
            <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[14.500px] text-[#c5d5ea] hover:bg-accent/10" aria-expanded={!!open[g.id]} onClick={() => setOpen({ ...open, [g.id]: !open[g.id] })}>
              <g.icon size={17} className="text-ice" /><span className="flex-1">{g.label}</span>
              <ChevronDown size={15} className={'text-dim transition-transform ' + (open[g.id] ? 'rotate-180' : '')} />
            </button>
            <div className="fold" data-open={!!open[g.id]}>
              <div>
                <div className="ml-[21px] border-l border-line pl-2">
                  {g.items.map((i) => (
                    <NavLink key={i.to} to={i.to} onClick={close} className={({ isActive }) => 'block rounded-md px-3 py-[5px] text-[13.500px] ' + (isActive ? 'bg-accent/20 text-white' : 'text-mute hover:text-ink')}>{i.label}</NavLink>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ))}
      </nav>
      <div className="relative shrink-0">
        <Skyline className="absolute bottom-full left-0 h-[120px] opacity-70 [mask-image:linear-gradient(transparent,#000_70%)]" />
        <div className="relative z-10 border-t border-line bg-[#07132a]/95 px-5 py-3">
          <Switch label="Winter Mode" icon={Snowflake} on={s.winter} set={(winter) => setSettings({ winter })} />
          <Switch label="Motion" icon={Wind} on={s.motion} set={(motion) => setSettings({ motion })} />
        </div>
      </div>
    </div>
  )
}

interface Hit { label: string; sub: string; to: string }

function SearchBox() {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const nav = useNavigate()
  const box = useRef<HTMLDivElement>(null)
  const { aircraft } = useTraffic()
  const hits = useMemo<Hit[]>(() => {
    const s = q.trim().toLowerCase()
    if (s.length < 2) return []
    const has = (...x: string[]) => x.some((y) => y.toLowerCase().includes(s))
    return [
      ...aircraft.filter((a) => has(a.cs, a.reg, a.hex)).slice(0, 5).map((a) => ({ label: a.cs || a.reg || a.hex, sub: `${a.type || 'Aircraft'} ${a.reg} on the map`, to: `/?sel=${a.hex}` })),
      ...[...TOP, ...GROUPS.flatMap((g) => g.items)].filter((i) => has(i.label)).slice(0, 5).map((i) => ({ label: i.label, sub: 'Page', to: i.to })),
      ...AIRCRAFT.filter((a) => has(a.name, a.maker, ...a.icao)).slice(0, 4).map((a) => ({ label: a.name, sub: 'Aircraft type', to: `/database/${a.id}` })),
      ...ARTICLES.filter((a) => !a.hub && has(a.title, a.deck)).slice(0, 4).map((a) => ({ label: a.title, sub: 'Article', to: `/articles/${a.slug}` })),
    ].slice(0, 10)
  }, [q, aircraft])
  useEffect(() => {
    const f = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', f)
    return () => document.removeEventListener('mousedown', f)
  }, [])
  const go = (h: Hit) => { nav(h.to); setQ(''); setOpen(false) }
  return (
    <div ref={box} className="relative w-full max-w-md">
      <Search size={16} className="pointer-events-none absolute left-3 top-[10px] text-dim" />
      <input id="global-search" className="field w-full !pl-9" placeholder="Search a callsign, registration, airport or topic" value={q} aria-label="Search"
        onChange={(e) => { setQ(e.target.value); setOpen(true) }} onFocus={() => setOpen(true)}
        onKeyDown={(e) => { if (e.key === 'Enter' && hits[0]) go(hits[0]); if (e.key === 'Escape') setOpen(false) }} />
      {open && q.trim().length >= 2 && (
        <div className="panel absolute left-0 right-0 top-[42px] z-50 !bg-[#0b1a30] p-1.5">
          {hits.length ? hits.map((h) => (
            <button key={h.to + h.label} onClick={() => go(h)} className="flex w-full items-baseline justify-between gap-3 rounded-lg px-3 py-2 text-left hover:bg-accent/15">
              <span className="truncate">{h.label}</span><span className="shrink-0 text-[13px] text-dim">{h.sub}</span>
            </button>
          )) : <p className="px-3 py-2 text-mute">No matches for “{q}”.</p>}
        </div>
      )}
    </div>
  )
}

function Clock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const i = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(i) }, [])
  return (
    <div className="hidden text-right text-[13px] leading-tight md:block">
      <div className="text-[15px]">{clock(now, true)} <span className="text-dim">Toronto</span></div>
      <div className="text-dim">{now.toLocaleDateString('en-CA', { timeZone: TZ, weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}, {now.toISOString().slice(11, 16)}Z</div>
    </div>
  )
}

function FeedBadge() {
  const t = useTraffic()
  const live = t.mode === 'live' && t.status === 'ok'
  return (
    <NavLink to="/about#data" className="btn !min-h-[32px] shrink-0 text-[13px]" title={t.message}>
      {live ? <span className="live-dot" /> : <span className="h-2 w-2 rounded-full bg-est" />}
      {live ? 'Live' : t.mode === 'recorded' ? <>Recorded<span className="-ml-[3px] hidden sm:inline"> traffic</span></> : 'Connecting'}
    </NavLink>
  )
}

export function Shell({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState(false)
  const { pathname } = useLocation()
  const map = pathname === '/'
  return (
    <div className="shell flex h-full">
      <aside data-noprint className="hidden w-[266px] shrink-0 lg:block"><Sidebar close={() => {}} /></aside>
      {menu && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button aria-label="Close menu" className="absolute inset-0 bg-black/60" onClick={() => setMenu(false)} />
          <div className="absolute inset-y-0 left-0 w-[286px]"><Sidebar close={() => setMenu(false)} />
            <button aria-label="Close menu" className="btn absolute right-2 top-3 z-20 !px-2" onClick={() => setMenu(false)}><X size={18} /></button></div>
        </div>
      )}
      <div className="relative flex min-w-0 flex-1 flex-col">
        <header data-noprint className="relative z-40 flex h-[60px] shrink-0 items-center gap-3 border-b border-line bg-[#07132a]/90 px-3 sm:px-5">
          <button className="btn !px-2 lg:hidden" aria-label="Open menu" onClick={() => setMenu(true)}><Menu size={18} /></button>
          <SearchBox />
          <div className="hidden flex-1 sm:block" />
          <FeedBadge />
          <Clock />
          <NavLink to="/about#settings" className="btn hidden !px-2 sm:inline-flex" aria-label="Data settings"><Settings2 size={17} /></NavLink>
        </header>
        <main id="main" className={'relative flex-1 ' + (map ? 'overflow-hidden' : 'overflow-y-auto')}>
          {!map && <div data-noprint className="pointer-events-none sticky top-0 z-0 -mb-[100dvh] h-[100dvh] overflow-hidden"><NightScene star={false} className="opacity-70 [mask-image:linear-gradient(#000_55%,rgb(0_0_0/.22)_75%)]" /><Snow density={0.5} /></div>}
          <div className={map ? 'h-full' : 'relative z-10 flex min-h-full flex-col'}>
            {children}
            {!map && <Footer />}
          </div>
        </main>
      </div>
    </div>
  )
}

export const DISCLAIMER = 'Northstar Airspace is an independent educational and research project. Aircraft positions, weather observations, derived calculations and visualizations may contain delays, inaccuracies or model-based estimates. This application is not intended for flight planning, air navigation, air traffic control or operational aviation decisions.'

function Footer() {
  return (
    <footer className="mt-auto border-t border-line bg-[#050c1a]/85 px-5 py-6 text-[13px] text-dim sm:px-8">
      <p className="max-w-[90ch]">{DISCLAIMER}</p>
      <p className="mt-2">Part of Northstar Intelligence. Data from adsb.lol (ODbL), Open-Meteo (CC BY 4.0), aviationweather.gov and OpenStreetMap contributors. <NavLink className="link" to="/about">Sources and licences</NavLink></p>
    </footer>
  )
}
