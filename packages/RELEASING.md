# Releasing the data packages

`ai-almanac-data` on npm and PyPI. `.github/workflows/packages-release.yml` does the work; nobody needs to run
anything by hand once it is set up.

When it runs: after a push to `main` that touches `prices/data/`, `plans/data/` or `packages/`, every day at 01:40
UTC, and by hand. It builds the site, builds both packages with today's UTC date as the version, tests them, and
publishes only if the data hash differs from the one on npm and today's version is not out yet. So there is at most
one release a day; a change made after it goes out the next day.

The data hash covers models, prices and plans, not the exchange rates or the build time, so a day without data
changes publishes nothing.

## One-time setup (owner)

1. npm: publish the first version by hand, since npm only offers trusted publishing for packages that exist.
   `npm run build && node packages/build.mjs && cd packages/npm && npm publish --access public`
   Then on npmjs.com, package settings → Trusted publisher → GitHub Actions: `LynShen-Team/ai-almanac`,
   workflow `packages-release.yml`. Optionally turn off token publishing.
2. PyPI: on pypi.org, Account → Publishing → add a pending publisher for project `ai-almanac-data`:
   owner `LynShen-Team`, repository `ai-almanac`, workflow `packages-release.yml`, no environment.
3. GitHub: repository variable `PUBLISH_PACKAGES` = `true`.

Until step 3 the workflow builds, tests and does `npm publish --dry-run`.
