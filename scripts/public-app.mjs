/**
 * Writes the public copy of the application to release/: the finished build and nothing it was built from.
 * The public repository newtonary/northstar-airspace holds only this folder. The source stays in this repository.
 * usage: BASE_PATH=/northstar-airspace/ npm run build && node scripts/public-app.mjs
 */
import { build } from 'esbuild'
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const OUT = 'release'
if (!readFileSync('dist/index.html', 'utf8').includes('/northstar-airspace/assets/')) throw new Error('Build with BASE_PATH=/northstar-airspace/ first.')
if (existsSync(OUT)) for (const f of readdirSync(OUT)) if (f !== '.git') rmSync(join(OUT, f), { recursive: true })
mkdirSync(`${OUT}/.github/workflows`, { recursive: true })
cpSync('dist', `${OUT}/site`, { recursive: true })
for (const f of ['LICENSE', 'NOTICE.md', 'README.md']) cpSync(f, `${OUT}/${f}`)

// The backup job has to run in the public repository, because visitors read its result from there.
const places = readFileSync('scripts/places.json', 'utf8')
await build({ entryPoints: ['scripts/snapshot.mjs'], outfile: `${OUT}/snapshot.mjs`, bundle: true, minify: true, platform: 'node', format: 'esm', legalComments: 'none',
  plugins: [{ name: 'inline-places', setup: (b) => b.onLoad({ filter: /snapshot\.mjs$/ }, (a) => ({ loader: 'js', contents: readFileSync(a.path, 'utf8').replace("JSON.parse(readFileSync(new URL('./places.json', import.meta.url)))", places) })) }] })

const snapshot = readFileSync('.github/workflows/snapshot.yml', 'utf8').replace('node --experimental-strip-types scripts/snapshot.mjs out', 'node snapshot.mjs out')
if (!snapshot.includes('node snapshot.mjs out')) throw new Error('snapshot.yml changed: update scripts/public-app.mjs')
writeFileSync(`${OUT}/.github/workflows/snapshot.yml`, snapshot)
writeFileSync(`${OUT}/.github/workflows/deploy.yml`, `name: Deploy
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: true
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: \${{ steps.deployment.outputs.page_url }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/upload-pages-artifact@v3
        with:
          path: site
      - id: deployment
        uses: actions/deploy-pages@v4
`)

// Nothing readable from the source may travel along.
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.name === '.git' ? [] : e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]))
const files = walk(OUT), bad = files.filter((f) => /\.(ts|tsx|map|py|toml)$/.test(f) || /package(-lock)?\.json$/.test(f))
if (bad.length) throw new Error(`Source files in the public copy: ${bad.join(', ')}`)
console.log(`${files.length} files written to ${OUT}/`)
