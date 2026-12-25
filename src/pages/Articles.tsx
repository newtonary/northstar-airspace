import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Page, Photo } from '@/components/ui'
import { Cover } from '@/components/Cover'
import { ARTICLES, articlePath, SUBJECTS, type Article } from '@/data/articles'

const LIST = ARTICLES.filter((a) => !a.hub)
const LEAD = LIST.find((a) => a.slug === 'fuel-burn-pde')!

const Card = ({ a }: { a: Article }) => (
  <Link to={articlePath(a)} className="group block">
    {a.photo ? <Photo id={a.photo} alt="" ratio="3/2" credit={false} /> : <Cover slug={a.slug} className="aspect-[3/2] rounded-xl" />}
    <span className="mt-3 block font-serif text-[21px] leading-tight group-hover:text-ice">{a.title}</span>
    <span className="mt-1.5 block text-[15px] text-mute">{a.deck}</span>
  </Link>
)
export default function Articles() {
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const on = SUBJECTS.find((s) => s.id === params.get('subject'))
  const pick = (id?: string) => setParams(id ? { subject: id } : {}, { replace: true })
  const hit = (a: Article) => (a.title + a.deck).toLowerCase().includes(q.trim().toLowerCase())
  const lead = !on && !q.trim()
  const groups = SUBJECTS.filter((s) => !on || s === on).map((s) => ({ s, items: LIST.filter((a) => a.subject === s.id && hit(a) && !(lead && a === LEAD)) })).filter((g) => g.items.length)
  return (
    <Page title="Aviation Articles" deck={`${LIST.length} engineering articles in ${['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][SUBJECTS.length]} subjects. Each has working equations, a figure you can change, and references.`}>
      <div className="mb-10 flex flex-wrap gap-2">
        <input className="field w-60" placeholder="Search articles" aria-label="Search articles" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn" aria-pressed={!on} onClick={() => pick()}>All</button>
        {SUBJECTS.map((s) => <button key={s.id} className="btn" aria-pressed={on === s} onClick={() => pick(on === s ? undefined : s.id)}>{s.label}</button>)}
      </div>
      {lead && (
        <Link to={articlePath(LEAD)} className="group mb-14 grid items-center gap-7 lg:grid-cols-[1.5fr_1fr]">
          <Cover slug={LEAD.slug} className="aspect-[16/9] rounded-xl" />
          <span><span className="block font-serif text-[34px] leading-[1.08] group-hover:text-ice">{LEAD.title}</span><span className="mt-3 block text-[17px] text-mute">{LEAD.deck}</span></span>
        </Link>
      )}
      <div className="space-y-14">{groups.map(({ s, items }) => (
        <section key={s.id} aria-labelledby={`s-${s.id}`} className="border-t border-line pt-6">
          <h2 id={`s-${s.id}`} className="text-[28px]">{s.label}</h2>
          <p className="mb-6 mt-1.5 max-w-[60ch] text-mute">{s.blurb}</p>
          <div className="grid gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">{items.map((a) => <Card key={a.slug} a={a} />)}</div>
        </section>))}</div>
      {!groups.length && <p className="text-mute">No article matches that search.</p>}
      <p className="mt-12 text-[14px] text-dim">Photographs from Wikimedia Commons. Each article credits its own. Drawings are Northstar’s.</p>
    </Page>
  )
}
