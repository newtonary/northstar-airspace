/** Search over the site's own articles and glossary. Deterministic: returns passages, never generated text. */
import { ARTICLES, articlePath } from '@/data/articles'
import { GLOSSARY } from '@/data/glossary'

export interface Passage { title: string; section: string; text: string; to: string; tokens: Map<string, number>; len: number }
export interface Hit { p: Passage; score: number; snippet: string }
const STOP = new Set('a an the of to in on at is are was were be by for from with and or not it its that this these those as do does did how what why when which who can i you we they than then so if into about over more most have has had will would there their'.split(' '))
export const stem = (w: string) => w.replace(/(ations?|ings?|ed|es|s)$/, (m) => (w.length - m.length > 3 ? '' : m))
export const words = (s: string) => (s.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => !STOP.has(w)).map(stem)
const clean = (s: string) => s.replace(/\$\$[\s\S]+?\$\$/g, ' ').replace(/\{\{.*?\}\}/g, ' ').replace(/\$([^$]+)\$/g, (_, x) => x.replace(/\\[a-z]+|[{}_^\\]/gi, '')).replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*#>|]/g, ' ').replace(/\s+/g, ' ').trim()
const count = (ws: string[]) => ws.reduce((m, w) => m.set(w, (m.get(w) ?? 0) + 1), new Map<string, number>())

export function passages(slug: string, md: string): Passage[] {
  const a = ARTICLES.find((x) => x.slug === slug)!
  return md.split(/^#{2,3} /m).flatMap((sec, i) => {
    const nl = sec.indexOf('\n'), section = i ? sec.slice(0, nl).trim() : ''
    if (/^references/i.test(section)) return []
    const body = clean(i ? sec.slice(nl) : sec)
    if (body.length < 60) return []
    const ws = [...words(a.title), ...words(section), ...words(section), ...words(body)]
    const id = section.toLowerCase().replace(/[^\w]+/g, '-').replace(/^-|-$/g, '')
    return [{ title: a.title, section, text: body, to: articlePath(a) + (id ? '#' + id : ''), tokens: count(ws), len: ws.length }]
  })
}
export const glossaryPassages = (): Passage[] => GLOSSARY.map((g) => { const ws = [...words(g.t), ...words(g.t), ...words(g.d)]; return { title: 'Glossary', section: g.t, text: g.d, to: '/glossary', tokens: count(ws), len: ws.length } })

/** BM25 ranking with the best sentences as the snippet. */
export function rank(q: string, ps: Passage[], n = 5): Hit[] {
  const qs = [...new Set(words(q))]
  if (!qs.length) return []
  const avg = ps.reduce((s, p) => s + p.len, 0) / ps.length
  const idf = new Map(qs.map((w) => { const df = ps.filter((p) => p.tokens.has(w)).length; return [w, Math.log(1 + (ps.length - df + 0.5) / (df + 0.5))] }))
  return ps.map((p) => {
    let score = 0, got = 0
    for (const w of qs) { const f = p.tokens.get(w) ?? 0; if (f) got++; score += (idf.get(w)! * f * 2.4) / (f + 1.4 * (0.4 + (0.6 * p.len) / avg)) }
    return { p, score: score * (0.4 + (0.6 * got) / qs.length) }
  }).filter((h) => h.score > 1).sort((a, b) => b.score - a.score).slice(0, n).map((h) => {
    const ss = h.p.text.match(/[^.!?]+[.!?]+(\s|$)/g) ?? [h.p.text]
    const v = ss.map((s) => { const t = new Set(words(s)); return qs.reduce((a, w) => a + (t.has(w) ? idf.get(w)! : 0), 0) })
    const b = v.indexOf(Math.max(...v))
    return { ...h, snippet: ss.slice(Math.max(0, b - (b === ss.length - 1 ? 1 : 0)), b + 2).join('').trim() }
  })
}

const FILES = import.meta.glob('../content/*.md', { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>
let lib: Promise<Passage[]> | null = null
export const loadLibrary = () => (lib ??= Promise.all(ARTICLES.map(async (a) => passages(a.slug, await FILES[`../content/${a.slug}.md`]()))).then((x) => [...x.flat(), ...glossaryPassages()]))
