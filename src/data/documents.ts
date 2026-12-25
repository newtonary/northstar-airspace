export type Cat = 'Airport layout' | 'Instrument procedures' | 'Visual charts' | 'Airspace' | 'Weather' | 'Phraseology' | 'Manuals and guides' | 'Northstar study sheets'
export interface Doc { id: string; title: string; publisher: string; cat: Cat; ap: string[]; effective?: string; cycle?: boolean; url?: string; file?: string; paid?: boolean; note: string }
const nc = 'https://www.navcanada.ca/en/'
const ALL = ['CYYZ', 'CYTZ', 'CYHM']
export const DOCS: Doc[] = [
  { id: 'rwy-cyyz', title: 'Toronto Pearson runway layout, to scale', publisher: 'Northstar', cat: 'Northstar study sheets', ap: ['CYYZ'], effective: '2026-12-25', file: 'docs/northstar-cyyz-runways.pdf', note: 'Drawn from public-domain coordinates. Runway lengths, true headings and elevations. Not for navigation.' },
  { id: 'rwy-cytz', title: 'Billy Bishop runway layout, to scale', publisher: 'Northstar', cat: 'Northstar study sheets', ap: ['CYTZ'], effective: '2026-12-25', file: 'docs/northstar-cytz-runways.pdf', note: 'Drawn from public-domain coordinates. Not for navigation.' },
  { id: 'rwy-cyhm', title: 'Hamilton runway layout, to scale', publisher: 'Northstar', cat: 'Northstar study sheets', ap: ['CYHM'], effective: '2026-12-25', file: 'docs/northstar-cyhm-runways.pdf', note: 'Drawn from public-domain coordinates. Not for navigation.' },
  { id: 'formula', title: 'Flight engineering formula sheet', publisher: 'Northstar', cat: 'Northstar study sheets', ap: ALL, effective: '2026-12-25', file: 'docs/northstar-formula-sheet.pdf', note: 'Two pages of the equations used across this site, with units.' },
  { id: 'cac', title: 'Canadian Airport Charts', publisher: 'NAV CANADA', cat: 'Airport layout', ap: ALL, cycle: true, url: nc + 'operational-guides.aspx', note: 'Aerodrome, parking and taxi charts for major airports, free to view. Look for “Canadian Airport Charts” on the page to get the edition in force.' },
  { id: 'typea', title: 'ICAO Type A obstacle charts', publisher: 'NAV CANADA', cat: 'Airport layout', ap: ALL, url: nc + 'icao-type-a-chart.pdf', note: 'Which runways have an obstacle chart and how to order it.' },
  { id: 'cap', title: 'Canada Air Pilot, Ontario (CAP 4)', publisher: 'NAV CANADA', cat: 'Instrument procedures', ap: ALL, cycle: true, paid: true, url: 'https://products.navcanada.ca/', note: 'The official SID, STAR and approach plates for all three airports. Sold by subscription or as PDF.' },
  { id: 'capgen', title: 'CAP GEN: legends and general pages', publisher: 'NAV CANADA', cat: 'Instrument procedures', ap: ALL, cycle: true, effective: '2026-10-29', url: nc + 'capgen-en-20261029.pdf', note: 'Explains every symbol on an instrument plate. The best free introduction to reading one.' },
  { id: 'sched', title: 'IFR publication schedule', publisher: 'NAV CANADA', cat: 'Instrument procedures', ap: ALL, url: nc + 'ifr-publication-schedule-en.pdf', note: 'Effective dates for the 56-day cycle.' },
  { id: 'vta', title: 'Toronto VFR Terminal Area Chart', publisher: 'NAV CANADA', cat: 'Visual charts', ap: ALL, paid: true, url: 'https://products.navcanada.ca/shop-vfr/VFR-Terminal-Area-Charts/', note: 'The visual chart for the airspace on this site’s map, at 1:250,000. Sold in print and digitally.' },
  { id: 'tac', title: 'Terminal Area Charts', publisher: 'NAV CANADA', cat: 'Visual charts', ap: ALL, paid: true, cycle: true, url: 'https://products.navcanada.ca/shop-ifr/Terminal-Area-Charts/', note: 'Instrument airways and fixes around the busiest airports.' },
  { id: 'dah', title: 'Designated Airspace Handbook', publisher: 'NAV CANADA', cat: 'Airspace', ap: ALL, cycle: true, effective: '2026-10-29', url: nc + 'dah20261029.pdf', note: 'Legal description of control zones, terminal areas and restricted airspace, including Toronto and Hamilton.' },
  { id: 'wx', title: 'Aviation Weather Services Guide', publisher: 'NAV CANADA', cat: 'Weather', ap: ALL, url: nc + 'aviation-weather-services-guide.pdf', note: 'How METAR, TAF, SIGMET and forecast charts are made and read.' },
  { id: 'lawm', title: 'Weather of Ontario and Québec', publisher: 'NAV CANADA', cat: 'Weather', ap: ALL, url: nc + 'lawm-ontario-quebec-en.pdf', note: 'Local area weather manual: lake-effect snow, lake breezes, fog and the escarpment.' },
  { id: 'vfrp', title: 'VFR phraseology', publisher: 'NAV CANADA', cat: 'Phraseology', ap: ALL, url: nc + 'vfr-phraseology.pdf', note: 'Standard radio exchanges for visual flight.' },
  { id: 'ifrp', title: 'IFR phraseology', publisher: 'NAV CANADA', cat: 'Phraseology', ap: ALL, url: nc + 'ifr-phraseology.pdf', note: 'Clearances, vectors, approaches and holds.' },
  { id: 'gndp', title: 'Ground traffic phraseology', publisher: 'NAV CANADA', cat: 'Phraseology', ap: ALL, url: nc + 'ground-traffic-phraseology.pdf', note: 'For drivers and crews on the manoeuvring area.' },
  { id: 'rnavp', title: 'RNAV phraseology', publisher: 'NAV CANADA', cat: 'Phraseology', ap: ALL, url: nc + 'rnav-phraseology.pdf', note: 'Wording for satellite-based arrivals and approaches.' },
  { id: 'aim', title: 'Aeronautical Information Manual (TP 14371)', publisher: 'Transport Canada', cat: 'Manuals and guides', ap: ALL, url: 'https://tc.canada.ca/en/aviation/publications/transport-canada-aeronautical-information-manual-tc-aim-tp-14371', note: 'Rules and procedures in plain language: airspace, holds, approaches, weather.' },
  { id: 'aip', title: 'AIP Canada', publisher: 'NAV CANADA', cat: 'Manuals and guides', ap: ALL, cycle: true, url: nc + 'aip-canada.aspx', note: 'The international reference publication for Canadian airspace.' },
  { id: 'howto', title: 'How to use NAV CANADA information products', publisher: 'NAV CANADA', cat: 'Manuals and guides', ap: ALL, url: nc + 'how-to-use-nav-canada-aeronautical-information-products.pdf', note: 'Which publication answers which question.' },
  { id: 'phak', title: 'Pilot’s Handbook of Aeronautical Knowledge', publisher: 'FAA', cat: 'Manuals and guides', ap: ALL, url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/phak', note: 'Free 500-page textbook on aerodynamics, systems and weather.' },
  { id: 'ifh', title: 'Instrument Flying and Procedures Handbooks', publisher: 'FAA', cat: 'Manuals and guides', ap: ALL, url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation', note: 'How SIDs, STARs, holds and approaches are flown. US rules, same principles.' },
]
/** NAV CANADA 56-day publication dates. */
export const CYCLES = ['2026-10-29', '2026-12-24', '2027-02-18', '2027-04-15', '2027-06-10', '2027-08-05', '2027-09-30', '2027-11-25']
export function currentCycle(now = Date.now()) {
  const i = CYCLES.findLastIndex((d) => Date.parse(d + 'T09:01:00Z') <= now)
  return { from: CYCLES[Math.max(0, i)], next: CYCLES[i + 1] }
}
