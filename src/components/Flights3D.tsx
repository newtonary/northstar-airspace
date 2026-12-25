import { useEffect, useRef } from 'react'
import { useMap } from './MapView'
import { RAMP, RAMP_FT } from './Fleet'
import { add, aim, batch, exaggeration, LINE_F, LINE_V, mx, my, program, QUAD, rgb, SEG } from './gl'
import { positionAt, simNow, type Aircraft } from '@/services/traffic'
import { getSettings } from '@/lib/settings'
import { asset } from '@/lib/format'

const O = [mx(-79.6), my(43.65)] as const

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
        draw(gl, v) {
          const s = st.current
          if (s.dirty && s.data) { b.set(s.data); s.dirty = false }
          const to = s.three ? 1 : 0
          if (s.lift !== to) { s.lift = getSettings().motion ? s.lift + Math.sign(to - s.lift) * Math.min(0.045, Math.abs(to - s.lift)) : to; map.triggerRepaint() }
          aim(gl, pr, v, O, exaggeration(v.zoom) * s.lift); gl.uniform2f(pr.u('uPx'), ...v.px)
          gl.uniform1f(pr.u('uRamp'), 1); gl.uniform1fv(pr.u('uFt'), RAMP_FT); gl.uniform3fv(pr.u('uCol'), RAMP.flatMap(rgb)); gl.uniform1f(pr.u('uT'), s.minute)
          gl.uniform1f(pr.u('uW'), 1.1 + Math.max(0, map.getZoom() - 9) * 0.35); gl.uniform1f(pr.u('uA'), Math.min(0.42, 0.2 + Math.max(0, map.getZoom() - 9) * 0.06)); gl.uniform1f(pr.u('uSoft'), 0)
          b.draw(gl.TRIANGLE_STRIP)
        },
        free() { b.free(); gl.deleteProgram(pr.p) },
      }
    }, map.getLayer('fleet') ? 'fleet' : undefined)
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
      map.setProjection({ type: 'globe' })
      map.setSky({ 'sky-color': '#071226', 'horizon-color': '#28507f', 'fog-color': '#0b1b35', 'sky-horizon-blend': 0.7, 'horizon-fog-blend': 0.8, 'fog-ground-blend': 0.75, 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.75, 4, 0.55, 7, 0] })
      was.current = true
      // Tilt fades out as the camera pulls back, so that the whole Earth sits upright in view, and returns on the way in.
      let want = 58
      const flat = (z: number) => Math.max(0, Math.min(78, (z - 3.2) * 24))
      const keep = (e: { originalEvent?: unknown }) => { if (e.originalEvent && map.getZoom() > 6.4) want = map.getPitch() }
      map.on('pitchend', keep)
      map.setTransformCameraUpdate((n) => {
        const cap = flat(n.zoom)
        if (Math.abs(n.zoom - map.getZoom()) < 1e-4) return n.pitch > cap ? { pitch: cap } : {}
        return n.zoom < 6.6 ? { pitch: Math.min(want, cap) } : n.pitch > cap ? { pitch: cap } : {}
      })
      if (!st.current.follow) map.easeTo({ pitch: Math.min(58, flat(map.getZoom())), bearing: map.getZoom() > 5 ? -24 : 0, duration: getSettings().motion ? 1400 : 0 })
      return () => { map.off('pitchend', keep); map.setTransformCameraUpdate(null) }
    }
    map.dragRotate.disable(); map.touchZoomRotate.disableRotation(); map.touchPitch.disable()
    map.setProjection({ type: 'mercator' })
    if (was.current) map.easeTo({ pitch: 0, bearing: 0, duration: getSettings().motion ? 900 : 0 })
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
      if (zoom === null || (Number.isFinite(zoom) && motion && three && k === 1)) {
        // Close enough to see the aircraft, far enough that its raised height still fits on screen.
        const room = map.getContainer().clientHeight * 0.3, up = Math.max(1500, a.alt) * 5 * 0.3048 / (40075016.7 * Math.cos((a.lat * Math.PI) / 180)) * Math.sin((70 * Math.PI) / 180)
        const want = three ? Math.max(6.9, Math.min(12.6, Math.log2(room / (512 * up)))) : Math.max(from.z, 10.5)
        // Climbing or descending, the camera eases back or closer to keep the aircraft in frame.
        zoom = zoom === null ? want : zoom + (want - zoom) * Math.min(1, dt * 0.35)
      }
      let d = ((p.trk - brg + 540) % 360) - 180
      brg += d * (motion ? Math.min(1, dt * 1.2) : 1)
      map.jumpTo({
        center: [from.c.lng + (((p.lon - from.c.lng + 540) % 360) - 180) * s, from.c.lat + (p.lat - from.c.lat) * s],
        ...(Number.isFinite(zoom) && (k < 1 || (motion && three)) ? { zoom: from.z + (zoom! - from.z) * s } : !motion && Number.isFinite(zoom) && begun ? { zoom } : {}),
        ...(three ? { pitch: k < 1 ? from.p + (70 - from.p) * s : map.getPitch(), bearing: brg } : {}),
      })
      if (!motion) { zoom = NaN; begun = 0 }
    }
    raf = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(raf); map.off('wheel', stopZoom); map.off('touchstart', stopZoom) }
  }, [map, hex, orbit, three])
  return null
}
