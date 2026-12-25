import { useEffect, useState } from 'react'
import { Ext, Notice, Page, Panel, To } from '@/components/ui'
import { Star } from '@/components/Sky'
import { DISCLAIMER } from '@/components/Shell'
import photos from '@/data/photos.json'
import remote from '../../scripts/photos.list.json'
import { DAYS } from '@/data/days'
import { setSettings, useSettings } from '@/lib/settings'
import { ago, longDate } from '@/lib/format'
import { reconnect, useTraffic } from '@/services/traffic'
import { reloadWeather, useAero, useWeather } from '@/services/weather'
import { clearRecorded } from '@/services/recorder'

const SRC: [string, string, string, string][] = [
  ['adsb.lol', 'https://www.adsb.lol/', 'Aircraft positions, live and historical', 'Open Database License 1.0'],
  ['Open-Meteo', 'https://open-meteo.com/', 'Forecasts, current conditions, winds aloft', 'CC BY 4.0'],
  ['MET Norway', 'https://api.met.no/', 'Backup forecast', 'CC BY 4.0'],
  ['Aviation Weather Center (NOAA)', 'https://aviationweather.gov/', 'METAR, TAF and hazard areas (SIGMET)', 'US public domain'],
  ['Environment and Climate Change Canada', 'https://eccc-msc.github.io/open-data/msc-geomet/readme_en/', 'Airport readings, alerts, air quality, radar', 'ECCC data licence'],
  ['OpenStreetMap and Overture Maps', 'https://www.openstreetmap.org/copyright', 'Roads, water, airports on the map', 'Open Database License 1.0'],
  ['OpenFreeMap and OpenMapTiles', 'https://openfreemap.org/', 'Worldwide base map', 'ODbL 1.0, CC BY 4.0'],
  ['Natural Earth', 'https://www.naturalearthdata.com/', 'Land shapes and city lights', 'Public domain'],
  ['OurAirports', 'https://ourairports.com/data/', 'Airports, runways and frequencies', 'Public domain'],
  ['Virtual Radar Server standing data', 'https://github.com/vradarserver/standing-data', 'Airline names and usual routes', 'CC0 1.0'],
  ['Bluesky', 'https://bsky.app/', 'Posts in Northstar Wire', 'Belong to their authors'],
  ['OpenAP, TU Delft', 'https://github.com/junzis/openap', 'Drag polars and engine coefficients', 'LGPL 3.0'],
  ['Planespotters.net', 'https://www.planespotters.net/', 'Photographs of the exact aircraft', 'Belong to their photographers'],
  ['adsbdb', 'https://www.adsbdb.com/', 'Usual routes, backup', 'See site'],
  ['Wikimedia Commons', 'https://commons.wikimedia.org/', 'Photographs', 'Per photo, below'],
]
export default function About() {
  const s = useSettings(), t = useTraffic(), wx = useWeather(), aero = useAero()
  const [relay, setRelay] = useState(s.relay)
  const [msg, setMsg] = useState('')
  useEffect(() => { if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView() }, [])
  const save = () => {
    const v = relay.trim().replace(/\/$/, '')
    if (v && !/^https:\/\/[^\s/]+/.test(v) && !/^http:\/\/localhost/.test(v)) { setMsg('The address must start with https://'); return }
    setSettings({ relay: v }); setMsg(v ? 'Saved. Connecting…' : 'Removed.'); reconnect(); reloadWeather()
  }
  const live = t.mode === 'live' && t.status === 'ok'
  const now = Date.now() / 1000
  return (
    <Page title="About Northstar Airspace" deck="An independent engineering project about the aircraft over Toronto, Hamilton and the rest of the world, and the physics that keeps them there.">
      <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <div className="prose !text-[17px]">
          <p>Northstar Airspace is built by <strong>Ata Ul Haye Ahmad</strong>, a Mechanical Engineering student at McMaster University in Hamilton. It is part of <strong>Northstar Intelligence</strong>.</p>
          <p>The idea is simple. An aircraft on a map is a moving engineering problem: a wing at some lift coefficient, an engine at some thrust, a crew spending energy at a planned rate. The data to see that is public. This site joins it to the equations.</p>
          <p>One rule runs through every page. A value that an aircraft or weather station sent is marked as <em>reported</em>. A value worked out here is marked as <em>estimated</em>, with its method and limits. If a source is down, the site says so and shows labelled recordings instead of inventing traffic.</p>
          <p>Good places to start: <To to="/hub/approach">replay an approach to Pearson</To>, <To to="/hub/simulator">fly the simulator</To>, or read <To to="/hub/physics-of-flight">Physics of Flight</To>.</p>
        </div>
        <div className="grid place-items-center"><Star size={200} /></div>
      </div>
      <div id="data" className="scroll-mt-6 pt-9"><Panel title="Data status">
        <div className="overflow-x-auto"><table className="data"><thead><tr><th>Feed</th><th>State</th><th>Source</th><th>Updated</th></tr></thead><tbody>
          <tr><td>Aircraft</td><td className={live ? 'text-good' : 'text-est'}>{live ? 'Live' : t.mode === 'recorded' ? `Recording from ${longDate(t.day + 'T12:00Z')}` : 'Connecting'}</td><td>{t.provider}</td><td>{live ? ago(now - t.updated) : 'plays back in real time'}</td></tr>
          <tr><td>Weather</td><td className={wx.error ? 'text-est' : 'text-good'}>{wx.error ? 'Not reachable' : wx.loading ? 'Loading' : 'Live'}</td><td>{wx.source || 'Open-Meteo'}</td><td>{wx.updated ? ago(now - wx.updated) : 'n/a'}</td></tr>
          <tr><td>METAR and TAF</td><td className={aero.error ? 'text-est' : 'text-good'}>{aero.error ? 'Not reachable' : aero.updated ? 'Available' : 'Loading'}</td><td>{aero.source || 'aviationweather.gov'}</td><td>{aero.updated ? ago(now - aero.updated) : 'n/a'}</td></tr>
          <tr><td>Recorded days</td><td className="text-good">Included</td><td>adsb.lol archive</td><td>{DAYS.join(', ')}</td></tr>
        </tbody></table></div>
        <div className="mt-4 flex flex-wrap items-center gap-4"><button className="btn" onClick={() => { reconnect(); reloadWeather() }}>Try the live feeds again</button><To to="/status">See every source and its backup</To></div>
      </Panel></div>
      <div id="settings" className="scroll-mt-6 pt-5"><Panel title="Settings">
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="space-y-3">
            <label className="flex cursor-pointer items-center gap-3"><input type="checkbox" className="h-4 w-4 shrink-0 accent-[#4aa8f0]" checked={s.winter} onChange={(e) => setSettings({ winter: e.target.checked })} /><span>Winter Mode<span className="block text-[14px] text-mute">Snow, frost and mountain scenery. Off gives the plain night theme.</span></span></label>
            <label className="flex cursor-pointer items-center gap-3"><input type="checkbox" className="h-4 w-4 shrink-0 accent-[#4aa8f0]" checked={s.motion} onChange={(e) => setSettings({ motion: e.target.checked })} /><span>Motion<span className="block text-[14px] text-mute">Falling snow, gliding aircraft and flow animations. Off updates everything in steps. It starts off if your device asks for reduced motion.</span></span></label>
            <button className="btn" onClick={() => clearRecorded().then(() => setMsg('Arrivals recorded by this browser were deleted.'), () => setMsg('This browser does not allow storage.'))}>Delete arrivals recorded by this browser</button>
          </div>
          <div>
            <label className="block" htmlFor="relay">Live data relay</label>
            <p className="mb-2 text-[14px] text-mute">The best live sources do not allow direct calls from web pages. A small free Cloudflare Worker, included in the code, passes them through. Paste its address here to use it in this browser.</p>
            <div className="flex gap-2"><input id="relay" className="field flex-1" placeholder="https://northstar-relay.example.workers.dev" value={relay} onChange={(e) => setRelay(e.target.value)} /><button className="btn" onClick={save}>Save</button></div>
            <p className="mt-2 text-[14px]"><Ext href="https://github.com/newtonary/northstar-airspace/tree/main/worker">How to set one up</Ext></p>
          </div>
        </div>
        {msg && <p className="mt-4 text-[14px] text-ice" role="status">{msg}</p>}
      </Panel></div>
      <Panel title="Sources and licences" className="mt-5"><div className="overflow-x-auto"><table className="data"><thead><tr><th>Source</th><th>Used for</th><th>Licence</th></tr></thead><tbody>{SRC.map(([n, u, w, l]) => <tr key={n}><td><Ext href={u}>{n}</Ext></td><td>{w}</td><td>{l}</td></tr>)}</tbody></table></div></Panel>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Panel title="Known limits"><ul className="space-y-2.5 text-[15px] text-mute">
          <li>ADS-B depends on volunteers’ receivers. Aircraft low behind hills or without a transmitter are missing, and positions can be several seconds old.</li>
          <li>Destinations are not broadcast. “Arrival” and “departure” are inferred from height, climb and direction.</li>
          <li>Aircraft weight is unknown, so lift coefficient, thrust and fuel all assume a typical weight.</li>
          <li>Altitude is pressure altitude unless the aircraft also sends a satellite height.</li>
          <li>Official charts and live radio are linked, not copied, because of their licences.</li>
        </ul></Panel>
        <Panel title="Privacy"><p className="text-[15px] text-mute">There are no accounts, cookies, analytics or adverts. Settings and recorded arrivals stay in this browser. Your browser does contact the data sources above directly, as with any website, and they can see its address.</p>
          <h3 className="mb-1 mt-5 text-[18px]">How it is made</h3><p className="text-[15px] text-mute">React, TypeScript, Vite, Tailwind CSS and MapLibre GL, with charts, flow solver and flight model written for this site. <Ext href="https://github.com/newtonary/northstar-airspace">Source code on GitHub</Ext></p></Panel>
      </div>
      <Panel title="Photographs" className="mt-5"><p className="mb-3 text-[14px] text-mute">All from Wikimedia Commons, resized. Follow a link for the author’s page and full licence.</p><ul className="columns-1 gap-8 text-[14px] sm:columns-2">{Object.entries(remote as Record<string, string>).map(([id, f]) => { const c = (photos as Record<string, { author: string; license: string }>)[id]; return <li key={id} className="mb-1.5 break-inside-avoid"><Ext href={`https://commons.wikimedia.org/wiki/File:${encodeURIComponent(f.replace(/ /g, '_'))}`}>{f.replace(/\.\w+$/, '')}</Ext>{c && <span className="text-dim">, {c.author}, {c.license}</span>}</li> })}</ul></Panel>
      <div className="mt-5"><Notice tone="warn">{DISCLAIMER}</Notice></div>
    </Page>
  )
}
