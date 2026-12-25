/** METAR and TAF decoding for display. Covers the groups used in Canadian and US reports. */
export interface Token { raw: string; label: string; text: string }
export interface Metar {
  raw: string
  station: string
  day?: number; hour?: number; minute?: number
  auto: boolean
  windDir: number | null; windKt?: number; gustKt?: number; variable?: [number, number]
  visSm?: number
  clouds: { cover: string; ft?: number; type?: string }[]
  ceilingFt?: number
  tempC?: number; dewC?: number
  altInHg?: number; hPa?: number
  wx: string[]
  tokens: Token[]
  category: 'VFR' | 'MVFR' | 'IFR' | 'LIFR' | null
}

const COVER: Record<string, string> = { FEW: 'few clouds (1 to 2 eighths)', SCT: 'scattered cloud (3 to 4 eighths)', BKN: 'broken cloud (5 to 7 eighths)', OVC: 'overcast (8 eighths)', VV: 'sky obscured, vertical visibility' }
const DESC: Record<string, string> = { MI: 'shallow', BC: 'patches of', PR: 'partial', DR: 'low drifting', BL: 'blowing', SH: 'showers of', TS: 'thunderstorm with', FZ: 'freezing' }
const PHEN: Record<string, string> = { DZ: 'drizzle', RA: 'rain', SN: 'snow', SG: 'snow grains', IC: 'ice crystals', PL: 'ice pellets', GR: 'hail', GS: 'small hail or snow pellets', UP: 'unknown precipitation', BR: 'mist', FG: 'fog', FU: 'smoke', VA: 'volcanic ash', DU: 'dust', SA: 'sand', HZ: 'haze', SQ: 'squall', FC: 'funnel cloud', SS: 'sandstorm', DS: 'duststorm', PO: 'dust whirls' }

export function decodeWx(t: string): string | null {
  const m = /^(\+|-|VC)?(MI|BC|PR|DR|BL|SH|TS|FZ)?((?:DZ|RA|SN|SG|IC|PL|GR|GS|UP|BR|FG|FU|VA|DU|SA|HZ|SQ|FC|SS|DS|PO)*)$/.exec(t)
  if (!m || (!m[2] && !m[3])) return null
  const ph = (m[3].match(/../g) ?? []).map((p) => PHEN[p])
  const int = m[1] === '+' ? 'heavy ' : m[1] === '-' ? 'light ' : ''
  const list = ph.join(' and ')
  const body = m[2] === 'TS' ? (list ? `thunderstorm with ${int}${list}` : 'thunderstorm') : m[2] ? `${int}${DESC[m[2]]} ${list}`.trim() : int + list
  return body + (m[1] === 'VC' ? ' in the vicinity' : '')
}

function visibility(t: string): number | null {
  const m = /^([PM])?(?:(\d+) )?(\d+)(?:\/(\d+))?SM$/.exec(t)
  return m ? (m[2] ? +m[2] : 0) + (m[4] ? +m[3] / +m[4] : +m[3]) : null
}
const two = (s: string) => (s.startsWith('M') ? -+s.slice(1) : +s)
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

export function parseMetar(input: string): Metar {
  const raw = input.trim().replace(/=$/, '').replace(/\s+/g, ' ')
  const [body, remarks] = raw.split(/ RMK /)
  const parts = body.replace(/ (\d) (\d\/\dSM)/, ' $1_$2').split(' ')
  const out: Metar = { raw, station: '', auto: false, windDir: null, clouds: [], wx: [], tokens: [], category: null }
  const add = (r: string, label: string, text: string) => out.tokens.push({ raw: r.replace('_', ' '), label, text })
  for (const p of parts) {
    let m: RegExpExecArray | null
    if (/^(METAR|SPECI)$/.test(p)) add(p, 'Report type', p === 'METAR' ? 'Routine hourly observation' : 'Special observation, issued when conditions change significantly')
    else if (!out.station && /^[A-Z]{4}$/.test(p)) { out.station = p; add(p, 'Station', `ICAO identifier of the reporting aerodrome`) }
    else if ((m = /^(\d\d)(\d\d)(\d\d)Z$/.exec(p))) { [out.day, out.hour, out.minute] = m.slice(1).map(Number); add(p, 'Time', `Day ${+m[1]} of the month at ${m[2]}:${m[3]} UTC`) }
    else if (p === 'AUTO') { out.auto = true; add(p, 'Automated', 'Produced by an automatic station without a human observer') }
    else if (/^CC[A-Z]$|^COR$/.test(p)) add(p, 'Correction', 'Corrects an earlier report')
    else if ((m = /^(\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?KT$/.exec(p))) {
      out.windDir = m[1] === 'VRB' ? null : +m[1]; out.windKt = +m[2]; if (m[3]) out.gustKt = +m[3]
      add(p, 'Wind', out.windKt === 0 ? 'Calm' : `${m[1] === 'VRB' ? 'Variable direction' : `From ${m[1]}° true`} at ${+m[2]} kt${m[3] ? `, gusting to ${+m[3]} kt` : ''}`)
    } else if ((m = /^(\d{3})V(\d{3})$/.exec(p))) { out.variable = [+m[1], +m[2]]; add(p, 'Variable wind', `Direction swinging between ${m[1]}° and ${m[2]}°`) }
    else if (visibility(p.replace('_', ' ')) !== null) { out.visSm = visibility(p.replace('_', ' '))!; add(p, 'Visibility', `${p.startsWith('P') ? 'More than ' : p.startsWith('M') ? 'Less than ' : ''}${out.visSm} statute mile${out.visSm === 1 ? '' : 's'} (${(out.visSm * 1.609).toFixed(1)} km)`) }
    else if ((m = /^R(\d\d[LRC]?)\/([PM]?)(\d{4})(?:V([PM]?)(\d{4}))?(FT)?(?:\/([UDN]))?$/.exec(p))) add(p, 'Runway visual range', `Runway ${m[1]}: ${m[2] === 'P' ? 'more than ' : m[2] === 'M' ? 'less than ' : ''}${+m[3]} ft${m[5] ? ` to ${+m[5]} ft` : ''}${m[7] ? { U: ', improving', D: ', worsening', N: ', steady' }[m[7]] : ''}`)
    else if ((m = /^(FEW|SCT|BKN|OVC|VV)(\d{3})(CB|TCU)?$/.exec(p))) {
      const ft = +m[2] * 100
      out.clouds.push({ cover: m[1], ft, type: m[3] })
      if (/BKN|OVC|VV/.test(m[1]) && out.ceilingFt === undefined) out.ceilingFt = ft
      add(p, m[1] === 'VV' ? 'Vertical visibility' : 'Cloud', `${cap(COVER[m[1]])} at ${ft.toLocaleString('en-CA')} ft above the aerodrome${m[3] === 'CB' ? ', cumulonimbus' : m[3] === 'TCU' ? ', towering cumulus' : ''}`)
    } else if (/^(SKC|CLR|NSC|NCD|CAVOK)$/.test(p)) add(p, 'Cloud', p === 'CAVOK' ? 'Ceiling and visibility OK' : 'No cloud reported')
    else if ((m = /^(M?\d\d)\/(M?\d\d)?$/.exec(p))) { out.tempC = two(m[1]); if (m[2]) out.dewC = two(m[2]); add(p, 'Temperature / dew point', `${out.tempC} °C, dew point ${out.dewC ?? 'missing'}${out.dewC === undefined ? '' : ' °C'}. ${out.dewC !== undefined && out.tempC - out.dewC <= 2 ? 'The small spread favours fog or low cloud.' : ''}`.trim()) }
    else if ((m = /^A(\d{4})$/.exec(p))) { out.altInHg = +m[1] / 100; out.hPa = out.altInHg * 33.8639; add(p, 'Altimeter', `${out.altInHg.toFixed(2)} inHg (${out.hPa.toFixed(0)} hPa)`) }
    else if ((m = /^Q(\d{4})$/.exec(p))) { out.hPa = +m[1]; out.altInHg = out.hPa / 33.8639; add(p, 'Altimeter', `${+m[1]} hPa`) }
    else if (decodeWx(p)) { out.wx.push(decodeWx(p)!); add(p, 'Weather', cap(decodeWx(p)!)) }
    else if (/^(NOSIG|BECMG|TEMPO)$/.test(p)) add(p, 'Trend', { NOSIG: 'No significant change expected', BECMG: 'Becoming', TEMPO: 'Temporarily' }[p]!)
    else add(p, 'Other', 'Not decoded')
  }
  if (remarks) {
    for (const p of remarks.split(' ')) {
      const slp = /^SLP(\d{3})$/.exec(p)
      const layer = /^((?:CU|SC|ST|SF|CF|AC|AS|NS|CI|CS|CC|CB|TCU|SN|FG|ACC)\d)+$/.test(p)
      if (slp) { const v = +slp[1] / 10; add(p, 'Sea-level pressure', `${(v < 50 ? 1000 + v : 900 + v).toFixed(1)} hPa`) }
      else if (layer) add(p, 'Cloud layers', 'Cloud type and eighths of sky covered, lowest first')
      else add(p, 'Remark', 'Plain-language or coded remark')
    }
  }
  const c = out.ceilingFt ?? Infinity
  const v = out.visSm ?? Infinity
  if (out.visSm !== undefined || out.clouds.length) out.category = c < 500 || v < 1 ? 'LIFR' : c < 1000 || v < 3 ? 'IFR' : c <= 3000 || v <= 5 ? 'MVFR' : 'VFR'
  return out
}

/** One readable paragraph from the decoded report. */
export function sentence(m: Metar) {
  const s: string[] = []
  if (m.windKt !== undefined) s.push(m.windKt === 0 ? 'The wind is calm' : `The wind is ${m.windDir === null ? 'variable' : `from ${String(m.windDir).padStart(3, '0')}°`} at ${m.windKt} kt${m.gustKt ? ` with gusts to ${m.gustKt} kt` : ''}`)
  if (m.wx.length) s.push(`${/^(light |heavy )?showers/.test(m.wx[0]) ? 'There are' : 'There is'} ${m.wx.join(' and ')}`)
  if (m.visSm !== undefined) s.push(`Visibility is ${m.visSm} statute mile${m.visSm === 1 ? '' : 's'}`)
  s.push(m.ceilingFt !== undefined ? `The ceiling is ${m.ceilingFt.toLocaleString('en-CA')} ft above the field` : 'There is no ceiling')
  if (m.tempC !== undefined) s.push(`It is ${m.tempC} °C${m.dewC !== undefined ? ` with a dew point of ${m.dewC} °C` : ''}`)
  if (m.altInHg) s.push(`The altimeter setting is ${m.altInHg.toFixed(2)} inHg`)
  return s.join('. ') + '.'
}

export interface TafPeriod { kind: string; raw: string; from?: string; to?: string; tokens: Token[] }
export function parseTaf(raw: string): TafPeriod[] {
  const s = raw.trim().replace(/\s+/g, ' ').replace(/ RMK .*$/, '').replace(/=$/, '')
  const out: TafPeriod[] = []
  const when = (d: string, h: string, mi = '00') => `day ${+d}, ${h}:${mi} UTC`
  for (const seg of s.split(/ (?=FM\d{6}|TEMPO|BECMG|PROB\d\d)/)) {
    const head = /^(?:TAF )?(?:AMD |COR )?([A-Z]{4}) (\d{6}Z )?(\d\d)(\d\d)\/(\d\d)(\d\d) /.exec(seg)
    const fm = /^FM(\d\d)(\d\d)(\d\d) /.exec(seg)
    const ch = /^(TEMPO|BECMG|PROB\d\d(?: TEMPO)?) (\d\d)(\d\d)\/(\d\d)(\d\d) /.exec(seg)
    const h = head ?? fm ?? ch
    const rest = h ? seg.slice(h[0].length) : seg
    const kind = head ? 'Initial forecast' : fm ? 'From' : ch ? { T: 'Temporarily', B: 'Becoming' }[ch[1][0]] ?? `${ch[1].slice(4, 6)}% chance` : 'Forecast'
    const [from, to] = head ? [when(head[3], head[4]), when(head[5], head[6])] : fm ? [when(fm[1], fm[2], fm[3]), undefined] : ch ? [when(ch[2], ch[3]), when(ch[4], ch[5])] : []
    out.push({ kind, raw: seg, from, to, tokens: parseMetar(rest).tokens.filter((t) => t.label !== 'Station' && t.label !== 'Other') })
  }
  return out
}
