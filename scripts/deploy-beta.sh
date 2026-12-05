#!/usr/bin/env bash
set -euo pipefail

ENGINE_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
WORK_DIR=${WORK_DIR:-$(dirname "$ENGINE_DIR")}
CONTENT_DIR=${CONTENT_DIR:-$WORK_DIR/content}
RELEASE_ROOT=${RELEASE_ROOT:-/srv/westlake-drawer}
STATE_DIR=$RELEASE_ROOT/state
LOCK_FILE=${LOCK_FILE:-/run/lock/westlake-drawer-build.lock}
SITE_HOST=${SITE_HOST:-westlake-drawer.betasdc.duckdns.org}
SITE_ADDR=${SITE_ADDR:-10.16.125.52}
export PATH=${PATH:-/usr/local/bin:/usr/bin:/bin}
export HOME=${HOME:-/home/jet}
export NOTES_CONTENT_DIR=$CONTENT_DIR
export SITE_HOST SITE_ADDR

ARGS=("$@")
UPDATE_ENGINE=0
REFRESH=0
FORCE=0
CHECK_ONLY=0
for arg in "$@"; do
  case "$arg" in
    --update-engine) UPDATE_ENGINE=1 ;;
    --refresh) REFRESH=1 ;;
    --force) FORCE=1 ;;
    --check-only) CHECK_ONLY=1 ;;
    --help|-h)
      sed -n '1,30p' "$0"
      exit 0
      ;;
    *) echo "Unknown option: $arg" >&2; exit 2 ;;
  esac
done

log() { printf '[%s] %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*"; }
fail() { log "ERROR: $*" >&2; exit 1; }

mkdir -p "$STATE_DIR" "$RELEASE_ROOT/releases" "$RELEASE_ROOT/meta"
exec 9>"$LOCK_FILE"
flock -n 9 || fail "another build is already running"

TOKEN_FILE=${TOKEN_FILE:-$HOME/.config/westlake-drawer/github-token}
if [ -n "${CREDENTIALS_DIRECTORY:-}" ] && [ -f "$CREDENTIALS_DIRECTORY/github-token" ]; then
  GITHUB_TOKEN=$(cat "$CREDENTIALS_DIRECTORY/github-token")
elif [ -z "${GITHUB_TOKEN:-}" ] && [ -s "$TOKEN_FILE" ]; then
  GITHUB_TOKEN=$(cat "$TOKEN_FILE")
fi
if [ -n "${GITHUB_TOKEN:-}" ]; then export GITHUB_TOKEN; fi
if [ -z "${GITHUB_TOKEN:-}" ]; then
  log "warning: GITHUB_TOKEN is not set; GitHub API calls may be rate-limited"
fi

cleanup_generated() {
  git -C "$ENGINE_DIR" restore --source=HEAD -- src/data static/search-index.json mcp/data >/dev/null 2>&1 || true
}
trap cleanup_generated EXIT

require_clean() {
  local dir=$1
  [ -z "$(git -C "$dir" status --porcelain)" ] || fail "$dir has local changes; clean it first"
}

update_repo() {
  local dir=$1 name=$2
  git -C "$dir" fetch --quiet origin main || fail "cannot fetch $name"
  git -C "$dir" merge --ff-only origin/main >/dev/null || fail "$name cannot fast-forward"
}

ensure_deps() {
  local lock_hash marker=.cache/npm-ci.sha
  if command -v sha256sum >/dev/null 2>&1; then
    lock_hash=$(sha256sum package-lock.json | awk '{print $1}')
  else
    lock_hash=$(shasum -a 256 package-lock.json | awk '{print $1}')
  fi
  mkdir -p .cache
  if [ ! -d node_modules ] || [ "$(cat "$marker" 2>/dev/null || true)" != "$lock_hash" ]; then
    log "installing npm dependencies"
    npm ci --no-audit --no-fund || fail "npm ci failed"
    printf '%s\n' "$lock_hash" > "$marker"
  fi
}

write_state() {
  local json=$1
  printf '%s\n' "$json" > "$STATE_DIR/last-build.json"
}

engine_sha=$(git -C "$ENGINE_DIR" rev-parse HEAD)
cleanup_generated
require_clean "$ENGINE_DIR"
require_clean "$CONTENT_DIR"

log "fetching content"
update_repo "$CONTENT_DIR" notes-index
content_sha=$(git -C "$CONTENT_DIR" rev-parse HEAD)

if [ "$UPDATE_ENGINE" = 1 ] && [ "${WD_ENGINE_UPDATED:-}" != 1 ]; then
  log "updating engine"
  previous_engine_sha=$engine_sha
  update_repo "$ENGINE_DIR" engine
  engine_sha=$(git -C "$ENGINE_DIR" rev-parse HEAD)
  if [ "$previous_engine_sha" != "$engine_sha" ]; then
    log "engine updated; re-executing the updated deploy script"
    cleanup_generated
    exec 9>&-
    export WD_ENGINE_UPDATED=1
    exec "$ENGINE_DIR/scripts/deploy-beta.sh" "${ARGS[@]}"
  fi
elif [ "$UPDATE_ENGINE" != 1 ]; then
  git -C "$ENGINE_DIR" fetch --quiet origin main || true
  if [ "$engine_sha" != "$(git -C "$ENGINE_DIR" rev-parse origin/main 2>/dev/null || echo "$engine_sha")" ]; then
    log "warning: engine is behind origin/main; use --update-engine to update it"
  fi
fi

if [ "$CHECK_ONLY" = 1 ]; then
  log "check-only mode"
  ensure_deps
  npm test || { write_state "{\"result\":\"failed\",\"stage\":\"test\"}"; exit 1; }
  node scripts/check-pdfs.mjs --report="$STATE_DIR/pdf-report.json" || true
  "$ENGINE_DIR/scripts/check-site.sh" || { write_state "{\"result\":\"failed\",\"stage\":\"health\"}"; exit 1; }
  write_state "$(jq -n --arg engine "$engine_sha" --arg content "$content_sha" --arg checkedAt "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
    '{result:"ok", stage:"check-only", engine:$engine, content:$content, checkedAt:$checkedAt}')"
  exit 0
fi

log "planning source changes"
source_output=$(REFRESH_REPOSITORIES=$([ "$REFRESH" = 1 ] && echo true || echo false) \
  FORCE_BUILD=$([ "$FORCE" = 1 ] && echo true || echo false) \
  node scripts/plan-pages.mjs source)
source_changed=0
if grep -q 'work required' <<<"$source_output"; then source_changed=1; fi
if [ "$source_changed" = 0 ] && [ "$FORCE" = 0 ] && [ "$REFRESH" = 0 ]; then
  log "no source changes; nothing to do"
  write_state "$(jq -n --arg engine "$engine_sha" --arg content "$content_sha" \
    '{result:"unchanged", stage:"source", engine:$engine, content:$content}')"
  exit 0
fi

ensure_deps
log "running tests"
npm test || { write_state "{\"result\":\"failed\",\"stage\":\"test\"}"; exit 1; }

log "refreshing repository snapshots"
if [ "$REFRESH" = 1 ]; then
  npm run sync:repositories -- --force || fail "repository sync failed"
else
  npm run sync:repositories || fail "repository sync failed"
fi

log "planning effective site changes"
build_output=$(FORCE_BUILD=$([ "$FORCE" = 1 ] && echo true || echo false) \
  node scripts/plan-pages.mjs build)
build_changed=0
if grep -q 'work required' <<<"$build_output"; then build_changed=1; fi
if [ "$build_changed" = 0 ] && [ "$FORCE" = 0 ]; then
  log "effective site inputs unchanged; nothing to deploy"
  write_state "$(jq -n --arg engine "$engine_sha" --arg content "$content_sha" \
    '{result:"unchanged", stage:"build", engine:$engine, content:$content}')"
  exit 0
fi

log "building site"
npm run build || { write_state "{\"result\":\"failed\",\"stage\":\"build\"}"; exit 1; }

ts=$(date -u +%Y%m%dT%H%M%SZ)
release="$RELEASE_ROOT/releases/$ts"
meta="$RELEASE_ROOT/meta/$ts.json"
log "creating release $ts"
mkdir -p "$release"
rsync -a --delete build/ "$release"/
chmod -R u+rwX,go+rX,go-w "$release"

node scripts/check-pdfs.mjs --report="$STATE_DIR/pdf-report.json" || true
jq -n --arg release "$ts" --arg engine "$engine_sha" --arg content "$content_sha" \
  --arg builtAt "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
  '{release:$release, engine:$engine, content:$content, builtAt:$builtAt, builder:"beta"}' > "$meta"

previous=$(readlink -f "$RELEASE_ROOT/current" 2>/dev/null || true)
ln -sfn "$release" "$RELEASE_ROOT/current"
log "switched current to $ts"

if ! "$ENGINE_DIR/scripts/check-site.sh"; then
  log "health check failed; rolling back"
  if [ -n "$previous" ]; then ln -sfn "$previous" "$RELEASE_ROOT/current"; fi
  write_state "$(jq -n --arg engine "$engine_sha" --arg content "$content_sha" --arg release "$ts" \
    '{result:"failed", stage:"health", release:$release, engine:$engine, content:$content}')"
  exit 1
fi

mkdir -p .cache/pages
cp .cache/pages/candidate.json .cache/pages/published.json 2>/dev/null || true
write_state "$(jq -n --arg engine "$engine_sha" --arg content "$content_sha" --arg release "$ts" \
  '{result:"ok", stage:"deployed", release:$release, engine:$engine, content:$content}')"

find "$RELEASE_ROOT/releases" -mindepth 1 -maxdepth 1 -type d | sort -r | tail -n +4 | xargs -r rm -rf
log "deployed $ts"
