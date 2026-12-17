#!/usr/bin/env bash
# Build the site and publish dist/ to the gh-pages branch (Pages source: "Deploy from a branch", gh-pages, /root).
# Use this instead of the Actions workflow when a workflow file can't be pushed.
# Refuses uncommitted or unpushed work and failing tests, so what's live is always a commit on GitHub.
# Each deploy is a new commit on gh-pages (no force-push), so an older build can be restored from its history.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -n "$(git status --porcelain)" ]; then
  echo "Refusing to deploy: commit or stash your changes (new files too) first." >&2; exit 1
fi
remote="$(git remote get-url origin)"
git fetch -q origin
if [ -z "$(git branch -r --contains HEAD)" ]; then
  echo "Refusing to deploy: push this commit to GitHub first." >&2; exit 1
fi
branch="$(git rev-parse --abbrev-ref HEAD)"
[ "$branch" = main ] || echo "Note: deploying from '$branch', not main." >&2
npm test
npm run build
rev="$(git rev-parse --short HEAD)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
git clone -q --depth 1 --branch gh-pages "$remote" "$tmp" 2>/dev/null || git init -q -b gh-pages "$tmp"
# keep the previous build's hashed files one more deploy: a browser still holding the old index.html (Pages lets it
# keep a copy for 10 minutes) asks for them, and without them the whole page fails to load
keep="$(mktemp -d)"
if [ -f "$tmp/sw.js" ]; then
  for f in $(grep -o 'assets/[^"]*' "$tmp/sw.js" | sort -u); do
    [ -f "$tmp/$f" ] && mkdir -p "$keep/$(dirname "$f")" && cp "$tmp/$f" "$keep/$f"
  done
fi
find "$tmp" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
cp -r "$keep/." "$tmp"
rm -rf "$keep"
cp -r dist/. "$tmp"
touch "$tmp/.nojekyll"   # serve files as-is, no Jekyll
cd "$tmp"
git add -A
if git diff --cached --quiet; then echo "Live site already matches $rev."; exit 0; fi
git -c user.name="yearbook deploy" -c user.email="deploy@localhost" commit -qm "Deploy site build from $branch@$rev"
git push -q "$remote" HEAD:gh-pages
echo "Pushed. Live in about a minute at https://msreeganeshnaik.github.io/2026-Yearbook-IITBBS/"
