import { useEffect, useRef, useState } from 'react'
import { TZ } from '@/lib/format'
import { CITIES, dateIn, offsetLabel, offsetMin, timeIn, torontoAbbr } from '@/lib/zones'

/** UTC, the time aviation runs on, beside local Toronto time. Opens a list of cities that Pearson flies to. */
export function Clock() {
  const [now, setNow] = useState(() => new Date())
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // Tick just after each second so that the display does not skip.
    let t: ReturnType<typeof setTimeout>
    const tick = () => { setNow(new Date()); t = setTimeout(tick, 1010 - (Date.now() % 1000)) }
    tick()
    return () => clearTimeout(t)
  }, [])
  useEffect(() => {
    if (!open) return
    const out = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', out); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', out); document.removeEventListener('keydown', esc) }
  }, [open])
  const abbr = torontoAbbr(now), off = offsetMin(now, TZ)
  const row = (label: string, zone: string, tag: string) => (
    <span className="flex items-baseline justify-between gap-2 sm:block sm:text-left"><span className="text-dim sm:block sm:text-[12px]">{label}</span>
      <span className="sm:text-[16px]"><span className="sm:hidden">{timeIn(now, zone)}</span><span className="hidden sm:inline">{timeIn(now, zone, true)}</span><span className="hidden text-[13px] text-dim sm:inline"> {tag}</span></span></span>
  )
  return (
    <div ref={box} className="relative shrink-0">
      <button aria-expanded={open} aria-label={`UTC ${timeIn(now, 'UTC')}, Toronto ${timeIn(now, TZ)} ${abbr}. Show world times`} onClick={() => setOpen(!open)}
        className="rounded-lg px-1.5 py-1 text-[12px] leading-[1.35] hover:bg-accent/10 sm:flex sm:gap-5 sm:px-2.5">
        {row('UTC', 'UTC', 'Z')}
        <span className="hidden w-px self-stretch bg-line sm:block" />
        <span className="sm:hidden">{row(abbr, TZ, abbr)}</span>
        <span className="hidden sm:block">{row('Toronto', TZ, abbr)}</span>
      </button>
      {open && (
        <div className="panel absolute right-0 top-[calc(100%+8px)] z-50 w-[300px] !bg-[#0b1a30] p-4 text-[14px]">
          <div className="flex items-baseline justify-between"><span>UTC</span><span className="font-serif text-[30px] leading-none">{timeIn(now, 'UTC', true)}</span></div>
          <p className="mb-3 text-right text-[13px] text-dim">{dateIn(now, 'UTC')}</p>
          <div className="flex items-baseline justify-between"><span>Toronto <span className="text-dim">{abbr}</span></span><span className="font-serif text-[30px] leading-none">{timeIn(now, TZ, true)}</span></div>
          <p className="text-right text-[13px] text-dim">{dateIn(now, TZ)}, {offsetLabel(off)}</p>
          <table className="data mt-3"><tbody>{CITIES.map(([name, zone]) => {
            const day = dateIn(now, zone)
            return <tr key={name}><td className="!py-1.5">{name}</td><td className="!py-1.5 text-[13px] text-dim">{offsetLabel(offsetMin(now, zone))}</td><td className="!py-1.5 !pr-0 text-right">{timeIn(now, zone)}{day !== dateIn(now, TZ) && <span className="text-[12px] text-dim"> {day.split(/[ ,]/)[0]}</span>}</td></tr>
          })}</tbody></table>
          <p className="mt-3 text-[13px] text-dim">Weather reports, flight plans and charts use UTC, also called Zulu time and written with a Z.</p>
        </div>
      )}
    </div>
  )
}
