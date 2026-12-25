import type { RunwayEnd } from '../lib/flight.ts'
import { bearing, project, FT_M, NM_M } from '../lib/geo.ts'

/**
 * Runway geometry from OurAirports (public domain), retrieved December 2026.
 * Lengths are the published full lengths; thresholds are moved in by the displaced distance.
 */
type Row = [airport: string, le: string, leLat: number, leLon: number, leElev: number, leDisp: number,
  he: string, heLat: number, heLon: number, heElev: number, heDisp: number, lengthFt: number, widthFt: number, surface: string]

const ROWS: Row[] = [
  ['CYYZ', '05', 43.67417, -79.66408, 564, 135, '23', 43.695161, -79.633597, 560, 686, 11120, 200, 'Asphalt / concrete'],
  ['CYYZ', '06L', 43.661049, -79.623428, 529, 0, '24R', 43.679373, -79.596845, 546, 197, 9697, 200, 'Asphalt'],
  ['CYYZ', '06R', 43.658298, -79.621925, 525, 0, '24L', 43.675289, -79.597237, 547, 0, 9000, 200, 'Asphalt'],
  ['CYYZ', '15L', 43.692818, -79.643306, 557, 0, '33R', 43.670805, -79.614553, 544, 0, 11050, 200, 'Asphalt'],
  ['CYYZ', '15R', 43.686077, -79.652704, 551, 588, '33L', 43.667989, -79.629087, 544, 588, 9088, 200, 'Asphalt'],
  ['CYTZ', '08', 43.627468, -79.403336, 251, 0, '26', 43.630974, -79.389069, 250, 0, 3988, 150, 'Grooved asphalt'],
  ['CYTZ', '06', 43.625858, -79.397552, 251, 0, '24', 43.630199, -79.390442, 250, 0, 2460, 150, 'Asphalt'],
  ['CYHM', '12', 43.180599, -79.953102, 772, 1600, '30', 43.172199, -79.917503, 765, 0, 10006, 200, 'Asphalt'],
  ['CYHM', '06', 43.166698, -79.9347, 771, 0, '24', 43.177601, -79.917801, 755, 0, 6010, 150, 'Asphalt'],
]

export interface Runway {
  airport: string
  ids: [string, string]
  a: [number, number]
  b: [number, number]
  lengthFt: number
  widthFt: number
  surface: string
  hdg: number
}

export const RUNWAYS: Runway[] = ROWS.map((r) => ({
  airport: r[0], ids: [r[1], r[6]], a: [r[2], r[3]], b: [r[7], r[8]], lengthFt: r[11], widthFt: r[12], surface: r[13],
  hdg: bearing(r[2], r[3], r[7], r[8]),
}))

export const RUNWAY_ENDS: RunwayEnd[] = ROWS.flatMap(([airport, le, la, lo, el, ld, he, ha, ho, eh, hd, len]) => {
  const h = bearing(la, lo, ha, ho)
  const nm = (ft: number) => (ft * FT_M) / NM_M
  const a = project(la, lo, h, nm(ld))
  const b = project(ha, ho, h + 180, nm(hd))
  return [
    { airport, id: le, lat: a[0], lon: a[1], hdg: h, elev: el, lengthFt: len },
    { airport, id: he, lat: b[0], lon: b[1], hdg: (h + 180) % 360, elev: eh, lengthFt: len },
  ]
})

export const endsFor = (icao: string) => RUNWAY_ENDS.filter((r) => r.airport === icao)
export const runwayEnd = (icao: string, id: string) => RUNWAY_ENDS.find((r) => r.airport === icao && r.id === id)!
