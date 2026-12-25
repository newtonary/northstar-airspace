# Live data relay

GitHub Pages can only serve files, and adsb.lol and aviationweather.gov do not allow web pages to call them directly.
This Worker passes their public data through. It runs on Cloudflare's free plan (100,000 requests a day).

1. Create a free account at [dash.cloudflare.com](https://dash.cloudflare.com/sign-up).
2. In this folder, run `npx wrangler login` and then `npx wrangler deploy`. The command prints an address such as `https://northstar-relay.<your-subdomain>.workers.dev`.
   Without a terminal: create a Worker from the Hello World starter in the Cloudflare dashboard, choose **Edit code**, replace everything with [`relay.js`](relay.js) and press **Deploy**.
3. Open that address with `/aircraft` on the end. You should see JSON. The other routes are `/aircraft?lat=51&lon=0` (150 nm around a whole-degree point), `/world`, `/world/other`, `/mil` and `/aero`.
4. The site uses `https://northstar-relay.northstar-airspace.workers.dev`, set in `.github/workflows/deploy.yml`. A repository Actions variable named `RELAY_URL` overrides it. Run the **Deploy** workflow after changing it. The address is public, not a secret.
   To use it only in your own browser, paste it under **About → Settings** on the site.

## The adsb.lol key

adsb.lol allows 500 requests a day per address without a key, and Cloudflare Workers share addresses, so that allowance is sometimes already used up and the map falls back to recordings. A free key gives the relay its own allowance.

1. Get one at [adsb.lol/mmb](https://www.adsb.lol/mmb). An anonymous key takes a minute, lasts a month and allows 500 requests a day. A key requested with a description of the project allows 1,000 requests a day.
2. In Cloudflare open the Worker, **Settings → Variables and Secrets → Add**, type **Secret**, name `ADSBLOL_KEY`, and paste the key. Never put it in this repository.

Answers are shared between visitors: 30 seconds for the area being looked at, 5 minutes for airliners worldwide, 15 minutes for other types. One open map uses about 140 requests an hour, so an anonymous key (500 a day) covers about three and a half hours of viewing a day, one from the request form (1,000) about seven, and one for people who run a receiver (7,200) all of it. A refused key is reported in the answer, after trying once without it. If adsb.lol does not answer, the relay repeats its last good answer (90 seconds for an area, 15 to 45 minutes worldwide) and then the site plays labelled recordings.

`relay.js` is built from `index.ts` and the aircraft type list by `scripts/build_relay.sh`. Run it after changing either one. adsb.fi and OpenSky were tried as second sources, but both refuse requests from Workers.

If the site moves to another address, change `ALLOWED_ORIGINS` in `wrangler.toml` and deploy again.
