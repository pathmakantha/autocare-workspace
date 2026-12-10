#!/usr/bin/env bash
# Builds the web app and deploys it to the Vercel project "autocare-web" (production).
# Usage: scripts/deploy-web.sh [output-dir]
# The API URL comes from .env (EXPO_PUBLIC_API_URL), like every other Expo build.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="${1:-$(mktemp -d)/autocare-web}"

npx expo export -p web --output-dir "$OUT"
cp scripts/web-vercel.json "$OUT/vercel.json"

# Vercel never serves files under a path containing "node_modules", and Expo puts the
# fonts there. Move them, point the bundle at the new path, and rename the bundle so
# browsers holding the old (immutably cached) file fetch the fixed one.
if [ -d "$OUT/assets/node_modules" ]; then
  mv "$OUT/assets/node_modules" "$OUT/assets/vendor"
  for f in "$OUT"/_expo/static/js/web/*.js; do
    sed -i.bak 's#/assets/node_modules/#/assets/vendor/#g' "$f" && rm "$f.bak"
    new="$(dirname "$f")/AppEntry-$(shasum "$f" | cut -c1-32).js"
    mv "$f" "$new"
    sed -i.bak "s#$(basename "$f")#$(basename "$new")#" "$OUT/index.html" && rm "$OUT/index.html.bak"
  done
fi

# Link the output folder to the existing project, then deploy.
mkdir -p "$OUT/.vercel"
[ -f .vercel-web/project.json ] && cp .vercel-web/project.json "$OUT/.vercel/project.json"
(cd "$OUT" && vercel deploy --prod --yes)
