import { Suspense, useEffect, type MouseEvent } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ArrowRight, Printer } from 'lucide-react'
import 'katex/dist/katex.min.css'
import { ARTICLES, article, articlePath, subjectOf } from '@/data/articles'
import { hasPhoto, Page, Photo } from '@/components/ui'
import { Cover } from '@/components/Cover'
import { loadDoc } from '@/lib/md'
import { useAsync } from '@/services/archive'
import { asset } from '@/lib/format'
import { WIDGETS } from '@/widgets'

export default function ArticlePage({ hub = false }: { hub?: boolean }) {
  const { slug } = useParams()
  const nav = useNavigate()
  const a = article(slug)
  const { data: doc, error } = useAsync(() => (a ? loadDoc(a.slug) : Promise.resolve(null)), [a?.slug])
  useEffect(() => { if (doc && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView() }, [doc])
  if (!a || !!a.hub !== hub) return <Navigate to="/articles" replace />
  const click = (e: MouseEvent) => {
    const el = (e.target as HTMLElement).closest('a')
    const href = el?.getAttribute('href')
    if (!href || !href.startsWith('/') || e.metaKey || e.ctrlKey || e.button) return
    e.preventDefault(); nav(href)
  }
  const rel = a.related.map((s) => ARTICLES.find((x) => x.slug === s)!).filter(Boolean)
  const heads = doc?.toc.filter((t) => t.depth === 2) ?? []
  return (
    <Page title={a.title} deck={a.deck} actions={<button className="btn" onClick={() => print()}><Printer size={16} />Print or save as PDF</button>}>
      <p className="-mt-3 mb-6 text-[14px] text-dim"><Link className="link" to={`/articles?subject=${a.subject}`}>{subjectOf(a).label}</Link>{doc && `, ${doc.minutes} minute read`}</p>
      <div className="grid gap-10 xl:grid-cols-[1fr_230px]">
        <article className="prose" onClick={click}>
          {a.photo && hasPhoto(a.photo) && <Photo id={a.photo} alt={a.title} ratio="21/9" className="mb-8 font-sans" />}
          {!a.photo && <Cover slug={a.slug} className="wide mb-8 aspect-[21/9] rounded-xl" />}
          {error && <p>{error}</p>}
          {doc?.blocks.map((b, i) => {
            if (b.kind === 'html') return <div key={i} className="contents prose-part" dangerouslySetInnerHTML={{ __html: b.html }} />
            if (b.kind === 'photo') return b.id === a.photo ? null : <Photo key={i} id={b.id} alt={b.caption} caption={b.caption} className="my-7 max-w-[760px] font-sans" />
            const W = WIDGETS[b.name]
            return W ? <Suspense key={i} fallback={<div className="panel my-7 h-[320px]" />}><W /></Suspense> : null
          })}
        </article>
        <aside className="hidden text-[14px] xl:block">
          <div className="sticky top-6 space-y-7">
            {heads.length > 2 && <nav aria-label="On this page"><h2 className="mb-2 text-[17px]">On this page</h2><ul className="space-y-1.5">{heads.map((h) => <li key={h.id}><a className="text-mute hover:text-ink" href={`#${h.id}`} onClick={(e) => { e.preventDefault(); document.getElementById(h.id)?.scrollIntoView(); history.replaceState(history.state, '', `#${h.id}`) }}>{h.text}</a></li>)}</ul></nav>}
            {a.tools && <div><h2 className="mb-2 text-[17px]">Try it</h2><ul className="space-y-1.5">{a.tools.map((t) => <li key={t.to}><Link className="link" to={t.to}>{t.label}</Link></li>)}</ul></div>}
            <a className="link" href={asset('docs/northstar-formula-sheet.pdf')} target="_blank" rel="noreferrer">Formula sheet (PDF)</a>
          </div>
        </aside>
      </div>
      <section className="mt-12 border-t border-line pt-7">
        <h2 className="mb-4 text-[24px]">Keep reading</h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{rel.map((r) => (
          <Link key={r.slug} to={articlePath(r)} className="group"><span className="flex items-start justify-between gap-2 font-serif text-[18px] leading-snug group-hover:text-ice">{r.title}<ArrowRight size={16} className="mt-1 shrink-0 text-dim" /></span><span className="mt-1 block text-[14px] text-mute">{r.deck}</span></Link>))}</div>
      </section>
    </Page>
  )
}
