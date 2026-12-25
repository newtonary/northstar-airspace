/**
 * Compact file for one hour of worldwide tracks. A JSON header lists the aircraft; positions follow as columns of
 * differences, split into low and high bytes so that gzip can find the pattern. Positions are kept to 0.002 degrees
 * and heights to 25 ft, which is finer than the 1.6 nm the paths were thinned to.
 */
export interface WorldTrack { hex: string; reg: string; type: string; cs: string; cat: string; mil: boolean; t: Float64Array; lat: Float32Array; lon: Float32Array; alt: Float32Array }
export interface RawTrack { hex: string; reg: string; type: string; cs: string; cat: string; mil: boolean; p: [number, number, number, number][] }
const Q = 500, FT = 25
const wrap = (d: number) => (d > 180 * Q ? d - 360 * Q : d < -180 * Q ? d + 360 * Q : d)

export function packHour(tracks: RawTrack[], h0: number): Uint8Array {
  const total = tracks.reduce((n, k) => n + k.p.length - 1, 0)
  const first = new Int32Array(tracks.length * 5), cols = [0, 1, 2, 3].map(() => new Int16Array(total))
  let i = 0
  tracks.forEach((k, j) => {
    let [t, la, lo, al] = k.p[0].map((v, c) => Math.round(c === 0 ? v - h0 : c === 3 ? v / FT : v * Q))
    first.set([k.p.length, t, la, lo, al], j * 5)
    for (const q of k.p.slice(1)) {
      const [t1, la1, lo1, al1] = q.map((v, c) => Math.round(c === 0 ? v - h0 : c === 3 ? v / FT : v * Q))
      cols[0][i] = t1 - t; cols[1][i] = la1 - la; cols[2][i] = wrap(lo1 - lo); cols[3][i] = al1 - al
      t = t1; la = la1; lo = lo1; al = al1; i++
    }
  })
  const head = new TextEncoder().encode(JSON.stringify({ hex: tracks.map((k) => k.hex), reg: tracks.map((k) => k.reg), type: tracks.map((k) => k.type), cs: tracks.map((k) => k.cs), cat: tracks.map((k) => k.cat), mil: tracks.flatMap((k, j) => (k.mil ? [j] : [])), n: total }))
  const pad = (4 - (head.length % 4)) % 4, out = new Uint8Array(4 + head.length + pad + first.byteLength + total * 8)
  new DataView(out.buffer).setUint32(0, head.length + pad, true)
  out.set(head, 4); out.fill(32, 4 + head.length, 4 + head.length + pad)
  let o = 4 + head.length + pad
  out.set(new Uint8Array(first.buffer), o); o += first.byteLength
  for (const c of cols) { for (let k = 0; k < total; k++) { out[o + k] = c[k] & 255; out[o + total + k] = (c[k] >> 8) & 255 } o += total * 2 }
  return out
}

export function unpackHour(buf: ArrayBuffer, h0: number): WorldTrack[] {
  const len = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len)))
  const m = h.hex.length, first = new Int32Array(buf, 4 + len, m * 5), b = new Uint8Array(buf, 4 + len + m * 20), n = h.n as number, mil = new Set<number>(h.mil)
  const at = (c: number, i: number) => ((b[c * 2 * n + i] | (b[(c * 2 + 1) * n + i] << 8)) << 16) >> 16
  const out: WorldTrack[] = []
  for (let j = 0, i = 0; j < m; j++) {
    const k = first[j * 5], t = new Float64Array(k), lat = new Float32Array(k), lon = new Float32Array(k), alt = new Float32Array(k)
    let a = first[j * 5 + 1], c = first[j * 5 + 2], d = first[j * 5 + 3], e = first[j * 5 + 4]
    for (let q = 0; ; q++) {
      t[q] = h0 + a; lat[q] = c / Q; lon[q] = (((d / Q + 540) % 360) + 360) % 360 - 180; alt[q] = e * FT
      if (q === k - 1) break
      a += at(0, i); c += at(1, i); d += at(2, i); e += at(3, i); i++
    }
    out.push({ hex: h.hex[j], reg: h.reg[j], type: h.type[j], cs: h.cs[j], cat: h.cat[j], mil: mil.has(j), t, lat, lon, alt })
  }
  return out
}
