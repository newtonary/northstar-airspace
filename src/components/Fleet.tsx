import { useEffect, useRef } from 'react'
import type * as ml from 'maplibre-gl'
import { useMap } from './MapView'
import { add, aim, batch, exaggeration, FLAT_F, HEAD, LINE_F, LINE_V, mx, my, program, QUAD, rgb, SEG, toScreen, WALL_V, type View } from './gl'
import { mesh, paint, SHAPES, SIZE, type Shape } from '@/lib/planform'
import { getTraffic, positionAt, simNow, type Aircraft } from '@/services/traffic'
import { getSettings } from '@/lib/settings'

export const FLOW_COLOR = { arrival: '#7cc8ff', departure: '#c2acff', overflight: '#dfeaf8', ground: '#6f88a8' } as const
export const ALERT = '#ff6b66'
/** Low is bright amber, high is deep blue: lightness falls steadily with altitude. */
export const RAMP = ['#ffe3a3', '#ffb066', '#ea7f86', '#a96fc6', '#5b7be0', '#3a63b8']
export const RAMP_FT = [0, 3000, 8000, 15000, 25000, 38000]
/** Role colours: the site's four chart colours, with the plain tone for everything else. */
export const ROLE = { passenger: '#9fd0f7', cargo: '#e29a4c', military: '#3fc2a4', helicopter: '#d08bea', other: '#a9bcd4' }
export type Tint = 'flow' | 'altitude' | 'role'
export const roleOf = (a: Aircraft): keyof typeof ROLE => (a.mil ? 'military' : a.cargo ? 'cargo' : a.klass === 'helicopter' ? 'helicopter' : a.klass === 'airliner' || a.klass === 'regional' ? 'passenger' : 'other')
const C = { flow: Object.fromEntries(Object.entries(FLOW_COLOR).map(([k, v]) => [k, rgb(v)])), role: Object.fromEntries(Object.entries(ROLE).map(([k, v]) => [k, rgb(v)])), ramp: RAMP.map(rgb), alert: rgb(ALERT), pick: rgb('#ffcf8f') }
function rampAt(ft: number) {
  let i = 0
  while (i < 4 && ft > RAMP_FT[i + 1]) i++
  const k = Math.max(0, Math.min(1, (ft - RAMP_FT[i]) / (RAMP_FT[i + 1] - RAMP_FT[i]))), a = C.ramp[i], b = C.ramp[i + 1]
  // Lifted a little, so that the high blues still stand out from the map as small symbols.
  return [0, 1, 2].map((j) => Math.min(1, (a[j] + (b[j] - a[j]) * k) * 1.12 + 0.06))
}

/* ---------- Symbol sheet ---------- */
const CELL = 128, COLS = 8, ROWS = Math.ceil((SHAPES.length + 1) / COLS), IN = 104, INDEX = Object.fromEntries(SHAPES.map((s, i) => [s, i])) as Record<Shape, number>, RING = SHAPES.length
let sheet: Uint8Array | null = null
/** One texture with every symbol: red is the body, green the body with its dark edge, blue a soft glow. */
function symbols() {
  if (sheet) return sheet
  const w = CELL * COLS, h = CELL * ROWS
  const draw = (f: (g: CanvasRenderingContext2D, s: Shape) => void, ring: (g: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h
    const g = c.getContext('2d', { willReadFrequently: true })!
    const cell = (i: number, d: () => void) => { g.save(); g.beginPath(); g.rect((i % COLS) * CELL, Math.floor(i / COLS) * CELL, CELL, CELL); g.clip(); g.translate(((i % COLS) + 0.5) * CELL, (Math.floor(i / COLS) + 0.5) * CELL); d(); g.restore() }
    SHAPES.forEach((s, i) => cell(i, () => f(g, s))); cell(RING, () => ring(g))
    return g.getImageData(0, 0, w, h).data
  }
  const hoop = (lw: number) => (g: CanvasRenderingContext2D) => { g.strokeStyle = '#fff'; g.lineWidth = lw; g.beginPath(); g.arc(0, 0, 50, 0, 7); g.stroke() }
  const a = draw((g, s) => paint(g, s, IN, '#fff', '#000', 3), hoop(5))
  const b = draw((g, s) => { g.shadowColor = '#fff'; g.shadowBlur = 16; g.shadowOffsetX = 4000; g.translate(-4000, 0); g.beginPath(); paint(g, s, IN, '#fff', '#fff', 1) }, (g) => { g.shadowColor = '#fff'; g.shadowBlur = 12; hoop(5)(g) })
  sheet = new Uint8Array(w * h * 4)
  for (let i = 0; i < w * h * 4; i += 4) { sheet[i] = (a[i] * a[i + 3]) / 255; sheet[i + 1] = a[i + 3]; sheet[i + 2] = b[i + 3]; sheet[i + 3] = 255 }
  return sheet
}
const ICON_V = HEAD + `
layout(location=0) in vec2 v; layout(location=1) in vec3 P; layout(location=2) in vec4 R; layout(location=3) in vec3 C;
uniform vec2 uGrid; out vec3 c; out vec2 uv; out float g;
void main(){ float ch=cos(R.x), sh=sin(R.x); vec2 p=v*R.y*${(CELL / IN).toFixed(4)}; bool h;
  gl_Position=proj(P.xy,P.z,vec3(p.x*ch+p.y*sh,-p.x*sh+p.y*ch,0.),h); if(h) gl_Position=vec4(2.,2.,2.,1.); else gl_Position.z=0.;
  c=C; g=R.w; float i=R.z; uv=(vec2(mod(i,uGrid.x),floor(i/uGrid.x))+.5+vec2(v.x,-v.y)*.496)/uGrid; }`
const ICON_F = `#version 300 es
precision highp float; in vec3 c; in vec2 uv; in float g; out vec4 o; uniform sampler2D uTex;
void main(){ vec4 t=texture(uTex,uv,-.6); float halo=t.b*(1.-t.g)*g; o=vec4(c*(t.r+halo)+vec3(.012,.055,.12)*(t.g-t.r),t.g+halo*.55); }`
const SOLID_V = HEAD + `
layout(location=0) in vec4 v; layout(location=1) in vec3 P; layout(location=2) in vec4 R; layout(location=3) in vec3 C;
out vec3 c; out float a;
void main(){ float cb=cos(R.y), sb=sin(R.y), cg=cos(R.z), sg=sin(R.z), ch=cos(R.x), sh=sin(R.x); bool h;
  vec3 p=vec3(v.x*cb+v.z*sb, v.y, -v.x*sb+v.z*cb); p=vec3(p.x, p.y*cg-p.z*sg, p.y*sg+p.z*cg); p=vec3(p.x*ch+p.y*sh,-p.x*sh+p.y*ch,p.z)*R.w;
  gl_Position=proj(P.xy,P.z,p,h); if(h) gl_Position=vec4(2.,2.,2.,1.); c=C*v.w; a=1.; }`
const SQUARE = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])

/** Half the drawn size of a symbol in pixels. Real size matters, but softly: an A380 is about twice a Cessna, not seven times. */
export const reach = (s: Shape, zoom: number) => {
  const z = [[0, 2.3], [2, 2.9], [3.4, 4.6], [5, 7.2], [7, 9.6], [9, 12.5], [11, 17], [14, 27], [17, 42]]
  let i = 0
  while (i < z.length - 2 && zoom > z[i + 1][0]) i++
  const base = z[i][1] + ((z[i + 1][1] - z[i][1]) * (Math.max(0, zoom) - z[i][0])) / (z[i + 1][0] - z[i][0])
  return base * Math.max(0.62, (SIZE[s] / 40) ** 0.42)
}

export interface FleetProps {
  filter: (a: Aircraft) => boolean; selected: string | null; onSelect: (hex: string | null) => void; onHover: (h: { hex: string; x: number; y: number } | null) => void
  trails: boolean; three: boolean; tint?: Tint
}
/**
 * Draws every aircraft in the world in one pass, flat or at its height, on the map or the globe. It runs on its own clock, outside React.
 * Far out, each is a symbol from the sheet; close in on the 3D map each becomes a small solid model of its type.
 */
export function Fleet(props: FleetProps) {
  const map = useMap()!
  const st = useRef({ ...props, tint: props.tint ?? 'flow' })
  st.current = { ...props, tint: props.tint ?? 'flow' }
  useEffect(() => {
    let up = st.current.three && !getSettings().motion ? 1 : 0, view: View | null = null
    let O: [number, number] = [mx(map.getCenter().lng), my(map.getCenter().lat)]
    let spots: { hex: string; x: number; y: number; z: number; r: number }[] = []
    let buf: { walls: Float32Array; lines: Float32Array; sel: Float32Array; icons: Float32Array; solids: Map<Shape, number[]> } | null = null, dirty = false
    const height = (zoom: number) => exaggeration(zoom) * up * up * (3 - 2 * up)
    const build = () => {
      const { filter, selected, trails, three, tint } = st.current, t = simNow(), motion = getSettings().motion, zoom = map.getZoom(), c = map.getCenter()
      const ox = mx(c.lng), oy = my(Math.max(-84, Math.min(84, c.lat))), unit = 1 / (512 * 2 ** zoom), detail = zoom > 6.4
      const lines: number[] = [], sel: number[] = [], walls: number[] = [], solids = new Map<Shape, number[]>(), list = getTraffic().fleet
      const pulse = motion ? (performance.now() / 1300) % 1 : 0.35
      // Beyond this many degrees nothing can be on screen.
      const far = zoom < 4 ? 400 : (Math.max(map.getContainer().clientWidth, map.getContainer().clientHeight) / 512) * (360 / 2 ** zoom) * (three ? 2.6 : 0.75), kx = Math.cos((c.lat * Math.PI) / 180)
      const icons: number[] = [], top: number[] = []
      spots = []
      let shown = 0
      for (const a of list) {
        const me = a.hex === selected
        if (!me && (Math.abs(a.lat - c.lat) > far || (Math.abs(((a.lon - c.lng + 540) % 360) - 180) * kx > far && far < 180) || !filter(a))) continue
        shown++
        const p = positionAt(a, t, motion)
        let dx = mx(p.lon) - ox; dx -= Math.round(dx)
        const x = dx, y = my(Math.max(-85, Math.min(85, p.lat))) - oy, z = a.ground ? 0 : Math.max(0, p.alt)
        const col = a.alert ? C.alert : me ? C.pick : tint === 'altitude' ? (a.ground ? C.flow.ground : rampAt(p.alt)) : tint === 'role' ? C.role[roleOf(a)] : C.flow[a.flow.kind]
        const px = reach(a.shape, zoom) * (me ? 1.3 : 1) * (a.ground ? 0.7 : 1), hdg = (p.trk * Math.PI) / 180, i = INDEX[a.shape]
        spots.push({ hex: a.hex, x: x + ox, y: y + oy, z, r: px })
        const solid = three && detail && a.shape !== 'dot'
        if (a.alert || me) { const r = px * (a.alert ? 1.5 + pulse * 1.6 : 1.75), k = a.alert ? 1 - pulse * 0.8 : 0.8; top.push(x, y, z, 0, r * unit, RING, 0.5, ...col.map((v) => v * k)) }
        if (solid) {
          let g = solids.get(a.shape)
          if (!g) solids.set(a.shape, (g = []))
          const bank = (Math.max(-45, Math.min(45, a.roll ?? 0)) * Math.PI) / 180, climb = a.ground ? 0 : Math.atan2(a.vr, Math.max(60, a.gs) * 101.27) * 2.5
          g.push(x, y, z, hdg, bank, climb, unit * px * 1.12, ...col)
        } else (me || a.alert ? top : icons).push(x, y, z, a.shape === 'balloon' ? 0 : hdg, unit * px, i, a.ground ? 0 : me ? 0.9 : zoom < 4 ? 0.3 : 0.5, ...col)
        if (a.ground || !detail && !me) continue
        if (three && detail) lines.push(x, y, 0, x, y, z, ...col, 0.12, 0.5)
        if (!me && (!trails || shown > 900)) continue
        const span = me ? 900 : 300, pts = a.trail
        let q0: number[] | null = null
        const fade = (at: number) => Math.max(0, 1 - (t - at) / span), k = me ? 1 : a.flow.kind === 'overflight' ? 0.3 : 0.85
        for (const q of [...pts, { lat: p.lat, lon: p.lon, alt: z, t, ground: false }]) {
          if (q.t < t - span || q.ground) continue
          let ex = mx(q.lon) - ox; ex -= Math.round(ex)
          const q1 = [ex, my(q.lat) - oy, q.alt, fade(q.t)]
          if (q0) { const s = [q0[0], q0[1], q0[2], q1[0], q1[1], q1[2], ...col]; if (three) walls.push(...s, q0[3] * k, q1[3] * k); (me ? sel : lines).push(...s, q0[3], q1[3]) }
          q0 = q1
        }
      }
      O = [ox, oy]
      buf = { walls: new Float32Array(walls), lines: new Float32Array(lines), sel: new Float32Array(sel), icons: new Float32Array(icons.length + top.length), solids }
      buf.icons.set(icons); buf.icons.set(top, icons.length)
      dirty = true
      map.triggerRepaint()
    }
    const remove = add(map, 'fleet', (gl) => {
      const lp = program(gl, LINE_V, LINE_F), wp = program(gl, WALL_V, FLAT_F), ip = program(gl, ICON_V, ICON_F), sp = program(gl, SOLID_V, FLAT_F)
      const lb = batch(gl, QUAD, 2, SEG), sb = batch(gl, QUAD, 2, SEG), wb = batch(gl, QUAD, 2, SEG), ib = batch(gl, SQUARE, 2, [3, 4, 3])
      const solids = new Map<Shape, ReturnType<typeof batch>>()
      const tex = gl.createTexture()
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, CELL * COLS, CELL * ROWS, 0, gl.RGBA, gl.UNSIGNED_BYTE, symbols()); gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      return {
        draw(gl, v) {
          view = v
          if (!buf) return
          if (dirty) {
            lb.set(buf.lines); sb.set(buf.sel); wb.set(buf.walls); ib.set(buf.icons)
            for (const s of buf.solids.keys()) if (!solids.has(s)) solids.set(s, batch(gl, mesh(s), 4, [3, 4, 3]))
            for (const [s, b] of solids) b.set(new Float32Array(buf.solids.get(s) ?? []))
            dirty = false
          }
          const to = st.current.three ? 1 : 0
          if (up !== to) { up = getSettings().motion ? up + Math.sign(to - up) * Math.min(0.045, Math.abs(to - up)) : to; map.triggerRepaint() }
          const h = height(v.zoom)
          aim(gl, wp, v, O, h); wb.draw(gl.TRIANGLE_STRIP)
          aim(gl, lp, v, O, h); gl.uniform2f(lp.u('uPx'), ...v.px); gl.uniform1f(lp.u('uRamp'), 0)
          const line = (b: typeof lb, w: number, a: number, soft: number) => { gl.uniform1f(lp.u('uW'), w); gl.uniform1f(lp.u('uA'), a); gl.uniform1f(lp.u('uSoft'), soft); b.draw(gl.TRIANGLE_STRIP) }
          line(lb, 1.3, 0.8, 0); line(sb, 9, 0.45, 1); line(sb, 1.8, 1, 0)
          aim(gl, sp, v, O, h)
          for (const b of solids.values()) b.draw(gl.TRIANGLES)
          aim(gl, ip, v, O, h); gl.uniform2f(ip.u('uGrid'), COLS, ROWS); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(ip.u('uTex'), 0)
          ib.draw(gl.TRIANGLE_STRIP)
        },
        free() { for (const b of [lb, sb, wb, ib, ...solids.values()]) b.free(); for (const p of [lp, wp, ip, sp]) gl.deleteProgram(p.p); gl.deleteTexture(tex) },
      }
    })
    build()
    let raf = 0, last = 0
    const loop = (n: number) => { raf = requestAnimationFrame(loop); const z = map.getZoom(); if (n - last < (!getSettings().motion ? 1000 : z < 4 ? 240 : z < 6.4 ? 120 : 60)) return; last = n; build() }
    raf = requestAnimationFrame(loop)
    /** Nearest aircraft on screen, at its drawn height. */
    const at = (p: ml.Point, slack: number) => {
      if (!view) return null
      let best: string | null = null, d = 1e9
      const h = height(view.zoom)
      for (const s of spots) { const q = toScreen(view, s.x, s.y, s.z, h); if (!q) continue; const e = Math.hypot(q[0] - p.x, q[1] - p.y); if (e < d && e < s.r + slack) { d = e; best = s.hex } }
      return best
    }
    const click = (e: ml.MapMouseEvent) => st.current.onSelect(at(e.point, 9))
    let still = 0
    const move = (e: ml.MapMouseEvent) => { if (map.isMoving() || performance.now() - still < 40) return; still = performance.now(); const h = at(e.point, 4); map.getCanvas().style.cursor = h ? 'pointer' : ''; st.current.onHover(h ? { hex: h, x: e.point.x, y: e.point.y } : null) }
    const out = () => st.current.onHover(null)
    map.on('click', click); map.on('mousemove', move); map.on('mouseout', out); map.on('movestart', out)
    return () => { cancelAnimationFrame(raf); map.off('click', click); map.off('mousemove', move); map.off('mouseout', out); map.off('movestart', out); remove() }
  }, [map])
  return null
}
