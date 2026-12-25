export type Icao = 'CYYZ' | 'CYTZ' | 'CYHM'

export interface Airport {
  icao: Icao
  iata: string
  name: string
  short: string
  lat: number
  lon: number
  elev: number
  blurb: string
  site: string
  photo: string
  /** Community-maintained frequencies (OurAirports, public domain). Not verified against the Canada Flight Supplement. */
  freqs: { use: string; mhz: string }[]
  terminals: { name: string; text: string }[]
  ops: string[]
  pax: [number, number][]
  paxNote?: string
}

export const AIRPORTS: Airport[] = [
  {
    icao: 'CYYZ', iata: 'YYZ', name: 'Toronto Pearson International Airport', short: 'Toronto Pearson', lat: 43.6777, lon: -79.6248, elev: 569,
    blurb: 'Canada’s busiest airport sits on the boundary of Mississauga and Toronto, a few kilometres from Brampton. Three runways run close to the prevailing southwesterly wind and two cross them for strong northwesterlies.',
    site: 'https://www.torontopearson.com/', photo: 'yyz-aerial',
    freqs: [{ use: 'ATIS', mhz: '112.15 (on the YYZ VOR)' }, { use: 'Clearance delivery', mhz: '121.3' }, { use: 'Ground', mhz: '119.1, 121.65, 121.9' }, { use: 'Tower', mhz: '118.35, 118.7' }, { use: 'Arrival', mhz: '124.475' }, { use: 'Departure', mhz: '127.575, 128.8' }, { use: 'Apron', mhz: '122.07, 122.27' }],
    terminals: [
      { name: 'Terminal 1', text: 'Opened in 2004 after replacing the round Aeroquay. About 346,000 m² and 58 gates, by a joint venture that included Skidmore, Owings & Merrill and Moshe Safdie.' },
      { name: 'Terminal 3', text: 'Opened in 1991. About 178,000 m² and 46 gates, by B+H Architects and Scott Associates.' },
      { name: 'Infield Concourse', text: 'Eleven gates between the parallel runways, built to keep traffic moving while Terminal 1 was under construction.' },
    ],
    ops: ['Runways 05/23, 06L/24R and 06R/24L share almost the same heading, so arrivals and departures can run at the same time on separate runways.', 'Runway choice follows the wind. Easterly winds bring arrivals to 05 and 06L/R over Mississauga and Milton; westerly winds bring them to 23 and 24L/R over Toronto.', '06L/24R and 06R/24L are only about 300 m apart, too close for independent instrument approaches.'],
    pax: [[2010, 31.94], [2011, 33.44], [2012, 34.91], [2013, 36.11], [2014, 38.57], [2015, 41.04], [2016, 44.34], [2017, 47.13], [2018, 49.51], [2019, 50.5], [2020, 13.31], [2021, 12.7], [2022, 35.6], [2023, 44.8], [2024, 46.8], [2025, 47.3]],
  },
  {
    icao: 'CYTZ', iata: 'YTZ', name: 'Billy Bishop Toronto City Airport', short: 'Billy Bishop', lat: 43.6279, lon: -79.3955, elev: 252,
    blurb: 'An airport on the Toronto Islands, about 120 m across the Western Gap from downtown. A 1,216 m main runway, water at both ends and a steep city skyline beside it shape everything that happens here.',
    site: 'https://www.billybishopairport.com/', photo: 'ytz-tower',
    freqs: [{ use: 'ATIS', mhz: '133.6' }, { use: 'Ground', mhz: '121.7' }, { use: 'Tower', mhz: '118.2' }, { use: 'Toronto Terminal', mhz: '133.4' }],
    terminals: [{ name: 'Passenger terminal', text: 'Reached by a 240 m pedestrian tunnel under the Western Gap, opened on 30 July 2015, or by one of the world’s shortest scheduled ferry crossings.' }],
    ops: ['Turboprops dominate because the runway is short and the 1983 Tripartite Agreement bars jets other than medical flights.', 'Approaches are steeper than the usual 3 degrees. In the recorded days on this site the median angle to runway 26 was about 3.6 degrees.', 'Runway 15/33 was closed and turned into a taxiway during the 2016 to 2018 repaving project.'],
    pax: [[2010, 1.13], [2011, 1.55], [2012, 2.3], [2013, 2.3], [2014, 2.4], [2015, 2.5], [2016, 2.7], [2017, 2.8], [2018, 2.8], [2019, 2.77], [2020, 0.39], [2021, 0.28], [2022, 1.73], [2023, 2.04], [2024, 2.02], [2025, 1.76]],
  },
  {
    icao: 'CYHM', iata: 'YHM', name: 'John C. Munro Hamilton International Airport', short: 'Hamilton', lat: 43.1736, lon: -79.935, elev: 780,
    blurb: 'On the escarpment at Mount Hope, south of Hamilton. It works around the clock and is the busiest airport in Canada for overnight express cargo.',
    site: 'https://flyhamilton.ca/', photo: 'yhm-dc3',
    freqs: [{ use: 'ATIS', mhz: '128.1' }, { use: 'Ground', mhz: '121.6' }, { use: 'Tower', mhz: '125.0' }, { use: 'Toronto Terminal', mhz: '119.7' }],
    terminals: [{ name: 'Passenger terminal', text: 'A single terminal beside the cargo aprons. The Canadian Warplane Heritage Museum stands on the same field.' }],
    ops: ['Runway 12/30 is 3,050 m long, enough for a loaded wide-body freighter.', 'Night cargo flights use the airport while most others in the region are quiet or restricted.', 'At 780 ft it sits about 200 ft above Pearson and 530 ft above Billy Bishop, which is often the difference between rain and snow.'],
    pax: [[2010, 0.388], [2011, 0.333], [2012, 0.351], [2013, 0.342], [2014, 0.332], [2015, 0.313], [2016, 0.333], [2017, 0.599], [2018, 0.726], [2019, 0.955], [2020, 0.329], [2021, 0.25], [2022, 0.646], [2023, 0.82], [2024, 0.324], [2025, 0.33]],
    paxNote: 'The record was 1.04 million in 2003, when WestJet used Hamilton as its eastern base.',
  },
]
export const airport = (icao: string) => AIRPORTS.find((a) => a.icao === icao.toUpperCase())

/** Weather locations. */
export const PLACES = [
  ...AIRPORTS.map((a) => ({ id: a.icao as string, name: a.short, lat: a.lat, lon: a.lon })),
  { id: 'brampton', name: 'Brampton', lat: 43.6858, lon: -79.7599 },
  { id: 'mississauga', name: 'Mississauga', lat: 43.589, lon: -79.6441 },
  { id: 'oakville', name: 'Oakville', lat: 43.4475, lon: -79.6667 },
  { id: 'burlington', name: 'Burlington', lat: 43.3255, lon: -79.799 },
]

export const CITIES: { name: string; lat: number; lon: number; big?: boolean }[] = [
  { name: 'Toronto', lat: 43.7, lon: -79.4, big: true }, { name: 'Mississauga', lat: 43.589, lon: -79.655, big: true }, { name: 'Brampton', lat: 43.715, lon: -79.77, big: true },
  { name: 'Hamilton', lat: 43.243, lon: -79.87, big: true }, { name: 'Oakville', lat: 43.46, lon: -79.7 }, { name: 'Burlington', lat: 43.34, lon: -79.815 }, { name: 'Milton', lat: 43.513, lon: -79.885 },
  { name: 'Halton Hills', lat: 43.635, lon: -79.93 }, { name: 'Vaughan', lat: 43.835, lon: -79.53 }, { name: 'Markham', lat: 43.862, lon: -79.29 }, { name: 'Richmond Hill', lat: 43.89, lon: -79.43 },
]
export const LANDMARKS = [
  { name: 'CN Tower', lat: 43.6426, lon: -79.3871 }, { name: 'Rogers Centre', lat: 43.6414, lon: -79.3894, minor: true }, { name: 'Toronto waterfront', lat: 43.6385, lon: -79.3755, minor: true },
  { name: 'Square One', lat: 43.5932, lon: -79.6424 }, { name: 'Oakville Harbour', lat: 43.4385, lon: -79.668 }, { name: 'Downtown Brampton', lat: 43.6865, lon: -79.7605 }, { name: 'McMaster University', lat: 43.2609, lon: -79.9192 },
]
