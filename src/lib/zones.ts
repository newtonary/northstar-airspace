/** Time zone helpers. Offsets and abbreviations come from the browser's time zone database, so daylight saving is handled. */
export const CITIES: [string, string][] = [
  ['Vancouver', 'America/Vancouver'], ['Calgary', 'America/Edmonton'], ['Winnipeg', 'America/Winnipeg'], ['Halifax', 'America/Halifax'], ['London', 'Europe/London'], ['Frankfurt', 'Europe/Berlin'],
  ['Dubai', 'Asia/Dubai'], ['Delhi', 'Asia/Kolkata'], ['Hong Kong', 'Asia/Hong_Kong'], ['Tokyo', 'Asia/Tokyo'], ['Sydney', 'Australia/Sydney'],
]
export const timeIn = (d: Date, timeZone: string, second = false) => d.toLocaleTimeString('en-CA', { timeZone, hour: '2-digit', minute: '2-digit', ...(second && { second: '2-digit' }), hourCycle: 'h23' })
export const dateIn = (d: Date, timeZone: string) => d.toLocaleDateString('en-CA', { timeZone, weekday: 'short', month: 'short', day: 'numeric' })
/** Minutes ahead of UTC. */
export function offsetMin(d: Date, timeZone: string) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(d).map((x) => [x.type, +x.value]))
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(d.getTime() / 60000) * 60000) / 60000)
}
export function offsetLabel(min: number) {
  const a = Math.abs(min)
  return `UTC${min < 0 ? '−' : '+'}${Math.floor(a / 60)}${a % 60 ? ':' + String(a % 60).padStart(2, '0') : ''}`
}
/** EST in winter, EDT in summer. */
export const torontoAbbr = (d: Date) => (offsetMin(d, 'America/Toronto') === -240 ? 'EDT' : 'EST')
