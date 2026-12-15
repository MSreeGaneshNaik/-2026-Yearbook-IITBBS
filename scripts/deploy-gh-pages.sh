#!/usr/bin/env bash
# Build the site and publish dist/ to the gh-pages branch (Pages source: "Deploy from a branch", gh-pages, /root).
# Use this instead of the Actions workflow when a workflow file can't be pushed.
set -euo pipefail
cd "$(dirname "$0")/.."
npm run build
remote="$(git remote get-url origin)"
rev="$(git rev-parse --short HEAD)"
tmp="$(mktemp -d)"
cp -r dist/. "$tmp"
touch "$tmp/.nojekyll"   # serve files as-is, no Jekyll
cd "$tmp"
git init -q -b gh-pages
git add -A
git commit -qm "Deploy site build from main@$rev"
git push -f "$remote" gh-pages
echo "Pushed. Live in about a minute at https://msreeganeshnaik.github.io/-2026-Yearbook-IITBBS/"
