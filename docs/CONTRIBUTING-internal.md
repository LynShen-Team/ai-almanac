# Working on Loop in parallel

This is for the people and agents adding sections and features at the same time. Read it before you start. One
person merges (the "merger"); everyone else opens pull requests.

## Ground rules

- The site is neutral. No company branding, links, prices or endpoints of ours anywhere. The only credit is the
  existing footer line and the last line of the README.
- Official or explicitly permitted sources only. Every record carries its source URL and the date it was checked.
  Never fill a gap with a guess; leave it empty and list it as unverified.
- Never copy article text. Titles, facts, short source-provided descriptions and links only.
- Prices are never changed automatically from a scraped page. A change opens an issue; a person checks the official
  page; the data is edited in a commit. Status, new-model signals and API-sourced platform prices may update
  automatically.
- Keep `npm ci && npm run build` the only build command. Do not run test suites on the Mac; CI runs them. Local
  builds and screenshot scripts are fine. Wrap any headless browser run in the shared lock:
  `until mkdir ~/lynshen-wt/heavy.lock 2>/dev/null; do sleep 20; done; trap 'rm -rf ~/lynshen-wt/heavy.lock' EXIT`.

## Git

- Work in your own worktree: `git -C ~/Code/ai-almanac worktree add ~/lynshen-wt/almanac-<you> -b <you>-<topic> origin/main`.
- Author must be the noreply identity. In your worktree run once:
  `git config user.name HiCrislynn && git config user.email 202039592+HiCrislynn@users.noreply.github.com`.
  Check with `git log --format='%ae %ce'` before pushing.
- Rebase on `origin/main` before opening the PR and again if the merger asks. Keep PRs focused; several small PRs
  merge faster than one large one.
- Open the PR with `gh pr create -R LynShen-Team/loop`. Never merge it yourself and never use `gh pr merge` or the
  web button (they write a personal e-mail into history). The merger merges locally and pushes.
- Put screenshots for review in `~/lynshen-wt/notes/oss-pricing/shots/<you>/`: 1440x900 light and dark, 390x844
  light, Chinese page; a short MP4 if the work has motion.

## Layout

```
<section>/                    one folder per section (prices, plans, status, …)
  data/                       source data you edit (YAML), one file per provider/vendor/source
  schema/                     JSON Schemas (2020-12)
  scripts/build.mjs           writes <section>/dist/ (pages + v1/ data files)
  scripts/validate.mjs        validates data/ against schema/; exit 1 on any error
  scripts/fetch*.mjs          optional: readers for official sources
  site/                       page code (static HTML templates, or React + Vite like prices/site)
  README.md, README.zh-CN.md  fields, sources, update frequency
scripts/                      site-wide: build.mjs gathers every section into dist/, home.mjs has the nav and theme
deploy/server/                scripts and systemd units that run on the web server
.github/workflows/            CI, Pages redirect copy, scheduled jobs
```

To add a section, create the folder with the files above and add one entry to `SECTIONS` in `scripts/home.mjs`
(id, zh/en name and one-line description, the data files to list on the home page). The build then validates it,
builds it, injects the shared theme and the one navigation bar, and adds it to the home page, sitemap and llms.txt.
Put your entry at the end of the list; the merger decides the final order. If your work extends an existing section
(for example new price types in `prices/`), add new files and new optional fields; do not rename or remove fields.

## Data and URLs

- Public files live at `https://loop.firmiana.si/<section>/v1/<name>.json` (and `.csv` where tables make sense). Once
  published, a `v1` URL and its fields never change incompatibly; a breaking change goes to `v2` with `v1` kept.
- Every JSON file has a schema at `/<section>/v1/<name>.schema.json` with
  `$id: https://loop.firmiana.si/<section>/v1/<name>.schema.json`, `additionalProperties: false` on objects, and the
  build validates the output against it.
- Top-level fields of every dataset: `schema`, `version`, `generated_at` (UTC ISO), `license: "CC-BY-4.0"`, then the
  records. Records use stable ids (`provider/model-id` for models), `source` (URL), `verified` or `checked_at` (date),
  and `unverified` (list of fields not confirmed).
- Money: keep the published currency and amount; conversions go in a separate `converted` object with rate and date.
  Units in field names or a top-level `unit` field.
- Times: UTC ISO 8601 in data; pages show Beijing time and the reader's local time where it matters.
- The open API (`/api/v1/…`, documented at `/api/`) re-exports section data. List the endpoints you want there in
  your PR description; the merger wires them into the API index and docs.

## Pages

- Two languages: `/<section>/` (English) and `/<section>/zh/` (Chinese), pre-rendered HTML so the content is readable
  without JavaScript. Page titles: `页面名 · Loop` and `Page · Loop`.
- Do not add your own top bar, logo, footer credit or theme switch; the build injects them. Use the shared CSS tokens
  from `scripts/home.mjs` (`--aa-bg`, `--aa-card`, `--aa-ink`, `--aa-ink-2`, `--aa-ink-3`, `--aa-rule`, `--aa-hover`,
  `--aa-s-a`/`--aa-s-b` for the two data colours, `--aa-ok`/`--aa-st1..3`/`--aa-nodata` for status, `--aa-disp` for the Latin display serif (the wordmark, big numbers), `--aa-acc`/`--aa-acc-rgb` for the one accent, `--aa-ink-rgb` for ink at any opacity (canvas drawing), `--aa-serif` for
  headings, `--aa-sans`, `--aa-mono` for code, `--aa-ease`, `--aa-maxw`, `--aa-gutter`). Both themes come from these
  tokens; never hard-code a colour that only works in one theme.
- Style: paper and ink, strong hierarchy, little text, no emoji, no glow or sci-fi decoration, no large blue or
  violet areas. Keep pages short: side-by-side cards, collapsible sections, tables with a fixed height and a sticky
  header. Look at `prices/` and `status/` pages before you design yours.
- Motion: GSAP is available (`gsap` in package.json). Calm and clearly visible; transforms and opacity only;
  everything rests under `prefers-reduced-motion`. No scroll-jacking or parallax.
- No web fonts from Google (blocked in mainland China). Fonts go in `scripts/assets/` with their licence.
- Must work at 390 px wide; only tables and charts may scroll sideways, inside their own container.
- Third-party embeds (video players) load only after a click, from the platform's official embed URL.

## Scheduled jobs

Pick the cadence by source, and write it into your section README's update table.

- Every 5 minutes or slower: a GitHub Actions workflow named `<section>-<job>.yml`, with its own concurrency group.
  Commit only when the content changed, as `github-actions[bot] <41898282+github-actions[bot]@users.noreply.github.com>`.
  A source that cannot be read opens or updates one issue labelled `<section>-fetch-failure`, closed automatically
  when it reads again. The org does not let Actions open pull requests; use an issue (plus a branch) instead.
- Faster than every 5 minutes: on the web server, as a systemd timer.
  - Put the script and units in `deploy/server/<name>.{py|sh,service,timer}`. The server has Python 3 (standard
    library only), bash, curl and jq. There is no Node.js on the server.
  - Run as user `loopdeploy`, with `Nice=10`, `CPUQuota=10%`, `MemoryMax=128M`, `IOSchedulingClass=idle`. The same
    machine runs a production service; your job must never compete with it.
  - Write only under `/srv/loop-firmiana/live/<section>/…`. The merger adds the web route that serves it (for
    example `https://loop.firmiana.si/api/v1/status/live.json`). Pages read live files client-side and fall back to
    the build-time data.
  - No GitHub credentials on the server. Secrets that a job genuinely needs (webhook signing keys, bot tokens) go in
    `/etc/loop-firmiana/<name>.env` (root:loopdeploy, 0640), never in the repository; the owner adds them.
  - Tell the merger in the PR what to install; the merger deploys server changes.
- Politeness for every reader: respect robots.txt and published rate limits; send a clear User-Agent
  (`Loop/1.0 (+https://loop.firmiana.si/)`); use conditional requests (ETag / If-Modified-Since) and store the
  validators; limit to one request at a time per host; back off exponentially on errors; never work around
  anti-bot measures.

## Before you open the PR

1. `npm ci && npm run build` passes; `npm run validate` passes.
2. `git log --format='%ae %ce' origin/main..` shows only the noreply addresses.
3. `git grep -n -i lynshen -- ':!README*' ':!docs/*'` shows nothing new.
4. Screenshots and, if relevant, an MP4 are in `~/lynshen-wt/notes/oss-pricing/shots/<you>/`.
5. The PR description lists: what changed, new URLs and endpoints, new sources with why they are official or
   permitted, schedules, anything to install on the server, and README lines for "Where the numbers come from".
