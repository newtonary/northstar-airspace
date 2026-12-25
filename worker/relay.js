// Built from index.ts with: npx esbuild worker/index.ts --format=esm --target=es2022 --outfile=worker/relay.js
const ORIGINS = "https://newtonary.github.io,http://localhost:5173,http://localhost:4173";
const AIRCRAFT = [["adsb.lol", "https://api.adsb.lol/v2/point/43.55/-79.65/50"], ["adsb.fi", "https://opendata.adsb.fi/api/v3/lat/43.55/lon/-79.65/dist/50"]];
const AWC = "https://aviationweather.gov/api/data";
const IDS = "CYYZ,CYTZ,CYHM";
const UA = { "User-Agent": "northstar-relay/1.0" };
const get = async (u) => {
  const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(9e3) });
  if (r.status === 204) return [];
  if (!r.ok) throw new Error(`${new URL(u).hostname} answered ${r.status}`);
  return r.json();
};
const aircraft = async () => {
  let last;
  for (const [source, u] of AIRCRAFT) try {
    return { ...await get(u), source };
  } catch (e) {
    last = e;
  }
  throw last;
};
const ROUTES = {
  "/aircraft": { ttl: 8, keep: 45, load: aircraft },
  "/aero": { ttl: 300, keep: 7200, load: async () => {
    const [metar, taf] = await Promise.all([get(`${AWC}/metar?ids=${IDS}&format=json`), get(`${AWC}/taf?ids=${IDS}&format=json`)]);
    return { metar, taf, fetched: Math.floor(Date.now() / 1e3) };
  } }
};
const allowed = (origin, list = "") => {
  if (!origin) return null;
  const ok = list.split(",").map((s) => s.trim()).filter(Boolean);
  return ok.length === 0 || ok.includes(origin) ? origin : null;
};
var index_default = {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), route = ROUTES[url.pathname];
    const origin = allowed(req.headers.get("Origin"), env.ALLOWED_ORIGINS ?? ORIGINS);
    const cors = { Vary: "Origin", ...origin && { "Access-Control-Allow-Origin": origin } };
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...cors, "Access-Control-Allow-Methods": "GET", "Access-Control-Max-Age": "86400" } });
    if (req.method !== "GET" || !route) return Response.json({ error: "Use GET /aircraft or GET /aero" }, { status: 404, headers: cors });
    if (req.headers.get("Origin") && !origin) return Response.json({ error: "Origin not allowed" }, { status: 403, headers: cors });
    const cache = globalThis.caches?.default;
    const key = new Request(url.origin + url.pathname);
    const spare = new Request(`${url.origin}${url.pathname}/last-good`);
    const hit = await cache?.match(key);
    if (hit) return new Response(hit.body, { headers: { ...Object.fromEntries(hit.headers), ...cors } });
    try {
      const body = JSON.stringify(await route.load());
      const headers = { "Content-Type": "application/json", "Cache-Control": `public, max-age=${route.ttl}` };
      if (cache) ctx.waitUntil(Promise.all([cache.put(key, new Response(body, { headers })), cache.put(spare, new Response(body, { headers: { ...headers, "Cache-Control": `public, max-age=${route.keep}` } }))]));
      return new Response(body, { headers: { ...headers, ...cors } });
    } catch (e) {
      const last = await cache?.match(spare);
      if (last) return new Response(last.body, { headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "X-Stale": "1", ...cors } });
      return Response.json({ error: e instanceof Error ? e.message : "Source unavailable" }, { status: 502, headers: cors });
    }
  }
};
export {
  allowed,
  index_default as default
};
