# Northstar Airspace

Aircraft tracking, weather and flight-engineering analysis for the Greater Toronto and Hamilton Area.
By **Ata Ul Haye Ahmad**, Mechanical Engineering student at McMaster University. Part of Northstar Intelligence.

**Site:** https://newtonary.github.io/northstar-airspace/

> Northstar Airspace is an independent educational and research project. Aircraft positions, weather observations, derived calculations and visualizations may contain delays, inaccuracies or model-based estimates. This application is not intended for flight planning, air navigation, air traffic control or operational aviation decisions.

## What is in it

- **Live map** of aircraft within 50 nm, with trails, filters, runways, radar and per-aircraft physics. If no live source answers, it plays a labelled recording of a real day.
- **Weather Centre** with forecasts, winds aloft, and METAR and TAF decoding.
- **Approach replay** of 1,773 real landings, with altitude, speed, vertical rate and bank on linked charts.
- **Holding, fuel and performance** tools, and a point-mass **flight simulator**.
- **Airports**: runways to scale, comparison, history, example procedures, and a document library with a PDF viewer.
- **15 articles and 5 long pages** with equations, references and interactive figures, including a lattice Boltzmann wind tunnel that runs in the browser.
- **Winter Mode** and **Motion** switches. Motion starts off if the device asks for reduced motion.

Reported values carry a blue diamond and estimated values an amber ring, everywhere on the site.

## Run it

Node 22 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests
npm run build      # type check, bundle, one HTML file per route
npm run preview
```

## Put it on GitHub Pages

1. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
2. Push to `main`, or run **Deploy** from the Actions tab. The workflow tests, builds with the right base path and publishes.

`BASE_PATH` is set from the repository name. For a custom domain, set it to `/` in `.github/workflows/deploy.yml`. Every route gets its own `index.html`, so links to inner pages work.

## Live data

| Feed | Browser can call it | How the site gets it |
| --- | --- | --- |
| Open-Meteo forecasts | Yes | Directly |
| Aircraft positions (adsb.lol, then adsb.fi) | No (no CORS header) | Through the relay in [`worker/`](worker/README.md) |
| METAR and TAF | No (no CORS header) | Relay, or a snapshot that a scheduled workflow saves to the `data` branch. GitHub often runs it hours late, and the site marks old reports |

The relay is a small Cloudflare Worker on the free plan, with no key and no secret. [Setup takes four steps](worker/README.md).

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

## Methods and checks

- Landing detection uses position against the extended centreline, track and descent. Median final angle: 3.04° on Pearson 24L (158 landings) and 3.01° on 05 (191), against a published 3°.
- Bank from ground track agrees with bank reported by aircraft to 3.7° RMS. The Research page repeats this in the browser.
- Fuel uses OpenAP coefficients with an assumed mass, and shows an uncertainty range.

## Known limits

- ADS-B comes from volunteers' receivers, so low or shielded aircraft can be missing. Destinations are inferred, not broadcast.
- Aircraft mass is unknown, so fuel, thrust and lift coefficient are estimates.
- Procedures on the site are drawn as examples. Official plates are linked, because NAV CANADA's terms do not allow copies here.
- LiveATC does not allow other sites to embed its streams, so the ATC page links to it.
- Scheduled GitHub workflows can run late. Every report shows its own observation time.
- The simulator is a point-mass model with no rotational dynamics.

## Licence

Code: [MIT](LICENSE). Data and photographs: [NOTICE.md](NOTICE.md).
