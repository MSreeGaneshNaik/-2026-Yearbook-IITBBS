#!/usr/bin/env bash
# Build the site and publish dist/ to the gh-pages branch (Pages source: "Deploy from a branch", gh-pages, /root).
# Use this instead of the Actions workflow when a workflow file can't be pushed.
# Refuses to ship uncommitted changes or a build whose tests fail, so what's live is always a commit on GitHub.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "Refusing to deploy: commit or stash your changes first." >&2; exit 1
fi
branch="$(git rev-parse --abbrev-ref HEAD)"
[ "$branch" = main ] || echo "Note: deploying from '$branch', not main." >&2
npm test
npm run build
remote="$(git remote get-url origin)"
rev="$(git rev-parse --short HEAD)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cp -r dist/. "$tmp"
touch "$tmp/.nojekyll"   # serve files as-is, no Jekyll
cd "$tmp"
git init -q -b gh-pages
git add -A
git -c user.name="yearbook deploy" -c user.email="deploy@localhost" commit -qm "Deploy site build from $branch@$rev"
git push -f "$remote" gh-pages
echo "Pushed. Live in about a minute at https://msreeganeshnaik.github.io/2026-Yearbook-IITBBS/"
