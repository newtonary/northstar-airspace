import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Page, Photo } from '@/components/ui'
import { ARTICLES, articlePath, type Article } from '@/data/articles'

const Card = ({ a, big }: { a: Article; big?: boolean }) => (
  <Link to={articlePath(a)} className={'group ' + (big ? 'grid items-center gap-6 md:grid-cols-[1.4fr_1fr]' : 'block')}>
    <Photo id={a.photo!} alt="" ratio={big ? '16/9' : '3/2'} credit={false} />
    <span className={big ? '' : 'mt-3 block'}>
      <span className="block text-[14px] text-dim">{a.topic}</span>
      <span className={'mt-1 block font-serif leading-tight group-hover:text-ice ' + (big ? 'text-[32px]' : 'text-[21px]')}>{a.title}</span>
      <span className={'mt-1.5 block text-mute ' + (big ? 'text-[17px]' : 'text-[15px]')}>{a.deck}</span>
    </span>
  </Link>
)
export default function Articles() {
  const list = ARTICLES.filter((a) => !a.hub)
  const topics = [...new Set(list.map((a) => a.topic))]
  const [t, setT] = useState('')
  const [q, setQ] = useState('')
  const show = list.filter((a) => (!t || a.topic === t) && (a.title + a.deck).toLowerCase().includes(q.toLowerCase()))
  const lead = !t && !q
  return (
    <Page title="Aviation Articles" deck="Fifteen short engineering articles. Each has working equations, an interactive figure and references.">
      <div className="mb-8 flex flex-wrap gap-2">
        <input className="field w-60" placeholder="Search articles" aria-label="Search articles" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn" aria-pressed={!t} onClick={() => setT('')}>All</button>
        {topics.map((x) => <button key={x} className="btn" aria-pressed={t === x} onClick={() => setT(t === x ? '' : x)}>{x}</button>)}
      </div>
      {lead && <div className="mb-12"><Card a={list[0]} big /></div>}
      <div className="grid gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">{(lead ? show.slice(1) : show).map((a) => <Card key={a.slug} a={a} />)}</div>
      {!show.length && <p className="text-mute">No article matches that search.</p>}
      <p className="mt-10 text-[14px] text-dim">Photographs from Wikimedia Commons. Each article credits its own.</p>
    </Page>
  )
}
