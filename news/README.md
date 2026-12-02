# Latest

The Latest page (`/news/`) and the data behind it: the change log, new-model signals, official release notes,
notable discussions and livestreams. [中文](README.zh-CN.md)

## Files

| File | What |
|---|---|
| `data/state.json` | What prices, offers and plans looked like at the last recorded build. One line per model or plan. |
| `data/changes.json` | The recorded change log: models added and removed, price changes, announced prices, plan changes. |
| `data/sources.json` | Sources read for new models and posts, how each is classed (official, aggregator, forum) and how often. |
| `data/signals.json` | New models and posts found in those sources (written by `deploy/server/almanac-live.py`). |
| `data/detector-state.json` | Ids already seen per source, so only new ones count. |
| `data/releases.yaml` | Official release dates of models not in the price data yet, and announcement links. Maker sources only. |
| `data/events.yaml` | Livestreams and keynotes copied by hand from official event pages, with the date checked. |

Published at `/news/v1/`: `news.json`, `changes.json`, `events.json`, `events.ics`, `sources.json` and their schemas.
The API re-exports them under `/api/v1/`.

## How the change log is made

Every scheduled build runs with `--record`: it compares the freshly built prices, offers and plans with
`data/state.json`, writes one item per difference into `data/changes.json`, and saves the new state. The workflow
commits both files. A build without `--record` still publishes the differences, dated at build time, but does not
remember them. Major and critical API incidents are not stored here; they are derived from the status data on every
build. The log was seeded from the git history after this repository was created (`scripts/backfill.mjs`).

## New models: by release date

Every maker model in the price data with a `release_date` in the last 90 days is a new-model item on that date, with
its official price; `data/releases.yaml` adds models that are not in the price data yet and the makers' announcement
links. A release date has no clock time, so the item shows only the day. The New models filter shows 90 days; the rest
of the page 30.

## New models spotted early: confirmed and unconfirmed


A model name that appears for the first time on an official source (the maker's docs, release notes, SDK release
feed or news feed) is `confirmed`. One that appears only on aggregators (OpenRouter, models.dev, the makers' Hugging
Face organisations) or forums (Hacker News, V2EX, Juejin, DEV Community) is `unconfirmed` until an official source lists it. The same model from
several sources is one item with all its sources. Names are compared after removing case, punctuation, date and
quantisation suffixes. A source's first read only records what it lists, except models the source itself dates within
the last seven days. Only names, times and links are kept; never article text. Prices never change from here.

## Update frequency

See the table in the [root README](../README.md#how-often-it-updates). `news-signals.yml` reads the sources every
15 minutes and commits `data/signals.json` when it changed; the web server reads them every 10 minutes for
`/api/v1/news/live.json`.
