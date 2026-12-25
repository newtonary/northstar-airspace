import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ARTICLES, articlePath } from '@/data/articles'
import { AIRCRAFT } from '@/data/aircraft'
import { GROUPS, TOP } from '@/data/nav'
import { DAYS } from '@/data/days'
import { loadLibrary, rank } from '@/lib/library'
import worker, { allowed } from '../worker/index'

const md = Object.fromEntries(readdirSync('src/content').map((f) => [f.slice(0, -3), readFileSync(`src/content/${f}`, 'utf8')]))
const routes = new Set([...[...TOP, ...GROUPS.flatMap((g) => g.items)].map((i) => i.to), ...ARTICLES.map(articlePath), '/emergencies/replay', ...AIRCRAFT.map((a) => `/database/${a.id}`)])

describe('content', () => {
  it.each(ARTICLES.map((a) => [a.slug, a] as const))('%s has text, references and valid links', (slug, a) => {
    const t = md[slug]
    expect(t.length).toBeGreaterThan(2500)
    expect(t).toMatch(/## References/)
    expect(a.related.every((r) => ARTICLES.some((x) => x.slug === r))).toBe(true)
    for (const [, l] of t.matchAll(/\]\((\/[^)#]*)/g)) expect(routes, `${slug} links to ${l}`).toContain(l)
  })
  it('has every published recorded day on disk', () => { for (const d of DAYS) expect(existsSync(`public/archive/${d}/index.json`)).toBe(true) })
  it('answers questions from the right article', async () => {
    const lib = await loadLibrary()
    expect(rank('Why do holds use triple drift?', lib)[0].p.to).toMatch(/hold/)
    expect(rank('What does the CFL number mean?', lib)[0].p.section + rank('What does the CFL number mean?', lib)[0].p.text).toMatch(/CFL/)
    expect(rank('zzzz qqqq', lib)).toHaveLength(0)
  })
})

describe('relay', () => {
  afterEach(() => { vi.unstubAllGlobals() })
  const ctx = { waitUntil() {} }
  const ask = (p: string, o?: RequestInit) => worker.fetch(new Request(`https://relay.test${p}`, o), { ALLOWED_ORIGINS: 'https://a.test' }, ctx)
  it('allows only listed origins', () => { expect(allowed('https://b.test', 'https://a.test')).toBeNull(); expect(allowed('https://a.test', 'https://a.test')).toBe('https://a.test') })
  it('passes aircraft through with a CORS header', async () => {
    const f = vi.fn(async () => Response.json({ ac: [] })); vi.stubGlobal('fetch', f)
    const r = await ask('/aircraft?url=https://evil.test', { headers: { Origin: 'https://a.test' } })
    expect(r.status).toBe(200); expect(r.headers.get('Access-Control-Allow-Origin')).toBe('https://a.test')
    expect(String((f.mock.calls as unknown[][])[0][0])).toContain('api.adsb.lol')
  })
  it('serves the hazard areas', async () => {
    const f = vi.fn(async () => Response.json([])); vi.stubGlobal('fetch', f)
    expect((await ask('/sigmet', { headers: { Origin: 'https://a.test' } })).status).toBe(200)
    expect((f.mock.calls as unknown[][]).every(([u]) => new URL(String(u instanceof Request ? u.url : u)).hostname === 'aviationweather.gov')).toBe(true)
  })
  it('refuses other paths, methods and origins, and reports source errors', async () => {
    vi.stubGlobal('fetch', async () => new Response('', { status: 429 }))
    expect((await ask('/x')).status).toBe(404); expect((await ask('/aircraft', { method: 'POST' })).status).toBe(404)
    expect((await ask('/aircraft', { headers: { Origin: 'https://b.test' } })).status).toBe(403)
    expect((await ask('/aircraft')).status).toBe(502)
  })
})
