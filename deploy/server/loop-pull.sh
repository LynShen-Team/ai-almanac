#!/usr/bin/env bash
# Runs on the web server from a systemd timer. Downloads the `site-dist` branch of the public repository (curl + tar,
# no git or credentials needed), unpacks it into releases/<commit>, switches the `current` symlink atomically and keeps
# the last 5 releases for rollback.
# Roll back by pointing `current` at an older release:  ln -sfn releases/<commit> current.new && mv -Tf current.new current
set -euo pipefail
BASE=${BASE:-/srv/loop-firmiana}
REPO=${REPO:-LynShen-Team/ai-almanac}
cd "$BASE"
sha=$(curl -fsS --max-time 30 -H 'Accept: application/vnd.github.sha' "https://api.github.com/repos/$REPO/commits/site-dist")
[[ "$sha" =~ ^[0-9a-f]{40}$ ]] || { echo "could not read site-dist commit" >&2; exit 1; }
[ "$(readlink current 2>/dev/null || true)" = "releases/$sha" ] && exit 0
tmp="releases/.tmp-$sha"
rm -rf "$tmp" && mkdir -p "$tmp"
curl -fsSL --max-time 300 "https://codeload.github.com/$REPO/tar.gz/$sha" | tar -xz -C "$tmp" --strip-components=1
test -s "$tmp/index.html" && test -s "$tmp/prices/v1/models.json" || { echo "incomplete build $sha" >&2; rm -rf "$tmp"; exit 1; }
rm -rf "releases/$sha"
mv "$tmp" "releases/$sha"
ln -sfn "releases/$sha" current.new
mv -Tf current.new current
ls -1dt releases/*/ 2>/dev/null | tail -n +6 | xargs -r rm -rf
echo "deployed $sha"
