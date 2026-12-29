# Data and media licences

The source code is covered by `LICENSE`. The data and media below belong to others and keep their own terms.

| Material | Where | Terms |
| --- | --- | --- |
| Recorded flights from [adsb.lol](https://www.adsb.lol/) | `public/archive/`, `public/world/2026-12-22/` | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The files here are a derived database and are offered under the same licence. |
| Live positions from adsb.lol | fetched at run time | ODbL 1.0 |
| Basemap: [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, through [Overture Maps](https://overturemaps.org/) | `public/map/` | ODbL 1.0 |
| Approach systems, fuel and operating rules at world airports: facts read from national AIPs, AirNav (FAA data) and Wikipedia, in our own words, with links on each page | `src/data/hubNotes.ts` | Sources keep their own terms. No charts are copied |
| Worldwide basemap: [OpenFreeMap](https://openfreemap.org/), [OpenMapTiles](https://openmaptiles.org/), OpenStreetMap contributors | fetched at run time | ODbL 1.0 (data), CC BY 4.0 (tile design). Credited on the map |
| Land and cities: [Natural Earth](https://www.naturalearthdata.com/) | `public/world/land.json`, `cities.json` | Public domain |
| Airports, runways and frequencies: [OurAirports](https://ourairports.com/data/) | `src/data/`, `public/world/airports.json` | Public domain |
| Airline names and usual routes: [Virtual Radar Server standing data](https://github.com/vradarserver/standing-data) | `public/world/airlines.json`, and fetched at run time | CC0 1.0 |
| Posts in Northstar Wire: public [Bluesky](https://bsky.app/) API | fetched at run time, never stored | Belong to their authors. Shown with name and link |
| Drag and engine coefficients: [OpenAP](https://github.com/junzis/openap), TU Delft | `src/data/aircraft.ts` | LGPL 3.0 |
| Weather: [Open-Meteo](https://open-meteo.com/), with [MET Norway](https://api.met.no/) as backup | fetched at run time | CC BY 4.0 |
| METAR, TAF and SIGMET: [Aviation Weather Center](https://aviationweather.gov/) | fetched at run time | US public domain |
| Airport readings, alerts, air quality and radar: [Environment and Climate Change Canada](https://eccc-msc.github.io/open-data/licence/readme_en/) | fetched at run time | ECCC data server licence |
| Photographs of the exact aircraft: [Planespotters.net](https://www.planespotters.net/) public photo API | thumbnails loaded at run time, never stored | Belong to their photographers. Shown with credit and a link to the photo page, as the API terms ask |
| Usual routes, backup: [adsbdb](https://www.adsbdb.com/), adsb.lol | fetched at run time | Terms of each source |
| Copies made by the "Data snapshot" workflow (aircraft, forecast, METAR, SIGMET, warnings) | `data` branch, replaced each run | Same terms as the originals above |
| Photographs: Wikimedia Commons | loaded from Commons, listed in `scripts/photos.list.json` | Per photograph, credited beside it |

NAV CANADA publications and LiveATC audio are linked and never copied. Fonts (Instrument Sans, Newsreader, JetBrains Mono) are under the SIL Open Font License.
