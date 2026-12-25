export type Subject = 'math' | 'pde' | 'physics' | 'chemistry' | 'mechanical' | 'operations'
export const SUBJECTS: { id: Subject; label: string; blurb: string }[] = [
  { id: 'pde', label: 'Partial Differential Equations', blurb: 'Equations for things that vary in more than one direction at once, solved live on the page.' },
  { id: 'mechanical', label: 'Mechanical Systems', blurb: 'Struts, shafts, pumps and skins: the hardware, and the loads it is sized for.' },
  { id: 'chemistry', label: 'Chemistry', blurb: 'What fuel is made of, what it turns into, and what that leaves in the sky.' },
  { id: 'physics', label: 'Physics', blurb: 'Forces, energy and moving air.' },
  { id: 'math', label: 'Mathematics', blurb: 'Vectors, circles and calculus, checked against recorded flights.' },
  { id: 'operations', label: 'Flight Operations', blurb: 'How the engineering turns into what you see on the map.' },
]

/** An article has a photograph, or a drawing of its own in components/Cover.tsx. */
export interface Article { slug: string; title: string; deck: string; hub?: boolean; photo?: string; subject: Subject; related: string[]; tools?: { label: string; to: string }[] }

const sim = { label: 'Flight Dynamics Simulator', to: '/hub/simulator' }
const app = { label: 'Approach & Landing Analysis', to: '/hub/approach' }
const hold = { label: 'Holding Pattern Analysis', to: '/hub/holding' }
const fuel = { label: 'Fuel Consumption Analysis', to: '/hub/fuel' }
const wx = { label: 'Weather Centre', to: '/weather' }
const db = { label: 'Aircraft Database', to: '/database' }

export const ARTICLES: Article[] = [
  { slug: 'physics-of-flight', hub: true, subject: 'physics', photo: 'yyz-landing', title: 'Physics of Flight', deck: 'From four forces to the Navier–Stokes equations, with every assumption named.', related: ['mechanics-of-flight', 'aerodynamics', 'how-aircraft-generate-lift', 'navier-stokes-and-cfd'], tools: [sim] },
  { slug: 'mechanics-of-flight', hub: true, subject: 'physics', photo: 'x29', title: 'Mechanics of Flight', deck: 'Forces and moments, turns, energy, stability and control of a rigid aircraft.', related: ['coordinated-turns', 'four-forces', 'descending-from-cruise', 'physics-of-flight'], tools: [sim, app] },
  { slug: 'aerodynamics', hub: true, subject: 'physics', photo: 'vortex-747', title: 'Aerodynamics & Fluid Mechanics', deck: 'How air is modelled and computed, with a flow solver running on this page.', related: ['reynolds-number', 'navier-stokes-and-cfd', 'modern-wings', 'physics-of-flight'] },
  { slug: 'propulsion', hub: true, subject: 'mechanical', photo: 'engine-cut', title: 'Aircraft Propulsion', deck: 'Turbofans, turbojets and turboprops: where thrust comes from and where fuel energy goes.', related: ['turbofan-engines', 'performance', 'climb-rates'], tools: [fuel, db] },
  { slug: 'performance', hub: true, subject: 'physics', photo: 'b789', title: 'Flight Performance', deck: 'Drag, climb, cruise, range and field length, computed for the aircraft that fly here.', related: ['climb-rates', 'runway-length', 'wind-and-performance', 'propulsion'], tools: [fuel, db, sim] },

  { slug: 'fuel-burn-pde', subject: 'pde', title: 'Fuel Burn as a Partial Differential Equation', deck: 'One flight is an ordinary equation. Every weight, every uncertainty and every altitude at once is a partial one. Solve all three here.', related: ['cold-fuel-heat-equation', 'jet-fuel-chemistry', 'navier-stokes-and-cfd', 'performance'], tools: [fuel, db] },
  { slug: 'cold-fuel-heat-equation', subject: 'pde', title: 'Cold Fuel: the Heat Equation in a Wing Tank', deck: 'Fuel sits for hours behind a skin at −40 °C. How cold does it get, and why does stirring matter so much?', related: ['fuel-burn-pde', 'jet-fuel-chemistry', 'modern-wings', 'navier-stokes-and-cfd'] },
  { slug: 'landing-gear', subject: 'mechanical', title: 'Landing Gear: Catching an Aircraft', deck: 'A column of nitrogen, a hole in a plate and a few litres of oil take the blow of touchdown.', related: ['physics-of-landing', 'hydraulics-and-flight-controls', 'pressurised-fuselage', 'runway-length'], tools: [app] },
  { slug: 'hydraulics-and-flight-controls', subject: 'mechanical', title: 'Hydraulics and Flight Controls', deck: 'Three separate plumbing systems move the surfaces of an A320. Switch them off and see what is left.', related: ['landing-gear', 'modern-wings', 'mechanics-of-flight', 'turbofan-engines'] },
  { slug: 'pressurised-fuselage', subject: 'mechanical', title: 'The Fuselage as a Pressure Vessel', deck: 'Every flight inflates the cabin and lets it down again. Fatigue counts the flights.', related: ['modern-wings', 'landing-gear', 'hydraulics-and-flight-controls', 'climb-rates'] },
  { slug: 'jet-fuel-chemistry', subject: 'chemistry', title: 'The Chemistry of Burning Jet Fuel', deck: 'Why one kilogram of kerosene becomes 3.16 kilograms of carbon dioxide, and where nitrogen oxides come from.', related: ['contrails', 'fuel-burn-pde', 'turbofan-engines', 'propulsion'], tools: [fuel] },
  { slug: 'contrails', subject: 'chemistry', title: 'Why Some Aircraft Leave Contrails', deck: 'Mix hot wet exhaust with cold dry air and sometimes you cross a line. The line can be calculated.', related: ['jet-fuel-chemistry', 'cold-fuel-heat-equation', 'turbofan-engines', 'wind-and-performance'], tools: [wx] },
  { slug: 'how-aircraft-generate-lift', subject: 'physics', photo: 'vortex', title: 'How Aircraft Generate Lift', deck: 'Momentum, pressure and circulation are three ways to write down one force.', related: ['four-forces', 'reynolds-number', 'modern-wings', 'physics-of-flight'], tools: [sim] },
  { slug: 'physics-of-landing', subject: 'physics', photo: 'yyz-landing', title: 'The Physics of a Commercial Aircraft Landing', deck: 'From 1,500 feet to taxi speed: a stabilised descent, a flare, and a great deal of energy to lose.', related: ['runway-alignment', 'runway-length', 'descending-from-cruise', 'wind-and-performance'], tools: [app] },
  { slug: 'four-forces', subject: 'physics', photo: 'a320', title: 'Understanding the Four Forces of Flight', deck: 'Lift, weight, thrust and drag, and what their balance does and does not tell you.', related: ['how-aircraft-generate-lift', 'climb-rates', 'physics-of-flight'], tools: [sim] },
  { slug: 'turbofan-engines', subject: 'mechanical', photo: 'engine-core', title: 'How Turbofan Engines Work', deck: 'A gas turbine that spends most of its power turning a fan.', related: ['propulsion', 'climb-rates', 'performance'], tools: [fuel, db] },
  { slug: 'why-holding-patterns', subject: 'operations', photo: 'dh8d', title: 'Why Aircraft Fly Holding Patterns', deck: 'An aircraft cannot stop, so it waits in a racetrack. The wind makes that harder than it looks.', related: ['coordinated-turns', 'groundspeed-airspeed', 'descending-from-cruise'], tools: [hold] },
  { slug: 'coordinated-turns', subject: 'math', photo: 'bcs3', title: 'The Mathematics of Coordinated Turns', deck: 'Bank angle, radius, rate and load factor from one free-body diagram, tested on recorded flights.', related: ['why-holding-patterns', 'mechanics-of-flight', 'runway-alignment'], tools: [app, sim] },
  { slug: 'runway-alignment', subject: 'operations', photo: 'yyz-aerial', title: 'How Aircraft Approach and Align With Runways', deck: 'Vectors, localizers, glide paths and crab angles on the way to Pearson.', related: ['physics-of-landing', 'wind-and-performance', 'coordinated-turns'], tools: [app, { label: 'Flight Plans & Procedures', to: '/airports/procedures' }] },
  { slug: 'groundspeed-airspeed', subject: 'math', photo: 'b77w', title: 'Understanding Ground Speed Versus Airspeed', deck: 'Four speeds, one aircraft, and why the map shows only one of them.', related: ['wind-and-performance', 'why-holding-patterns', 'climb-rates'], tools: [wx] },
  { slug: 'wind-and-performance', subject: 'operations', photo: 'yyz-infield', title: 'The Role of Wind in Aircraft Performance', deck: 'The aircraft flies in the air mass. Runways, schedules and fuel plans do not.', related: ['groundspeed-airspeed', 'runway-length', 'physics-of-landing'], tools: [wx, app] },
  { slug: 'reynolds-number', subject: 'physics', photo: 'separation', title: 'Reynolds Number and Aircraft Aerodynamics', deck: 'One ratio decides whether air flows smoothly, tumbles or lets go of the wing.', related: ['aerodynamics', 'navier-stokes-and-cfd', 'modern-wings'] },
  { slug: 'navier-stokes-and-cfd', subject: 'pde', photo: 'x29', title: 'Navier–Stokes Equations and CFD', deck: 'What the equations say, why they are hard, and how a computer gets a useful answer.', related: ['reynolds-number', 'aerodynamics', 'physics-of-flight'] },
  { slug: 'runway-length', subject: 'operations', photo: 'ytz-runway', title: 'How Runway Length Influences Aircraft Operations', deck: 'Why a 777 uses Pearson, a Dash 8 uses the island, and freighters like Hamilton.', related: ['physics-of-landing', 'wind-and-performance', 'climb-rates'], tools: [{ label: 'Airport Comparison', to: '/airports/compare' }] },
  { slug: 'modern-wings', subject: 'mechanical', photo: 'wing-787', title: 'The Engineering Behind Modern Aircraft Wings', deck: 'Span, sweep, section and stiffness, each fighting the others.', related: ['how-aircraft-generate-lift', 'aerodynamics', 'performance'], tools: [db] },
  { slug: 'descending-from-cruise', subject: 'operations', photo: 'a333', title: 'How Aircraft Descend From Cruise Altitude', deck: 'An idle descent is an energy budget, spent over about a hundred nautical miles.', related: ['physics-of-landing', 'why-holding-patterns', 'mechanics-of-flight'], tools: [app] },
  { slug: 'climb-rates', subject: 'physics', photo: 'e295', title: 'Why Different Aircraft Have Different Climb Rates', deck: 'Climb is what is left of the power after drag has taken its share.', related: ['performance', 'turbofan-engines', 'four-forces'], tools: [db, sim] },
]
export const article = (slug?: string) => ARTICLES.find((a) => a.slug === slug)
export const subjectOf = (a: Article) => SUBJECTS.find((s) => s.id === a.subject)!
export const articlePath = (a: Article) => (a.hub ? `/hub/${a.slug}` : `/articles/${a.slug}`)
