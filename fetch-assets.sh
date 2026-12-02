#!/usr/bin/env bash
# Fetches the ASA site's static files from the live Worker and writes them into
#   original-assets/  — verbatim, exactly as the site serves them
#   pages/            — the same files with the hostname rewritten for Pages
#
# Cloudflare offers no API to read back a Worker's uploaded assets, so the live
# site is the only source. Run this from the repository root.

set -euo pipefail

BASE="${BASE:-https://asa.mcfinderpro.workers.dev}"
NEW_HOST="${NEW_HOST:-aurevia-4e4.pages.dev}"

PAGES="about contact cookies ecosystem faq for-founders how-we-build privacy support terms venture-models what-we-build"
STATIC="styles.css app.js favicon.svg og.png sitemap.xml robots.txt"

mkdir -p original-assets pages

echo "Fetching from $BASE"

curl -fsSL "$BASE/" -o original-assets/index.html
echo "  original-assets/index.html  $(wc -c < original-assets/index.html) bytes"

for p in $PAGES; do
  curl -fsSL "$BASE/$p" -o "original-assets/$p.html"
  echo "  original-assets/$p.html  $(wc -c < "original-assets/$p.html") bytes"
done

for f in $STATIC; do
  curl -fsSL "$BASE/$f" -o "original-assets/$f"
  echo "  original-assets/$f  $(wc -c < "original-assets/$f") bytes"
done

echo "Building pages/ (hostname -> $NEW_HOST)"
cp original-assets/* pages/
for f in pages/*.html pages/*.xml pages/*.txt pages/*.js; do
  [ -f "$f" ] || continue
  sed -i "s|asa\.mcfinderpro\.workers\.dev|$NEW_HOST|g" "$f"
done

echo "Done: $(ls original-assets | wc -l) files in original-assets/, $(ls pages | wc -l) in pages/ (pages/ also holds _worker.js)"
