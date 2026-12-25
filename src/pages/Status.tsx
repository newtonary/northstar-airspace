import { RefreshCw } from 'lucide-react'
import { Page, Panel, To } from '@/components/ui'
import { SOURCES, useHealth, wakeAll } from '@/services/health'
import { reconnect, useTraffic } from '@/services/traffic'
import { loadAero, reloadWeather, useAero, useNow, useWeather } from '@/services/weather'
import { latest, reloadOfficial, useOfficial } from '@/services/official'
import { getSettings } from '@/lib/settings'
import { ago } from '@/lib/format'

export default function Status() {
  const h = useHealth(), now = useNow(5000), t = useTraffic(), wx = useWeather(), aero = useAero(), off = useOfficial()
  const relay = !!(getSettings().relay || import.meta.env.VITE_RELAY_URL)
  const ob = latest(off, 'CYYZ')
  const using: Record<string, string> = {
    'Live aircraft': t.mode === 'live' && t.status === 'ok' ? `Live from ${t.provider}, ${ago(now - t.updated)}` : t.mode === 'recorded' ? `Playing the recording of ${t.day}` : t.message,
    Forecast: wx.updated ? `${wx.source}, ${ago(now - wx.updated)}` : wx.loading ? 'Loading' : 'No forecast available',
    'Airport observations': ob ? `Pearson read ${ago(now - ob.t)}${aero.updated ? `, METAR and TAF fetched ${ago(now - aero.updated)}` : ''}` : off.error ? 'No reading available' : 'Loading',
    'Warnings and air': off.alerts ? `${off.alerts.length || 'No'} alert${off.alerts.length === 1 ? '' : 's'} in force` : 'Loading',
  }
  return (
    <Page title="Data Health" deck="Every outside source this site depends on, how it is doing in your browser, and what takes over when it fails."
      actions={<button className="btn" onClick={() => { wakeAll(); reconnect(); reloadWeather(); loadAero(); reloadOfficial() }}><RefreshCw size={15} />Check all now</button>}>
      <div className="space-y-4">{[...new Set(SOURCES.map((s) => s.group))].map((g) => (
        <Panel key={g} title={g} aside={<span className="text-mute">{using[g]}</span>}>
          <div className="overflow-x-auto"><table className="data table-fixed md:min-w-[700px]"><thead><tr><th className="w-[48%] md:w-[34%]">Source</th><th className="md:w-[24%]">State</th><th className="w-[20%] max-md:hidden">Role</th><th className="w-[12%] max-md:hidden">Answers in</th><th className="w-[10%] max-md:hidden">Success</th></tr></thead><tbody>
            {SOURCES.filter((s) => s.group === g).map((s) => {
              const x = h[s.id], off = s.id.startsWith('relay') && !relay
              const [c, l] = off ? ['#7189aa', 'Not set up'] : !x ? ['#7189aa', 'On standby'] : x.streak ? ['#f2b266', x.until > now * 1000 ? `Resting: ${x.note}` : `Failing: ${x.note}`] : ['#4fd39a', `Working, ${ago(now - x.lastOk)}`]
              const ms = x?.ms.length ? [...x.ms].sort((a, b) => a - b)[x.ms.length >> 1] : 0
              return <tr key={s.id}><td>{s.name}<span className="block text-[13px] text-dim"><span className="md:hidden">{s.role}, </span>{s.every === 'stored' || s.every === 'when needed' ? s.every : `every ${s.every}`}</span></td><td><span className="flex items-center gap-2"><i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c }} />{l}</span></td><td className="text-mute max-md:hidden">{s.role}</td><td className="max-md:hidden">{ms ? `${ms} ms` : 'n/a'}</td><td className="max-md:hidden">{x && !off ? `${x.ok}/${x.ok + x.fail}` : 'n/a'}</td></tr>
            })}</tbody></table></div>
        </Panel>))}</div>
      <div className="mt-8 grid gap-8 text-[15px] text-mute md:grid-cols-3">
        <div><h2 className="mb-2 text-[20px] text-ink">When a source fails</h2><p>A dropped connection is retried once. After three failures in a row the source rests, first for 30 seconds and then for longer, and the next one in the list takes over.</p></div>
        <div><h2 className="mb-2 text-[20px] text-ink">When you are offline</h2><p>Pages you have opened keep working, including articles, the simulator and recorded flights. Saved forecasts are shown with their age for up to a day. The map background needs a connection.</p></div>
        <div><h2 className="mb-2 text-[20px] text-ink">What is never hidden</h2><p>Old data keeps its real time and turns amber. Recorded traffic is always labelled. Live positions older than 75 seconds are removed. {!relay && <To to="/about#settings">Connect live aircraft</To>}</p></div>
      </div>
    </Page>
  )
}
