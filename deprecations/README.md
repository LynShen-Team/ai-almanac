# LLM model deprecations

Shutdown dates of LLM API models and the replacement each vendor recommends, soonest first.

**Site:** https://loop.firmiana.si/deprecations/ · **中文：** [README.zh-CN.md](README.zh-CN.md)

- Only the vendors' own deprecation pages and notices. Dates are theirs; nothing is estimated.
- OpenAI, Anthropic and Google publish structured pages; they are read once a day and changes are committed
  automatically. Other vendors are entered by hand from their official notices, each record with its link.
- Some dates are "not before" dates (Google lists the earliest possible shutdown). They are marked `earliest`.

## Use the data

| File | URL |
|---|---|
| All records (JSON) | `https://loop.firmiana.si/deprecations/v1/deprecations.json` |
| All records (CSV) | `https://loop.firmiana.si/deprecations/v1/deprecations.csv` |
| Calendar, English / Chinese (iCalendar) | `https://loop.firmiana.si/deprecations/v1/deprecations.ics`, `…/deprecations.zh.ics` |
| New notices, English / Chinese (Atom) | `https://loop.firmiana.si/deprecations/v1/feed.xml`, `…/feed.zh.xml` |
| JSON Schema | `https://loop.firmiana.si/deprecations/v1/deprecations.schema.json` |

The calendar has one all-day event per vendor and shutdown day. Subscribe to it with the `webcal://` form of the
URL and your calendar app keeps it current.

```sh
# Models that shut down in the next 30 days
curl -s https://loop.firmiana.si/deprecations/v1/deprecations.json \
  | jq '.records[] | select(.status == "upcoming" and .days_left <= 30) | {vendor, models, shutdown, replacement}'
```

### Fields of a record

| Field | Meaning |
|---|---|
| `id` | `vendor/key`, stable |
| `kind` | `model`, or `feature` for an endpoint, API feature or managed agent |
| `models` | model ids as the vendor writes them |
| `state` | the vendor's own state: `deprecated`, `restricted` or `retired` |
| `status` | relative to `today`: `upcoming`, `past` or `tba` (no date yet) |
| `shutdown`, `precision` | the date, and whether it is `exact`, `earliest` or `tba` |
| `announced` | the vendor's notice date, when given |
| `days_left` | days from `today` to `shutdown` |
| `replacement`, `replacement_text` | recommended model ids, and the vendor's advice when it says more |
| `source` | the official page or notice |
| `first_seen`, `checked_at` | when the record first appeared here, and when its source was last read |

## Sources and schedule

| Vendor | Official source | How |
|---|---|---|
| OpenAI | [developers.openai.com/api/docs/deprecations](https://developers.openai.com/api/docs/deprecations) (Markdown version) | daily, 23:35 UTC |
| Anthropic | [platform.claude.com/docs/en/about-claude/model-deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations) (Markdown version) | daily |
| Google Gemini API | [ai.google.dev/gemini-api/docs/deprecations](https://ai.google.dev/gemini-api/docs/deprecations) (Markdown version) | daily |
| Alibaba Cloud Model Studio | [model deprecation page](https://help.aliyun.com/zh/model-studio/model-depreciation) and the notices it links | by hand |
| Volcengine Ark | [模型下线公告](https://www.volcengine.com/docs/82379/1350667) | by hand |
| Baidu Qianfan | [模型版本升级及退役机制](https://cloud.baidu.com/doc/qianfan/s/zmh4stou3) | by hand |
| Tencent TokenHub | [model list](https://cloud.tencent.com/document/product/1823/130051) and [announcements](https://cloud.tencent.com/announce/) | by hand |
| Kimi Open Platform | [model list](https://platform.kimi.com/docs/models) | by hand |
| MiniMax | [model list](https://platform.minimaxi.com/docs/faq/models) | by hand |
| StepFun | [模型下线与迁移](https://platform.stepfun.com/docs/zh/guides/models/deprecations) | by hand |

Each page is fetched once a day with a conditional request (`If-None-Match` / `If-Modified-Since`); robots.txt is
checked first. A page that cannot be read or no longer parses opens an issue labelled `deprecations-fetch-failure`
and its stored records stay as they were.

## Edit by hand

Vendors marked `adapter: manual` in [`data/sources.yaml`](data/sources.yaml) have a file in [`data/manual/`](data/manual):

```yaml
vendor: example
records:
  - models: [example-model-v1]
    shutdown: 2027-01-15
    announced: 2026-10-15
    replacement: [example-model-v2]
    source: https://example.com/notice
    checked_at: 2026-12-02
```

Then run `npm run validate && npm run build`.
