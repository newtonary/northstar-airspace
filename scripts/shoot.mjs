// Usage: node scripts/shoot.mjs <outDir> [--mobile] [--set k=v,...] <path>... Screenshots pages of a running dev or preview server.
import { chromium } from 'playwright-core'
const args = process.argv.slice(2)
const mobile = args.includes('--mobile'), full = args.includes('--full')
const si = args.indexOf('--set')
const settings = si >= 0 ? JSON.parse(args[si + 1]) : null
const base = process.env.BASE ?? 'http://localhost:5173'
const [out, ...paths] = args.filter((a, i) => !a.startsWith('--') && !(si >= 0 && i === si + 1))
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
await Promise.all(paths.map(async (p) => {
  const ctx = await b.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }, ignoreHTTPSErrors: true })
  if (settings) await ctx.addInitScript((s) => localStorage.setItem('northstar.settings', JSON.stringify(s)), settings)
  const page = await ctx.newPage()
  const errs = []
  page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_|CORS/.test(m.text())) errs.push(m.text().slice(0, 300)) })
  await page.goto(base + p, { waitUntil: 'load' }); await page.waitForTimeout(+(process.env.WAIT ?? 5000))
  if (full) { const h = await page.evaluate(() => document.getElementById('main').scrollHeight); await page.setViewportSize({ width: mobile ? 390 : 1440, height: Math.min(h + 70, 9000) }); await page.waitForTimeout(1200) }
  const over = await page.evaluate(() => { const m = document.getElementById('main'); return m ? m.scrollWidth - m.clientWidth : 0 })
  const name = (p.replace(/\W+/g, '_') || 'home') + (mobile ? '_m' : '') + '.jpg'
  await page.screenshot({ path: `${out}/${name}`, type: 'jpeg', quality: 70 })
  console.log(p, name, over > 1 ? `OVERFLOW ${over}px` : 'ok', errs.length ? [...new Set(errs)].slice(0, 4) : '')
}))
await b.close()
