/**
 * Type library. Figures are representative for the named variant and rounded; operators' aircraft differ by weight option,
 * engine and cabin. Aerodynamic and fuel-flow coefficients come from OpenAP 2.6 (Sun, Hoekstra and Ellerbroek, 2020), which fits
 * drag polars to surveillance data and takes engine points from the ICAO Engine Emissions Databank. Where OpenAP has no
 * polar for a type, a related type's values are used and `proxy` says which.
 */
export interface AircraftType {
  id: string
  name: string
  maker: string
  family: string
  category: 'Narrow-body jet' | 'Wide-body jet' | 'Regional jet' | 'Turboprop'
  icao: string[]
  photo?: string
  photoNote?: string
  engines: { n: number; model: string; bpr?: number; thrustKN?: number; powerKW?: number; ffTo: number; ffIdle: number; c?: [number, number, number] }
  span: number
  length: number
  area: number
  sweep: number
  mtow: number
  oew: number
  mlw: number
  fuel: number
  cruiseMach: number
  mmo: number
  ceilingFt: number
  rangeNm: number
  cd0: number
  k: number
  proxy?: string
  note: string
  local: string
  source: { label: string; url: string }
}

const boeing = { label: 'Boeing, Airplane Characteristics for Airport Planning', url: 'https://www.boeing.com/commercial/airports/plan-manuals' }
const airbus = { label: 'Airbus, Aircraft Characteristics', url: 'https://www.airbus.com/en/airport-operations-and-aircraft-characteristics/aircraft-characteristics' }
const embraer = { label: 'Embraer Commercial Aviation', url: 'https://www.embraercommercialaviation.com/' }

export const AIRCRAFT: AircraftType[] = [
  { id: 'b38m', name: 'Boeing 737 MAX 8', maker: 'Boeing', family: 'Boeing 737', category: 'Narrow-body jet', icao: ['B38M', 'B37M', 'B39M'], photo: 'b38m',
    engines: { n: 2, model: 'CFM LEAP-1B', bpr: 8.3, thrustKN: 124.7, ffTo: 1.014, ffIdle: 0.095 }, span: 35.9, length: 39.5, area: 127, sweep: 25, mtow: 82600, oew: 45070, mlw: 69300, fuel: 20730, cruiseMach: 0.79, mmo: 0.82, ceilingFt: 41000, rangeNm: 3500, cd0: 0.02, k: 0.042, 
    note: 'The LEAP fan is 1.76 m across, larger than the CFM56 it replaced. To keep ground clearance the engines sit further forward and higher, which changed the pitching moment at high angle of attack.', local: 'Flown into Pearson by Air Canada, Air Canada Rouge and WestJet.', source: boeing },
  { id: 'b738', name: 'Boeing 737-800', maker: 'Boeing', family: 'Boeing 737', category: 'Narrow-body jet', icao: ['B738', 'B737', 'B739', 'B736'], photo: 'b738',
    engines: { n: 2, model: 'CFM56-7B26', bpr: 5.1, thrustKN: 117, ffTo: 1.221, ffIdle: 0.113, c: [1.0755, 1.8777, 1.8896] }, span: 35.8, length: 39.5, area: 124.6, sweep: 25, mtow: 79016, oew: 41413, mlw: 66361, fuel: 20900, cruiseMach: 0.785, mmo: 0.82, ceilingFt: 41000, rangeNm: 2935, cd0: 0.019, k: 0.042,
    note: 'Blended winglets raise the effective aspect ratio and cut induced drag, which matters most at the high lift coefficients of climb.', local: 'Flown by WestJet and several United States and leisure carriers.', source: boeing },
  { id: 'b77w', name: 'Boeing 777-300ER', maker: 'Boeing', family: 'Boeing 777', category: 'Wide-body jet', icao: ['B77W', 'B77L', 'B772', 'B773'], photo: 'b77w',
    engines: { n: 2, model: 'GE90-115B', bpr: 7.1, thrustKN: 513.9, ffTo: 4.6, ffIdle: 0.341 }, span: 64.8, length: 73.9, area: 436.8, sweep: 31.6, mtow: 351533, oew: 167829, mlw: 251290, fuel: 145540, cruiseMach: 0.84, mmo: 0.89, ceilingFt: 43100, rangeNm: 7370, cd0: 0.0155, k: 0.043, proxy: 'wide-body drag polar recalibrated here to a cruise lift-to-drag ratio near 19, because OpenAP’s fitted polar overstates cruise fuel flow',
    note: 'Each GE90-115B produces more thrust than all the engines of an early 707 combined. Raked wingtips reduce induced drag without the root bending moment of a tall winglet.', local: 'Air Canada long-haul, plus Emirates and other visitors.', source: boeing },
  { id: 'b789', name: 'Boeing 787-9 Dreamliner', maker: 'Boeing', family: 'Boeing 787', category: 'Wide-body jet', icao: ['B789', 'B788', 'B78X'], photo: 'b789',
    engines: { n: 2, model: 'GEnx-1B74/75', bpr: 8.8, thrustKN: 341.2, ffTo: 2.709, ffIdle: 0.226 }, span: 60.1, length: 62.8, area: 377, sweep: 32.2, mtow: 254011, oew: 128850, mlw: 192777, fuel: 101456, cruiseMach: 0.85, mmo: 0.9, ceilingFt: 43100, rangeNm: 7565, cd0: 0.0145, k: 0.04, proxy: 'wide-body drag polar recalibrated here to a cruise lift-to-drag ratio near 20, because OpenAP’s fitted polar overstates cruise fuel flow',
    note: 'Half the structure by weight is composite. The wing flexes visibly in flight, and the engines supply electrical power in place of bleed air.', local: 'The backbone of Air Canada long-haul at Pearson.', source: boeing },
  { id: 'b763', name: 'Boeing 767-300F', maker: 'Boeing', family: 'Boeing 767', category: 'Wide-body jet', icao: ['B763', 'B762', 'B764'], photo: 'b763',
    engines: { n: 2, model: 'CF6-80C2', bpr: 5.1, thrustKN: 267, ffTo: 2.594, ffIdle: 0.203 }, span: 47.6, length: 54.9, area: 283.3, sweep: 31.5, mtow: 186880, oew: 86180, mlw: 147870, fuel: 73360, cruiseMach: 0.8, mmo: 0.86, ceilingFt: 43100, rangeNm: 3255, cd0: 0.0175, k: 0.045, proxy: 'wide-body drag polar recalibrated here to a cruise lift-to-drag ratio near 18, because OpenAP’s fitted polar overstates cruise fuel flow',
    note: 'Freighters land at a larger share of their maximum weight than passenger aircraft, so approach speeds are often high for the type.', local: 'Cargojet and UPS at Hamilton, Air Canada Cargo at Pearson.', source: boeing },
  { id: 'bcs3', name: 'Airbus A220-300', maker: 'Airbus (designed by Bombardier)', family: 'Airbus A220', category: 'Narrow-body jet', icao: ['BCS3', 'BCS1'], photo: 'bcs3',
    engines: { n: 2, model: 'PW1524G geared turbofan', bpr: 11.05, thrustKN: 108.5, ffTo: 0.79, ffIdle: 0.08 }, span: 35.1, length: 38.7, area: 112.3, sweep: 25, mtow: 70900, oew: 37080, mlw: 60550, fuel: 17000, cruiseMach: 0.78, mmo: 0.82, ceilingFt: 41000, rangeNm: 3550, cd0: 0.017, k: 0.038, proxy: 'Airbus A320neo',
    note: 'Designed in Montréal as the CSeries. A gearbox lets the fan turn slowly while the turbine turns fast, so each works near its best efficiency.', local: 'Air Canada on North American routes.', source: airbus },
  { id: 'a320', name: 'Airbus A320', maker: 'Airbus', family: 'Airbus A320 family', category: 'Narrow-body jet', icao: ['A320', 'A319', 'A318', 'A20N', 'A19N'], photo: 'a320',
    engines: { n: 2, model: 'CFM56-5B4', bpr: 5.9, thrustKN: 117.9, ffTo: 1.166, ffIdle: 0.107, c: [1.0453, 2.3634, 1.2378] }, span: 34.1, length: 37.6, area: 122.6, sweep: 25, mtow: 78000, oew: 42600, mlw: 66000, fuel: 19050, cruiseMach: 0.78, mmo: 0.82, ceilingFt: 39800, rangeNm: 3300, cd0: 0.018, k: 0.039,
    note: 'The first airliner with digital fly-by-wire as its primary flight control system. Its control laws limit bank, load factor and angle of attack.', local: 'Air Canada, Air Canada Rouge, Air Transat and most visiting carriers.', source: airbus },
  { id: 'a321', name: 'Airbus A321', maker: 'Airbus', family: 'Airbus A320 family', category: 'Narrow-body jet', icao: ['A321', 'A21N'], photo: 'a320', photoNote: 'Photo shows the A320 from the same family.',
    engines: { n: 2, model: 'CFM56-5B1', bpr: 5.7, thrustKN: 133.5, ffTo: 1.359, ffIdle: 0.117, c: [1.398, 2.054, 1.0009] }, span: 34.1, length: 44.5, area: 122.6, sweep: 25, mtow: 93500, oew: 48500, mlw: 77800, fuel: 23700, cruiseMach: 0.78, mmo: 0.82, ceilingFt: 39800, rangeNm: 3200, cd0: 0.02, k: 0.041,
    note: 'Almost the same wing as the A320 with far more weight on it, so it flies a faster approach. Double-slotted flaps recover part of the lift.', local: 'Air Canada Rouge and Air Transat.', source: airbus },
  { id: 'a333', name: 'Airbus A330-300', maker: 'Airbus', family: 'Airbus A330', category: 'Wide-body jet', icao: ['A333', 'A332', 'A339', 'A338'], photo: 'a333',
    engines: { n: 2, model: 'Trent 772', bpr: 5.03, thrustKN: 320.3, ffTo: 3.139, ffIdle: 0.27, c: [3.12, 1.0365, 1.9506] }, span: 60.3, length: 63.7, area: 361.6, sweep: 29.7, mtow: 242000, oew: 122780, mlw: 187000, fuel: 109185, cruiseMach: 0.82, mmo: 0.86, ceilingFt: 41450, rangeNm: 6350, cd0: 0.0155, k: 0.04, proxy: 'wide-body drag polar recalibrated here to a cruise lift-to-drag ratio near 19, because OpenAP’s fitted polar overstates cruise fuel flow',
    note: 'A large, moderately swept wing gives it a comparatively slow approach for its size.', local: 'Air Canada and Air Transat transatlantic flights.', source: airbus },
  { id: 'a359', name: 'Airbus A350-900', maker: 'Airbus', family: 'Airbus A350', category: 'Wide-body jet', icao: ['A359', 'A35K'], photo: 'a359',
    engines: { n: 2, model: 'Trent XWB-84', bpr: 9.01, thrustKN: 379, ffTo: 2.819, ffIdle: 0.291 }, span: 64.8, length: 66.8, area: 442, sweep: 31.9, mtow: 283000, oew: 142400, mlw: 207000, fuel: 110500, cruiseMach: 0.85, mmo: 0.89, ceilingFt: 43100, rangeNm: 8300, cd0: 0.0145, k: 0.04, proxy: 'wide-body drag polar recalibrated here to a cruise lift-to-drag ratio near 20, because OpenAP’s fitted polar overstates cruise fuel flow',
    note: 'The wing changes camber in cruise by small flap movements, keeping the lift distribution near its best as fuel burns off.', local: 'Visiting European and Asian carriers.', source: airbus },
  { id: 'e295', name: 'Embraer E195-E2', maker: 'Embraer', family: 'Embraer E-Jet', category: 'Narrow-body jet', icao: ['E295', 'E290', 'E190', 'E195'], photo: 'e295',
    engines: { n: 2, model: 'PW1921G geared turbofan', bpr: 11.36, thrustKN: 100.3, ffTo: 0.71, ffIdle: 0.07 }, span: 35.1, length: 41.5, area: 103, sweep: 26, mtow: 62500, oew: 35700, mlw: 54000, fuel: 13690, cruiseMach: 0.78, mmo: 0.82, ceilingFt: 41000, rangeNm: 2600, cd0: 0.021, k: 0.038, proxy: 'Embraer 195 parasite drag with the A320neo induced factor',
    note: 'Aspect ratio of about 12, high for an airliner, which pays off directly in induced drag.', local: 'Porter Airlines at Pearson and Hamilton.', source: embraer },
  { id: 'e75l', name: 'Embraer 175', maker: 'Embraer', family: 'Embraer E-Jet', category: 'Regional jet', icao: ['E75L', 'E75S', 'E170', 'E175'], photo: 'e75l',
    engines: { n: 2, model: 'CF34-8E5', bpr: 5.13, thrustKN: 59.7, ffTo: 0.652, ffIdle: 0.064, c: [0.6341, 2.6147, 0.8714] }, span: 28.7, length: 31.7, area: 72.7, sweep: 23, mtow: 40370, oew: 21890, mlw: 34000, fuel: 9335, cruiseMach: 0.75, mmo: 0.82, ceilingFt: 41000, rangeNm: 2200, cd0: 0.018, k: 0.042,
    note: 'Among the most common shapes on final at Pearson because it links Toronto to United States hubs.', local: 'Air Canada Express and United States regional carriers.', source: embraer },
  { id: 'crj9', name: 'CRJ900', maker: 'Bombardier (now MHI RJ)', family: 'CRJ Series', category: 'Regional jet', icao: ['CRJ9', 'CRJ7', 'CRJ2', 'CRJX'], photo: 'crj9',
    engines: { n: 2, model: 'CF34-8C5', bpr: 5.13, thrustKN: 59.4, ffTo: 0.648, ffIdle: 0.064, c: [0.6437, 1.969, 1.4376] }, span: 24.9, length: 36.2, area: 71.1, sweep: 26.9, mtow: 38330, oew: 21845, mlw: 34065, fuel: 8890, cruiseMach: 0.78, mmo: 0.84, ceilingFt: 41000, rangeNm: 1550, cd0: 0.02, k: 0.045, proxy: 'Embraer 175 and 195',
    note: 'Engines on the rear fuselage leave the wing clean, but place the T-tail where a deep stall can blanket it. Stick pushers guard against that.', local: 'Air Canada Express (Jazz), Endeavor and other Delta Connection flights.', source: { label: 'MHI RJ Aviation, CRJ900', url: 'https://mhirj.com/en/crj-series' } },
  { id: 'dh8d', name: 'Dash 8-400 (Q400)', maker: 'De Havilland Canada', family: 'Dash 8', category: 'Turboprop', icao: ['DH8D', 'DH8C', 'DH8A', 'DH8B'], photo: 'dh8d',
    engines: { n: 2, model: 'PW150A turboprop', powerKW: 3781, ffTo: 0.3, ffIdle: 0.05 }, span: 28.4, length: 32.8, area: 64, sweep: 3, mtow: 30481, oew: 17819, mlw: 28123, fuel: 5318, cruiseMach: 0.55, mmo: 0.6, ceilingFt: 27000, rangeNm: 1100, cd0: 0.026, k: 0.032, proxy: 'values estimated here from published cruise performance; OpenAP has no Dash 8 polar',
    note: 'Built at Downsview in Toronto for most of its life. Six-bladed propellers move a large mass of air slowly, which is why it is so efficient on short sectors.', local: 'Porter Airlines and Air Canada Express, including Billy Bishop’s 1,216 m main runway.', source: { label: 'De Havilland Canada, Dash 8-400', url: 'https://dehavilland.com/' } },
]

const BY = new Map(AIRCRAFT.flatMap((a) => a.icao.map((c) => [c, a] as const)))
export const typeOf = (code?: string) => (code ? BY.get(code.toUpperCase()) : undefined)
export const isExact = (a: AircraftType, code: string) => a.icao[0] === code
/** ICAO designators that are light aircraft or helicopters in practice around the GTA, used only to filter lists. */
export const isTransport = (code: string) => /^(A3|A2[01]N|A19N|BCS|B7|B3[789]M|E1[379]|E75|E29|E45|CRJ|DH8|AT[47]|MD|SF34|C130|B190)/.test(code)
