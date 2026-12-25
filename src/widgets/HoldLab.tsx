import { useMemo, useState } from 'react'
import { Slider, Stat } from '@/components/ui'
import { SERIES } from '@/components/Chart'
import { deg3, dur } from '@/lib/format'
import { casToTas } from '@/lib/aero'
import { entry, flyHold } from '@/lib/hold'
import { D2R } from '@/lib/geo'
import { Lab } from './Lab'

const SEG = [SERIES[0], SERIES[1], SERIES[0], '#e9f1fc']
export function HoldLab() {
  const [alt, setAlt] = useState(9000), [ias, setIas] = useState(220), [ws, setWs] = useState(30), [wd, setWd] = useState(290), [inb, setInb] = useState(227)
  const [dir, setDir] = useState<1 | -1>(1), [fix, setFix] = useState(true), [hdg, setHdg] = useState(200)
  const tas = casToTas(ias, alt), legS = alt > 14000 ? 90 : 60
  const h = useMemo(() => flyHold({ tas, ws, wd, inbound: inb, dir, legS, bank: 25, correct: fix }), [tas, ws, wd, inb, dir, legS, fix])
  const still = useMemo(() => flyHold({ tas, ws: 0, wd: 0, inbound: inb, dir, legS, bank: 25, correct: false }), [tas, inb, dir, legS])
  const all = [...h.pts, ...still.pts], xs = all.map((p) => p.x), ys = all.map((p) => p.y)
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2
  const k = Math.min(480 / (Math.max(...xs) - Math.min(...xs) + 1.5), 290 / (Math.max(...ys) - Math.min(...ys) + 1.5))
  const P = (p: { x: number; y: number }) => `${(270 + (p.x - cx) * k).toFixed(1)} ${(170 - (p.y - cy) * k).toFixed(1)}`
  const F = P({ x: 0, y: 0 }).split(' ').map(Number)
  const lim = alt <= 6000 ? 200 : alt <= 14000 ? 230 : 265
  const e = entry(hdg, inb, dir)
  return (
    <Lab title="Fly a hold in the wind" controls={<>
      <Slider label="Altitude" value={alt} set={setAlt} min={2000} max={24000} step={500} unit="ft" />
      <Slider label="Indicated airspeed" value={ias} set={setIas} min={150} max={280} step={5} unit="kt" />
      <Slider label="Wind speed" value={ws} set={setWs} min={0} max={80} step={5} unit="kt" />
      <Slider label="Wind from" value={wd} set={setWd} min={0} max={359} unit="°" />
      <Slider label="Inbound course" value={inb} set={setInb} min={0} max={359} unit="°" />
      <Slider label="Heading when reaching the fix" value={hdg} set={setHdg} min={0} max={359} unit="°" />
      <div className="flex flex-wrap gap-2"><button className="btn" onClick={() => setDir(dir === 1 ? -1 : 1)}>{dir === 1 ? 'Right turns' : 'Left turns'}</button><button className="btn" aria-pressed={fix} onClick={() => setFix(!fix)}>Wind correction</button></div>
    </>} note={`Turns at 25° of bank or 3°/s, whichever is slower. Wind correction uses the triple-drift rule and adjusts the outbound time so the inbound leg takes ${legS === 60 ? 'one minute' : 'a minute and a half'}. Speed limit shown is the usual North American maximum for the altitude.`}>
      <svg viewBox="0 0 540 340" className="w-full" role="img" aria-label="Holding pattern seen from above, north up">
        <path d={'M' + still.pts.map(P).join('L') + 'Z'} fill="none" stroke="#5d7ba5" strokeWidth="1.500" strokeDasharray="5 5" />
        {[0, 1, 2, 3].map((s) => { const i0 = h.pts.findIndex((p) => p.seg === s); if (i0 < 0) return null; const seg = h.pts.filter((p, i) => p.seg === s || i === i0 - 1); return <path key={s} d={'M' + seg.map(P).join('L')} fill="none" stroke={SEG[s]} strokeWidth="3" strokeLinecap="round" /> })}
        <path d={`M${F[0]} ${F[1] - 9}l9 15h-18Z`} fill="#0b1a30" stroke="#e9f1fc" strokeWidth="2" /><text x={F[0] + 13} y={F[1] + 18} fontSize="14" fill="#e9f1fc">Fix</text>
        <line x1={F[0] - 80 * Math.sin(hdg * D2R)} y1={F[1] + 80 * Math.cos(hdg * D2R)} x2={F[0] - 14 * Math.sin(hdg * D2R)} y2={F[1] + 14 * Math.cos(hdg * D2R)} stroke="#4fd39a" strokeWidth="2" strokeDasharray="2 5" strokeLinecap="round" />
        <g transform="translate(505 40)"><circle r="24" fill="rgb(5 12 26 / .6)" stroke="#2b4a76" /><path d="M0-17L5 12L0 6L-5 12Z" fill="#1fa088" transform={`rotate(${wd + 180})`} /><text y="42" textAnchor="middle" fontSize="13" fill="#9db2cf">Wind {ws} kt</text></g>
        <line x1="18" x2={18 + k} y1="326" y2="326" stroke="#9db2cf" strokeWidth="2" /><text x={24 + k} y="330" fontSize="13" fill="#9db2cf">1 nm</text>
      </svg>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-mute"><span><b className="mr-1.5 inline-block h-[3px] w-4 align-middle" style={{ background: SEG[0] }} />Turns</span><span><b className="mr-1.5 inline-block h-[3px] w-4 align-middle" style={{ background: SEG[1] }} />Outbound</span><span><b className="mr-1.5 inline-block h-[3px] w-4 align-middle" style={{ background: SEG[3] }} />Inbound</span><span>Dashed grey: same hold with no wind</span></div>
      <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label="Entry" value={e} /><Stat label="One lap" value={dur(h.total)} unit="min" /><Stat label="Outbound" value={`${h.outS} s`} unit={`on ${deg3(h.outHdg)}`} /><Stat label="Inbound" value={h.inS > 0 ? `${Math.round(h.inS)} s` : 'overshot'} unit={`on ${deg3(h.inHdg)}`} />
        <Stat label="True airspeed" value={Math.round(tas)} unit="kt" /><Stat label="Miss at the fix" value={Math.abs(h.cross).toFixed(2)} unit="nm" /><Stat label="Speed limit" value={lim} unit="kt IAS" /><Stat label="Drift inbound" value={Math.abs(h.drift).toFixed(1)} unit="°" />
      </div>
      {ias > lim && <p className="mt-3 text-[14px] text-est">Above the usual {lim} kt limit at this altitude. The turn would take more protected airspace than the hold allows.</p>}
    </Lab>
  )
}
