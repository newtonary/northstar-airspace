# Northstar Airspace

Worldwide aircraft tracking, with weather and flight-engineering analysis centred on the Greater Toronto and Hamilton Area (GTHA).
By **Ata Ul Haye Ahmad**, Mechanical Engineering student at McMaster University. Part of Northstar Intelligence.

**Site:** https://newtonary.github.io/northstar-airspace/

> Northstar Airspace is an independent educational and research project. Aircraft positions, weather observations, derived calculations and visualizations may contain delays, inaccuracies or model-based estimates. This application is not intended for flight planning, air navigation, air traffic control or operational aviation decisions.

## What is in it

- **Live map of the whole world**, opening on the GTHA. A tilted 3D globe with aircraft at their height, or a flat 2D map. If no live source answers, it plays a labelled recording of a real day worldwide.
- **Filters** for helicopters, military, cargo (with a list of operators), business, light and passenger aircraft, altitude, speed, airline, type, phase and emergency codes.
- **Aircraft details**: usual route, progress along it, trip fuel and CO2 estimates, and live physics.
- **45 aircraft symbols** drawn from real spans, sweeps and engine counts, flat and in 3D (`src/lib/planform.ts`).
- **Photo of the exact aircraft** by registration, with the photographer credited. If nobody has published one, a photo of the type, labelled as such.
- **Safety tab** on every aircraft: how far it could glide in the wind it is in, drawn on the map, with the airports inside and their runway lengths.
- **Emergency replay** in 3D: eight real emergency codes from a recorded day, with synced charts.
- **Hazard areas** worldwide (SIGMETs) on the map: thunderstorms, turbulence, icing, volcanic ash.
- **What Is Overhead** shows the sky above a place and where to look. **Watchlist** tells you when a chosen aircraft appears.
- **Emergencies and squawk codes**: live 7500, 7600 and 7700 list, a code reader, and everything found in a full recorded day.
- **Northstar Wire**: a side bar that mixes events worked out from the map with posts by aviation accounts on Bluesky.
- **Weather Centre** with forecasts, winds aloft, and METAR and TAF decoding.
- **Approach replay** of 1,773 real landings, with altitude, speed, vertical rate and bank on linked charts.
- **Holding, fuel and performance** tools, and a point-mass **flight simulator**.
- **Airports**: runways to scale, comparison, history, example procedures, and a document library with a PDF viewer.
- **World airports**: the 50 busiest, each with runways to scale, approach systems, fuel, engineering, landmarks and sources. `scripts/build_hubs.py` rebuilds the runway data from OurAirports. **How Airports Work** has five calculators.
- **27 articles in seven subjects and 5 long pages** with equations, references and interactive figures. Partial differential equations have their own section, led by a fuel burn article that solves a transport, a probability and an optimal-altitude equation in the browser. Another article runs a lattice Boltzmann wind tunnel that runs in the browser.
- **Winter Mode** and **Motion** switches. Motion starts off if the device asks for reduced motion.

Reported values carry a blue diamond and estimated values an amber ring, everywhere on the site.

### Analytics and 3D

- **Flight Analytics** works in the browser on the recorded days: runway use through the day, landing spacing, approach corridor bands for height, speed and energy, a ranking of unusual arrivals with replay links, approach-quality checks, winds measured by aircraft, and a 30-day wind rose and runway usability from official station readings.
- **The whole world** tab counts a full day from 55,458 aircraft: traffic by hour, altitude, type, airline and cargo operator.
- **3D map**: heights are drawn larger than life, 5 times near the ground and more on the globe. There is a follow camera, an orbit, and every path of a recorded GTHA day with a time-lapse. The WebGL2 layers are `src/components/Fleet.tsx` (all aircraft in a few instanced draws) and `Flights3D.tsx`.
- **Links** open a view: `/?at=51.5,-0.2,10` (latitude, longitude, zoom), `/?view=2d`, `/?show=cargo,military`, `/?show=emergency`, `/?sel=<hex>`, `/?paths=1`, `/?hazards=1`, `/?day=2026-12-22&t=4862` (seconds after 00:00 UTC).

### When a source fails

The design target is a factor of safety of five: each important feed has at least five layers, and one working layer is enough. Layers on the same network can fail together, so the site also counts separate networks.

| Data | Layers, in order |
| --- | --- |
| Aircraft | adsb.lol through the relay around the map, the relay's worldwide lists, the relay's last good answer, a worldwide copy saved on GitHub by a scheduled job, recorded days |
| Forecast | Open-Meteo, MET Norway, Environment Canada city forecasts, a copy on GitHub, the last forecast saved in the browser |
| Airport observations | Environment Canada stations, METAR through the relay, the scheduled copy by three separate routes, the browser's copy |
| Warnings and hazard areas | the official source, the scheduled copy by three routes, the browser's copy |
| Aircraft photos | Planespotters by registration, by hex address, Wikimedia Commons, a photo of the type, our drawing |
| Usual routes | five hosts and copies of the public route list |
| Base map | OpenFreeMap, saved tiles, the GTHA map in this repository, Natural Earth land, plain background |
| The site itself | GitHub Pages, then a service worker for pages already opened |

Dropped requests are retried once. Three failures in a row rest a source for 30 s, then longer. **Data Health** shows every layer and has a **failure drill** that switches layers off in your own browser, so you can watch the next one take over. Copies always show their age. What the layers cannot remove: almost every live position on the site begins at adsb.lol, so if that network stops, the newest thing to show is a copy.

## Live data

| Feed | Browser can call it | How the site gets it |
| --- | --- | --- |
| Open-Meteo forecasts | Yes | Directly |
| Aircraft positions (adsb.lol) | No (no CORS header) | Through the relay in [`worker/`](worker/README.md) |
| METAR and TAF | No (no CORS header) | Relay, or a snapshot that a scheduled workflow saves to the `data` branch. GitHub often runs it hours late, and the site marks old reports |

The relay is a small Cloudflare Worker on the free plan. It needs a free adsb.lol key to be dependable. [Setup](worker/README.md).

| Variable | Set in | Purpose |
| --- | --- | --- |
| `RELAY_URL` | Actions repository variable | Relay used by every visitor |
| `VITE_RELAY_URL`, `VITE_SNAPSHOT_URL` | `.env.local`, see `.env.example` | The same, for local work |

Anything beginning with `VITE_` ends up in the public bundle. Never put a secret there.

## How it is organised

```
src/services   traffic (live, recorded, interpolation), weather, archive, arrivals recorded in the browser
src/lib        physics and analysis without React: aero, flight, fuel, hold, sim, lbm, metar, insights
src/pages      one file per page        src/widgets   interactive figures used in articles
src/content    articles in Markdown     src/data      airports, runways, aircraft, documents, history
worker         live data relay          scripts       data preparation
tests          physics, trajectory analysis, METAR, content links and relay
```

React, TypeScript, Vite, Tailwind CSS, MapLibre GL, PMTiles, KaTeX, PDF.js and Lucide. Charts are drawn by `src/components/Chart.tsx` instead of Recharts, because the replay needs one cursor shared by several charts and the map.

**Insights.** `src/lib/insights.ts` holds rules that turn observations into sentences, each with a source, time, method and confidence. `InsightProvider` is the place to add an AI service. It must call a server that holds the key, never the browser.

**Recorded days.** `scripts/refresh-archive.sh 2026-12-22` streams a day from the [adsb.lol archive](https://github.com/adsblol/globe_history_2026), keeps flights in the area, finds landings and holds, and drops all but the newest three days. Times in the files are UTC.

**Recorded world.** `scripts/extract_world.py` streams the same archive for every aircraft on Earth, and `scripts/pack_world.ts` writes one compact file per hour (`src/lib/worldcodec.ts`) and the summary behind the analytics. The map downloads only the hour it is showing, about 0.7 MB.

## Methods and checks

- Landing detection uses position against the extended centreline, track and descent. Median final angle: 3.04° on Pearson 24L (158 landings) and 3.01° on 05 (191), against a published 3°.
- Bank from ground track agrees with bank reported by aircraft to 3.7° RMS. The Research page repeats this in the browser.
- Fuel uses OpenAP coefficients with an assumed mass, and shows an uncertainty range.

## Known limits

- ADS-B comes from volunteers' receivers, so low or shielded aircraft can be missing. Destinations are inferred, not broadcast.
- Worldwide coverage follows the volunteers: dense over North America and Europe, thin over oceans, Africa, Russia and China. Between worldwide updates, positions are carried forward from the last speed and track.
- Routes are the usual ones for a flight number, from a community list. They are not filed plans, and are hidden when they do not fit the aircraft's position.
- Military aircraft appear only when they transmit. Cargo means an all-cargo airline or a freighter type, not belly freight.
- Glide range is a model with typical glide ratios and forecast wind. It ignores terrain and the turn, and is not guidance.
- Exact-aircraft photos depend on volunteers having published one. A watchlist only works while a page of the site is open.
- An emergency code is what a transponder sent, not a confirmed event.
- Aircraft mass is unknown, so fuel, thrust and lift coefficient are estimates.
- Procedures on the site are drawn as examples. Official plates are linked, because NAV CANADA's terms do not allow copies here.
- LiveATC does not allow other sites to embed its streams, so the ATC page links to it.
- Scheduled GitHub workflows can run late. Every report shows its own observation time.
- The simulator is a point-mass model with no rotational dynamics.

- Analytics describe three recorded days, not a season. Crosswind and runway shares come from wind alone; controllers also weigh noise, traffic and runway closures.
- Approach-quality checks use ADS-B ground speed and pressure altitude, so gusts and position error count against an approach.

## Licence

Code: [MIT](LICENSE). Data and photographs: [NOTICE.md](NOTICE.md).
