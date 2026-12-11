#!/usr/bin/env bash
# Builds the web app + website (same build as deploy-web.sh) and deploys it to the
# Cloudflare Worker "riyalog" (config in cloudflare/wrangler.jsonc).
# Usage: scripts/deploy-web-cloudflare.sh [--preview]
#   --preview  upload a new version with its own preview URL, without making it live
# Needs wrangler: set WRANGLER="node /path/to/wrangler.js" or have `wrangler` on PATH.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="$PWD/cloudflare/dist"
rm -rf "$OUT"
SKIP_DEPLOY=1 scripts/deploy-web.sh "$OUT"

# Vercel-only files; Cloudflare reads _headers instead.
rm -rf "$OUT/.vercel" "$OUT/vercel.json"
cp cloudflare/_headers "$OUT/_headers"

WRANGLER="${WRANGLER:-wrangler}"
cd cloudflare
if [ "${1:-}" = "--preview" ]; then
  $WRANGLER versions upload
else
  $WRANGLER deploy
fi
