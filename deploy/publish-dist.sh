#!/usr/bin/env bash
# Publish the built site (dist/) to the `site-dist` branch as a single commit. The web server pulls that branch
# (deploy/server/loop-pull.sh), so no deploy key or server credential is stored anywhere in this repository.
set -euo pipefail
src=${1:-dist}
test -s "$src/index.html" && test -s "$src/prices/v1/models.json"
tmp=$(mktemp -d)
cp -R "$src"/. "$tmp"/
cd "$tmp"
git init -q -b site-dist
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git add -A
git commit -q -m "site build ${GITHUB_SHA:-local} $(date -u +%Y-%m-%dT%H:%MZ)"
git push -q -f "https://x-access-token:${GITHUB_TOKEN}@github.com/${GITHUB_REPOSITORY}.git" HEAD:refs/heads/site-dist
echo "published $(git rev-parse --short HEAD) to site-dist"
