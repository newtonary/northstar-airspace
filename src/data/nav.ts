import { Radar, PlaneTakeoff, CloudSnow, RadioTower, Compass, TowerControl, BookOpen, ChartSpline, Siren, Eye, Star, type LucideIcon } from 'lucide-react'

export interface NavItem { to: string; label: string }
export interface NavGroup { id: string; label: string; icon: LucideIcon; items: NavItem[] }

export const TOP: (NavItem & { icon: LucideIcon })[] = [
  { to: '/', label: 'Live Flight Map', icon: Radar },
  { to: '/explorer', label: 'Aircraft Explorer', icon: PlaneTakeoff },
  { to: '/analytics', label: 'Flight Analytics', icon: ChartSpline },
  { to: '/emergencies', label: 'Emergencies & Squawks', icon: Siren },
  { to: '/overhead', label: 'What Is Overhead', icon: Eye },
  { to: '/watchlist', label: 'Watchlist', icon: Star },
  { to: '/weather', label: 'Weather Centre', icon: CloudSnow },
  { to: '/atc', label: 'ATC Communications', icon: RadioTower },
]

export const GROUPS: NavGroup[] = [
  {
    id: 'hub', label: 'Engineering Hub', icon: Compass, items: [
      { to: '/hub/physics-of-flight', label: 'Physics of Flight' },
      { to: '/hub/mechanics-of-flight', label: 'Mechanics of Flight' },
      { to: '/hub/aerodynamics', label: 'Aerodynamics & Fluid Mechanics' },
      { to: '/hub/propulsion', label: 'Aircraft Propulsion' },
      { to: '/hub/performance', label: 'Flight Performance' },
      { to: '/hub/fuel', label: 'Fuel Consumption Analysis' },
      { to: '/hub/holding', label: 'Holding Pattern Analysis' },
      { to: '/hub/approach', label: 'Approach & Landing Analysis' },
      { to: '/hub/simulator', label: 'Flight Dynamics Simulator' },
    ],
  },
  {
    id: 'airports', label: 'Airports & Operations', icon: TowerControl, items: [
      { to: '/airports/world', label: 'World Airports: Top 50' },
      { to: '/airports/engineering', label: 'How Airports Work' },
      { to: '/airports/cyyz', label: 'Toronto Pearson (CYYZ)' },
      { to: '/airports/cytz', label: 'Billy Bishop (CYTZ)' },
      { to: '/airports/cyhm', label: 'Hamilton International (CYHM)' },
      { to: '/airports/compare', label: 'Airport Comparison' },
      { to: '/airports/procedures', label: 'Flight Plans & Procedures' },
      { to: '/airports/charts', label: 'Aeronautical Charts & Documents' },
      { to: '/airports/history', label: 'Airport Facts & History' },
    ],
  },
  {
    id: 'research', label: 'Research & Discovery', icon: BookOpen, items: [
      { to: '/articles', label: 'Aviation Articles' },
      { to: '/research', label: 'Engineering Research' },
      { to: '/database', label: 'Aircraft Database' },
      { to: '/glossary', label: 'Aviation Glossary' },
      { to: '/facts', label: 'Interesting Facts' },
      { to: '/status', label: 'Data Health' },
      { to: '/about', label: 'About Northstar' },
    ],
  },
]
