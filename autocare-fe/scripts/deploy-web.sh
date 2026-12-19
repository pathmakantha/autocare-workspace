#!/usr/bin/env bash
# Builds the web app and the public website, and deploys both to the Vercel project
# "riyalog" (https://riyalog.vercel.app).
#   /            the website in English (/en, /si, /ta for each language)
#   everything else the app (app.html, a single-page app)
# Usage: scripts/deploy-web.sh [--preview] [output-dir]
# The API URL comes from .env (EXPO_PUBLIC_API_URL), like every other Expo build.
set -euo pipefail
cd "$(dirname "$0")/.."
PROD="--prod"
if [ "${1:-}" = "--preview" ]; then PROD=""; shift; fi
OUT="${1:-$(mktemp -d)/autocare-web}"
LANDING="$(cd ../autocare-landing && pwd)"

node node_modules/expo/bin/cli export -p web --clear --output-dir "$OUT"
cp scripts/web-vercel.json "$OUT/vercel.json"

# Vercel never serves files under a path containing "node_modules", and Expo puts the
# fonts there. Move them, point the bundle at the new path, and rename the bundle so
# browsers holding the old (immutably cached) file fetch the fixed one.
if [ -d "$OUT/assets/node_modules" ]; then
  mv "$OUT/assets/node_modules" "$OUT/assets/vendor"
  for f in "$OUT"/_expo/static/js/web/*.js; do
    # Leave unchanged split bundles at the names embedded in Metro's loader.
    grep -Fq '/assets/node_modules/' "$f" || continue
    if [[ "$(basename "$f")" != AppEntry-* ]]; then
      echo "Unexpected font paths in split web bundle: $(basename "$f")" >&2
      exit 1
    fi
    sed -i.bak 's#/assets/node_modules/#/assets/vendor/#g' "$f" && rm "$f.bak"
    new="$(dirname "$f")/AppEntry-$(shasum "$f" | cut -c1-32).js"
    mv "$f" "$new"
    sed -i.bak "s#$(basename "$f")#$(basename "$new")#" "$OUT/index.html" && rm "$OUT/index.html.bak"
  done
fi

# The app's page moves aside (vercel.json sends every app address to /app, which cleanUrls serves from app.html) so the website
# can take the root.
# The shared Expo shell serves auth and account screens. Keep those URLs out of search.
sed 's#</head>#<link rel="manifest" href="/riyalog.webmanifest"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><meta name="apple-mobile-web-app-title" content="RiyaLog"><meta name="robots" content="noindex, follow"></head>#' "$OUT/index.html" > "$OUT/app.html"
rm "$OUT/index.html"

# Serve marketing and app routes together on the RiyaLog domain.
(cd "$LANDING" && rm -rf out && NEXT_PUBLIC_APP_URL= node node_modules/next/dist/bin/next build)
rsync -a --exclude '404.html' --exclude '_not-found*' "$LANDING/out/" "$OUT/"
cp "$OUT/en.html" "$OUT/index.html"

# Link the output folder to the existing project, then deploy.
mkdir -p "$OUT/.vercel"
[ -f .vercel-web/project.json ] && cp .vercel-web/project.json "$OUT/.vercel/project.json"
[ "${SKIP_DEPLOY:-}" = 1 ] || (cd "$OUT" && vercel deploy $PROD --yes)
