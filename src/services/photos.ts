import { useEffect, useState } from 'react'
import { fetchJson, firstOf } from './health'

/** A photograph of one particular aircraft, with the credit its owner asks for. */
export interface Shot { src: string; link: string; by: string; licence?: string; licenceUrl?: string; site: 'Planespotters.net' | 'Wikimedia Commons' }

const https = (u: unknown): u is string => typeof u === 'string' && u.startsWith('https://')
/**
 * Planespotters.net. Its terms: show the photographer's name beside the photo, link the photo to the page it gives, load the image from its
 * own address, and keep answers for no longer than a day.
 */
export function readPlanespotters(j: any): Shot | null {
  const p = j?.photos?.[0], src = p?.thumbnail_large?.src ?? p?.thumbnail?.src
  return https(src) && https(p.link) && p.photographer ? { src, link: p.link, by: p.photographer, site: 'Planespotters.net' } : null
}
/** Wikimedia Commons. A search can return near misses, so the registration must appear in the file name itself. */
export function readCommons(j: any, reg: string): Shot | null {
  const plain = (h?: string) => (typeof DOMParser === 'undefined' ? h ?? '' : new DOMParser().parseFromString(h ?? '', 'text/html').body.textContent ?? '').trim()
  const word = new RegExp(`(^|[^A-Z0-9])${reg.replace(/[^A-Z0-9-]/gi, '')}([^A-Z0-9]|$)`, 'i')
  for (const p of Object.values<any>(j?.query?.pages ?? {}).sort((a, b) => a.index - b.index)) {
    const i = p.imageinfo?.[0], m = i?.extmetadata
    if (!word.test(p.title ?? '') || !https(i?.thumburl) || !https(i?.descriptionurl) || !m?.LicenseShortName?.value || i.width < i.height) continue
    return { src: i.thumburl, link: i.descriptionurl, by: plain(m.Artist?.value) || 'Wikimedia contributor', licence: plain(m.LicenseShortName.value), licenceUrl: https(m.LicenseUrl?.value) ? m.LicenseUrl.value : undefined, site: 'Wikimedia Commons' }
  }
  return null
}

const asked = new Map<string, { at: number; p: Promise<Shot | null> }>()
/** The photo for a registration, or for a transponder address when no registration is known. Null when nobody has shared one. */
export function aircraftPhoto(reg: string, hex: string): Promise<Shot | null> {
  const key = reg || hex, old = asked.get(key)
  if (old && Date.now() - old.at < 6 * 3600e3) return old.p
  const none = (s: Shot | null) => { if (!s) throw new Error('no photo'); return s }
  let answered = false
  const ask = async (id: 'planespotters' | 'planespotters-hex' | 'commons', url: string, read: (j: any) => Shot | null) => { const j = await fetchJson(id, url, { retry: false, timeout: 8000 }); answered = true; return none(read(j)) }
  const p = firstOf<Shot>([
    ...(reg ? [{ id: 'planespotters' as const, get: () => ask('planespotters', `https://api.planespotters.net/pub/photos/reg/${encodeURIComponent(reg)}`, readPlanespotters) }] : []),
    ...(/^[0-9a-f]{6}$/i.test(hex) ? [{ id: 'planespotters-hex' as const, get: () => ask('planespotters-hex', `https://api.planespotters.net/pub/photos/hex/${hex}`, readPlanespotters) }] : []),
    ...(reg.length > 3 ? [{ id: 'commons' as const, get: () => ask('commons', 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', origin: '*', generator: 'search', gsrnamespace: '6', gsrlimit: '6', prop: 'imageinfo', iiprop: 'url|extmetadata|size', iiurlwidth: '960', iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl', gsrsearch: `"${reg}" filetype:bitmap` }), (j) => readCommons(j, reg)) }] : []),
  ]).catch(() => null)
  asked.set(key, { at: Date.now(), p })
  // A failed connection is not "no photo": ask again next time.
  void p.then((s) => { if (!s && !answered) asked.delete(key) })
  return p
}
export function useAircraftPhoto(reg: string, hex: string) {
  const [s, set] = useState<{ key: string; shot: Shot | null } | null>(null), key = `${reg}|${hex}`
  useEffect(() => {
    let on = true
    // A short wait, so that clicking through a crowd of aircraft does not send a request for each.
    const i = setTimeout(() => aircraftPhoto(reg, hex).then((shot) => on && set({ key, shot })), 250)
    return () => { on = false; clearTimeout(i) }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return s?.key === key ? { ready: true, shot: s.shot } : { ready: false, shot: null }
}
