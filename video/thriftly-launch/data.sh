#!/usr/bin/env bash
# Fetches what the film draws from: the live site's map and San Diego stores, and the US outline. Nothing here is committed.
#   bash data.sh        (from this folder, inside the repo)
set -euo pipefail
cd "$(dirname "$0")"; repo=$(cd ../.. && pwd); site=https://www.thriftly.xyz; here='lat=32.74373&lon=-117.12853'
mkdir -p data/atlas assets
curl -fsS "$site/" -o data/home.html
curl -fsS "$site/api/stores?$here&radius=15" -o data/sd.json
curl -fsS "$site/api/stores?$here&radius=60" -o data/sd60.json
# The country of dots is the largest inline SVG on the home page.
node -e 'const fs=require("fs"),a=fs.readFileSync("data/home.html","utf8").match(/<svg[\s\S]*?<\/svg>/g).sort((a,b)=>b.length-a.length);fs.writeFileSync("data/map.svg",a[0])'
(cd data/atlas && npm pack us-atlas@3.0.1 --silent && tar xzf us-atlas-3.0.1.tgz)
for f in build-data filters cities outline; do node --experimental-strip-types $f.mjs "$repo"; done
