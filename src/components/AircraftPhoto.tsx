import { useEffect, useState } from 'react'
import { useAircraftPhoto } from '@/services/photos'
import { report } from '@/services/health'
import { Photo } from './ui'
import { Symbol } from './Symbol'
import { isExact, typeOf } from '@/data/aircraft'
import { TYPE_NAME } from '@/data/fleet'

const Tag = ({ children, exact }: { children: string; exact?: boolean }) => <span className={'pointer-events-none absolute left-2.5 top-2.5 rounded-md px-2 py-0.5 text-[12.5px] backdrop-blur-sm ' + (exact ? 'bg-[#06203f]/80 text-[#cfe9ff]' : 'bg-[#2a1c08]/80 text-[#ffdcae]')}>{children}</span>

/** The aircraft itself if anyone has shared a photograph of it, then its type, then our drawing of the type. Always says which. */
export function AircraftPhoto({ reg, hex, type, category, className = '', ratio = '16/9' }: { reg: string; hex: string; type: string; category?: string; className?: string; ratio?: string }) {
  const { ready, shot } = useAircraftPhoto(reg, hex), [bad, setBad] = useState(''), [noType, setNoType] = useState(''), t = typeOf(type), src = shot?.src ?? ''
  const kind = shot && bad !== src ? 'exact' : !ready ? 'wait' : t?.photo && noType !== t.photo ? 'type' : 'drawing'
  useEffect(() => { if (kind === 'type') report('type-photo', true); else if (kind === 'drawing') report('drawing', true) }, [kind])
  if (kind === 'exact') return <figure className={'relative ' + className}>
    <a href={shot!.link} target="_blank" rel="noreferrer" title={`Open on ${shot!.site}`} className="block overflow-hidden bg-[#0a1830]" style={{ aspectRatio: ratio }}><img src={src} alt={`${reg || hex.toUpperCase()}, photographed by ${shot!.by}`} className="photo-in h-full w-full object-cover" onError={() => setBad(src)} /></a>
    <Tag exact>This aircraft</Tag>
    <figcaption className="px-4 pt-1.5 text-[12.5px] leading-snug text-dim">© {shot!.by}{shot!.licence && <>, {shot!.licenceUrl ? <a className="hover:text-ice" href={shot!.licenceUrl} target="_blank" rel="noreferrer">{shot!.licence}</a> : shot!.licence}</>}, <a className="hover:text-ice" href={shot!.link} target="_blank" rel="noreferrer">{shot!.site}</a></figcaption>
  </figure>
  if (kind === 'wait') return <div className={'relative ' + className}><div className="shimmer grid place-items-center" style={{ aspectRatio: ratio }}><Symbol type={type} category={category} size={84} color="#5f86b8" /></div><div className="px-4 pt-1.5 text-[12.5px] text-dim">Looking for a photo of {reg || 'this aircraft'}</div></div>
  if (kind === 'type') return <div className={'type-photo relative ' + className}><Photo id={t!.photo!} alt={t!.name} ratio={ratio} caption={t!.photoNote} onFail={() => setNoType(t!.photo!)} /><Tag>{isExact(t!, type) ? `Another ${t!.name}` : `Same family: ${t!.name}`}</Tag></div>
  return <figure className={'relative ' + className}><div className="grid place-items-center bg-[radial-gradient(circle_at_50%_40%,#1a3d6d,#0a1830)]" style={{ aspectRatio: ratio }}><Symbol type={type} category={category} size={150} color="#cfe6ff" /></div><Tag>Drawing of the type</Tag><figcaption className="px-4 pt-1.5 text-[12.5px] text-dim">{noType ? 'No photo could be loaded' : `No photo of ${reg || 'this aircraft'} is shared yet`}{type && `, so this is our drawing of the ${TYPE_NAME[type] ?? type}`}.</figcaption></figure>
}
