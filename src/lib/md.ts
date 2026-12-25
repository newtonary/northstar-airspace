import { marked } from 'marked'
import katex from 'katex'

export type Block = { kind: 'html'; html: string } | { kind: 'widget'; name: string } | { kind: 'photo'; id: string; caption: string }
export interface Doc { blocks: Block[]; toc: { id: string; text: string; depth: number }[]; minutes: number }

const slug = (s: string) => s.toLowerCase().replace(/<[^>]+>/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '')

/** Markdown with TeX between dollar signs, and {{widget}} or {{photo:id|caption}} on their own lines. */
export function parse(src: string): Doc {
  const toc: Doc['toc'] = []
  const math: string[] = []
  const keep = (tex: string, displayMode: boolean) => { math.push(katex.renderToString(tex, { displayMode, throwOnError: false })); return displayMode ? `\n\n@@M${math.length - 1}@@\n\n` : `@@M${math.length - 1}@@` }
  const renderer = new marked.Renderer()
  renderer.heading = function ({ tokens, depth }) {
    const html = this.parser.parseInline(tokens), id = slug(html)
    toc.push({ id, text: html.replace(/@@M\d+@@/g, '').replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&'), depth })
    return `<h${depth} id="${id}">${html}</h${depth}>`
  }
  const table = renderer.table
  renderer.table = function (t) { return `<div class="tablewrap overflow-x-auto">${table.call(this, t)}</div>` }
  const blocks = src.split(/^\{\{(.+?)\}\}\s*$/m).map((part, i): Block | null => {
    if (i % 2) {
      const m = part.match(/^photo:([\w-]+)\|(.*)$/)
      return m ? { kind: 'photo', id: m[1], caption: m[2] } : { kind: 'widget', name: part.trim() }
    }
    if (!part.trim()) return null
    const t = part.replace(/\$\$([\s\S]+?)\$\$/g, (_, x) => keep(x, true)).replace(/\$([^$\n]+?)\$/g, (_, x) => keep(x, false))
    const html = (marked.parse(t, { renderer, async: false }) as string)
      .replace(/<p>(@@M\d+@@)<\/p>/g, '$1').replace(/@@M(\d+)@@/g, (_, n) => math[+n])
      .replace(/<a href="http/g, '<a target="_blank" rel="noreferrer" href="http')
    return { kind: 'html', html }
  }).filter((b): b is Block => !!b)
  const words = src.replace(/\$\$[\s\S]+?\$\$/g, ' ').split(/\s+/).length
  return { blocks, toc, minutes: Math.max(3, Math.round(words / 200)) }
}

const FILES = import.meta.glob('../content/*.md', { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>
const cache = new Map<string, Promise<Doc>>()
export function loadDoc(slug: string) {
  if (!cache.has(slug)) cache.set(slug, (FILES[`../content/${slug}.md`]?.() ?? Promise.reject(new Error('Article not found'))).then(parse))
  return cache.get(slug)!
}
