import { useSyncExternalStore } from 'react'

export interface Settings {
  /** Seasonal look: snow, frost, aurora and winter scenery. */
  winter: boolean
  /** All decorative and interpolated motion. */
  motion: boolean
  /** Address of the live-data relay (see worker/), if the visitor supplied their own. */
  relay: string
  overlays: Record<string, boolean>
}

const KEY = 'northstar.settings'
const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
const defaults: Settings = { winter: true, motion: !reduced, relay: '', overlays: {} }

function load(): Settings {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return defaults
  }
}

let state = load()
const subs = new Set<() => void>()

function apply() {
  document.documentElement.dataset.winter = state.winter ? 'on' : 'off'
  document.documentElement.dataset.motion = state.motion ? 'on' : 'off'
}
if (typeof document !== 'undefined') apply()

export function setSettings(p: Partial<Settings>) {
  state = { ...state, ...p }
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* private browsing: keep in memory */ }
  apply()
  subs.forEach((f) => f())
}
export const getSettings = () => state
export const useSettings = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => state)
