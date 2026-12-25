export const TZ = 'America/Toronto'
export const clock = (t: number | Date, sec = false) =>
  new Date(typeof t === 'number' ? t * 1000 : t).toLocaleTimeString('en-CA', { timeZone: TZ, hour: '2-digit', minute: '2-digit', ...(sec && { second: '2-digit' }), hourCycle: 'h23' })
export const longDate = (d: Date | string) =>
  new Date(d).toLocaleDateString('en-CA', { timeZone: typeof d === 'string' ? 'UTC' : TZ, weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
export const int = (x: number | null | undefined, dash = 'n/a') => (x === null || x === undefined || Number.isNaN(x) ? dash : Math.round(x).toLocaleString('en-CA'))
export const fix = (x: number | null | undefined, n = 1, dash = 'n/a') => (x === null || x === undefined || Number.isNaN(x) ? dash : x.toFixed(n).replace(/^-(0(\.0+)?)$/, '$1'))
export const signed = (x: number) => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(Math.round(x)).toLocaleString('en-CA')
export const deg3 = (x: number) => String(((Math.round(x) % 360) + 360) % 360).padStart(3, '0') + '°'
const PTS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW']
export const compass = (d: number) => PTS[Math.round((((d % 360) + 360) % 360) / 22.5) % 16]
export const ago = (s: number) => (s < 90 ? `${Math.max(0, Math.round(s))} s ago` : s < 5400 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`)
export const dur = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`
export const asset = (p: string) => import.meta.env.BASE_URL + p
