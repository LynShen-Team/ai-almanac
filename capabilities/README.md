# Capabilities

What each LLM API supports, how the provider treats API data, and its published rate limits. Every value comes from
the provider's own documentation, terms or privacy pages and carries the URL where it is stated.

**Site:** https://loop.firmiana.si/capabilities/ · **中文:** https://loop.firmiana.si/capabilities/zh/

| file | stable URL |
|---|---|
| JSON, every value with its source | `https://loop.firmiana.si/capabilities/v1/capabilities.json` |
| CSV, one row per model (value and source columns) | `https://loop.firmiana.si/capabilities/v1/models.csv` |
| CSV, one row per rate-limit tier and model | `https://loop.firmiana.si/capabilities/v1/rate-limits.csv` |
| JSON Schema | `https://loop.firmiana.si/capabilities/v1/capabilities.schema.json` (per provider: `provider.schema.json`) |

```sh
# Models with tool calling and vision, from official docs
curl -s https://loop.firmiana.si/capabilities/v1/capabilities.json \
  | jq -r '.providers[] | .name as $p | .models[] | select(.tools.v and .vision.v) | "\($p)\t\(.id)"'
```

## Fields

Per provider (`api`): `openai_compatible`, `anthropic_compatible`, `batch_api`, `streaming`, `prompt_caching`
(`auto` / `explicit` / `both` / `none`), `structured_output` (`json_schema` / `json_mode` / `none`).

Data policy (`data_policy`, API traffic defaults): `trains_on_api_data`, `retention_days` (a number, or the
provider's wording when it gives no number), `zdr` (`yes` / `on_request` / `no`).

Per model: `context_window`, `max_output_tokens`, `knowledge_cutoff`, `tools`, `structured_output`, `vision`,
`audio_in`, `audio_out`, `prompt_caching`, `batch`, `streaming`, `reasoning`.

Rate limits (`rate_limits.tiers[].limits[]`): `rpm`, `rps`, `rpd`, `tpm`, `itpm`, `otpm`, `tpd`, as published.

Every value is `{ "v": …, "src": "<official URL>", "note": "…" }`. A field the official pages do not state, or that
could not be read, is left out and named in `unverified`. Nothing is guessed.

## Updating

The data is in [`data/<provider>.yaml`](data), checked by hand (date in `checked_at`). There is no scraper: these
facts are spread over prose pages and change rarely. Corrections by pull request with the official link; see
[`FORMAT.md`](FORMAT.md). `npm run validate` checks every file against the schema and that no field is both given and
listed as unverified.
