const R = Math.PI / 180
/** Point on Earth with the Sun overhead at unix time t. Good to about 0.3 degrees, from the low-precision solar formulas of the Astronomical Almanac. */
export function subsolar(t: number) {
  const n = t / 86400 - 10957.5, g = (357.528 + 0.9856003 * n) * R, L = 280.46 + 0.9856474 * n
  const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R, eps = (23.439 - 4e-7 * n) * R
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)) / R, gst = (18.697374558 + 24.06570982441908 * n) * 15
  return { lat: Math.asin(Math.sin(eps) * Math.sin(lam)) / R, lon: ((((ra - gst) % 360) + 540) % 360) - 180 }
}
/** Where the Sun is at least `dip` degrees below the horizon, as polygons that nest from sunset into full night, so the edge looks soft. */
export function night(t: number): GeoJSON.FeatureCollection {
  const s = subsolar(t), d = Math.abs(s.lat) < 0.3 ? 0.3 * (Math.sign(s.lat) || 1) : s.lat
  const ring = (dip: number): GeoJSON.Feature => {
    // Circle around the point opposite the Sun.
    const c = { lat: -d * R, lon: s.lon + 180 }, r = (90 - dip) * R, pts: [number, number][] = []
    for (let i = 0; i <= 180; i++) {
      const b = (i / 180) * 2 * Math.PI, la = Math.asin(Math.sin(c.lat) * Math.cos(r) + Math.cos(c.lat) * Math.sin(r) * Math.cos(b))
      pts.push([c.lon + Math.atan2(Math.sin(b) * Math.sin(r) * Math.cos(c.lat), Math.cos(r) - Math.sin(c.lat) * Math.sin(la)) / R, la / R])
    }
    const wrap = (x: number) => ((((x + 180) % 360) + 360) % 360) - 180, over = Math.abs(c.lat / R) + 90 - dip > 90
    if (over) {
      // It covers a pole: draw it as everything on that side of the edge.
      const e = pts.slice(0, -1).map(([x, y]) => [wrap(x), y] as [number, number]).sort((a, b) => a[0] - b[0]), pole = c.lat > 0 ? 90 : -90, y = e[0][1]
      return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[-180, y], ...e, [180, y], [180, pole], [-180, pole], [-180, y]]] } }
    }
    const span = pts.map(([x, y]) => [c.lon + wrap(x - c.lon), y] as [number, number]), flat = span.map(([x, y]) => [x - (c.lon > 180 ? 360 : 0), y] as [number, number])
    return { type: 'Feature', properties: {}, geometry: { type: 'MultiPolygon', coordinates: [[flat], [flat.map(([x, y]) => [x + (c.lon > 180 ? 360 : -360), y] as [number, number])]] } }
  }
  return { type: 'FeatureCollection', features: [0, 4, 8, 12, 16].map(ring) }
}
