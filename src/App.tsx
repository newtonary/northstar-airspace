import { Component, lazy, Suspense, useEffect, type ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Shell } from '@/components/Shell'

const Live = lazy(() => import('@/pages/Live'))
const Explorer = lazy(() => import('@/pages/Explorer'))
const Weather = lazy(() => import('@/pages/Weather'))
const Emergencies = lazy(() => import('@/pages/Emergencies'))
const EmergencyReplay = lazy(() => import('@/pages/EmergencyReplay'))
const Overhead = lazy(() => import('@/pages/Overhead'))
const Watchlist = lazy(() => import('@/pages/Watchlist'))
const Atc = lazy(() => import('@/pages/Atc'))
const ArticlePage = lazy(() => import('@/pages/ArticlePage'))
const Fuel = lazy(() => import('@/pages/Fuel'))
const Holding = lazy(() => import('@/pages/Holding'))
const Approach = lazy(() => import('@/pages/Approach'))
const Simulator = lazy(() => import('@/pages/Simulator'))
const Airport = lazy(() => import('@/pages/Airport'))
const World = lazy(() => import('@/pages/World'))
const Hub = lazy(() => import('@/pages/Hub'))
const AirportEngineering = lazy(() => import('@/pages/AirportEngineering'))
const Compare = lazy(() => import('@/pages/Compare'))
const Procedures = lazy(() => import('@/pages/Procedures'))
const Charts = lazy(() => import('@/pages/Charts'))
const History = lazy(() => import('@/pages/History'))
const Articles = lazy(() => import('@/pages/Articles'))
const Research = lazy(() => import('@/pages/Research'))
const Database = lazy(() => import('@/pages/Database'))
const Glossary = lazy(() => import('@/pages/Glossary'))
const Facts = lazy(() => import('@/pages/Facts'))
const Status = lazy(() => import('@/pages/Status'))
const Analytics = lazy(() => import('@/pages/Analytics'))
const About = lazy(() => import('@/pages/About'))

class Boundary extends Component<{ children: ReactNode; k: string }, { err: Error | null }> {
  state = { err: null as Error | null }
  static getDerivedStateFromError(err: Error) { return { err } }
  componentDidUpdate(p: { k: string }) { if (p.k !== this.props.k && this.state.err) this.setState({ err: null }) }
  render() {
    if (!this.state.err) return this.props.children
    return (
      <div className="mx-auto max-w-xl p-8">
        <h1 className="text-3xl">This page failed to load</h1>
        <p className="mt-3 text-mute">{this.state.err.message}</p>
        <button className="btn mt-4" onClick={() => location.reload()}>Reload</button>
      </div>
    )
  }
}

export default function App() {
  const { pathname, hash } = useLocation()
  useEffect(() => { if (!hash) document.getElementById('main')?.scrollTo(0, 0) }, [pathname, hash])
  return (
    <Shell>
      <Boundary k={pathname}>
        <Suspense fallback={<div className="p-8 text-mute">Loading…</div>}>
          <Routes>
            <Route path="/" element={<Live />} />
            <Route path="/explorer" element={<Explorer />} />
            <Route path="/weather" element={<Weather />} />
            <Route path="/emergencies" element={<Emergencies />} />
            <Route path="/emergencies/replay" element={<EmergencyReplay />} />
            <Route path="/overhead" element={<Overhead />} />
            <Route path="/watchlist" element={<Watchlist />} />
            <Route path="/atc" element={<Atc />} />
            <Route path="/hub/fuel" element={<Fuel />} />
            <Route path="/hub/holding" element={<Holding />} />
            <Route path="/hub/approach" element={<Approach />} />
            <Route path="/hub/simulator" element={<Simulator />} />
            <Route path="/hub/:slug" element={<ArticlePage hub />} />
            <Route path="/airports/world" element={<World />} />
            <Route path="/airports/world/:iata" element={<Hub />} />
            <Route path="/airports/engineering" element={<AirportEngineering />} />
            <Route path="/airports/compare" element={<Compare />} />
            <Route path="/airports/procedures" element={<Procedures />} />
            <Route path="/airports/charts" element={<Charts />} />
            <Route path="/airports/history" element={<History />} />
            <Route path="/airports/:icao" element={<Airport />} />
            <Route path="/articles" element={<Articles />} />
            <Route path="/articles/:slug" element={<ArticlePage />} />
            <Route path="/research" element={<Research />} />
            <Route path="/database" element={<Database />} />
            <Route path="/database/:id" element={<Database />} />
            <Route path="/glossary" element={<Glossary />} />
            <Route path="/facts" element={<Facts />} />
            <Route path="/status" element={<Status />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/about" element={<About />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </Boundary>
    </Shell>
  )
}
