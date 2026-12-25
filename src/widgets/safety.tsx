import { useMemo, useState } from 'react'
import { Slider, Stat } from '@/components/ui'
import { Chart, SERIES } from '@/components/Chart'
import { byId, Lab, TypeSelect } from './Lab'
import { glide, gliderOf, usefulTime } from '@/lib/glide'
import { allFail, bothEngines, decompress, kOfN, takeoffField } from '@/lib/safety'
import { fix, int } from '@/lib/format'

export function GlideReach() {
  const [a, setA] = useState(byId('a333')), [fl, setFl] = useState(34000), [w, setW] = useState(0)
  const r = useMemo(() => {
    const g = gliderOf(a.icao[0], 'airliner'), path = (wind: number) => { const out: [number, number][] = []; for (let h = fl; h >= 0; h -= 1000) { const x = glide(g, fl, h, (ft) => ({ ws: Math.abs(wind) * Math.min(1, ft / 34000), wd: wind > 0 ? 180 : 0 })); out.push([x.still + x.drift[1], h]) } return out }
    const all = glide(g, fl, 0, () => null)
    return { g, still: path(0), wind: path(w), all }
  }, [a, fl, w])
  const end = r.wind.at(-1)![0]
  return <Lab title="Both engines have stopped" controls={<>
    <TypeSelect value={a} set={setA} filter={(x) => !x.engines.powerKW} />
    <Slider label="Height when they stop" value={fl} set={setFl} min={5000} max={41000} step={1000} unit="ft" />
    <Slider label="Wind along the way" value={w} set={setW} min={-120} max={120} step={10} fmt={(v) => (v === 0 ? 'none' : `${Math.abs(v)} kt ${v > 0 ? 'behind' : 'ahead'}`)} />
    <div className="grid grid-cols-2 gap-3"><Stat est label="Reach" value={int(end)} unit="nm" /><Stat est label="Time" value={int(r.all.minutes)} unit="min" /><Stat est label="Glide ratio" value={`${fix(r.g.ld, 1)} : 1`} /><Stat est label="Best speed" value={int(r.g.eas)} unit="kt" /></div>
  </>} note="Constant indicated speed at the best lift-to-drag ratio, from the drag polar in the aircraft database, less 14% for stopped engines. The wind is quoted at 34,000 ft and fades to nothing at sea level. No allowance for turns.">
    <Chart label="Height against distance in the glide" height={320} x={[0, 160]} y={[0, 42000]} yLabel="Height (ft)" xLabel="Distance over the ground (nm)" yFmt={(v) => int(v)} xFmt={(v) => int(v)} series={[{ name: 'Still air', data: r.still, color: '#7f96b6', dash: true }, { name: 'With this wind', data: r.wind, color: SERIES[0] }]} marks={[{ x: end, y: 0, label: `${int(end)} nm` }]} />
  </Lab>
}

export function Decompression() {
  const [alt, setAlt] = useState(37000), [log, setLog] = useState(-1.3), [react, setReact] = useState(20)
  const hole = 10 ** log, rows = useMemo(() => decompress({ alt, hole, volume: 330, react }), [alt, hole, react]), last = Math.max(300, react + ((alt - 10000) / 6000) * 60 + 60), show = rows.filter((r) => r.t <= last)
  const peak = Math.max(...show.map((r) => r.cabin)), over = show.filter((r) => r.cabin > 25000).length, masks = show.find((r) => r.cabin > 14000), t63 = 330 / (0.75 * hole * 198.6)
  return <Lab title="A hole in the cabin" controls={<>
    <Slider label="Cruise height" value={alt} set={setAlt} min={25000} max={43000} step={1000} unit="ft" />
    <Slider label="Size of the hole" value={log} set={setLog} min={-3} max={0.4} step={0.05} fmt={() => (hole < 0.01 ? `${fix(hole * 1e4, 0)} cm²` : hole < 0.1 ? `${int(hole * 1e4)} cm²` : `${fix(hole, 2)} m²`)} />
    <Slider label="Time before the descent begins" value={react} set={setReact} min={5} max={120} step={5} unit="s" />
    <div className="grid grid-cols-2 gap-3"><Stat est label="Cabin climbs to" value={int(peak)} unit="ft" /><Stat est label="Above 25,000 ft for" value={int(over)} unit="s" /><Stat est label="Masks drop after" value={masks ? int(masks.t) : 'never'} unit={masks ? 's' : ''} /><Stat est label="Useful time at the peak" value={usefulTime(peak) === Infinity ? 'long' : int(usefulTime(peak))} unit={usefulTime(peak) === Infinity ? '' : 's'} /></div>
    {over > 120 && <p className="text-[14px] text-est">More than two minutes above 25,000 ft, which the design rules do not allow for likely failures.</p>}
  </>} note={`Single-aisle cabin of 330 m³ held at 7,000 ft, compressible flow through a sharp-edged hole, supply air ignored, descent at 6,000 ft/min to 10,000 ft. With this hole the cabin loses about two thirds of its pressure every ${t63 < 90 ? `${int(t63)} seconds` : `${fix(t63 / 60, 1)} minutes`} at first.`}>
    <Chart label="Cabin height and aircraft height after the hole opens" height={330} x={[0, last]} y={[0, 44000]} yLabel="Height (ft)" xLabel="Seconds after the hole opens" yFmt={(v) => int(v)} xFmt={(v) => int(v)} series={[{ name: 'Cabin', data: show.map((r) => [r.t, r.cabin]), color: SERIES[1] }, { name: 'Aircraft', data: show.map((r) => [r.t, r.plane]), color: SERIES[0] }]} />
  </Lab>
}

export function Takeoff() {
  const [a, setA] = useState(byId('a320')), [load, setLoad] = useState(85), [hot, setHot] = useState(0), [wet, setWet] = useState(false), [rw, setRw] = useState(8000)
  const m = a.oew + (load / 100) * (a.mtow - a.oew), r = useMemo(() => takeoffField(a, m, { hot, brake: wet ? 0.22 : 0.36 }), [a, m, hot, wet])
  const ft = (x: number) => x / 0.3048, ok = r.rows.filter((q) => ft(q.stop) <= rw && ft(q.go) <= rw), top = Math.max(9000, Math.min(16000, ft(Math.max(r.rows.at(-1)!.stop, r.rows[0].go)) * 1.03))
  return <Lab title="Stop or go?" controls={<>
    <TypeSelect value={a} set={setA} filter={(x) => !x.engines.powerKW} />
    <Slider label="Share of the load it can carry" value={load} set={setLoad} min={20} max={100} step={5} unit="%" />
    <Slider label="Temperature above standard" value={hot} set={setHot} min={-30} max={30} step={5} unit="°C" />
    <Slider label="Runway" value={rw} set={setRw} min={4000} max={13000} step={250} unit="ft" />
    <button className="btn" aria-pressed={wet} onClick={() => setWet(!wet)}>Wet runway</button>
    <div className="grid grid-cols-2 gap-3"><Stat est label="Balanced V₁" value={r.balanced ? int(r.balanced.v1) : 'n/a'} unit="kt" /><Stat est label="Balanced length" value={r.balanced ? int(ft(r.balanced.d)) : 'n/a'} unit="ft" /><Stat est label="Climb on one less engine" value={fix(r.gradient * 100, 1)} unit="%" note="with the wheels still down" /><Stat est label="V₁ choices here" value={ok.length > 1 ? `${int(ok[0].v1)} to ${int(ok.at(-1)!.v1)}` : ok.length ? int(ok[0].v1) : 'none'} unit={ok.length ? 'kt' : ''} /></div>
    {!ok.length && <p className="text-[14px] text-est">On this runway no speed is safe for both choices. The aircraft must be lighter or the runway longer.</p>}
  </>} note="Point-mass model at sea level: one engine fails at V₁, two seconds to react, brakes and spoilers only. It shows the shape of the problem. Real figures come from flight tests and are computed for each departure.">
    <Chart label="Distance needed to stop and to go, against decision speed" height={340} y={[0, top]} yLabel="Distance (ft)" xLabel="Speed at which the engine fails, V₁ (kt)" yFmt={(v) => int(v)} xFmt={(v) => int(v)} bands={ok.length > 1 ? [{ from: ok[0].v1, to: ok.at(-1)!.v1, label: 'Either works', color: '#4fd39a' }] : []}
      series={[{ name: 'Stop on the runway', data: r.rows.map((q) => [q.v1, ft(q.stop)]) }, { name: 'Keep going to 35 ft', data: r.rows.map((q) => [q.v1, Number.isFinite(q.go) ? ft(q.go) : null]), color: SERIES[1] }, { name: 'This runway', data: [[r.rows[0].v1, rw], [r.rows.at(-1)!.v1, rw]], color: '#c9d8ea', dash: true }]} marks={r.balanced ? [{ x: r.balanced.v1, y: ft(r.balanced.d), label: 'Balanced' }] : []} />
  </Lab>
}

const sci = (p: number) => { if (p >= 0.01) return `${fix(p * 100, p > 0.1 ? 0 : 1)}%`; return `1 in ${int(+(1 / p).toPrecision(2))}` }
export function Redundancy() {
  const [n, setN] = useState(5), [p, setP] = useState(2), [b, setB] = useState(10)
  const rows = Array.from({ length: 7 }, (_, i) => i + 1), y = (x: number) => Math.log10(Math.max(1e-14, x)), P = p / 100, B = b / 100, real = allFail(n, P, B)
  return <Lab title="Adding layers" controls={<>
    <Slider label="Layers" value={n} set={setN} min={1} max={7} />
    <Slider label="Each one is down" value={p} set={setP} min={0.5} max={20} step={0.5} unit="% of the time" />
    <Slider label="Failures with a shared cause" value={b} set={setB} min={0} max={50} step={1} unit="%" />
    <div className="grid grid-cols-2 gap-3"><Stat est label="All down, if independent" value={sci(P ** n)} /><Stat est label="All down, in fact" value={sci(real)} /></div>
    <p className="text-[14px] text-mute">{b === 0 ? 'With nothing shared, each layer multiplies the chance by the same small number.' : `The shared part alone gives ${sci(B * P)}. No number of layers gets below that line.`}</p>
  </>} note="Vertical scale in powers of ten. The shared part is the beta-factor model used in system safety work.">
    <Chart label="Chance that every layer is down, against number of layers" height={320} x={[1, 7]} xTicks={rows} y={[-12, 0]} yLabel="Chance of losing everything" xLabel="Layers" yFmt={(v) => (v === 0 ? '1' : `10${String(Math.round(v)).replace('-', '⁻').replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d])}`)} xFmt={(v) => fix(v, 0)}
      series={[{ name: 'With shared causes', data: rows.map((k) => [k, y(allFail(k, P, B))]), color: SERIES[1] }, { name: 'If independent', data: rows.map((k) => [k, y(P ** k)]), dash: true, color: SERIES[0] }]} marks={[{ x: n, y: y(real), label: `${n} layer${n > 1 ? 's' : ''}` }]} />
  </Lab>
}

export function TwinEngines() {
  const [rate, setRate] = useState(5), [h, setH] = useState(8), [d, setD] = useState(3)
  const f = bothEngines(rate / 1e6, h, d), rows = Array.from({ length: 29 }, (_, i) => 0.5 + i * 0.125 * 2)
  return <Lab title="Losing one engine, then the other" controls={<>
    <Slider label="Shutdowns per million engine hours" value={rate} set={setRate} min={1} max={100} />
    <Slider label="Hours in cruise" value={h} set={setH} min={1} max={17} unit="h" />
    <Slider label="Hours to the nearest airport" value={d} set={setD} min={0.5} max={6} step={0.5} unit="h" />
    <div className="grid grid-cols-1 gap-3"><Stat est label="One engine stops on this flight" value={sci(f.one)} /><Stat est label="Then the other, before landing" value={sci(f.both)} /></div>
  </>} note="Constant failure rate and independent engines. The limit written into the 180-minute approval guidance is 20 shutdowns per million engine hours.">
    <Chart label="Chance of losing both engines against diversion time" height={300} yLabel="Per billion flights" xLabel="Hours to the nearest airport" x={[0.5, 7.5]} yFmt={(v) => fix(v, v < 1 ? 2 : v < 10 ? 1 : 0)} xFmt={(v) => fix(v, 1)} series={[{ name: 'Both engines, unrelated causes', data: rows.map((x) => [x, bothEngines(rate / 1e6, h, x).both * 1e9]), area: true }]} marks={[{ x: d, y: f.both * 1e9, label: `${fix(f.both * 1e9, 1)} in a billion` }]} />
  </Lab>
}
export function Voting() {
  const [r, setR] = useState(95), R = r / 100, xs = Array.from({ length: 51 }, (_, i) => 0.5 + i / 100)
  return <Lab title="One, or two out of three" controls={<>
    <Slider label="Each part works" value={r} set={setR} min={50} max={99} unit="% of the time" />
    <div className="grid grid-cols-1 gap-3"><Stat est label="A single part fails" value={sci(1 - R)} /><Stat est label="Two out of three fails" value={sci(1 - kOfN(2, 3, R))} /><Stat est label="One out of three fails" value={sci(1 - kOfN(1, 3, R))} /></div>
  </>} note="Voting needs a majority, so it is weaker than plain backup against parts that stop. It is chosen because it also catches a part that lies.">
    <Chart label="System reliability against part reliability" height={300} x={[0.5, 1]} y={[0, 1]} yLabel="System works" xLabel="Each part works" yFmt={(v) => `${Math.round(v * 100)}%`} xFmt={(v) => `${Math.round(v * 100)}%`} series={[{ name: 'One of three needed', data: xs.map((x) => [x, kOfN(1, 3, x)]) }, { name: 'Two of three', data: xs.map((x) => [x, kOfN(2, 3, x)]), color: SERIES[1] }, { name: 'Single', data: xs.map((x) => [x, x]), color: '#c9d8ea', dash: true }]} />
  </Lab>
}
