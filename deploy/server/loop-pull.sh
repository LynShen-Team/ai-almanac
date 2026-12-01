#!/usr/bin/env bash
# Runs on the web server from a systemd timer. Fetches the `site-dist` branch of the public repository, unpacks it
# into releases/<commit>, switches the `current` symlink atomically and keeps the last 5 releases for rollback.
# Roll back by pointing `current` at an older release:  ln -sfn releases/<commit> current.new && mv -Tf current.new current
set -euo pipefail
BASE=${BASE:-/srv/loop-firmiana}
REPO=${REPO:-https://github.com/LynShen-Team/ai-almanac.git}
cd "$BASE"
sha=$(git ls-remote "$REPO" refs/heads/site-dist | cut -f1)
[ -n "$sha" ] || { echo "site-dist not found" >&2; exit 1; }
[ "$(readlink current 2>/dev/null || true)" = "releases/$sha" ] && exit 0
tmp="releases/.tmp-$sha"
rm -rf "$tmp"
git clone -q --depth 1 --branch site-dist "$REPO" "$tmp"
rm -rf "$tmp/.git"
test -s "$tmp/index.html" && test -s "$tmp/prices/v1/models.json" || { echo "incomplete build $sha" >&2; rm -rf "$tmp"; exit 1; }
rm -rf "releases/$sha"
mv "$tmp" "releases/$sha"
ln -sfn "releases/$sha" current.new
mv -Tf current.new current
ls -1dt releases/*/ 2>/dev/null | tail -n +6 | xargs -r rm -rf
echo "deployed $sha"
