#!/usr/bin/env bash
# Deploy the Ohm8 Café site to banupriya.globalinfoedge.in
#
#   npm run deploy            (or: bash scripts/deploy.sh)
#
# 1. Checks you are on main, with everything committed and pushed to GitHub.
# 2. Over SSH: pulls origin/main, installs packages, builds the CSS, restarts pm2.
# 3. Checks the site answers on port 3051. If not, rolls back to the previous commit.
#
# Needs the "banupriya" entry in ~/.ssh/config (host 200.141.1.115, user globalinfoedge-banupriya).
# Override with:  DEPLOY_HOST=other-alias npm run deploy

set -euo pipefail

HOST="${DEPLOY_HOST:-banupriya}"
BRANCH="main"

cd "$(dirname "$0")/.."

say()  { printf '\n\033[1;33m==>\033[0m %s\n' "$*"; }
fail() { printf '\n\033[1;31mDeploy stopped:\033[0m %s\n' "$*" >&2; exit 1; }

# ---------- local checks ----------
say "Checking your local repo"
[ "$(git rev-parse --abbrev-ref HEAD)" = "$BRANCH" ] || fail "you are not on '$BRANCH'. Run: git checkout $BRANCH"
if [ -n "$(git status --porcelain)" ]; then
  git status --short
  fail "you have uncommitted changes (above). Commit and push them first."
fi
git fetch -q origin "$BRANCH" || fail "could not reach GitHub."
LOCAL=$(git rev-parse "$BRANCH")
REMOTE=$(git rev-parse "origin/$BRANCH")
[ "$LOCAL" = "$REMOTE" ] || fail "local '$BRANCH' and GitHub differ. Run: git push (or git pull) first."
echo "Deploying $(git log -1 --format='%h  %s' "$BRANCH")"

# ---------- remote deploy ----------
say "Deploying on $HOST"
ssh -o BatchMode=yes "$HOST" BRANCH="$BRANCH" 'bash -s' <<'REMOTE'
set -euo pipefail
export NVM_DIR="$HOME/.nvm"; source "$NVM_DIR/nvm.sh" >/dev/null
APP_DIR="$HOME/htdocs/banupriya.globalinfoedge.in"
PORT=3051
cd "$APP_DIR"

build_and_restart() {
  npm ci --no-audit --no-fund --loglevel=error         || { echo "npm ci failed" >&2; return 1; }
  npm run build --silent >/tmp/ohm8-build.log 2>&1     || { echo "CSS build failed:" >&2; tail -20 /tmp/ohm8-build.log >&2; return 1; }
  pm2 restart banupriya --update-env >/dev/null        || { echo "pm2 restart failed" >&2; return 1; }
}

healthy() {
  for i in 1 2 3 4 5 6 7 8 9 10; do
    sleep 1
    [ "$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/")" = "200" ] && return 0
  done
  return 1
}

PREV=$(git rev-parse HEAD)
git fetch -q origin "$BRANCH"
NEXT=$(git rev-parse "origin/$BRANCH")

if [ "$PREV" = "$NEXT" ]; then
  echo "Server already has $(git log -1 --format='%h  %s'). Restarting anyway."
fi

# Server copies are never edited by hand; anything changed (usually the rebuilt CSS) is reset.
CHANGED=$(git status --porcelain --untracked-files=no)
[ -n "$CHANGED" ] && { echo "Resetting files changed on the server:"; echo "$CHANGED"; }

git reset -q --hard "$NEXT"
echo "Server now at $(git log -1 --format='%h  %s')"

echo "Installing packages, building CSS, restarting..."
if build_and_restart && healthy; then
  echo "Health check OK (port $PORT answers 200)."
  pm2 save >/dev/null
else
  echo "Deploy FAILED. Rolling back to $(git log -1 --format='%h' "$PREV")..." >&2
  git reset -q --hard "$PREV"
  if build_and_restart && healthy; then echo "Rolled back; the previous version is live again." >&2
  else echo "Rollback also failed to answer. Check: pm2 logs banupriya" >&2; fi
  exit 1
fi
REMOTE

say "Done. Live at https://banupriya.globalinfoedge.in"
