import { angDiff, bearing, distNm, FT_M, NM_M } from './geo'

/** Average speed of sound between the ground and cruise height, m/s. */
export const SOUND = 320
const EARTH = 6371008.8
/** Direction, height above the horizon and straight-line distance of something at `alt` feet, over a round Earth. */
export function look(lat: number, lon: number, lat2: number, lon2: number, alt: number) {
  const nm = distNm(lat, lon, lat2, lon2), th = (nm * NM_M) / EARTH, r = EARTH + alt * FT_M
  const up = r * Math.cos(th) - EARTH, out = r * Math.sin(th)
  return { nm, az: bearing(lat, lon, lat2, lon2), el: (Math.atan2(up, out) * 180) / Math.PI, slantKm: Math.hypot(up, out) / 1000 }
}
/** Closest approach over the ground for a straight track: minutes from now (negative when it is past) and distance. */
export function passBy(lat: number, lon: number, lat2: number, lon2: number, trk: number, gs: number) {
  const nm = distNm(lat, lon, lat2, lon2), off = (angDiff(bearing(lat2, lon2, lat, lon), trk) * Math.PI) / 180
  return { minutes: gs > 10 ? ((nm * Math.cos(off)) / gs) * 60 : 0, nm: Math.abs(nm * Math.sin(off)) }
}
