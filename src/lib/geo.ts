/** Spherical-earth geometry. Distances in nautical miles, angles in degrees unless noted. */
export type LngLat = [number, number]
export const D2R = Math.PI / 180
export const R_NM = 3440.065
export const NM_M = 1852
export const FT_M = 0.3048
export const KT_MS = 1852 / 3600
export const G0 = 9.80665

export function distNm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const dLat = (lat2 - lat1) * D2R
  const dLon = (lon2 - lon1) * D2R
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * D2R) * Math.cos(lat2 * D2R) * Math.sin(dLon / 2) ** 2
  return 2 * R_NM * Math.asin(Math.min(1, Math.sqrt(a)))
}

export function bearing(lat1: number, lon1: number, lat2: number, lon2: number) {
  const dLon = (lon2 - lon1) * D2R
  const y = Math.sin(dLon) * Math.cos(lat2 * D2R)
  const x = Math.cos(lat1 * D2R) * Math.sin(lat2 * D2R) - Math.sin(lat1 * D2R) * Math.cos(lat2 * D2R) * Math.cos(dLon)
  return norm360(Math.atan2(y, x) / D2R)
}

/** Point reached after travelling `d` nautical miles on true bearing `brg`. Returns [lat, lon]. */
export function project(lat: number, lon: number, brg: number, d: number): [number, number] {
  const δ = d / R_NM
  const θ = brg * D2R
  const φ1 = lat * D2R
  const φ2 = Math.asin(Math.sin(φ1) * Math.cos(δ) + Math.cos(φ1) * Math.sin(δ) * Math.cos(θ))
  const λ2 = lon * D2R + Math.atan2(Math.sin(θ) * Math.sin(δ) * Math.cos(φ1), Math.cos(δ) - Math.sin(φ1) * Math.sin(φ2))
  return [φ2 / D2R, λ2 / D2R]
}

export const norm360 = (a: number) => ((a % 360) + 360) % 360
/** Signed smallest difference a - b, in (-180, 180]. */
export const angDiff = (a: number, b: number) => {
  const d = norm360(a - b)
  return d > 180 ? d - 360 : d
}

/**
 * Position relative to a runway threshold. `along` is the distance before the threshold
 * on the extended centreline (positive on approach); `cross` is positive right of course.
 */
export function runwayFrame(lat: number, lon: number, thr: { lat: number; lon: number; hdg: number }) {
  const d = distNm(thr.lat, thr.lon, lat, lon)
  const rel = angDiff(bearing(thr.lat, thr.lon, lat, lon), thr.hdg + 180) * D2R
  return { along: d * Math.cos(rel), cross: -d * Math.sin(rel) }
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const lerpAngle = (a: number, b: number, t: number) => norm360(a + angDiff(b, a) * t)
export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x))
