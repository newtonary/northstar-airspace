import type { Icao } from './airports'
export interface Feed { ap: Icao; name: string; freqs: string; status: 'Up' | 'Down' | 'Unknown'; note?: string }
/** Listing read from LiveATC's public search pages through a stored copy. Status changes often, so the page always sends people to the source. */
export const FEEDS: Feed[] = [
  { ap: 'CYYZ', name: 'Toronto Centre, Timmins sector', freqs: 'High-altitude en route', status: 'Up' },
  { ap: 'CYYZ', name: 'Pearson Tower', freqs: '118.7, 118.35', status: 'Down' },
  { ap: 'CYYZ', name: 'Pearson Arrival', freqs: '124.475, 125.4, 132.8', status: 'Down', note: 'Listed as down for years.' },
  { ap: 'CYTZ', name: 'Billy Bishop Tower', freqs: '118.2', status: 'Up' },
  { ap: 'CYTZ', name: 'Billy Bishop Approach', freqs: '132.475, 133.4, 119.3', status: 'Up' },
  { ap: 'CYHM', name: 'Hamilton', freqs: 'See the source page', status: 'Unknown', note: 'The listing could not be read when this was compiled.' },
]
export const EXCHANGES: { title: string; to: string; lines: [who: 'Controller' | 'Pilot', text: string, meaning: string][] }[] = [
  { title: 'Clearance', to: 'Clearance delivery', lines: [
    ['Pilot', 'Toronto Clearance, Northstar one zero one, information Kilo, clearance to Ottawa.', 'The crew has heard ATIS broadcast K, so the controller need not repeat the weather.'],
    ['Controller', 'Northstar one zero one, cleared to Ottawa airport, example three departure, flight planned route, squawk four one two six.', 'Permission for the whole route, starting with a published departure, and a code for the transponder.'],
    ['Pilot', 'Cleared Ottawa, example three departure, squawk four one two six, Northstar one zero one.', 'The readback. Any mistake is caught here.'] ] },
  { title: 'Taxi and take-off', to: 'Ground, then Tower', lines: [
    ['Controller', 'Northstar one zero one, taxi runway two three via Charlie, hold short runway three three left.', 'Follow taxiway C, but stop before the crossing runway.'],
    ['Pilot', 'Runway two three via Charlie, hold short three three left, Northstar one zero one.', 'Hold-short instructions must always be read back.'],
    ['Controller', 'Northstar one zero one, wind two six zero at one five, cleared take-off runway two three.', 'Wind from 260° at 15 kt. The word take-off is used only in the actual clearance.'] ] },
  { title: 'Approach', to: 'Terminal, then Tower', lines: [
    ['Controller', 'Northstar one zero two, turn left heading two seven zero, descend three thousand, vectors ILS runway two four left.', 'A heading that will lead to the final course, with an altitude to stop at.'],
    ['Controller', 'Northstar one zero two, seven miles from the threshold, cleared ILS runway two four left, contact Tower one one eight decimal three five.', 'The crew may now follow the localizer and glide path down.'],
    ['Pilot', 'Cleared ILS two four left, Tower one one eight decimal three five, Northstar one zero two.', 'Readback and change of frequency, called a handoff.'] ] },
  { title: 'Holding', to: 'Centre or Terminal', lines: [
    ['Controller', 'Northstar one zero three, hold east of ALPHA as published, maintain eight thousand, expect further clearance at one five one zero.', 'Fly the racetrack at a named point. The last time tells the crew how much fuel the wait will cost.'],
    ['Pilot', 'Hold east of ALPHA, eight thousand, expect further one five one zero, Northstar one zero three.', 'If the radio fails, the crew knows when to continue.'] ] },
  { title: 'Go-around', to: 'Tower', lines: [
    ['Controller', 'Northstar one zero four, pull up and go around, vehicle on the runway.', 'Stop the landing now.'],
    ['Pilot', 'Going around, Northstar one zero four.', 'Fly first, talk second. The reply is short because the crew is busy.'] ] },
]
