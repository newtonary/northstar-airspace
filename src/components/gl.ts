import type * as ml from 'maplibre-gl'

/** Shared WebGL parts for layers that must draw on the flat map and on the globe. */
export type GL = WebGL2RenderingContext
const FT = 0.3048, EARTH = 6371008.8, AROUND = 40075016.7
export const mx = (lon: number) => (lon + 180) / 360
export const my = (lat: number) => 0.5 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / (2 * Math.PI)
export const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)

/** Heights are drawn larger than distances, or a 3,000 ft circuit would look flat. Zoomed out to the globe they need more help still. */
export const exaggeration = (zoom: number) => 5 + 10 * Math.max(0, Math.min(1, (7 - zoom) / 4))

/**
 * Positions are mercator offsets from a local origin `uO` plus a height in feet, which keeps 32-bit numbers accurate to centimetres
 * when zoomed in. On the globe the same offset is turned into a point on the unit sphere; MapLibre blends the two near zoom 11.
 */
export const HEAD = `#version 300 es
precision highp float;
uniform mat4 uM, uG; uniform float uZ, uR, uB, uS; uniform vec2 uO; uniform vec4 uEye;
const float PI=3.14159265358979;
vec3 ball(vec2 m, out vec3 e, out vec3 n){ vec2 w=uO+m; float lo=(w.x*2.-1.)*PI, la=2.*atan(exp(PI-w.y*2.*PI))-PI*.5; float cl=cos(la), sl=sin(la), cg=cos(lo), sg=sin(lo);
  e=vec3(cg,0.,-sg); n=vec3(-sl*sg,cl,-sl*cg); return vec3(cl*sg,sl,cl*cg); }
/** Hidden when the line of sight to the camera passes through the Earth. */
bool hid(vec3 p){ if(uB<=.5||uEye.w<.5) return false; vec3 d=normalize(uEye.xyz-p); float b=dot(p,d); return b<0.&&b*b-(dot(p,p)-.9995)>0.; }
/** m: offset, z: height in feet, q: a further offset in mercator units, east, north and up. */
vec4 proj(vec2 m, float z, vec3 q, out bool h){
  h=false; vec4 f=uM*vec4(m.x+q.x,m.y-q.y,z*uZ+q.z,1.); if(uB<=0.) return f;
  vec3 e,n,s=ball(m,e,n); vec3 g=s*(1.+z*uR)+(e*q.x+n*q.y+s*q.z)*uS; h=hid(g); vec4 r=uG*vec4(g,1.);
  return uB>=1.?r:mix(f,r,uB); }
`
/** Screen-space lines, one instance per segment, clipped just in front of the camera. */
export const LINE_V = HEAD + `
layout(location=0) in vec2 q; layout(location=1) in vec3 A; layout(location=2) in vec3 B; layout(location=3) in vec3 C; layout(location=4) in vec2 E;
uniform vec2 uPx; uniform float uW; uniform float uRamp; uniform float uFt[6]; uniform vec3 uCol[6];
out vec3 c; out float e; out float s;
vec3 ramp(float z){ vec3 r=uCol[0]; for(int i=0;i<5;i++) r=mix(r,uCol[i+1],clamp((z-uFt[i])/(uFt[i+1]-uFt[i]),0.,1.)); return r; }
void main(){
  bool h1,h2; vec4 a=proj(A.xy,A.z,vec3(0.),h1), b=proj(B.xy,B.z,vec3(0.),h2); float m=1e-3;
  if((a.w<m&&b.w<m)||h1||h2){ gl_Position=vec4(2.,2.,2.,1.); return; }
  if(a.w<m) a=mix(b,a,(b.w-m)/(b.w-a.w)); if(b.w<m) b=mix(a,b,(a.w-m)/(a.w-b.w));
  vec2 d=(b.xy/b.w-a.xy/a.w)*uPx; float l=length(d); d=l>1e-4?d/l:vec2(1.,0.);
  vec4 p=mix(a,b,q.x); p.xy+=vec2(-d.y,d.x)*q.y*uW/uPx*p.w;
  gl_Position=vec4(p.xy,0.,p.w); e=mix(E.x,E.y,q.x); s=q.y; c=uRamp>.5?ramp(mix(A.z,B.z,q.x)):C;
}`
export const LINE_F = `#version 300 es
precision highp float; in vec3 c; in float e; in float s; out vec4 o; uniform float uA; uniform float uT; uniform float uRamp; uniform float uSoft;
void main(){ float a=uA*(uSoft>.5?exp(-4.*s*s):1.-smoothstep(.55,1.,abs(s)));
  if(uRamp>.5){ if(e>uT) discard; float k=clamp(1.-(uT-e)/90.,0.,1.); a*=1.+1.6*k*k; } else a*=e;
  a=min(a,1.); o=vec4(c*a,a); }`
/** A translucent curtain from each trail segment to the ground. */
export const WALL_V = HEAD + `
layout(location=0) in vec2 q; layout(location=1) in vec3 A; layout(location=2) in vec3 B; layout(location=3) in vec3 C; layout(location=4) in vec2 E;
out vec3 c; out float a; void main(){ bool h; vec3 p=mix(A,B,q.x); float up=q.y*.5+.5; gl_Position=proj(p.xy,p.z*up,vec3(0.),h); if(h) gl_Position=vec4(2.,2.,2.,1.); else gl_Position.z=0.; c=C; a=mix(E.x,E.y,q.x)*(.03+.25*up*up); }`
export const FLAT_F = `#version 300 es
precision highp float; in vec3 c; in float a; out vec4 o; void main(){ o=vec4(c*a,a); }`

export function program(gl: GL, v: string, f: string) {
  const p = gl.createProgram()!
  for (const [k, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const h = gl.createShader(k)!; gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.warn('Map layer:', gl.getShaderInfoLog(h)); gl.attachShader(p, h) }
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.warn('Map layer:', gl.getProgramInfoLog(p))
  const at = new Map<string, WebGLUniformLocation | null>()
  return { p, u: (n: string) => { if (!at.has(n)) at.set(n, gl.getUniformLocation(p, n)); return at.get(n)! } }
}
export type Program = ReturnType<typeof program>
/** Instanced geometry: one shared mesh in slot 0 and per-instance values after it. */
export function batch(gl: GL, mesh: Float32Array, width: number, parts: number[]) {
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
export const QUAD = new Float32Array([0, -1, 1, -1, 0, 1, 1, 1])
export const SEG = [3, 3, 3, 2]

/** Everything a layer needs to place points for one frame. */
export interface View { flat: ArrayLike<number>; globe: ArrayLike<number> | null; blend: number; eye: number[]; px: [number, number]; zoom: number; cos: number }
/** Mercator height per foot, and Earth radii per foot, both before exaggeration. */
export const lift = (v: View) => ({ z: FT / (AROUND * v.cos), r: FT / EARTH })
/** The flat matrix moved to a local origin, in double precision until the last step. */
export function shifted(m: ArrayLike<number>, o: readonly [number, number]) {
  const r = new Float32Array(16)
  for (let i = 0; i < 12; i++) r[i] = m[i]
  for (let i = 0; i < 4; i++) r[12 + i] = m[i] * o[0] + m[4 + i] * o[1] + m[12 + i]
  return r
}
export function aim(gl: GL, p: Program, v: View, o: readonly [number, number], height: number) {
  const k = lift(v), e = v.globe ? v.eye : [0, 0, 0, 0]
  gl.useProgram(p.p)
  gl.uniformMatrix4fv(p.u('uM'), false, shifted(v.flat, o)); gl.uniformMatrix4fv(p.u('uG'), false, v.globe ? new Float32Array(v.globe) : new Float32Array(16))
  gl.uniform1f(p.u('uZ'), k.z * height); gl.uniform1f(p.u('uR'), k.r * height); gl.uniform1f(p.u('uB'), v.blend); gl.uniform1f(p.u('uS'), 2 * Math.PI * v.cos)
  gl.uniform2f(p.u('uO'), o[0], o[1]); gl.uniform4f(p.u('uEye'), e[0], e[1], e[2], e[3])
}
/** The same projection in JavaScript, for finding what is under the pointer. Returns pixels, or null when out of sight. */
export function toScreen(v: View, x: number, y: number, ft: number, height: number): [number, number] | null {
  const k = lift(v), m = v.flat, z = ft * k.z * height
  let c = [0, 1, 3].map((i) => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i])
  if (v.globe && v.blend > 0) {
    const lo = (x * 2 - 1) * Math.PI, la = 2 * Math.atan(Math.exp(Math.PI - y * 2 * Math.PI)) - Math.PI / 2, r = 1 + ft * k.r * height
    const p = [Math.cos(la) * Math.sin(lo) * r, Math.sin(la) * r, Math.cos(la) * Math.cos(lo) * r], g = v.globe
    if (v.eye[3] > 0.5 && v.blend > 0.5) {
      const d = [0, 1, 2].map((i) => v.eye[i] - p[i]), l = Math.hypot(...d), b = (p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / l
      if (b < 0 && b * b - (r * r - 0.9995) > 0) return null
    }
    const q = [0, 1, 3].map((i) => g[i] * p[0] + g[4 + i] * p[1] + g[8 + i] * p[2] + g[12 + i])
    c = v.blend >= 1 ? q : c.map((a, i) => a + (q[i] - a) * v.blend)
  }
  if (c[2] <= 0) return null
  return [(c[0] / c[2] + 1) * v.px[0], (1 - c[1] / c[2]) * v.px[1]]
}

export function add(map: ml.Map, id: string, on: (gl: GL) => { draw: (gl: GL, v: View) => void; free: () => void }, before?: string) {
  let r: ReturnType<typeof on> | null = null
  map.addLayer({
    id, type: 'custom', renderingMode: '2d',
    onAdd: (_, gl) => { r = on(gl as GL) },
    render: (g, a) => {
      const gl = g as GL
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.STENCIL_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      const c = gl.canvas as HTMLCanvasElement, k = c.width / (c.clientWidth || c.width), d = a.defaultProjectionData as any, on = d.projectionTransition > 0
      // The clipping plane sits where the horizon does, so its distance from the centre gives the camera's.
      const q = d.clippingPlane as number[] | undefined, n = q ? Math.hypot(q[0], q[1], q[2]) : 0, s = q && n ? -q[3] / n : 0
      r?.draw(gl, {
        flat: on ? d.fallbackMatrix : d.mainMatrix, globe: on ? d.mainMatrix : null, blend: on ? d.projectionTransition : 0,
        eye: q && s > 0.01 && s < 1 ? [q[0] / n / s, q[1] / n / s, q[2] / n / s, 1] : [0, 0, 0, 0],
        px: [c.width / 2 / k, c.height / 2 / k], zoom: map.getZoom(), cos: Math.cos((map.getCenter().lat * Math.PI) / 180),
      })
    },
    onRemove: () => { r?.free(); r = null },
  }, before)
  return () => { if ((map as any).style && map.getLayer(id)) map.removeLayer(id) }
}
