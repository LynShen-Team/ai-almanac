# API

The open API at `/api/v1/` and its documentation at `/api/` ([中文](https://loop.firmiana.si/api/zh/)). Everything is
a static file built from the other sections' output by `scripts/build.mjs`, which runs last in the site build.

- `scripts/endpoints.mjs` is the one list of endpoints; it drives `v1/index.json`, `v1/openapi.json` and the docs.
- `schema/` holds the JSON Schemas of the API's own files; the build validates every file against its schema.
  Change log, news and event files reuse the schemas in `news/schema/`.
- Feeds (`v1/feeds/`) are Atom, RSS 2.0 and JSON Feed, in English and Chinese (`feeds/zh/`), per type and per
  provider.
- `v1/status/live.json` and `v1/news/live.json` are not built here: the web server writes them
  (`deploy/server/almanac-live.py`).

URLs and fields under `v1` never change incompatibly. CORS is open on every path that contains `/v1/`.
