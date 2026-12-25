// Builds the study-sheet PDFs in public/docs from the site's own data. Run: node scripts/make_docs.mjs
import { mkdirSync } from 'node:fs'
import { createServer } from 'vite'
import { chromium } from 'playwright-core'
import katex from 'katex'
import { readFileSync } from 'node:fs'

const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } })
const { AIRPORTS } = await vite.ssrLoadModule('/src/data/airports.ts')
const { RUNWAYS } = await vite.ssrLoadModule('/src/data/runways.ts')
await vite.close()
const css = readFileSync('node_modules/katex/dist/katex.min.css', 'utf8').replace(/url\((fonts\/[^)]+\.woff2)\)/g, (_, f) => `url(data:font/woff2;base64,${readFileSync('node_modules/katex/dist/' + f).toString('base64')})`)
const page = (title, sub, body) => `<!doctype html><meta charset=utf-8><title>${title}</title><style>${css}
@page{size:letter;margin:16mm}body{font:10.5pt/1.45 "Liberation Sans",Arial,sans-serif;color:#0e1c33;margin:0}h1{font:500 22pt/1.1 "Liberation Serif",Georgia,serif;margin:0}h2{font:500 13.5pt "Liberation Serif",Georgia,serif;margin:14px 0 4px}.s{color:#4b5f7d;margin:3px 0 10px}table{border-collapse:collapse;width:100%}td,th{text-align:left;padding:5px 10px 5px 0;border-bottom:1px solid #d5deea;vertical-align:middle}th{color:#4b5f7d;font-weight:400}.f{color:#4b5f7d;font-size:8.5pt;margin-top:12px}.katex{font-size:1.04em}</style><h1>${title}</h1><p class=s>${sub}</p>${body}`
const foot = '<p class=f>Northstar Airspace, by Ata Ul Haye Ahmad. For education only. Not for navigation, flight planning or operational use.</p>'

function layout(a) {
  const D = Math.PI / 180, kx = 111.32 * Math.cos(a.lat * D), rs = RUNWAYS.filter((r) => r.airport === a.icao)
  const pt = ([la, lo]) => [lo * kx, la * 110.95], all = rs.flatMap((r) => [pt(r.a), pt(r.b)])
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]), cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2
  const k = Math.min(560 / (Math.max(...xs) - Math.min(...xs) + 0.6), 480 / (Math.max(...ys) - Math.min(...ys) + 0.6)), P = (v) => { const [x, y] = pt(v); return [350 + (x - cx) * k, 270 - (y - cy) * k] }
  const svg = rs.map((r) => { const p = P(r.a), q = P(r.b), L = Math.hypot(q[0] - p[0], q[1] - p[1]), t = Math.atan2(q[1] - p[1], q[0] - p[0]), w = Math.max(5, r.widthFt * 0.0003048 * k)
    const lab = (o, s, x) => `<text x="${o[0] + Math.cos(t) * 20 * s}" y="${o[1] + Math.sin(t) * 20 * s + 5}" text-anchor="middle" font-size="16" font-weight="700" fill="#0e1c33">${x}</text>`
    return `<g transform="translate(${p}) rotate(${t / D})"><rect y="${-w / 2}" width="${L}" height="${w}" fill="#33486a"/><line x1="8" x2="${L - 8}" stroke="#fff" stroke-dasharray="8 7"/></g>${lab(p, -1, r.ids[0])}${lab(q, 1, r.ids[1])}` }).join('')
  const rows = rs.map((r) => `<tr><td>${r.ids.join(' / ')}<td>${Math.round(r.lengthFt * 0.3048).toLocaleString('en-CA')} m (${r.lengthFt.toLocaleString('en-CA')} ft)<td>${Math.round(r.widthFt * 0.3048)} m<td>${r.surface}<td>${Math.round(r.hdg)}° / ${Math.round((r.hdg + 180) % 360)}°`).join('')
  return page(`${a.name}`, `${a.icao} / ${a.iata}. Elevation ${a.elev} ft. ${a.lat.toFixed(4)}° N, ${Math.abs(a.lon).toFixed(4)}° W`, `<svg viewBox="0 0 700 540" style="width:100%;background:#f3f7fc;border-radius:8px">${svg}<g transform="translate(660 40)"><path d="M0-24L7 8L0 3L-7 8Z" fill="#0e1c33"/><text y="26" text-anchor="middle" font-size="15">N</text></g><line x1="30" x2="${30 + k}" y1="515" y2="515" stroke="#0e1c33" stroke-width="2.500"/><text x="${38 + k}" y="520" font-size="14">1 km</text></svg><table><tr><th>Runway<th>Length<th>Width<th>Surface<th>True heading</tr>${rows}</table><p class=f>Runways are drawn to scale from threshold coordinates published by OurAirports (public domain), read in December 2026. Taxiways, buildings and obstacles are not shown. Runway numbers follow magnetic headings, which are about 10° higher than true headings here.</p>${foot}`)
}
const F = [
  ['Lift and drag', [['L=\\tfrac12\\rho V^2SC_L', 'Lift, N'], ['D=\\tfrac12\\rho V^2S\\left(C_{D_0}+\\frac{C_L^2}{\\pi eAR}\\right)', 'Drag with a parabolic polar, N'], ['\\left(\\tfrac{L}{D}\\right)_{max}=\\frac{1}{2\\sqrt{KC_{D_0}}}', 'Best ratio, K = 1/(π e AR)'], ['V_s=\\sqrt{\\frac{2W}{\\rho SC_{L_{max}}}}', 'Stall speed, m/s'], ['C_{L_\\alpha}\\approx\\frac{2\\pi AR}{AR+2}', 'Lift slope of a finite wing, per rad']]],
  ['Atmosphere and similarity', [['T=288.15-0.0065h', 'ISA temperature to 11 km, K (h in m)'], ['\\rho=\\frac{p}{RT}', 'R = 287.05 J/(kg K)'], ['a=\\sqrt{\\gamma RT},\\;M=V/a', 'Speed of sound and Mach number'], ['Re=\\frac{\\rho VL}{\\mu}', 'Reynolds number']]],
  ['Turns', [['\\tan\\phi=\\frac{V^2}{gR}', 'Coordinated level turn'], ['\\omega=\\frac{g\\tan\\phi}{V}', 'Turn rate, rad/s'], ['n=\\frac{1}{\\cos\\phi}', 'Load factor']]],
  ['Climb, descent and energy', [['\\sin\\gamma=\\frac{T-D}{W}', 'Steady path angle'], ['P_s=\\frac{(T-D)V}{W}', 'Specific excess power, m/s'], ['h_e=h+\\frac{V^2}{2g}', 'Energy height, m'], ['d=\\frac{\\Delta h}{\\tan\\gamma}', 'Descent distance'], ['T_{ph}\\approx\\pi\\sqrt2\\,\\frac{V}{g}', 'Phugoid period, s']]],
  ['Propulsion, range and fuel', [['F=\\dot m(V_e-V_0)', 'Thrust, ideal nozzle, N'], ['\\eta_p=\\frac{2}{1+V_e/V_0}', 'Propulsive efficiency'], ['\\eta_{th}=1-r^{-(\\gamma-1)/\\gamma}', 'Ideal Brayton cycle'], ['R=\\frac{V}{gc_T}\\frac{L}{D}\\ln\\frac{W_1}{W_2}', 'Breguet range, jet, m'], ['m_f=\\int\\dot m_f\\,dt', 'Fuel burned, kg']]],
  ['Runway and wind', [['s=\\frac{V^2}{2a}', 'Stopping distance, m'], ['V_{cross}=V_w\\sin(\\theta_w-\\psi)', 'Crosswind'], ['\\beta=\\sin^{-1}\\frac{V_{cross}}{V_{TAS}}', 'Crab angle'], ['\\mathbf V_{g}=\\mathbf V_{air}+\\mathbf V_{wind}', 'Ground speed vector'], ['\\dot h\\,[\\text{ft/min}]\\approx5.3\\,V_g\\,[\\text{kt}]', 'Vertical speed on a 3° path']]],
  ['Governing equations', [['\\frac{\\partial\\rho}{\\partial t}+\\nabla\\cdot(\\rho\\mathbf V)=0', 'Mass'], ['\\rho\\frac{D\\mathbf V}{Dt}=-\\nabla p+\\nabla\\cdot\\boldsymbol\\tau+\\rho\\mathbf g', 'Momentum (Navier–Stokes)'], ['\\nabla^2\\phi=0', 'Potential flow'], ['\\frac{\\partial\\boldsymbol\\omega}{\\partial t}+\\mathbf V\\cdot\\nabla\\boldsymbol\\omega=\\boldsymbol\\omega\\cdot\\nabla\\mathbf V+\\nu\\nabla^2\\boldsymbol\\omega', 'Vorticity, incompressible'], ["L'=\\rho V\\Gamma", 'Kutta–Joukowski, N/m'], ['\\delta_{lam}\\approx\\frac{5x}{\\sqrt{Re_x}},\\;\\delta_{turb}\\approx\\frac{0.37x}{Re_x^{1/5}}', 'Flat-plate boundary layer']]],
]
const sheet = page('Flight engineering formula sheet', 'SI units throughout unless marked. Angles in radians inside trigonometric derivatives and rates.', `<div style="columns:2;column-gap:28px">${F.map(([h, r]) => `<div style="break-inside:avoid"><h2>${h}</h2><table>${r.map(([t, d]) => `<tr><td>${katex.renderToString(t)}<td style="color:#4b5f7d;font-size:9pt">${d}`).join('')}</table></div>`).join('')}</div>${foot}`)

mkdirSync('public/docs', { recursive: true })
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] })
for (const [name, html] of [['northstar-formula-sheet', sheet], ...AIRPORTS.map((a) => [`northstar-${a.icao.toLowerCase()}-runways`, layout(a)])]) {
  const p = await b.newPage(); await p.setContent(html); await p.evaluate(() => document.fonts.ready)
  await p.pdf({ path: `public/docs/${name}.pdf`, preferCSSPageSize: true, printBackground: true }); await p.close()
}
await b.close()
