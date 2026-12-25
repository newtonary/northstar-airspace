// src/data/fleet.ts
var ROWS = [
  ["BCS1 BCS3 A318 A19N", "a220", "airliner"],
  ["E170 E75L E75S E190 E195 E290 E295 AJ27 SU95 A148 A158 E390", "ejet", "airliner"],
  ["CRJ1 CRJ2 CRJ7 CRJ9 CRJX F70 F100", "crj", "regional"],
  ["E135 E145 E45X J328", "erj", "regional"],
  ["A319 A320 A20N C919", "a320", "airliner"],
  ["A321 A21N", "a321", "airliner"],
  ["B731 B732 B733 B734 B735 B736 B737 B738 B739 B37M B38M B39M B3XM P8 E737", "b737", "airliner"],
  ["B752 B753 T204", "b757", "airliner"],
  ["B762 B763 B764 KC46 E767 A306 A30B A310 A3ST", "b767", "airliner"],
  ["A332 A333 A337 A338 A339 MRTT", "a330", "airliner"],
  ["A359 A35K", "a350", "airliner"],
  ["B788 B789 B78X", "b787", "airliner"],
  ["B772 B77L B773 B77W B778 B779", "b777", "airliner"],
  ["A342 A343 A345 A346 IL96", "a340", "airliner"],
  ["B741 B742 B743 B744 B748 B74S B74R BLCF", "b747", "airliner"],
  ["A388", "a380", "airliner"],
  ["MD11 DC10", "md11", "airliner"],
  ["MD81 MD82 MD83 MD87 MD88 MD90 B712 DC91 DC93 DC95", "md80", "airliner"],
  ["B721 B722 T154 YK40 YK42", "tri", "airliner"],
  ["C17 IL76 A400 C2 KC2 Y20 B461 B462 B463 RJ85 RJ1H RJ70", "lifter4", "airliner"],
  ["A124 A225 C5M C5", "giant", "airliner"],
  ["K35R K35E KC35 R135 C135 DC85 DC86 DC87 B701 B703 IL62 VC10", "tanker", "airliner"],
  ["E3TF E3CF", "awacs", "airliner"],
  ["C130 C30J L188 P3 AN12 IL18 E6 DC6 DHC7", "herc", "airliner"],
  ["AT43 AT44 AT45 AT46 AT72 AT73 AT75 AT76 F50 F27 AN24 AN26 AN30 AN32 C295 CN35 C27J SB20 MA60 ATP SH36 SH33 D328 C212 E2 C160", "turboprop", "regional"],
  ["DH8A DH8B DH8C DH8D", "dash8", "regional"],
  ["SF34 B190 E120 JS31 JS32 JS41 SW3 SW4 BE99 D228 DHC6 L410 C408 E110 BE20 BE30 B350 BE9L BE9T BE10 MU2 AC90 AC68 PAY1 PAY2 PAY3 PAY4 C441 C425 P180 F406 AC50 M28 SC7 BN2T STAR", "kingair", "light"],
  ["C208 KODI P750 AN2 DHC2 DHC3 DH2T DH3T GA8 AT8T AT5T AT3T AT6T", "caravan", "light"],
  ["PC12 TBM7 TBM8 TBM9 PA46 P46T M700 M600 EPIC E1000", "pilatus", "light"],
  ["C120 C140 C150 C152 C162 C170 C172 C175 C177 C180 C182 C185 C72R C77R C82R C82S C82T C205 C206 C207 C210 T206 T210 P210 P208 PA11 PA18 PA22 PA20 J3 CH7A CH7B CC11 CC18 HUSK M7 M5 M6 SIRA EV97 C42 ECHO P92 CRES A210 AT01 GLST KITF RV15 NG4 P208", "highwing", "light"],
  ["P28A P28B P28R P28T P28U P32R P32T PA32 PA24 PA38 PA25 SR20 SR22 S22T DA40 DA50 DV20 DR40 M20P M20T BE33 BE35 BE36 BE23 BE24 BT36 AA1 AA5 COL3 COL4 RV4 RV6 RV7 RV8 RV9 RV10 RV12 RV14 BL8 BL17 TOBA TB20 TB21 TAMP TRIN G115 G120 AP32 PRM1 NG5 WT9 CRUZ DIMO SF25 AQUI PIVI BR23 TWEN NAVI ERCO PNR3 VL3 SLG2 SLG4 RF6 AC11 GLAS HR20 ULAC", "lowwing", "light"],
  ["PA44 PA34 PA31 PA30 PA23 PA27 DA42 DA62 BE58 BE55 BE95 BE76 BE65 BE80 BE50 BE60 C310 C320 C337 C340 C402 C404 C414 C421 P68 P06T BN2P AEST AC56 AC6L D18S", "lighttwin", "light"],
  ["C25A C25B C25C C25M C500 C501 C510 C525 C526 C550 C551 C560 C56X C650 C680 C68A E50P E55P LJ23 LJ24 LJ25 LJ31 LJ35 LJ40 LJ45 LJ55 LJ60 LJ70 LJ75 BE40 HDJT EA50 SF50 PC24 PRM1 MU30 G100 ASTR H25A H25B H25C HA4T SBR1 WW24", "bizlight", "business"],
  ["CL30 CL35 CL60 C700 C750 GLEX GL5T GL6T GL7T GL8T GLF2 GLF3 GLF4 GLF5 GLF6 GA4C GA5C GA6C GA7C GA8C G150 G280 GALX F2TH F900 FA10 FA20 FA50 FA6X FA7X FA8X E35L E545 E550 E135B", "bizjet", "business"],
  ["F15 F18 F18H F18S F22 F35 F35L F14 SU27 SU30 SU35 MG29 TOR A10 F5 T38 AJET", "fighter", "other"],
  ["F16 EUFI RFAL GRIF F104 MIR2 MRF1 J10 LCA", "delta", "other"],
  ["TEX2 PC21 PC9 PC7 HAWK T34T T6 TUCA M339 M345 M346 MB33 L39 L159 L8 L29 T45 K8 SF26 G12T", "trainer", "other"],
  ["B52 B1 B2 U2 TU95 T160", "bomber", "other"],
  ["Q4 Q9 Q1 HRON HERN UAV DRON", "drone", "other"],
  ["GLID AS20 AS21 AS22 AS24 AS25 AS26 AS28 AS29 AS30 AS31 AS32G AS33 ASK2 DG1T DG40 DG80 DUOD DISC VENT LS4 LS8 ARCU NIMB JANU PISI TS1J G103", "glider", "other"],
  ["V22 B609", "tiltrotor", "helicopter"],
  ["H47 H46", "tandem", "helicopter"],
  ["H60 S70 S92 S61 S65 H53 H53S S64 A189 AW13 EH10 NH90 AS32 AS3B EC25 EC75 H64 B412 B212 B214 UH1 UH1Y MI8 MI24 MI26 KA32 KA27 K100 LYNX A149 TIGR PUMA H64A", "heliheavy", "helicopter"],
  ["EC20 EC30 EC35 EC45 EC55 EC25 AS50 AS55 AS65 A109 A119 A139 A169 S76 B06 B06T B407 B427 B429 B430 B505 B47G B222 B230 R22 R44 R66 H500 H269 EN28 EN48 G2CA CLON BK17 B105 GAZL MD52 MD60 MD90H EXPL ALO2 ALO3 LAMA KMAX MI2 SK76 H160 H12T EVSS ZA6", "heli", "helicopter"],
  ["BALL SHIP", "balloon", "other"],
  ["TWR GND SERV", "vehicle", "other"]
];
var MAP = /* @__PURE__ */ new Map();
for (const [codes, shape, klass] of ROWS) for (const c of codes.split(" ")) if (!MAP.has(c)) MAP.set(c, { shape, klass });
var CAT = {
  A1: { shape: "lowwing", klass: "light" },
  A2: { shape: "bizlight", klass: "business" },
  A3: { shape: "a320", klass: "airliner" },
  A4: { shape: "b757", klass: "airliner" },
  A5: { shape: "a330", klass: "airliner" },
  A6: { shape: "fighter", klass: "other" },
  A7: { shape: "heli", klass: "helicopter" },
  B1: { shape: "glider", klass: "other" },
  B2: { shape: "balloon", klass: "other" },
  B4: { shape: "highwing", klass: "light" },
  B6: { shape: "drone", klass: "other" },
  C1: { shape: "vehicle", klass: "other" },
  C2: { shape: "vehicle", klass: "other" },
  C3: { shape: "vehicle", klass: "other" }
};
var NONE = { shape: "dot", klass: "unknown" };
function look(type, category = "") {
  const m = MAP.get(type);
  if (m) return m;
  return (category !== "A2" || !type ? CAT[category] : CAT.A1) ?? (type ? { shape: "lowwing", klass: "light" } : NONE);
}
var TYPES = [...MAP.keys()];
var TYPE_NAME = Object.fromEntries(`
A19N Airbus A319neo|A20N Airbus A320neo|A21N Airbus A321neo|A318 Airbus A318|A319 Airbus A319|A320 Airbus A320|A321 Airbus A321|A306 Airbus A300-600|A30B Airbus A300|A310 Airbus A310|A332 Airbus A330-200|A333 Airbus A330-300|A338 Airbus A330-800|A339 Airbus A330-900|A342 Airbus A340-200|A343 Airbus A340-300|A345 Airbus A340-500|A346 Airbus A340-600|A359 Airbus A350-900|A35K Airbus A350-1000|A388 Airbus A380-800|A3ST Airbus Beluga|A337 Airbus BelugaXL|A400 Airbus A400M Atlas
B712 Boeing 717|B721 Boeing 727-100|B722 Boeing 727-200|B732 Boeing 737-200|B733 Boeing 737-300|B734 Boeing 737-400|B735 Boeing 737-500|B736 Boeing 737-600|B737 Boeing 737-700|B738 Boeing 737-800|B739 Boeing 737-900|B37M Boeing 737 MAX 7|B38M Boeing 737 MAX 8|B39M Boeing 737 MAX 9|B3XM Boeing 737 MAX 10|B741 Boeing 747-100|B742 Boeing 747-200|B744 Boeing 747-400|B748 Boeing 747-8|BLCF Boeing Dreamlifter|B752 Boeing 757-200|B753 Boeing 757-300|B762 Boeing 767-200|B763 Boeing 767-300|B764 Boeing 767-400|B772 Boeing 777-200|B77L Boeing 777-200LR or freighter|B773 Boeing 777-300|B77W Boeing 777-300ER|B788 Boeing 787-8|B789 Boeing 787-9|B78X Boeing 787-10
BCS1 Airbus A220-100|BCS3 Airbus A220-300|E170 Embraer 170|E75L Embraer 175|E75S Embraer 175|E190 Embraer 190|E195 Embraer 195|E290 Embraer E190-E2|E295 Embraer E195-E2|E135 Embraer ERJ-135|E145 Embraer ERJ-145|E45X Embraer ERJ-145XR|CRJ2 CRJ200|CRJ7 CRJ700|CRJ9 CRJ900|CRJX CRJ1000|MD11 McDonnell Douglas MD-11|MD82 McDonnell Douglas MD-82|MD83 McDonnell Douglas MD-83|C919 COMAC C919|AJ27 COMAC ARJ21|SU95 Sukhoi Superjet 100|F100 Fokker 100|IL76 Ilyushin Il-76|A124 Antonov An-124|AT72 ATR 72|AT75 ATR 72-500|AT76 ATR 72-600|AT45 ATR 42-500|AT46 ATR 42-600|DH8A Dash 8-100|DH8B Dash 8-200|DH8C Dash 8-300|DH8D Dash 8-400|SF34 Saab 340|B190 Beechcraft 1900|DHC6 DHC-6 Twin Otter|C208 Cessna 208 Caravan|PC12 Pilatus PC-12|BE20 Beechcraft King Air 200|B350 Beechcraft King Air 350|BE9L Beechcraft King Air 90|SW4 Fairchild Metroliner
C172 Cessna 172 Skyhawk|C182 Cessna 182 Skylane|C150 Cessna 150|C152 Cessna 152|C206 Cessna 206|P28A Piper PA-28 Cherokee|PA44 Piper Seminole|SR20 Cirrus SR20|SR22 Cirrus SR22|S22T Cirrus SR22T|DA40 Diamond DA40|DA42 Diamond DA42|M20P Mooney M20|BE36 Beechcraft Bonanza|BE58 Beechcraft Baron|DV20 Diamond DV20 Katana
CL30 Bombardier Challenger 300|CL35 Bombardier Challenger 350|CL60 Bombardier Challenger 600|GLEX Bombardier Global Express|GL5T Bombardier Global 5000|GL7T Bombardier Global 7500|GLF4 Gulfstream IV|GLF5 Gulfstream V|GLF6 Gulfstream G650|GA5C Gulfstream G500|GA6C Gulfstream G600|GA7C Gulfstream G700|G280 Gulfstream G280|LJ35 Learjet 35|C560 Cessna Citation V|C680 Cessna Citation Sovereign|C525 Cessna CitationJet|E35L Embraer Legacy 600|E545 Embraer Praetor 500|E550 Embraer Praetor 600|G150 Gulfstream G150|C25A Cessna Citation CJ2|C25B Cessna Citation CJ3|C56X Cessna Citation Excel|C68A Cessna Citation Latitude|C700 Cessna Citation Longitude|C750 Cessna Citation X|E55P Embraer Phenom 300|E50P Embraer Phenom 100|H25B Hawker 800|F2TH Dassault Falcon 2000|F900 Dassault Falcon 900|FA7X Dassault Falcon 7X|FA8X Dassault Falcon 8X|LJ45 Learjet 45|LJ60 Learjet 60|PC24 Pilatus PC-24|SF50 Cirrus Vision Jet|HDJT HondaJet
C17 Boeing C-17 Globemaster III|C5M Lockheed C-5M Super Galaxy|C130 Lockheed C-130 Hercules|C30J Lockheed C-130J Super Hercules|K35R Boeing KC-135 Stratotanker|KC46 Boeing KC-46 Pegasus|E3TF Boeing E-3 Sentry|E3CF Boeing E-3 Sentry|P8 Boeing P-8 Poseidon|P3 Lockheed P-3 Orion|R135 Boeing RC-135|H60 Sikorsky H-60 Black Hawk|H47 Boeing CH-47 Chinook|H64 Boeing AH-64 Apache|V22 Bell Boeing V-22 Osprey|TEX2 Beechcraft T-6 Texan II|T38 Northrop T-38 Talon|HAWK BAE Hawk|F16 General Dynamics F-16|F15 McDonnell Douglas F-15|F35 Lockheed F-35|EUFI Eurofighter Typhoon|RFAL Dassault Rafale|B52 Boeing B-52|Q4 Northrop Grumman Global Hawk|Q9 General Atomics MQ-9 Reaper|C295 Airbus C295|CN35 CASA CN-235
EC35 Airbus H135|EC45 Airbus H145|EC30 Airbus H130|AS50 Airbus H125|AS65 Airbus Dauphin|A109 Leonardo AW109|A139 Leonardo AW139|A169 Leonardo AW169|A189 Leonardo AW189|B06 Bell 206|B407 Bell 407|B412 Bell 412|B429 Bell 429|B505 Bell 505|R22 Robinson R22|R44 Robinson R44|R66 Robinson R66|S76 Sikorsky S-76|S92 Sikorsky S-92|BALL Balloon|GLID Glider
`.trim().split(/[|\n]/).map((l) => {
  const i = l.indexOf(" ");
  return [l.slice(0, i), l.slice(i + 1)];
}));

// worker/index.ts
var ORIGINS = "https://newtonary.github.io,http://localhost:5173,http://localhost:4173";
var LOL = "https://api.adsb.lol/v2";
var AWC = "https://aviationweather.gov/api/data";
var IDS = "CYYZ,CYTZ,CYHM";
var UA = { "User-Agent": "northstar-relay/1.0" };
var get = async (u, headers = {}) => {
  const r = await fetch(u, { headers: { ...UA, ...headers }, signal: AbortSignal.timeout(2e4) });
  if (!r.ok) throw Object.assign(new Error(`${new URL(u).hostname} answered ${r.status} ${(await r.text()).replace(/<[^>]*>|\s+/g, " ").trim().slice(0, 100)}`.trim()), { status: r.status, wait: Number(r.headers.get("Retry-After")) || 0 });
  return r;
};
var json = async (u) => {
  const r = await get(u);
  return r.status === 204 ? [] : r.json();
};
var sent = [];
var slow = () => {
  const now = Date.now();
  sent = sent.filter((t) => now - t < 36e5);
  if (sent.length >= 270 || sent.filter((t) => now - t < 3e4).length >= 15) throw new Error("Waiting, to stay inside the adsb.lol limit");
  sent.push(now);
};
var lol = (path) => async (env) => {
  slow();
  const key = env.ADSBLOL_KEY?.trim();
  if (!key) return (await get(LOL + path)).body;
  try {
    return (await get(LOL + path, { "x-api-key": key })).body;
  } catch (e) {
    if (e.status !== 401 && e.status !== 403) throw e;
    return get(LOL + path).then((r) => r.body, () => {
      throw Object.assign(new Error("Key refused: " + e.message), { status: e.status });
    });
  }
};
var airline = (c) => ["airliner", "regional"].includes(look(c).klass);
var ROUTES = {
  "/aircraft": { ttl: 30, keep: 90, load: lol("/point/43.55/-79.65/50") },
  "/world": { ttl: 300, keep: 900, load: lol("/type/" + TYPES.filter(airline).join()) },
  "/world/other": { ttl: 900, keep: 2700, load: lol("/type/" + TYPES.filter((c) => !airline(c)).join()) },
  "/mil": { ttl: 900, keep: 2700, load: lol("/mil") },
  "/sigmet": { ttl: 600, keep: 7200, load: async () => {
    const [isigmet, airsigmet] = await Promise.all([json(`${AWC}/isigmet?format=json`), json(`${AWC}/airsigmet?format=json`)]);
    return JSON.stringify({ isigmet, airsigmet, fetched: Math.floor(Date.now() / 1e3) });
  } },
  "/aero": { ttl: 300, keep: 7200, load: async () => {
    const [metar, taf] = await Promise.all([json(`${AWC}/metar?ids=${IDS}&format=json`), json(`${AWC}/taf?ids=${IDS}&format=json`)]);
    return JSON.stringify({ metar, taf, fetched: Math.floor(Date.now() / 1e3) });
  } }
};
function pick(url) {
  const route = ROUTES[url.pathname], lat = url.searchParams.get("lat"), lon = url.searchParams.get("lon");
  if (!route) return null;
  if (url.pathname !== "/aircraft" || lat === null && lon === null) return { route, key: url.pathname };
  if (!/^-?\d{1,2}$/.test(lat ?? "") || !/^-?\d{1,3}$/.test(lon ?? "") || Math.abs(+lat) > 85 || Math.abs(+lon) > 180) return null;
  return { route: { ttl: 30, keep: 60, load: lol(`/point/${+lat}/${+lon}/150`) }, key: `/aircraft/${+lat}/${+lon}` };
}
var allowed = (origin, list = "") => {
  if (!origin) return null;
  const ok = list.split(",").map((s) => s.trim()).filter(Boolean);
  return ok.length === 0 || ok.includes(origin) ? origin : null;
};
var index_default = {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), found = pick(url), route = found?.route;
    const origin = allowed(req.headers.get("Origin"), env.ALLOWED_ORIGINS ?? ORIGINS);
    const cors = { Vary: "Origin", ...origin && { "Access-Control-Allow-Origin": origin, "Access-Control-Expose-Headers": "X-Stale" } };
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...cors, "Access-Control-Allow-Methods": "GET", "Access-Control-Max-Age": "86400" } });
    if (req.method !== "GET" || !found || !route) return Response.json({ error: "Use GET /aircraft, /world, /world/other, /mil, /sigmet or /aero" }, { status: 404, headers: cors });
    if (req.headers.get("Origin") && !origin) return Response.json({ error: "Origin not allowed" }, { status: 403, headers: cors });
    const cache = globalThis.caches?.default;
    const key = new Request(url.origin + found.key);
    const spare = new Request(`${url.origin}${found.key}/last-good`);
    const hit = await cache?.match(key);
    if (hit) return new Response(hit.body, { headers: { ...Object.fromEntries(hit.headers), ...cors } });
    const rest = new Request(url.origin + "/resting"), feed = !["/aero", "/sigmet"].includes(found.key);
    try {
      if (feed && await cache?.match(rest)) throw new Error("adsb.lol asked for a pause");
      const body = await route.load(env);
      const headers = { "Content-Type": "application/json", "Cache-Control": `public, max-age=${route.ttl}` };
      const out = new Response(body, { headers: { ...headers, ...cors } });
      if (cache) {
        const a = new Response(out.clone().body, { headers }), b = new Response(out.clone().body, { headers: { ...headers, "Cache-Control": `public, max-age=${route.keep}` } });
        ctx.waitUntil(Promise.all([cache.put(key, a), cache.put(spare, b)]));
      }
      return out;
    } catch (e) {
      if (feed && [401, 403, 429].includes(e?.status)) {
        const s = e.status === 429 ? Math.min(6 * 3600, Math.max(120, e.wait)) : 60;
        ctx.waitUntil(cache?.put(rest, new Response("", { headers: { "Cache-Control": `max-age=${s}` } })) ?? Promise.resolve());
      }
      const last = await cache?.match(spare);
      if (last) return new Response(last.body, { headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "X-Stale": "1", ...cors } });
      return Response.json({ error: e instanceof Error ? e.message : "Source unavailable" }, { status: 502, headers: cors });
    }
  }
};
export default index_default;
