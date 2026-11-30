# Contributing

Corrections are the most useful contribution. If a price is wrong, missing or out of date, open a pull request
that edits one provider file under `data/providers/`, or open an issue with the official link.

## Rules for data

1. **Official sources only.** A value must come from the provider's own pricing page or documentation. Do not use
   resellers, aggregators, blog posts, news articles, search snippets or your own memory.
2. **Every model has a source.** `sources.pricing` is required. Use `sources.specs` when context window, output
   limit or capabilities come from a different official page.
3. **Leave it empty rather than guess.** If you cannot find a value on an official page, leave it out and list the
   field in `unverified`. The site shows those fields as "unverified".
4. **Original currency.** Write the price in the currency the provider publishes it in. Chinese providers that
   publish RMB prices are recorded in `CNY`; do not convert. Display conversion happens at build time and is stored
   in a separate field.
5. **Per 1M tokens.** All token prices are per 1,000,000 tokens. Convert "per 1K tokens" or "per 10K tokens" by
   multiplying, and say so in `note` if the page uses another unit.
6. **Update `verified`** to the date you checked the source (UTC, `YYYY-MM-DD`).

## Scope

Text-generation models that a provider sells through its own API: chat, completion, responses, reasoning and
coding models, including models that accept images. Not in scope (for now): embeddings, rerankers, image and
video generation, speech, realtime audio, moderation, fine-tuning and hosting prices, and third-party models a
provider resells.

Include models the provider's pricing page currently lists. Mark older ones that are still listed as `legacy`.
Remove a model once the provider no longer lists it.

## File format

One YAML file per provider: `data/providers/<provider-id>.yaml`. The schema is
[`schema/provider.schema.json`](schema/provider.schema.json); CI rejects files that do not match it.

```yaml
provider:
  id: example              # lowercase, a-z 0-9 and -
  name: Example AI         # English name
  name_zh: 示例             # Chinese name (optional)
  region: intl             # intl | cn  (where the provider is based)
  website: https://example.com
  domains: [example.com]   # official domains; every source URL must be on one of them
  pricing_pages:           # official pages the daily check watches for changes
    - url: https://example.com/pricing
      ignore:              # optional regexes for lines that change on every load
        - "^Last updated"

models:
  - id: example-large-2               # the id you send to the API
    name: Example Large 2
    aliases: [example-large-2-0315, example-large-latest]   # other ids that resolve to the same model
    status: active                     # active | preview | legacy | deprecated
    family: example-large              # optional model family
    context_window: 256000             # tokens
    max_output: 32000                  # tokens
    release_date: 2026-03-15           # first public availability, as the provider states it
    knowledge: 2025-12                 # training data cutoff (YYYY-MM or YYYY-MM-DD), as published
    modalities:                        # text | image | audio | video | pdf | file
      input: [text, image, pdf]
      output: [text]
    open_weights: false
    capabilities:                      # true | false | null (null = not stated)
      tools: true                      # function / tool calling
      vision: true                     # image input
      reasoning: true                  # thinking / reasoning mode
      prompt_caching: true             # discounted cached input
      structured_output: true          # optional: JSON schema / structured output mode
    prices:
      - currency: USD                  # USD | CNY | EUR
        input: 2                       # per 1M input tokens
        output: 8                      # per 1M output tokens
        cache_write: 2.5               # per 1M tokens written to cache (default / shortest lifetime)
        cache_write_ttl: 5m            # optional: lifetime that cache_write buys
        cache_write_long: 4            # per 1M tokens written to a longer-lived cache, if offered
        cache_write_long_ttl: 1h       # required with cache_write_long
        cache_read: 0.2                # per 1M cached input tokens (cache hit)
        when:
          input_tokens_lte: 200000     # this row applies to prompts up to 200K tokens
      - currency: USD
        input: 4
        output: 16
        cache_read: 0.4
        when:
          input_tokens_gt: 200000
      - tier: batch                    # standard (default) | batch | flex | priority | fast
        currency: USD
        input: 1
        output: 4
      - region: eu                     # free text region key, only when price depends on region
        currency: EUR
        input: 1.9
        output: 7.6
        note: Only for the EU endpoint.
    sources:
      pricing: https://example.com/pricing
      specs: https://example.com/docs/models
    verified: 2026-11-30
    unverified: [max_output]           # fields that could not be confirmed on an official page
    notes: Optional short note shown in the detail row.
```

### Platform files (reference prices)

Cloud platforms and API routers that resell other companies' models live in `data/platforms/<id>.yaml`, with
`provider.kind: cloud` or `router`. Same format, with two differences: every model has
`canonical: <maker>/<model-id>` pointing at the maker's entry in `data/providers/`, and `capabilities` may be left
out (the maker's entry is used). Use the platform's own model id as `id`. Prices come from that platform's own
pricing page or price API, in the currency it publishes. They are reference prices and are kept apart from the
makers' official prices (`v1/models.json`); the build writes them to `v1/offers.json`.

### Price rows

Each item in `prices` is one price row. A row without `tier`, `region` or `when` is the default row.

| field | meaning |
|---|---|
| `tier` | `standard` (default), `batch`, `flex`, `priority`, `fast` |
| `region` | only when the provider charges differently by region or data residency, e.g. `us`, `eu`, `cn-mainland`, `intl` |
| `currency` | `USD`, `CNY` or `EUR`, as published |
| `input`, `output` | per 1M tokens |
| `cache_write` | per 1M tokens written to the cache (default / shortest lifetime) |
| `cache_write_ttl` | optional lifetime of that cache, e.g. `5m`, `30m` |
| `cache_write_long` | per 1M tokens written to the longer-lived cache option, e.g. Anthropic's 1-hour cache |
| `cache_write_long_ttl` | lifetime of the longer option, e.g. `1h`, `12h` (required with `cache_write_long`) |
| `cache_read` | per 1M cached input tokens |
| `cache_storage_per_hour` | per 1M tokens stored per hour (Google-style explicit caching) |
| `when.input_tokens_gt` / `when.input_tokens_lte` | prompt-length band this row applies to |
| `when.output_tokens_gt` / `when.output_tokens_lte` | output-length band, for providers that price by output length |
| `when.mode` | `thinking` or `non-thinking`, when the two modes are priced differently |
| `when.time` | free text, e.g. `off-peak 00:30-08:30 UTC+8` |
| `from` / `until` | first / last day (UTC, inclusive) the row applies, for announced price changes and promotions |
| `note` | short free text |
| `source` | URL, only if this row comes from a different page than `sources.pricing` |

Put the provider's main published price first: the first `standard` row without `region` is the one the site
shows in the table. When a provider publishes the same model on a China site in CNY and an international site in
USD, the CNY row is the default row and the USD rows carry `region: intl` and their own `source`.

If a page announces a price change or a time-limited discount, record both rows and date them: the current row
gets `until: <last day>`, the new row gets `from: <first day>`. The daily build shows whichever applies that day, and
`models.json` lists announced future rows under `upcoming`.

A price that is not offered is left out. A price that should exist but could not be confirmed is left out **and**
listed in `unverified` (e.g. `cache_read`).

## Check your change

```sh
npm ci
npm run build      # validates every file against the schema and writes dist/
```

CI runs the same build on every pull request.
