#!/usr/bin/env bash
# Builds the web app + website (same build as deploy-web.sh) and deploys it to the
# Cloudflare Worker "riyalog" (config in cloudflare/wrangler.jsonc).
# Usage: scripts/deploy-web-cloudflare.sh [--preview|--build-only|--staging]
#   --preview     upload a new version without making it live
#   --build-only  produce Cloudflare assets locally without uploading
# Google Analytics (production only): RiyaLog's GA4 property by default. Override with
# GA_MEASUREMENT_ID=G-XXXXXXX in the environment or EXPO_PUBLIC_GA_MEASUREMENT_ID in
# autocare-fe/.env; GA_MEASUREMENT_ID=off disables it. Staging never sends to it.
# Needs wrangler: set WRANGLER="node /path/to/wrangler.js" or have `wrangler` on PATH.
set -euo pipefail
ENV_FILE="$(dirname "$0")/../.env"
GA_ID="${GA_MEASUREMENT_ID:-}"
if [ -z "$GA_ID" ] && [ -f "$ENV_FILE" ]; then
  GA_ID="$(sed -n 's/^EXPO_PUBLIC_GA_MEASUREMENT_ID=["'"'"']\{0,1\}\([A-Za-z0-9-]*\).*/\1/p' "$ENV_FILE" | tail -n 1)"
fi
# The measurement ID is public (it ships in every page), so the default lives here.
GA_ID="${GA_ID:-G-Y7VH3QPYKF}"
[ "$GA_ID" = off ] && GA_ID=
# Microsoft Clarity recordings are off unless a project ID is given. The IDs are public, but
# staging must use its own project, so test visits never mix with real ones.
CLARITY_ID="${CLARITY_PROJECT_ID:-}"
[ "$CLARITY_ID" = off ] && CLARITY_ID=
STAGING_CLARITY_ID="${STAGING_CLARITY_PROJECT_ID:-}"
case "${1:-}" in
  --staging)
    export NEXT_PUBLIC_SITE_URL=https://stag.riyalog.com
    export EXPO_PUBLIC_LITE_SANDBOX=1
    export EXPO_PUBLIC_CAR_STUDIO=1
    export NEXT_PUBLIC_TERMS_PREVIEW=1
    export NEXT_PUBLIC_PLANS_PREVIEW=1
    export EXPO_PUBLIC_PLANS_PREVIEW=1
    export NEXT_PUBLIC_GA_MEASUREMENT_ID=
    export EXPO_PUBLIC_GA_MEASUREMENT_ID=
    if [ -n "$STAGING_CLARITY_ID" ] && { [ "$STAGING_CLARITY_ID" = "$CLARITY_ID" ] || [ "$STAGING_CLARITY_ID" = zywu5tfhms ]; }; then
      echo "Staging requires its own Clarity project." >&2
      exit 1
    fi
    export NEXT_PUBLIC_CLARITY_PROJECT_ID="$STAGING_CLARITY_ID"
    export EXPO_PUBLIC_CLARITY_PROJECT_ID=
    # The browser may only call its own origin: Cloudflare Access protects it, and the Worker passes
    # /api/* on. A variable that names any other API stops the build instead of being ignored.
    STAGING_API=https://stag.riyalog.com/api
    for name in STAGING_API_URL STAGING_CONTACT_API_URL EXPO_PUBLIC_API_URL NEXT_PUBLIC_CONTACT_API_URL; do
      if [ -n "${!name:-}" ] && [ "${!name}" != "$STAGING_API" ]; then
        echo "$name must be unset or $STAGING_API for a staging build." >&2
        exit 1
      fi
    done
    export EXPO_PUBLIC_API_URL="$STAGING_API" NEXT_PUBLIC_CONTACT_API_URL="$STAGING_API"
    ;;
  --preview|--build-only|"")
    export EXPO_PUBLIC_CAR_STUDIO=0
    # Pricing previews remain; the draft Terms link appears only on staging.
    export NEXT_PUBLIC_TERMS_PREVIEW=0
    export NEXT_PUBLIC_PLANS_PREVIEW=1
    export EXPO_PUBLIC_PLANS_PREVIEW=1
    export NEXT_PUBLIC_GA_MEASUREMENT_ID="$GA_ID"
    export EXPO_PUBLIC_GA_MEASUREMENT_ID="$GA_ID"
    export NEXT_PUBLIC_CLARITY_PROJECT_ID="$CLARITY_ID"
    export EXPO_PUBLIC_CLARITY_PROJECT_ID=
    if [ -n "$GA_ID" ]; then echo "Google Analytics: $GA_ID"; else echo "Google Analytics: off (no measurement ID)"; fi
    ;;
  *) echo "Unknown deploy option: $1" >&2; exit 1 ;;
esac
cd "$(dirname "$0")/.."
OUT="$PWD/cloudflare/dist"
rm -rf "$OUT"
SKIP_DEPLOY=1 scripts/deploy-web.sh "$OUT"
if [ "${1:-}" = "--staging" ] && ! grep -Fl -- "$EXPO_PUBLIC_API_URL" "$OUT"/_expo/static/js/web/*.js >/dev/null; then
  echo "Staging build does not contain its configured API URL." >&2
  exit 1
fi
# Checks the finished files too, whatever a .env file or a default in the code says.
if [ "${1:-}" = "--staging" ] && grep -rlE 'autocare-be\.vercel\.app|riyalog-staging-api\.vercel\.app|//(www\.)?riyalog\.com/api|BEGIN [A-Z ]*PRIVATE KEY|whsec_|postgres(ql)?://' "$OUT" >&2; then
  echo "The staging build files above contain a direct API address or a credential." >&2
  exit 1
fi

# Vercel-only files; Cloudflare reads _headers instead.
rm -rf "$OUT/.vercel" "$OUT/vercel.json"
cp cloudflare/_headers "$OUT/_headers"

if [ "${1:-}" = "--build-only" ]; then exit 0; fi

WRANGLER="${WRANGLER:-wrangler}"
cd cloudflare
if [ "${1:-}" = "--preview" ]; then
  $WRANGLER versions upload
elif [ "${1:-}" = "--staging" ]; then
  $WRANGLER deploy --config wrangler.staging.jsonc
else
  $WRANGLER deploy
fi
