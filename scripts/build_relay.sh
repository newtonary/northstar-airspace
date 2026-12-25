#!/usr/bin/env bash
# Bundle the relay into worker/relay.js, the single file that is pasted into Cloudflare's editor.
set -euo pipefail
cd "$(dirname "$0")/.."
npx esbuild worker/index.ts --bundle --format=esm --target=es2022 --outfile=worker/relay.js --log-level=warning
node -e "
const f='worker/relay.js',fs=require('fs');let s=fs.readFileSync(f,'utf8')
// Cloudflare accepts only handlers as named exports, so keep just the default one.
s=s.replace(/export \{[\s\S]*?(\w+) as default[\s\S]*?\};?\s*$/,'export default \$1;\n');fs.writeFileSync(f,s)"
wc -c worker/relay.js
