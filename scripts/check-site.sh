#!/usr/bin/env bash
set -euo pipefail

HOST=${SITE_HOST:-westlake-drawer.betasdc.duckdns.org}
ADDR=${SITE_ADDR:-10.16.125.52}
RELEASE_ROOT=${RELEASE_ROOT:-/srv/westlake-drawer}
CURL=(curl -fsS --http1.1 --resolve "$HOST:443:$ADDR" --max-time 20)

fail() { echo "FAIL $*" >&2; exit 1; }

body=$("${CURL[@]}" "https://$HOST/")
grep -q 'Westlake Drawer' <<<"$body" || fail 'homepage title'
echo "OK homepage"

chem=$("${CURL[@]}" "https://$HOST/notes/chemistry/general-chemistry/")
grep -q 'repository-tab-pdf' <<<"$chem" || fail 'chemistry PDF tab'
if grep -q 'repository-tab-toc' <<<"$chem"; then
  fail 'chemistry unexpectedly has a TOC tab'
fi
echo "OK chemistry PDF-only tab"

code=$(curl -sS --http1.1 --resolve "$HOST:443:$ADDR" --max-time 20 \
  -o /dev/null -w '%{http_code}' "https://$HOST/__westlake_health_missing__")
[ "$code" = 404 ] || fail "404 route returned $code"
echo "OK 404 response"

pdf=$(find "$RELEASE_ROOT/current/pdf-previews" -maxdepth 1 -name '*.pdf' -print -quit 2>/dev/null || true)
[ -n "$pdf" ] || fail 'no cached PDF in current release'
pdf_tmp=$(mktemp)
trap 'rm -f "$pdf_tmp"' EXIT
"${CURL[@]}" "https://$HOST/pdf-previews/$(basename "$pdf")" -o "$pdf_tmp"
grep -aq '%PDF-' "$pdf_tmp" || fail 'PDF preview content'
echo "OK PDF preview"

echo "site health: ok"
