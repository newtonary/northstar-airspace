import { lazy, Suspense, useState } from 'react'
import { ExternalLink, FileText, FolderOpen } from 'lucide-react'
import { Ext, Notice, Page, Panel, To } from '@/components/ui'
import { AIRPORTS } from '@/data/airports'
import { currentCycle, DOCS, type Cat, type Doc } from '@/data/documents'
import { asset, longDate } from '@/lib/format'

const PdfViewer = lazy(() => import('@/components/PdfViewer'))
const d = (s: string) => longDate(s + 'T12:00Z').replace(/^\w+, /, '')
export default function Charts() {
  const [ap, setAp] = useState(new URLSearchParams(location.search).get('ap')?.toUpperCase() ?? 'CYYZ')
  const [cat, setCat] = useState<Cat | ''>('')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<{ name: string; src: string | ArrayBuffer; dl?: string; doc?: Doc } | null>(null)
  const cyc = currentCycle()
  const cats = [...new Set(DOCS.map((x) => x.cat))]
  const list = DOCS.filter((x) => x.ap.includes(ap) && (!cat || x.cat === cat) && (x.title + x.publisher + x.note).toLowerCase().includes(q.trim().toLowerCase()))
  const view = (x: Doc) => { setOpen({ name: x.title, src: asset(x.file!), dl: asset(x.file!), doc: x }); setTimeout(() => document.getElementById('viewer')?.scrollIntoView({ block: 'start' }), 60) }
  const old = open?.doc?.cycle && open.doc.effective && open.doc.effective < cyc.from
  const local = async (f?: File) => { if (f) { setOpen({ name: f.name, src: await f.arrayBuffer() }); setTimeout(() => document.getElementById('viewer')?.scrollIntoView({ block: 'start' }), 60) } }
  return (
    <Page wide title="Aeronautical Charts & Documents" deck="Where to find the official charts for each airport, with study sheets you can open here.">
      <Notice tone="warn">Operational charts change every 56 days. The current NAV CANADA edition took effect on {d(cyc.from)}{cyc.next && `, and the next is due on ${d(cyc.next)}`}. Nothing on this page is approved for navigation.</Notice>
      <div className="my-5 flex flex-wrap items-center gap-2">
        <select aria-label="Airport" className="field" value={ap} onChange={(e) => setAp(e.target.value)}>{AIRPORTS.map((a) => <option key={a.icao} value={a.icao}>{a.short} ({a.icao})</option>)}</select>
        <input className="field w-60" aria-label="Search documents" placeholder="Search documents" value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Category" className="field" value={cat} onChange={(e) => setCat(e.target.value as Cat)}><option value="">All categories</option>{cats.map((c) => <option key={c}>{c}</option>)}</select>
        <label className="btn cursor-pointer"><FolderOpen size={16} />Open a PDF from your computer<input type="file" accept="application/pdf" className="sr-only" onChange={(e) => local(e.target.files?.[0])} /></label>
      </div>
      {open && <div id="viewer" className="panel mb-6 scroll-mt-4 overflow-hidden">
        {old && <p className="bg-est/15 px-4 py-2 text-[14px] text-[#ffdfb4]">This edition has been replaced. Do not use it for flight.</p>}
        <Suspense fallback={<p className="p-6 text-mute">Opening…</p>}><PdfViewer src={open.src} name={open.name} download={open.dl} /></Suspense>
        <p className="border-t border-line px-4 py-2 text-[13px] text-dim">{open.doc ? `${open.doc.publisher}, revised ${d(open.doc.effective!)}. ${open.doc.note}` : 'This file stays on your computer. It is not uploaded.'} <button className="link" onClick={() => setOpen(null)}>Close</button></p>
      </div>}
      {cats.filter((c) => list.some((x) => x.cat === c)).sort((a) => (a === 'Northstar study sheets' ? -1 : 0)).map((c) => (
        <section key={c} className="mb-7"><h2 className="mb-1 text-[22px]">{c}</h2>
          <ul>{list.filter((x) => x.cat === c).map((x) => {
            const stale = x.cycle && x.effective && x.effective < cyc.from
            return (
              <li key={x.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line py-3">
                <div className="min-w-[260px] flex-1"><div className="text-[16px]">{x.title}</div><p className="text-[14px] text-mute">{x.note}</p></div>
                <div className="w-[190px] text-[13px] text-dim">{x.publisher}{x.paid && ', paid'}<br />{x.effective ? <span className={stale ? 'text-est' : ''}>{x.cycle ? 'Effective' : 'Revised'} {d(x.effective)}{stale && ', superseded'}</span> : x.cycle ? '56-day cycle' : 'Date on the document'}</div>
                {x.file ? <button className="btn" onClick={() => view(x)}><FileText size={16} />Open</button> : <a className="btn" href={x.url} target="_blank" rel="noreferrer"><ExternalLink size={16} />{x.paid ? 'Go to store' : 'Open at source'}</a>}
              </li>)
          })}</ul></section>))}
      {!list.length && <p className="text-mute">No document matches.</p>}
      <Panel title="Why the official plates are not shown here">
        <p className="max-w-[80ch] text-[15px] text-mute">NAV CANADA’s charts are copyright. The airport charts may be reproduced only to help pilots on the ground, and approach plates are sold by subscription. Northstar links to the publisher instead. If you own a plate or have downloaded a free chart, open the PDF above and it will display in this viewer without leaving your computer. For how procedures work, see <To to="/airports/procedures">Flight Plans & Procedures</To>. Terms: <Ext href="https://www.navcanada.ca/en/aeronautical-information.aspx">NAV CANADA aeronautical information</Ext>.</p>
      </Panel>
    </Page>
  )
}
