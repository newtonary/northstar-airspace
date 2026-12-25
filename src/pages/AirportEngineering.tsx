import { useEffect, useState } from 'react'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import { Ext, Page, Slider, Stat, To } from '@/components/ui'
import { Chart } from '@/components/Chart'
import { Lab } from '@/widgets/Lab'
import { densityAltitude, landingRate, MODE_TEXT, modeFor, pathHeight, pipe, sinkRate, stopDistance, surge, takeoffFactor } from '@/lib/airfield'
import { int } from '@/lib/format'

const Tex = ({ t }: { t: string }) => <div dangerouslySetInnerHTML={{ __html: katex.renderToString(t, { displayMode: true, throwOnError: false }) }} />
const In = ({ t }: { t: string }) => <span dangerouslySetInnerHTML={{ __html: katex.renderToString(t, { throwOnError: false }) }} />
const GPM = 3.78541 / 60000

function Fuel() {
  const [gpm, setG] = useState(800), [inch, setD] = useState(6), [len, setL] = useState(150)
  const d = inch * 0.0254 + 0.0017, r = pipe(gpm * GPM, d, len), fps = r.v / 0.3048
  const curve = (D: number) => Array.from({ length: 33 }, (_, i) => { const g = 100 + i * 50; return [g, pipe(g * GPM, D, len).dp / 6894.76] as [number, number] })
  return <Lab title="One hydrant line" controls={<><Slider label="Flow" value={gpm} set={setG} min={100} max={1700} step={50} unit="US gal/min" /><Slider label="Pipe size" value={inch} set={setD} min={4} max={12} step={2} unit="in" /><Slider label="Length" value={len} set={setL} min={50} max={1500} step={50} unit="m" /></>}
    note="Smooth steel pipe with a bore close to its nominal size, Jet A at 15 °C. Pumps, filters, hose and couplers take further pressure, usually more than the pipe itself.">
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4"><Stat label="Speed in the pipe" value={fps.toFixed(1)} unit="ft/s" est note={fps > 10 ? 'Above Denver’s 5 to 10 range' : fps < 5 ? 'Below Denver’s 5 to 10 range' : 'Within Denver’s 5 to 10 range'} /><Stat label="Pressure lost" value={(r.dp / 6894.76).toFixed(1)} unit="psi" est /><Stat label="Time for 73,272 L" value={Math.round(73.272 / (gpm * GPM) / 60)} unit="min" est note="One flight from London to San Francisco" /><Stat label="Surge if shut at once" value={int(surge(r.v) / 6894.76)} unit="psi" est /></div>
    <div className="mt-5"><Chart label="Pressure loss against flow for three pipe sizes" height={220} xLabel="Flow, US gal/min" yLabel="Pressure loss, psi" yFmt={(v) => v.toFixed(v < 10 ? 1 : 0)} y={[0, Math.max(5, Math.min(120, 2.2 * curve(0.154)[14][1]))]} series={[4, 6, 8].map((x) => ({ name: `${x} in`, data: curve(x * 0.0254 + 0.0017) }))} marks={[{ x: gpm, y: r.dp / 6894.76, label: 'Your pipe' }]} /></div>
  </Lab>
}
function Capacity() {
  const [nm, setN] = useState(4), [gs, setG] = useState(140), [occ, setO] = useState(50), [sep, setS] = useState(1300)
  const r = landingRate(nm, gs, occ), m = modeFor(sep), k = { independent: 2, dependent: 1.4, segregated: 1, single: 1 }[m]
  return <Lab title="Landings an hour" controls={<><Slider label="Spacing on final" value={nm} set={setN} min={2.5} max={7} step={0.5} unit="nm" /><Slider label="Ground speed" value={gs} set={setG} min={100} max={170} step={5} unit="kt" /><Slider label="Time on the runway" value={occ} set={setO} min={35} max={100} step={5} unit="s" /><Slider label="Distance between parallels" value={sep} set={setS} min={200} max={2500} step={50} unit="m" /></>}
    note="A 10 s buffer covers variation between crews. The dependent case is taken as 1.4 times one runway. Real airports lose more to mixed aircraft sizes and departures.">
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3"><Stat label="Gap in time" value={Math.round(r.gap)} unit="s" est note={occ > r.gap ? 'The runway is now the limit' : 'Spacing in the air is the limit'} /><Stat label="One runway" value={Math.floor(r.rate)} unit="an hour" est /><Stat label="Two parallels in cloud" value={Math.floor(r.rate * k)} unit="an hour" est note={MODE_TEXT[m]} /></div>
    <div className="mt-5"><Chart label="Landing rate against headwind" height={210} xLabel="Headwind, kt (airspeed 140 kt, same distance)" yLabel="Landings an hour" yFmt={(v) => v.toFixed(0)} series={[{ name: 'Rate', data: Array.from({ length: 13 }, (_, i) => [i * 5, landingRate(nm, 140 - i * 5, occ).rate]) }]} /></div>
  </Lab>
}
function Stop() {
  const [kt, setK] = useState(70), [g, setG] = useState(0.5)
  const s = stopDistance(kt, g)
  return <Lab title="Overrun into a stopping bed" controls={<><Slider label="Speed leaving the runway" value={kt} set={setK} min={30} max={100} step={5} unit="kt" /><Slider label="Deceleration in the bed" value={g} set={setG} min={0.2} max={0.8} step={0.05} unit="g" fmt={(v) => v.toFixed(2)} /></>}
    note="Constant deceleration. Real beds rise in steps, so the drag builds up over the first metres to protect the landing gear. FAA beds aim for 70 kt.">
    <svg viewBox="0 0 700 120" className="w-full" role="img" aria-label={`The aircraft stops after ${Math.round(s)} m`}>
      <rect x="0" y="70" width="180" height="16" fill="#4d6a93" /><line x1="10" x2="170" y1="78" y2="78" stroke="#fff" strokeDasharray="10 8" />
      <rect x="180" y="66" width="230" height="20" fill="#c79a5b" opacity=".75" /><rect x="410" y="78" width="290" height="8" fill="#1d3f2f" />
      <g transform={`translate(${Math.min(670, 180 + s * 1.92)} 58) scale(.24)`}><path d="M-100 3C-97-5-86-11-72-12L62-12C80-12 92-9 100-5L98-1C84 5 68 10 48 11L-72 11C-86 11-98 9-100 3Z" fill="#c9dcf3" transform="scale(-1 1)" /><path d="M-58-11L-82-46L-95-46L-90-8Z" fill="#7fa6d6" /></g>
      <text x="90" y="108" fontSize="14" fill="#9db2cf" textAnchor="middle">Runway</text><text x="295" y="108" fontSize="14" fill="#9db2cf" textAnchor="middle">Crushable bed, 120 m</text><text x="550" y="108" fontSize="14" fill="#9db2cf" textAnchor="middle">Beyond</text>
    </svg>
    <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-3"><Stat label="Stopping distance" value={int(s)} unit="m" est note={s > 120 ? 'Longer than this bed' : 'Stops inside this bed'} /><Stat label="On wet pavement at 0.15 g" value={int(stopDistance(kt, 0.15))} unit="m" est /><Stat label="Energy of a 65 t jet" value={(0.5 * 65 * ((kt * 1852) / 3600) ** 2 / 1000).toFixed(0)} unit="MJ" est /></div>
  </Lab>
}
function Beam() {
  const [deg, setD] = useState(5.5), [gs, setG] = useState(140)
  return <Lab title="Shape of a glide path" controls={<><Slider label="Angle" value={deg} set={setD} min={2.5} max={5.5} step={0.1} unit="°" fmt={(v) => v.toFixed(1)} /><Slider label="Ground speed" value={gs} set={setG} min={100} max={170} step={5} unit="kt" /></>} note="London City uses 5.5°, for which aircraft and crews need approval. Istanbul Sabiha Gökçen has 3.5° on three ends.">
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3"><Stat label="Sink rate" value={int(Math.round(sinkRate(gs, deg) / 10) * 10)} unit="ft/min" est /><Stat label="Height 4 nm out" value={int(pathHeight(4, deg))} unit="ft" est /><Stat label="From 200 ft to touchdown" value={Math.round(200 / (sinkRate(gs, deg) / 60))} unit="s" est /></div>
    <div className="mt-5"><Chart label="Glide path height" height={210} x={[10, 0]} xLabel="Distance to threshold, nm" yLabel="Height, ft" yFmt={(v) => int(v)} series={[{ name: `${deg.toFixed(1)}°`, data: Array.from({ length: 21 }, (_, i) => [i / 2, pathHeight(i / 2, deg)]) }, { name: '3.0°', dash: true, data: Array.from({ length: 21 }, (_, i) => [i / 2, pathHeight(i / 2, 3)]) }]} /></div>
  </Lab>
}
function Heat() {
  const [el, setE] = useState(5431), [t, setT] = useState(30)
  const da = densityAltitude(el, t)
  return <Lab title="Density altitude" controls={<><Slider label="Elevation" value={el} set={setE} min={0} max={9000} step={50} unit="ft" /><Slider label="Temperature" value={t} set={setT} min={-30} max={50} unit="°C" />
    <div className="flex flex-wrap gap-2 pt-1">{([['Denver', 5431, 34], ['Dubai', 62, 45], ['Kunming', 6903, 28], ['Toronto', 569, -15]] as const).map(([n, a, b]) => <button key={n} className="btn text-[14px]" onClick={() => { setE(a); setT(b) }}>{n}</button>)}</div></>}>
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3"><Stat label="Density altitude" value={int(Math.round(da / 10) * 10)} unit="ft" est /><Stat label="Take-off run" value={`${Math.round(takeoffFactor(da) * 100)}%`} unit="of sea level" est /><Stat label="True speed for the same lift" value={`${Math.round(takeoffFactor(da) ** 0.25 * 100)}%`} unit="of sea level" est /></div>
    <div className="mt-5"><Chart label="Take-off run against temperature" height={210} xLabel="Temperature, °C" yLabel="Take-off run, % of sea level" yFmt={(v) => v.toFixed(0)} series={[{ name: `At ${int(el)} ft`, data: Array.from({ length: 17 }, (_, i) => [-30 + i * 5, takeoffFactor(densityAltitude(el, -30 + i * 5)) * 100]) }, { name: 'At sea level', dash: true, data: Array.from({ length: 17 }, (_, i) => [-30 + i * 5, takeoffFactor(densityAltitude(0, -30 + i * 5)) * 100]) }]} /></div>
  </Lab>
}

const TOC: [string, string][] = [['fuel', 'Fuel under the apron'], ['capacity', 'How many can land'], ['ils', 'The beam to the runway'], ['heat', 'Heat and height'], ['stopping', 'Stopping beds'], ['ground', 'Holding up the ground']]
export default function AirportEngineering() {
  useEffect(() => { if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView() }, [])
  return (
    <Page title="How Airports Work" deck="Five calculations behind the concrete, with real figures from the 50 busiest airports. Change the numbers and see what moves.">
      <nav aria-label="On this page" className="mb-8 flex flex-wrap gap-x-6 gap-y-2">{TOC.map(([id, l]) => <a key={id} className="link" href={`#${id}`} onClick={(e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'auto' }) }}>{l}</a>)}</nav>
      <article className="prose">
        <h2 id="fuel" className="!mt-0">Fuel under the apron</h2>
        <p>A big airport does not drive its fuel to each aircraft. Pumps push it from a tank farm through buried pipes to a pit beside every stand. A small truck with a filter and a meter connects the pit to the wing.</p>
        <p>The pipe size is a compromise. Pressure lost to friction rises with nearly the square of the speed, so a narrow pipe wastes pump power. A wide pipe costs more and lets water and dirt settle.</p>
        <Tex t={'\\Delta p = f\\,\\frac{L}{D}\\,\\frac{\\rho v^2}{2}, \\qquad v = \\frac{4Q}{\\pi D^2}'} />
        <p><To to="/airports/world/den">Denver’s</To> design manual asks for 5 to 10 ft/s, 800 US gal/min at a pit and laterals of at least 6 in. Put those in and the three agree. Its mains run at 175 to 180 psi and arrive at the hydrant with about 100.</p>
        <Fuel />
        <p>The last figure explains why valves close slowly. Stopping the column at once turns its momentum into pressure, <In t={'\\Delta p = \\rho c v'} />, where <In t="c" /> is the speed of sound in the pipe. Denver limits the system to 275 psi in all.</p>
        <h2 id="capacity">How many can land</h2>
        <p>Arrivals follow each other at a set distance, because each wing leaves turbulent air behind it. The runway has its own limit, the time an aircraft needs to slow down and turn off. The slower of the two decides.</p>
        <Tex t={'\\text{rate} = \\frac{3600}{\\max\\left(3600\\,\\dfrac{s}{V_g},\\; t_{occ}\\right) + b}'} />
        <p>Headwind reduces the ground speed, so the same distance takes longer. That is why <To to="/airports/world/lhr">Heathrow</To> spaces arrivals by time in strong wind. Its two runways have no spare capacity to absorb the loss.</p>
        <Capacity />
        <p>Two runways double the rate only if they are at least about 1,035 m apart. <To to="/airports/world/sfo">San Francisco</To> has 230 m, so a layer of cloud cuts its arrivals sharply.</p>
        <h2 id="ils">The beam to the runway</h2>
        <p>An instrument landing system sends two pairs of radio beams, modulated at 90 and 150 Hz. The receiver compares their strengths. When they are equal, the aircraft is on the centreline and the glide path. No beam is narrow: the balance between two wide ones is.</p>
        <p>Categories describe how low a crew may go before it must see the runway. CAT I allows a decision height of 200 ft, CAT II 100 ft, and CAT III less, down to none.</p>
        <Tex t={'h = 50\\,\\text{ft} + d\\,\\tan\\gamma, \\qquad \\dot h = V_g \\tan\\gamma'} />
        <Beam />
        <h2 id="heat">Heat and height</h2>
        <p>Lift and thrust depend on the mass of air, not its volume. Warm or high air is thin. Density altitude turns both effects into one number, the height in the standard atmosphere that has the same density.</p>
        <Tex t={'\\rho = \\frac{p}{RT}, \\qquad s_{TO} \\propto \\frac{1}{\\sigma^2}, \\quad \\sigma = \\rho/\\rho_0'} />
        <p>One factor of <In t="1/\sigma" /> comes from the higher true speed. The other comes from engine thrust, which falls roughly with density.</p>
        <Heat />
        <h2 id="stopping">Stopping beds</h2>
        <p>Runways need a clear area beyond the end. Where a road or water is in the way, a bed of weak concrete can take its place. Wheels crush it and sink, and the work of crushing absorbs the energy.</p>
        <Tex t={'s = \\frac{v^2}{2a}'} />
        <Stop />
        <p>Beds are in use at <To to="/airports/world/jfk">New York JFK</To>, <To to="/airports/world/ord">Chicago</To>, <To to="/airports/world/sfo">San Francisco</To> and <To to="/airports/world/clt">Charlotte</To>.</p>
        <h2 id="ground">Holding up the ground</h2>
        <p>Flat land near a city is often marsh, seabed or landfill. Soft clay holds water, and a load on it is first carried by that water. As the water slowly escapes, the clay shrinks and the surface sinks. The time depends on the square of the distance that the water has to travel.</p>
        <Tex t={'t = \\frac{T_v H^2}{c_v}'} />
        <p>That square is the reason for vertical drains. If they shorten the path from 10 m to 1 m, the wait falls by about 100 times. <To to="/airports/world/bkk">Bangkok</To> added vacuum to pull the water out. Others went around the problem:</p>
        <ul>
          <li><To to="/airports/world/hnd">Tokyo Haneda</To> put 1,100 m of a runway on 198 steel jackets with piles 90 m long.</li>
          <li><To to="/airports/world/hkg">Hong Kong</To> mixed cement into the mud and left it in place.</li>
          <li><To to="/airports/world/cgk">Jakarta</To> set thin slabs on hollow pipes that grip the soil like claws.</li>
          <li><To to="/airports/world/saw">Istanbul Sabiha Gökçen</To> let the building slide. Its 300 isolators cut the earthquake load by 80%.</li>
        </ul>
        <h2>Sources</h2>
        <ul>
          <li><Ext href="https://flydenver.com/app/uploads/2023/09/DENJetFuelingDSM-1.pdf">Denver International Airport, design standards for jet fuelling</Ext></li>
          <li><Ext href="https://www.bp.com/en/global/air-bp/news-and-views/air-bp-news/behind-the-refuelling-scene-at-london-heathrow.html">Air bp, refuelling at London Heathrow</Ext></li>
          <li><Ext href="https://www.pa.ktr.mlit.go.jp/haneda/haneda/01-gaiyou/d-run/newsletter/pdf/english-report10.pdf">Japanese government, Haneda D runway</Ext></li>
          <li><Ext href="https://www.arup.com/projects/sabiha-gokcen-terminal/">Arup, Sabiha Gökçen terminal</Ext></li>
          <li>ICAO Doc 9643, parallel runway operations. ICAO Annex 10, radio navigation aids. FAA AC 150/5220-22, engineered materials arresting systems.</li>
        </ul>
      </article>
    </Page>
  )
}
