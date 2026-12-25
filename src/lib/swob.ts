/** Official surface observations (SWOB) from Environment and Climate Change Canada's GeoMet service. */
export interface Obs {
  t: number; temp: number; dew: number; rh: number; mslp: number; altim: number
  /** Wind from, degrees true; speeds in knots. */
  wd: number; ws: number; gust: number
  visKm: number
  layers: { oktas: string; ft: number }[]
  /** Lowest layer that makes the sky more than half covered. Undefined when there is none. */
  ceilingFt?: number
  category: 'VFR' | 'MVFR' | 'IFR' | 'LIFR' | null
}
export const FIELDS = 'date_tm-value,mslp,altmetr_setng,air_temp,dwpt_temp,rel_hum,vis,avg_vis_pst10mts,avg_wnd_dir_10m_pst2mts,avg_wnd_spd_10m_pst2mts,max_wnd_gst_spd_10m_pst10mts,cld_amt_code_1,cld_bas_hgt_1,cld_amt_code_2,cld_bas_hgt_2,cld_amt_code_3,cld_bas_hgt_3,cld_amt_code_4,cld_bas_hgt_4'
const KT = 1 / 1.852
const n = (x: unknown) => (typeof x === 'number' ? x : NaN)

/**
 * Cloud amount codes: observers send 31 + eighths of sky in that layer, automatic stations send 1 to 4 for few, scattered,
 * broken and overcast. Checked against the METARs of the same minute at CYYZ, CYTZ and CYHM.
 */
export function parseObs(p: Record<string, unknown>): Obs {
  const layers: Obs['layers'] = []
  let cover = 0, ceilingFt: number | undefined
  for (let i = 1; i <= 4; i++) {
    const c = p[`cld_amt_code_${i}`], h = p[`cld_bas_hgt_${i}`]
    if (typeof c !== 'number' || typeof h !== 'number') continue
    const man = c >= 32 && c <= 39
    if (!man && !(c >= 1 && c <= 4)) continue
    cover = man ? Math.min(8, cover + c - 31) : [0, 2, 4, 7, 8][c]
    const ft = Math.round(h / 0.3048 / 100) * 100
    layers.push({ oktas: cover >= 8 ? 'Overcast' : cover >= 5 ? 'Broken' : cover >= 3 ? 'Scattered' : 'Few', ft })
    if (cover >= 5 && ceilingFt === undefined) ceilingFt = ft
  }
  const visKm = Number.isNaN(n(p.vis)) ? n(p.avg_vis_pst10mts) : n(p.vis), sm = visKm / 1.609344, c = ceilingFt ?? Infinity
  const category = Number.isNaN(visKm) ? null : c < 500 || sm < 1 ? 'LIFR' : c < 1000 || sm < 3 ? 'IFR' : c <= 3000 || sm <= 5 ? 'MVFR' : 'VFR'
  return { t: Date.parse(String(p['date_tm-value'])) / 1000, temp: n(p.air_temp), dew: n(p.dwpt_temp), rh: n(p.rel_hum), mslp: n(p.mslp), altim: n(p.altmetr_setng),
    wd: n(p.avg_wnd_dir_10m_pst2mts), ws: n(p.avg_wnd_spd_10m_pst2mts) * KT, gust: n(p.max_wnd_gst_spd_10m_pst10mts) * KT, visKm, layers, ceilingFt, category }
}
