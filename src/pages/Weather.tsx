import { useMemo, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { Chart } from '@/components/Chart'
import { Compass, WxIcon } from '@/components/WxIcon'
import { MetarCard } from '@/components/MetarCard'
import { WindTriangle } from '@/widgets/WindTriangle'
import { Ext, To, Notice, Page, Panel, Slider, Stat, Tabs } from '@/components/ui'
import { PLACES } from '@/data/airports'
import { wakeAll } from '@/services/health'
import { reloadWeather, useAero, useNow, useWeather, wmo } from '@/services/weather'
import { Alerts, ObsCard } from '@/components/Official'
import { reloadOfficial, useOfficial } from '@/services/official'
import { ago, compass, deg3, fix, int } from '@/lib/format'

const hr = (s: string) => new Date(s + 'Z').toLocaleTimeString('en-CA', { timeZone: 'UTC', hour: 'numeric' }).replace(/\./g, '')
const day = (s: string, i: number) => (i ? new Date(s + 'T12:00Z').toLocaleDateString('en-CA', { timeZone: 'UTC', weekday: 'short' }) : 'Today')
const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : null)
const AQ: Record<string, string> = { CYYZ: 'Mississauga', CYTZ: 'Toronto Downtown', CYHM: 'Hamilton Mountain', brampton: 'Brampton', mississauga: 'Mississauga', oakville: 'Oakville', burlington: 'Burlington' }
const RANGE = [{ id: 'temp', label: 'Temperature' }, { id: 'precip', label: 'Precipitation' }, { id: 'snow', label: 'Snowfall' }, { id: 'wind', label: 'Wind' }] as const

export default function Weather() {
  const w = useWeather()
  const aero = useAero()
  const now = useNow()
  const off = useOfficial()
  const [id, setId] = useState('CYYZ')
  const [tab, setTab] = useState<(typeof RANGE)[number]['id']>('temp')
  const p = w.places[id]
  const from = p ? Math.max(0, p.hourly.time.findIndex((t) => t > p.time) - 1) : 0
  const h24 = useMemo(() => (p ? Array.from({ length: 24 }, (_, i) => from + i).filter((i) => i < p.hourly.time.length) : []), [p, from])
  const h48 = p ? Array.from({ length: 48 }, (_, i) => from + i).filter((i) => i < p.hourly.time.length) : []
  const ser = (k: string) => h48.map((i, j) => [j, num(p!.hourly[k]?.[i])] as [number, number])
  const xf = (v: number) => { const i = h48[Math.round(v)]; return i === undefined ? '' : hr(p!.hourly.time[i]) }
  const norway = w.source === 'MET Norway', aq = off.aqhi[AQ[id]]
  const place = PLACES.find((x) => x.id === id)!
  return (
    <Page wide title="Weather Centre" deck="Surface weather, winds aloft and aviation reports for the region."
      actions={<button className="btn" onClick={() => { wakeAll(); reloadWeather(); reloadOfficial() }}><RefreshCw size={15} className={w.loading ? 'animate-spin' : ''} />{w.updated ? `Updated ${ago(now - w.updated)}` : 'Load'}</button>}>
      <Alerts />
      <div className="flex gap-2 overflow-x-auto pb-3" role="tablist" aria-label="Location">
        {PLACES.map((x) => { const q = w.places[x.id]; return (
          <button key={x.id} role="tab" aria-selected={x.id === id} className="btn !flex-none !px-3 !py-2" onClick={() => setId(x.id)}><span>{x.name}</span>{q && <span className="font-serif text-[19px] leading-none">{Math.round(q.current.temperature_2m)}°</span>}</button>) })}
      </div>
      {w.error && <Notice tone="warn">Neither forecast service answered. {p ? `Showing the forecast saved ${ago(now - w.updated)}.` : 'Official airport readings are below. The forecast is retried automatically.'}</Notice>}
      {!p && !w.error && <p className="py-10 text-mute">Loading the forecast…</p>}
      {p && <>
        {norway && <p className="mb-3 text-[14px] text-est">Open-Meteo did not answer, so this forecast comes from MET Norway. It has no gusts, visibility or chance of precipitation.</p>}
        <div className="mt-2 grid gap-4 xl:grid-cols-[1.25fr_1fr]">
          <Panel>
            <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
              <WxIcon kind={wmo(p.current.weather_code)[1]} night={!p.current.is_day} size={136} />
              <div><h2 className="text-[22px]">{place.name}</h2><div className="font-serif text-[86px] leading-[.95]">{Math.round(p.current.temperature_2m)}°</div><div className="text-[18px]">{wmo(p.current.weather_code)[0]}</div>
                <div className="text-mute">Feels like {int(p.current.apparent_temperature)}°. High {Math.round(p.daily.temperature_2m_max[0])}°, low {Math.round(p.daily.temperature_2m_min[0])}°</div>{aq !== undefined && <div className="text-[14px] text-dim">Air quality health index {fix(aq, 0)}, {aq < 3.5 ? 'low' : aq < 6.5 ? 'moderate' : aq < 10.5 ? 'high' : 'very high'} risk</div>}</div>
              <Sun rise={p.daily.sunrise[0]} set={p.daily.sunset[0]} now={p.time} />
            </div>
            <div className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-4 sm:grid-cols-4">
              <Stat label="Humidity" value={int(p.current.relative_humidity_2m)} unit="%" /><Stat label="Pressure, sea level" value={fix(p.current.pressure_msl / 10, 2)} unit="kPa" />{num(p.current.visibility) !== null ? <Stat label="Visibility" value={fix(p.current.visibility / 1000, 1)} unit="km" /> : <Stat label="Air quality index" value={aq === undefined ? 'n/a' : fix(aq, 0)} />}<Stat label="Cloud cover" value={int(p.current.cloud_cover)} unit="%" />
              <Stat label={norway ? 'Precipitation, this hour' : 'Precipitation, last 15 min'} value={fix(p.current.precipitation, 1)} unit="mm" /><Stat label={norway ? 'Snowfall, this hour' : 'Snowfall, last 15 min'} value={fix(p.current.snowfall, 1)} unit="cm" /><Stat label="Snow expected today" value={fix(p.daily.snowfall_sum[0], 1)} unit="cm" />{Number.isFinite(num(p.daily.precipitation_probability_max[0]) ?? NaN) ? <Stat label="Chance of precipitation" value={int(p.daily.precipitation_probability_max[0])} unit="%" /> : <Stat label="Precipitation today" value={fix(p.daily.precipitation_sum[0], 1)} unit="mm" />}
            </div>
          </Panel>
          <Panel title="Wind" aside={`${compass(p.current.wind_direction_10m)}, ${deg3(p.current.wind_direction_10m)}`}>
            <div className="flex flex-wrap items-center gap-5"><Compass dir={p.current.wind_direction_10m} kt={p.current.wind_speed_10m} gust={num(p.current.wind_gusts_10m) ?? undefined} />
              <div className="flex-1"><div className="lab mb-1">Speed and gusts, next 24 hours, km/h</div>
                <Chart label="Wind speed and gusts" height={160} series={[{ name: 'Sustained', data: h24.map((i, j) => [j, num(p.hourly.wind_speed_10m[i])] as [number, number]), area: true }, ...(p.hourly.wind_gusts_10m.some((v) => Number.isFinite(v)) ? [{ name: 'Gusts', data: h24.map((i, j) => [j, num(p.hourly.wind_gusts_10m[i])] as [number, number]), color: '#1fa088' }] : [])]} xFmt={xf} yFmt={(v) => int(v)} xTicks={[0, 6, 12, 18, 23]} /></div></div>
          </Panel>
        </div>
        <Panel className="mt-4" title="Next 24 hours">
          <div className="flex gap-1 overflow-x-auto pb-1">{h24.map((i) => { const c = wmo(p.hourly.weather_code[i]); return (
            <div key={i} className="w-[68px] flex-none rounded-lg py-2 text-center hover:bg-accent/10" title={c[0]}><div className="text-[13px] text-mute">{hr(p.hourly.time[i])}</div><div className="grid place-items-center"><WxIcon kind={c[1]} night={!p.hourly.is_day[i]} size={44} /></div><div className="text-[17px]">{Math.round(p.hourly.temperature_2m[i])}°</div>
              <div className="text-[13px] text-ice">{p.hourly.precipitation_probability[i] >= 10 ? `${p.hourly.precipitation_probability[i]}%` : ' '}</div><div className="flex items-center justify-center gap-1 text-[13px] text-dim"><svg width="10" height="10" viewBox="0 0 10 10" aria-hidden style={{ transform: `rotate(${p.hourly.wind_direction_10m[i] + 180}deg)` }}><path d="M5 0 9 10 5 7.500 1 10z" fill="currentColor" /></svg>{Math.round(p.hourly.wind_speed_10m[i])}</div></div>) })}</div>
        </Panel>
        <div className="mt-4 grid gap-4 lg:grid-cols-[1.35fr_1fr]">
          <Panel title="Next 48 hours"><Tabs tabs={RANGE} value={tab} onChange={setTab} /><div className="mt-3">
            {tab === 'temp' && <Chart label="Temperature" height={230} yLabel="°C" series={[{ name: 'Air temperature', data: ser('temperature_2m') }, { name: 'Feels like', data: ser('apparent_temperature'), color: '#1fa088', dash: true }]} xFmt={xf} yFmt={(v) => `${Math.round(v)}°`} xTicks={[0, 8, 16, 24, 32, 40, 47]} />}
            {tab === 'precip' && <Chart label="Precipitation" height={230} yLabel="mm per hour, liquid equivalent" series={[{ name: 'Precipitation', data: ser('precipitation'), bars: true }]} y={[0, Math.max(1, ...ser('precipitation').map((d) => d[1])) * 1.1]} xFmt={xf} yFmt={(v) => fix(v, 1)} xTicks={[0, 8, 16, 24, 32, 40, 47]} />}
            {tab === 'snow' && <><Chart label="Snowfall accumulation" height={230} yLabel="cm, accumulated" series={[{ name: 'Accumulated snowfall', data: ser('snowfall').reduce<[number, number][]>((a, d) => [...a, [d[0], (a.at(-1)?.[1] ?? 0) + (d[1] ?? 0)]], []), area: true }]} y={[0, Math.max(1, ser('snowfall').reduce((a, d) => a + (d[1] ?? 0), 0)) * 1.1]} xFmt={xf} yFmt={(v) => fix(v, 1)} xTicks={[0, 8, 16, 24, 32, 40, 47]} /></>}
            {tab === 'wind' && <Chart label="Wind" height={230} yLabel="km/h" series={[{ name: 'Sustained', data: ser('wind_speed_10m') }, ...(p.hourly.wind_gusts_10m.some((v) => Number.isFinite(v)) ? [{ name: 'Gusts', data: ser('wind_gusts_10m'), color: '#1fa088' }] : [])]} xFmt={xf} yFmt={(v) => int(v)} xTicks={[0, 8, 16, 24, 32, 40, 47]} />}
          </div></Panel>
          <Panel title="Seven days"><Week p={p} /></Panel>
        </div>
      </>}
      <h2 className="mb-1 mt-12 text-[30px]">Airport stations now</h2>
      <p className="mb-4 max-w-[70ch] text-mute">Readings from the official instruments at each airport, checked every three minutes.</p>
      <div className="grid gap-4 lg:grid-cols-3">{(['CYYZ', 'CYTZ', 'CYHM'] as const).map((s) => <ObsCard key={s} icao={s} />)}</div>
      <h2 className="mb-1 mt-12 text-[30px]">METAR and TAF</h2>
      <p className="mb-4 max-w-[70ch] text-mute">A METAR is the observation at the airport. A TAF is the forecast for the 5 nautical miles around it. Point at or tap any group to see what it means.</p>
      <div className="grid gap-4 lg:grid-cols-3">{(['CYYZ', 'CYTZ', 'CYHM'] as const).map((s) => <MetarCard key={s} icao={s} />)}</div>
      {!Object.keys(aero.stations).length && <div className="mt-4"><Decoder /></div>}
      <div className="mt-12 grid gap-4 lg:grid-cols-2">
        <Panel title="Winds aloft over Pearson" aside="Open-Meteo pressure levels">
          {w.aloft.length ? <><Chart label="Wind by altitude" height={250} xLabel="Wind speed, kt" yLabel="Altitude, thousands of ft" series={[{ name: 'Wind', data: w.aloft.map((l) => [l.ws, l.alt / 1000]) }]} x={[0, Math.max(40, ...w.aloft.map((l) => l.ws)) * 1.05]} y={[0, 36]} yFmt={(v) => int(v)} xFmt={(v) => int(v)} marks={w.aloft.filter((_, i) => i % 2 === 0).map((l) => ({ x: l.ws, y: l.alt / 1000, label: compass(l.wd) }))} />
            <p className="mt-2 text-[14px] text-mute">Labels show the direction the wind blows from. The live map uses this profile to estimate true airspeed for aircraft that do not report it.</p></> : <p className="text-mute">{w.loading ? 'Loading the forecast…' : `${w.source || 'The current forecast'} does not include winds aloft. They return when Open-Meteo answers. Flight Analytics shows winds measured by aircraft.`}</p>}
        </Panel>
        <Lab />
      </div>
      <p className="mt-8 text-[14px] text-dim">Forecast by <Ext href="https://open-meteo.com/">Open-Meteo</Ext> or, if it fails, <Ext href="https://api.met.no/">MET Norway</Ext>, both CC BY 4.0. These values come from a numerical model, not a station at each address. METAR and TAF from the <Ext href="https://aviationweather.gov/">Aviation Weather Center</Ext>{aero.updated ? `, fetched ${ago(now - aero.updated)}` : ''}. Station readings, alerts and air quality: <Ext href="https://eccc-msc.github.io/open-data/licence/readme_en/">Environment and Climate Change Canada</Ext>. Airport observations provided by NAV CANADA. All rights reserved. <To to="/status">Source health</To></p>
    </Page>
  )
}

function Sun({ rise, set, now }: { rise: string; set: string; now: string }) {
  const m = (s: string) => +s.slice(11, 13) * 60 + +s.slice(14, 16)
  const k = Math.max(0, Math.min(1, (m(now) - m(rise)) / (m(set) - m(rise))))
  const up = m(now) > m(rise) && m(now) < m(set)
  const x = 100 - 84 * Math.cos(k * Math.PI), y = 88 - 72 * Math.sin(k * Math.PI)
  const len = m(set) - m(rise)
  return <svg viewBox="0 0 200 118" className="w-[210px]" role="img" aria-label={`Sunrise ${rise.slice(11)}, sunset ${set.slice(11)}`}>
    <path d="M16 88a84 72 0 0 1 168 0" fill="none" stroke="#ffcf80" strokeOpacity=".45" strokeWidth="2" strokeDasharray="3 5" /><path d="M4 88h192" stroke="rgb(142 184 235 / .25)" />
    {up && <><circle cx={x} cy={y} r="16" fill="#ffc36b" opacity=".22" /><circle cx={x} cy={y} r="8" fill="#ffd58f" /></>}
    <text x="100" y="80" textAnchor="middle" fontSize="13" fill="#9db2cf">{Math.floor(len / 60)} h {len % 60} min of daylight</text>
    <text x="16" y="108" textAnchor="middle" fontSize="13" fill="#e9f1fc" dx="4">{rise.slice(11)}</text><text x="180" y="108" textAnchor="middle" fontSize="13" fill="#e9f1fc">{set.slice(11)}</text></svg>
}

function Week({ p }: { p: NonNullable<ReturnType<typeof useWeather>['places'][string]> }) {
  const lo = Math.min(...p.daily.temperature_2m_min), hi = Math.max(...p.daily.temperature_2m_max)
  const X = (t: number) => ((t - lo) / (hi - lo || 1)) * 100
  return <div className="divide-y divide-line">{p.daily.time.map((d, i) => (
    <div key={d} className="grid grid-cols-[52px_40px_1fr_72px] items-center gap-3 py-2 text-[14px]" title={wmo(p.daily.weather_code[i])[0]}>
      <span>{day(d, i)}</span><WxIcon kind={wmo(p.daily.weather_code[i])[1]} size={36} />
      <span className="grid grid-cols-[30px_1fr_30px] items-center gap-2"><span className="text-right text-mute">{Math.round(p.daily.temperature_2m_min[i])}°</span><span className="relative h-1.5 rounded bg-[#1c3355]"><span className="absolute inset-y-0 rounded bg-gradient-to-r from-[#3a93dc] to-[#bfe3ff]" style={{ left: `${X(p.daily.temperature_2m_min[i])}%`, right: `${100 - X(p.daily.temperature_2m_max[i])}%` }} /></span><span>{Math.round(p.daily.temperature_2m_max[i])}°</span></span>
      <span className="text-right text-[13px] text-ice">{p.daily.snowfall_sum[i] >= 0.2 ? `${fix(p.daily.snowfall_sum[i], 1)} cm snow` : p.daily.precipitation_sum[i] >= 0.2 ? `${fix(p.daily.precipitation_sum[i], 1)} mm` : 'dry'}</span>
    </div>))}</div>
}

function Lab() {
  const [gs, setGs] = useState(240), [trk, setTrk] = useState(57), [ws, setWs] = useState(45), [wd, setWd] = useState(300)
  return <Panel title="Ground speed is not airspeed" aside={<span>V<sub>ground</sub> = V<sub>air</sub> + V<sub>wind</sub></span>}>
    <WindTriangle gs={gs} trk={trk} ws={ws} wd={wd} />
    <div className="mt-3 grid gap-x-6 sm:grid-cols-2"><Slider label="Ground speed (ADS-B)" value={gs} set={setGs} min={100} max={550} unit="kt" /><Slider label="Track (ADS-B)" value={trk} set={setTrk} min={0} max={359} unit="°" /><Slider label="Wind speed" value={ws} set={setWs} min={0} max={150} unit="kt" /><Slider label="Wind from" value={wd} set={setWd} min={0} max={359} unit="°" /></div>
  </Panel>
}

function Decoder() {
  const [raw, setRaw] = useState('METAR CYYZ 241700Z 33018G28KT 2SM -SN BLSN OVC012 M06/M09 A2978 RMK NS8 SLP092')
  return <Panel title="Decode any report"><label className="lab" htmlFor="metar-in">Paste a METAR. The one below is an example, not a current report.</label><input id="metar-in" className="field mb-4 mt-1 w-full" value={raw} onChange={(e) => setRaw(e.target.value.toUpperCase())} /><MetarCard icao="CYYZ" raw={raw} /></Panel>
}
