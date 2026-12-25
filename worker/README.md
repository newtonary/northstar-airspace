# Live data relay

GitHub Pages can only serve files, and adsb.lol and aviationweather.gov do not allow web pages to call them directly.
This Worker passes their public data through. It runs on Cloudflare's free plan (100,000 requests a day) and needs no API key.

1. Create a free account at [dash.cloudflare.com](https://dash.cloudflare.com/sign-up).
2. In this folder, run `npx wrangler login` and then `npx wrangler deploy`. The command prints an address such as `https://northstar-relay.<your-subdomain>.workers.dev`.
   Without a terminal: create a Worker from the Hello World starter in the Cloudflare dashboard, choose **Edit code**, replace everything with [`relay.js`](relay.js) and press **Deploy**.
3. Open that address with `/aircraft` on the end. You should see JSON.
4. The site uses `https://northstar-relay.northstar-airspace.workers.dev`, set in `.github/workflows/deploy.yml`. A repository Actions variable named `RELAY_URL` overrides it. Run the **Deploy** workflow after changing it. The address is public, not a secret.
   To use it only in your own browser, paste it under **About → Settings** on the site.

If the site moves to another address, change `ALLOWED_ORIGINS` in `wrangler.toml` and deploy again.

adsb.lol limits how many requests one address may make. If both sources fail, the relay repeats its last good answer for up to 45 seconds. Responses are cached for 8 seconds and shared between visitors. If adsb.lol does not answer, the relay asks [adsb.fi](https://adsb.fi/), whose data is for personal, non-commercial use. If neither answers, the relay replies with an error and the site falls back to labelled recordings.
