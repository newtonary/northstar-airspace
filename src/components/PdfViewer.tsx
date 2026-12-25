import { useEffect, useRef, useState } from 'react'
import * as pdfjs from 'pdfjs-dist'
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { ChevronLeft, ChevronRight, Download, Maximize2, Minus, Plus } from 'lucide-react'
import { useWidth } from './ui'

pdfjs.GlobalWorkerOptions.workerSrc = worker

/** Renders one page at a time. `src` is a same-origin address or bytes from a file the visitor opened. */
export default function PdfViewer({ src, name, download }: { src: string | ArrayBuffer; name: string; download?: string }) {
  const [doc, setDoc] = useState<pdfjs.PDFDocumentProxy | null>(null)
  const [page, setPage] = useState(1)
  const [zoom, setZoom] = useState(1)
  const [err, setErr] = useState('')
  const [box, w] = useWidth<HTMLDivElement>()
  const cv = useRef<HTMLCanvasElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  useEffect(() => {
    setDoc(null); setErr(''); setPage(1); setZoom(1)
    const t = pdfjs.getDocument(typeof src === 'string' ? { url: src } : { data: src.slice(0) })
    let on = true
    t.promise.then((d) => on && setDoc(d), (e) => on && setErr(e?.name === 'InvalidPDFException' ? 'This file is not a readable PDF.' : 'The document could not be opened.'))
    return () => { on = false; t.destroy() }
  }, [src])
  useEffect(() => {
    if (!doc || !w) return
    let task: pdfjs.RenderTask | null = null, on = true
    doc.getPage(page).then((p) => {
      if (!on || !cv.current) return
      const v = p.getViewport({ scale: 1 }), s = ((w - 24) / v.width) * zoom, dpr = Math.min(2, devicePixelRatio)
      const vp = p.getViewport({ scale: s * dpr }), c = cv.current
      c.width = vp.width; c.height = vp.height; c.style.width = `${vp.width / dpr}px`; c.style.height = `${vp.height / dpr}px`
      task = p.render({ canvas: c, viewport: vp })
      task.promise.catch(() => {})
    })
    return () => { on = false; task?.cancel() }
  }, [doc, page, zoom, w])
  const n = doc?.numPages ?? 0
  return (
    <div ref={frame} className="flex flex-col bg-[#0b1a30]">
      <div className="flex flex-wrap items-center gap-2 border-b border-line p-2 text-[14px]">
        <button className="btn !px-2" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft size={16} /></button>
        <span className="min-w-[84px] text-center">Page {page} of {n || '…'}</span>
        <button className="btn !px-2" aria-label="Next page" disabled={page >= n} onClick={() => setPage(page + 1)}><ChevronRight size={16} /></button>
        <button className="btn !px-2" aria-label="Zoom out" onClick={() => setZoom(Math.max(0.5, zoom - 0.25))}><Minus size={16} /></button><span className="w-12 text-center">{Math.round(zoom * 100)}%</span><button className="btn !px-2" aria-label="Zoom in" onClick={() => setZoom(Math.min(4, zoom + 0.25))}><Plus size={16} /></button>
        <span className="flex-1 truncate text-mute">{name}</span>
        <button className="btn !px-2" aria-label="Full screen" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : frame.current?.requestFullscreen())}><Maximize2 size={16} /></button>
        {download && <a className="btn !px-2" aria-label="Download" href={download} download><Download size={16} /></a>}
      </div>
      <div ref={box} className="max-h-[78vh] min-h-[320px] flex-1 overflow-auto p-3">{err ? <p className="p-6 text-mute">{err}</p> : <canvas ref={cv} className="mx-auto rounded" role="img" aria-label={`${name}, page ${page}`} />}</div>
    </div>
  )
}
