import { useState } from 'react'
import { Page, To } from '@/components/ui'
import { GLOSSARY } from '@/data/glossary'
export default function Glossary() {
  const [q, setQ] = useState(''), [c, setC] = useState('')
  const cats = [...new Set(GLOSSARY.map((g) => g.c))]
  const list = GLOSSARY.filter((g) => (!c || g.c === c) && (g.t + ' ' + g.d).toLowerCase().includes(q.trim().toLowerCase()))
  const letters = [...new Set(list.map((g) => g.t[0]))]
  return (
    <Page title="Aviation Glossary" deck={`${GLOSSARY.length} terms used on this site, in plain language.`}>
      <div className="mb-8 flex flex-wrap gap-2"><input className="field w-64" aria-label="Search terms" placeholder="Search terms" value={q} onChange={(e) => setQ(e.target.value)} /><button className="btn" aria-pressed={!c} onClick={() => setC('')}>All</button>{cats.map((x) => <button key={x} className="btn" aria-pressed={c === x} onClick={() => setC(c === x ? '' : x)}>{x}</button>)}</div>
      {letters.map((l) => <section key={l} className="grid gap-x-6 border-t border-line py-5 sm:grid-cols-[60px_1fr]"><h2 className="text-[30px] text-ice">{l}</h2>
        <dl className="grid gap-x-10 gap-y-5 md:grid-cols-2">{list.filter((g) => g.t[0] === l).map((g) => <div key={g.t}><dt className="font-serif text-[19px]">{g.t}</dt><dd className="mt-0.5 text-[15px] text-mute">{g.d} {g.to && <To to={g.to}>Read more</To>}</dd></div>)}</dl></section>)}
      {!list.length && <p className="text-mute">No term matches “{q}”.</p>}
    </Page>
  )
}
