#!/usr/bin/env bash
# Add one recorded day and drop days beyond the newest three.
# usage: scripts/refresh-archive.sh 2026-12-22
set -euo pipefail
cd "$(dirname "$0")/.."
day=${1:?give a UTC date, YYYY-MM-DD}
[[ $day =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]] || { echo "not a date: $day" >&2; exit 1; }
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
python3 -I scripts/extract_day.py "$day" "$tmp/day.jsonl"   # streams several GB, keeps only the local area
node --experimental-strip-types scripts/digest.ts "$tmp/day.jsonl" "$day" "public/archive/$day"
node --experimental-strip-types scripts/paths.ts "$day"
node - "$day" <<'JS'
const fs = require('fs'), f = 'src/data/days.json', day = process.argv[2]
const all = [...new Set([day, ...JSON.parse(fs.readFileSync(f))])].sort().reverse()
for (const d of all.slice(3)) fs.rmSync(`public/archive/${d}`, { recursive: true, force: true })
fs.writeFileSync(f, JSON.stringify(all.slice(0, 3)) + '\n')
JS
echo "published days: $(cat src/data/days.json)"
