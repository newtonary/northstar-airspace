import { useEffect, useRef } from 'react'
import type * as ml from 'maplibre-gl'
import { useMap } from './MapView'
import { FLOW_COLOR } from './AircraftLayer'
import { shapeFor } from './icons'
import { getTraffic, positionAt, simNow, type Aircraft } from '@/services/traffic'
import { getSettings } from '@/lib/settings'
import { asset } from '@/lib/format'

/** Heights are drawn this many times larger than distances, or a 3,000 ft circuit would look flat at regional scale. */
export const EXAGGERATION = 5
const FT = 0.3048
const mx = (lon: number) => (lon + 180) / 360
const my = (lat: number) => 0.5 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / (2 * Math.PI)
const O = [mx(-79.6), my(43.65)] as const // offsets from here keep 32-bit positions accurate to centimetres
/** Mercator units per foot of drawn height. */
const ZF = (FT * EXAGGERATION) / (40075016.7 * Math.cos((43.65 * Math.PI) / 180))

/** Low is bright amber, high is deep blue: lightness falls steadily with altitude. */
export const RAMP = ['#ffe3a3', '#ffb066', '#ea7f86', '#a96fc6', '#5b7be0', '#3a63b8']
export const RAMP_FT = [0, 3000, 8000, 15000, 25000, 38000]
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)

/* ---------- Shaders ---------- */
const HEAD = `#version 300 es
precision highp float;
uniform mat4 uM; uniform float uZ;
vec4 proj(vec3 p){ return uM*vec4(p.xy,p.z*uZ,1.); }
`
/** Screen-space lines, one instance per segment, clipped just in front of the camera. */
const LINE_V = HEAD + `
layout(location=0) in vec2 q; layout(location=1) in vec3 A; layout(location=2) in vec3 B; layout(location=3) in vec3 C; layout(location=4) in vec2 E;
uniform vec2 uPx; uniform float uW; uniform float uRamp; uniform float uFt[6]; uniform vec3 uCol[6];
out vec3 c; out float e; out float s;
vec3 ramp(float z){ vec3 r=uCol[0]; for(int i=0;i<5;i++) r=mix(r,uCol[i+1],clamp((z-uFt[i])/(uFt[i+1]-uFt[i]),0.,1.)); return r; }
void main(){
  vec4 a=proj(A), b=proj(B); float m=1e-3;
  if(a.w<m&&b.w<m){ gl_Position=vec4(2.,2.,2.,1.); return; }
  if(a.w<m) a=mix(b,a,(b.w-m)/(b.w-a.w)); if(b.w<m) b=mix(a,b,(a.w-m)/(a.w-b.w));
  vec2 d=(b.xy/b.w-a.xy/a.w)*uPx; float l=length(d); d=l>1e-4?d/l:vec2(1.,0.);
  vec4 p=mix(a,b,q.x); p.xy+=vec2(-d.y,d.x)*q.y*uW/uPx*p.w;
  gl_Position=vec4(p.xy,0.,p.w); e=mix(E.x,E.y,q.x); s=q.y; c=uRamp>.5?ramp(mix(A.z,B.z,q.x)):C;
}`
const LINE_F = `#version 300 es
precision highp float; in vec3 c; in float e; in float s; out vec4 o; uniform float uA; uniform float uT; uniform float uRamp; uniform float uSoft;
void main(){ float a=uA*(uSoft>.5?exp(-4.*s*s):1.-smoothstep(.55,1.,abs(s)));
  if(uRamp>.5){ if(e>uT) discard; float k=clamp(1.-(uT-e)/90.,0.,1.); a*=1.+1.6*k*k; } else a*=e;
  a=min(a,1.); o=vec4(c*a,a); }`
/** A translucent curtain from each trail segment to the ground. */
const WALL_V = HEAD + `
layout(location=0) in vec2 q; layout(location=1) in vec3 A; layout(location=2) in vec3 B; layout(location=3) in vec3 C; layout(location=4) in vec2 E;
out vec3 c; out float a; void main(){ vec3 p=mix(A,B,q.x); float up=q.y*.5+.5; p.z*=up; gl_Position=proj(p); gl_Position.z=0.; c=C; a=mix(E.x,E.y,q.x)*(.03+.25*up*up); }`
const FLAT_F = `#version 300 es
precision highp float; in vec3 c; in float a; out vec4 o; void main(){ o=vec4(c*a,a); }`
const PLANE_V = HEAD + `
layout(location=0) in vec4 v; layout(location=1) in vec3 P; layout(location=2) in vec4 R; layout(location=3) in vec3 C;
out vec3 c; out float a;
void main(){ float cb=cos(R.y), sb=sin(R.y), cg=cos(R.z), sg=sin(R.z), ch=cos(R.x), sh=sin(R.x);
  vec3 p=vec3(v.x*cb+v.z*sb, v.y, -v.x*sb+v.z*cb); p=vec3(p.x, p.y*cg-p.z*sg, p.y*sg+p.z*cg);
  p=vec3(p.x*ch+p.y*sh, -p.x*sh+p.y*ch, p.z)*R.w;
  gl_Position=uM*vec4(P.x+p.x, P.y-p.y, P.z*uZ+p.z, 1.); c=C*v.w; a=1.; }`

/** A small swept-wing aircraft, nose along +y, as triangles of x, y, z and shade. */
const MESH = (() => {
  const t: number[] = []
  const tri = (s: number, ...p: number[][]) => p.forEach((q) => t.push(q[0], q[1], q[2], s))
  for (const m of [-1, 1]) {
    const s = m < 0 ? 0.78 : 1
    tri(s, [0, 1, 0], [m * 0.1, 0.62, 0], [0, 0.55, 0.13]); tri(s * 0.94, [m * 0.1, 0.62, 0], [m * 0.08, -0.6, 0], [0, 0.55, 0.13]); tri(s * 0.94, [0, 0.55, 0.13], [m * 0.08, -0.6, 0], [0, -0.98, 0.06])
    tri(s, [m * 0.07, 0.3, 0], [m * 0.07, -0.14, 0], [m * 0.98, -0.36, 0.06]); tri(s, [m * 0.07, 0.3, 0], [m * 0.98, -0.36, 0.06], [m * 0.98, -0.24, 0.06])
    tri(s * 0.9, [m * 0.04, -0.68, 0.03], [m * 0.03, -0.9, 0.03], [m * 0.4, -1.02, 0.05]); tri(s * 0.9, [m * 0.04, -0.68, 0.03], [m * 0.4, -1.02, 0.05], [m * 0.4, -0.93, 0.05])
  }
  tri(0.62, [0, -0.6, 0.1], [0, -0.96, 0.06], [0, -1.04, 0.42]); tri(0.62, [0, -0.6, 0.1], [0, -1.04, 0.42], [0, -0.9, 0.42])
  return new Float32Array(t)
})()

type GL = WebGL2RenderingContext
function program(gl: GL, v: string, f: string) {
  const p = gl.createProgram()!
  for (const [k, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const h = gl.createShader(k)!; gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h) }
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.warn('3D layer:', gl.getProgramInfoLog(p))
  const at = new Map<string, WebGLUniformLocation | null>()
  return { p, u: (n: string) => { if (!at.has(n)) at.set(n, gl.getUniformLocation(p, n)); return at.get(n)! } }
}
/** Instanced geometry: one shared mesh in slot 0 and per-instance values after it. */
function batch(gl: GL, mesh: Float32Array, width: number, parts: number[]) {
  const vao = gl.createVertexArray()!, a = gl.createBuffer()!, b = gl.createBuffer()!, stride = parts.reduce((x, y) => x + y, 0) * 4
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, a); gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, width, gl.FLOAT, false, 0, 0)
  gl.bindBuffer(gl.ARRAY_BUFFER, b)
  let off = 0
  parts.forEach((n, i) => { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, n, gl.FLOAT, false, stride, off); gl.vertexAttribDivisor(i + 1, 1); off += n * 4 })
  gl.bindVertexArray(null)
  let n = 0
  return {
    set(d: Float32Array) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); n = d.length / (stride / 4) },
    draw(mode: number) { if (!n) return; gl.bindVertexArray(vao); gl.drawArraysInstanced(mode, 0, mesh.length / width, n); gl.bindVertexArray(null) },
    free() { gl.deleteVertexArray(vao); gl.deleteBuffer(a); gl.deleteBuffer(b) },
  }
}
const QUAD = new Float32Array([0, -1, 1, -1, 0, 1, 1, 1])
const SEG = [3, 3, 3, 2]

/** The map matrix moved to the local origin, in double precision until the last step. */
function local(m: ArrayLike<number>) {
  const r = new Float32Array(16)
  for (let i = 0; i < 12; i++) r[i] = m[i]
  for (let i = 0; i < 4; i++) r[12 + i] = m[i] * O[0] + m[4 + i] * O[1] + m[12 + i]
  return r
}
function begin(gl: GL) { gl.disable(gl.DEPTH_TEST); gl.disable(gl.STENCIL_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA) }
function add(map: ml.Map, id: string, on: (gl: GL) => { draw: (gl: GL, m: Float32Array, px: [number, number]) => void; free: () => void }, before?: string) {
  let r: ReturnType<typeof on> | null = null
  map.addLayer({
    id, type: 'custom', renderingMode: '2d',
    onAdd: (_, gl) => { r = on(gl as GL) },
    render: (gl, a) => { begin(gl as GL); const c = gl.canvas as HTMLCanvasElement, k = c.width / (c.clientWidth || c.width); r?.draw(gl as GL, local(a.defaultProjectionData.mainMatrix as unknown as number[]), [c.width / 2 / k, c.height / 2 / k]) },
    onRemove: () => { r?.free(); r = null },
  }, before)
  return () => { if ((map as any).style && map.getLayer(id)) map.removeLayer(id) }
}

/* ---------- Whole-day paths ---------- */
const days = new Map<string, Promise<Float32Array>>()
function dayPaths(day: string) {
  if (!days.has(day)) {
    const p = fetch(asset(`archive/${day}/paths.json`)).then((r) => { if (!r.ok) throw new Error('missing'); return r.json() }).then((all: number[][]) => {
      const d = new Float32Array(all.reduce((n, p) => n + p.length / 4 - 1, 0) * 11)
      let k = 0
      for (const p of all) {
        let [t, a, o, z] = p, x = mx(o / 1e4) - O[0], y = my(a / 1e4) - O[1]
        for (let i = 4; i < p.length; i += 4) {
          const t1 = t + p[i]; a += p[i + 1]; o += p[i + 2]; const z1 = z + p[i + 3], x1 = mx(o / 1e4) - O[0], y1 = my(a / 1e4) - O[1]
          d.set([x, y, z * 100, x1, y1, z1 * 100, 0, 0, 0, t * 10 / 60, t1 * 10 / 60], k); k += 11
          t = t1; z = z1; x = x1; y = y1
        }
      }
      return d
    })
    p.catch(() => days.delete(day))
    days.set(day, p)
  }
  return days.get(day)!
}
/** Every recorded flight path of one day, coloured by altitude. `minute` hides anything flown later. */
export function DayPaths({ day, minute, three, onState }: { day: string; minute: number; three: boolean; onState: (s: 'loading' | 'ready' | 'error') => void }) {
  const map = useMap()!
  const st = useRef({ minute, three, lift: three ? 1 : 0, data: null as Float32Array | null, dirty: false })
  st.current.minute = minute; st.current.three = three
  useEffect(() => { map.triggerRepaint() }, [map, minute, three])
  useEffect(() => {
    let live = true
    onState('loading')
    dayPaths(day).then((d) => { if (live) { st.current.data = d; st.current.dirty = true; onState('ready'); map.triggerRepaint() } }, () => live && onState('error'))
    return () => { live = false }
  }, [map, day]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    st.current.dirty = true
    return add(map, 'day-paths', (gl) => {
      const pr = program(gl, LINE_V, LINE_F), b = batch(gl, QUAD, 2, SEG)
      return {
        draw(gl, m, px) {
          const s = st.current
          if (s.dirty && s.data) { b.set(s.data); s.dirty = false }
          const to = s.three ? 1 : 0
          if (s.lift !== to) { s.lift = getSettings().motion ? s.lift + Math.sign(to - s.lift) * Math.min(0.045, Math.abs(to - s.lift)) : to; map.triggerRepaint() }
          gl.useProgram(pr.p)
          gl.uniformMatrix4fv(pr.u('uM'), false, m); gl.uniform1f(pr.u('uZ'), ZF * s.lift); gl.uniform2f(pr.u('uPx'), ...px)
          gl.uniform1f(pr.u('uRamp'), 1); gl.uniform1fv(pr.u('uFt'), RAMP_FT); gl.uniform3fv(pr.u('uCol'), RAMP.flatMap(rgb)); gl.uniform1f(pr.u('uT'), s.minute)
          gl.uniform1f(pr.u('uW'), 1.1 + Math.max(0, map.getZoom() - 9) * 0.35); gl.uniform1f(pr.u('uA'), Math.min(0.42, 0.2 + Math.max(0, map.getZoom() - 9) * 0.06)); gl.uniform1f(pr.u('uSoft'), 0)
          b.draw(gl.TRIANGLE_STRIP)
        },
        free() { b.free(); gl.deleteProgram(pr.p) },
      }
    }, ['ac-trail-l', 'ac-3d'].find((l) => map.getLayer(l)))
  }, [map])
  return null
}

/* ---------- Aircraft at their height ---------- */
const COL = Object.fromEntries(Object.entries({ ...FLOW_COLOR, selected: '#ffcf8f' }).map(([k, v]) => [k, rgb(v)]))
export function Aircraft3D({ filter, selected, onSelect, onHover, trails }: Parameters<typeof import('./AircraftLayer').AircraftLayer>[0]) {
  const map = useMap()!
  const st = useRef({ filter, selected, trails, onSelect, onHover })
  st.current = { filter, selected, trails, onSelect, onHover }
  useEffect(() => {
    let lift = getSettings().motion ? 0 : 1, matrix: Float32Array | null = null
    let spots: { hex: string; x: number; y: number; z: number }[] = []
    let buf: { walls: Float32Array; lines: Float32Array; sel: Float32Array; planes: Float32Array } | null = null, dirty = false
    const build = () => {
      const { filter, selected, trails } = st.current, t = simNow(), smooth = getSettings().motion
      const lines: number[] = [], sel: number[] = [], walls: number[] = [], planes: number[] = []
      const unit = 1 / (512 * 2 ** map.getZoom()), px = 11 + Math.max(0, map.getZoom() - 9) * 4.5
      spots = []
      for (const a of getTraffic().aircraft) {
        const me = a.hex === selected
        if (!me && !filter(a)) continue
        const p = positionAt(a, t, smooth), next = (a as { next?: Aircraft }).next
        const alt = a.ground ? 0 : next && smooth && next.t > a.t ? a.alt + (next.alt - a.alt) * Math.min(1, (t - a.t) / (next.t - a.t)) : a.alt + (smooth ? (a.vr / 60) * Math.min(25, Math.max(0, t - a.t)) : 0)
        const x = mx(p.lon) - O[0], y = my(p.lat) - O[1], z = Math.max(0, alt), c = COL[me ? 'selected' : a.flow.kind], sh = shapeFor(a.type, a.category)
        spots.push({ hex: a.hex, x, y, z })
        const bank = Math.max(-45, Math.min(45, a.roll ?? 0)) * Math.PI / 180, climb = a.ground ? 0 : Math.atan2(a.vr, Math.max(60, a.gs) * 101.27) * 2.5
        planes.push(x, y, z, (p.trk * Math.PI) / 180, bank, climb, unit * px * (me ? 1.35 : 1) * (sh === 'wide' ? 1.25 : sh === 'light' || sh === 'heli' ? 0.7 : 1) * (a.ground ? 0.6 : 1), ...c)
        if (a.ground) continue
        lines.push(x, y, 0, x, y, z, ...c, 0.12, 0.5)
        if (!me && !trails) continue
        const span = me ? 900 : 300, pts = a.trail.filter((q) => q.t > t - span && !q.ground)
        let q0: number[] | null = null
        const fade = (at: number) => Math.max(0, 1 - (t - at) / span)
        for (const q of [...pts, { lat: p.lat, lon: p.lon, alt: z, t }]) {
          const q1 = [mx(q.lon) - O[0], my(q.lat) - O[1], q.alt, fade(q.t)]
          if (q0) { const s = [q0[0], q0[1], q0[2], q1[0], q1[1], q1[2], ...c, q0[3], q1[3]]; const k = me ? 1 : a.flow.kind === 'overflight' ? 0.3 : 0.85; walls.push(...s.slice(0, 9), q0[3] * k, q1[3] * k); (me ? sel : lines).push(...s) }
          q0 = q1
        }
      }
      buf = { walls: new Float32Array(walls), lines: new Float32Array(lines), sel: new Float32Array(sel), planes: new Float32Array(planes) }; dirty = true
      map.triggerRepaint()
    }
    const remove = add(map, 'ac-3d', (gl) => {
      const lp = program(gl, LINE_V, LINE_F), wp = program(gl, WALL_V, FLAT_F), pp = program(gl, PLANE_V, FLAT_F)
      const lb = batch(gl, QUAD, 2, SEG), sb = batch(gl, QUAD, 2, SEG), wb = batch(gl, QUAD, 2, SEG), pb = batch(gl, MESH, 4, [3, 4, 3])
      return {
        draw(gl, m, px) {
          matrix = m
          if (!buf) return
          if (dirty) { lb.set(buf.lines); sb.set(buf.sel); wb.set(buf.walls); pb.set(buf.planes); dirty = false }
          if (lift < 1) { lift = Math.min(1, lift + 0.045); map.triggerRepaint() }
          const z = ZF * lift * lift * (3 - 2 * lift)
          for (const p of [wp, lp, pp]) { gl.useProgram(p.p); gl.uniformMatrix4fv(p.u('uM'), false, m); gl.uniform1f(p.u('uZ'), z) }
          gl.useProgram(wp.p); wb.draw(gl.TRIANGLE_STRIP)
          gl.useProgram(lp.p); gl.uniform2f(lp.u('uPx'), ...px); gl.uniform1f(lp.u('uRamp'), 0)
          const line = (b: typeof lb, w: number, a: number, soft: number) => { gl.uniform1f(lp.u('uW'), w); gl.uniform1f(lp.u('uA'), a); gl.uniform1f(lp.u('uSoft'), soft); b.draw(gl.TRIANGLE_STRIP) }
          line(lb, 1.3, 0.85, 0); line(sb, 9, 0.45, 1); line(sb, 1.8, 1, 0)
          gl.useProgram(pp.p); pb.draw(gl.TRIANGLES)
        },
        free() { for (const b of [lb, sb, wb, pb]) b.free(); for (const p of [lp, wp, pp]) gl.deleteProgram(p.p) },
      }
    })
    build()
    let raf = 0, last = 0
    const loop = (n: number) => { raf = requestAnimationFrame(loop); if (n - last < (getSettings().motion ? 60 : 1000)) return; last = n; build() }
    raf = requestAnimationFrame(loop)
    /** Nearest aircraft on screen, at its drawn height. */
    const at = (p: ml.Point, reach: number) => {
      const m = matrix, c = map.getCanvas()
      if (!m) return null
      let best: string | null = null, d = reach
      for (const s of spots) {
        const z = s.z * ZF * lift, w = m[3] * s.x + m[7] * s.y + m[11] * z + m[15]
        if (w <= 0) continue
        const X = ((m[0] * s.x + m[4] * s.y + m[8] * z + m[12]) / w * 0.5 + 0.5) * c.clientWidth, Y = (0.5 - (m[1] * s.x + m[5] * s.y + m[9] * z + m[13]) / w * 0.5) * c.clientHeight
        const e = Math.hypot(X - p.x, Y - p.y)
        if (e < d) { d = e; best = s.hex }
      }
      return best
    }
    const click = (e: ml.MapMouseEvent) => st.current.onSelect(at(e.point, 26))
    const move = (e: ml.MapMouseEvent) => { const h = at(e.point, 18); map.getCanvas().style.cursor = h ? 'pointer' : ''; st.current.onHover(h ? { hex: h, x: e.point.x, y: e.point.y } : null) }
    const out = () => st.current.onHover(null)
    map.on('click', click); map.on('mousemove', move); map.on('mouseout', out)
    return () => { cancelAnimationFrame(raf); map.off('click', click); map.off('mousemove', move); map.off('mouseout', out); remove() }
  }, [map])
  return null
}

/** Tilts and turns the map in 3D, follows an aircraft, or circles slowly. A drag by the user always wins. */
export function Camera({ three, follow, orbit, stop }: { three: boolean; follow: Aircraft | null; orbit: boolean; stop: () => void }) {
  const map = useMap()!
  const st = useRef({ follow, stop }); st.current = { follow, stop }
  const was = useRef(false)
  useEffect(() => {
    if (three) {
      map.setMaxPitch(78); map.dragRotate.enable(); map.touchZoomRotate.enableRotation(); map.touchPitch.enable()
      map.setSky({ 'sky-color': '#071226', 'horizon-color': '#28507f', 'fog-color': '#0b1b35', 'sky-horizon-blend': 0.7, 'horizon-fog-blend': 0.8, 'fog-ground-blend': 0.75 })
      was.current = true
      if (!st.current.follow) map.easeTo({ pitch: 58, bearing: -24, duration: getSettings().motion ? 1400 : 0 })
    } else {
      map.dragRotate.disable(); map.touchZoomRotate.disableRotation(); map.touchPitch.disable()
      if (was.current) map.easeTo({ pitch: 0, bearing: 0, duration: getSettings().motion ? 900 : 0 })
    }
  }, [map, three])
  useEffect(() => {
    const halt = (e: { originalEvent?: unknown }) => { if (e.originalEvent) st.current.stop() }
    map.on('dragstart', halt)
    return () => { map.off('dragstart', halt) }
  }, [map])
  const hex = follow?.hex
  useEffect(() => {
    if (!hex && !orbit) return
    let raf = 0, last = performance.now(), begun = last
    const from = { c: map.getCenter(), z: map.getZoom(), p: map.getPitch(), b: map.getBearing() }
    let zoom: number | null = null
    const stopZoom = () => { zoom = NaN } // the user chose a zoom, so keep it
    map.on('wheel', stopZoom); map.on('touchstart', stopZoom)
    let brg = from.b
    const loop = (n: number) => {
      raf = requestAnimationFrame(loop)
      const motion = getSettings().motion
      if (!motion && n - last < 1000 && n !== begun) return
      const dt = Math.min(0.1, (n - last) / 1000); last = n
      const a = st.current.follow
      if (!a) { if (orbit && motion && !map.isMoving()) map.jumpTo({ bearing: map.getBearing() + dt * 2.5 }); return }
      const p = positionAt(a, simNow(), motion), k = motion ? Math.min(1, (n - begun) / 1400) : 1, s = k * k * (3 - 2 * k)
      if (zoom === null) {
        // Close enough to see the aircraft, far enough that its raised height still fits on screen.
        const room = map.getContainer().clientHeight * 0.3, up = Math.max(1500, a.alt) * ZF * Math.sin((70 * Math.PI) / 180)
        zoom = three ? Math.max(8.4, Math.min(12.6, Math.log2(room / (512 * up)))) : Math.max(from.z, 10.5)
      }
      let d = ((p.trk - brg + 540) % 360) - 180
      brg += d * (motion ? Math.min(1, dt * 1.2) : 1)
      map.jumpTo({
        center: [from.c.lng + (p.lon - from.c.lng) * s, from.c.lat + (p.lat - from.c.lat) * s],
        ...(Number.isFinite(zoom) && k < 1 ? { zoom: from.z + (zoom - from.z) * s } : !motion && Number.isFinite(zoom) && begun ? { zoom } : {}),
        ...(three ? { pitch: k < 1 ? from.p + (70 - from.p) * s : map.getPitch(), bearing: brg } : {}),
      })
      if (!motion) { zoom = NaN; begun = 0 }
    }
    raf = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(raf); map.off('wheel', stopZoom); map.off('touchstart', stopZoom) }
  }, [map, hex, orbit, three])
  return null
}
