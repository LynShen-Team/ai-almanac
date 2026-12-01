# AI policy

Laws, regulations and official actions on AI in China, the EU and the US. Official sources only: government websites
and official journals. Each item has its date, a one- or two-sentence summary in our own words, and the link.

**Site:** https://loop.firmiana.si/policy/ · **中文：** [README.zh-CN.md](README.zh-CN.md)

## Use the data

| File | URL |
|---|---|
| All items (JSON) | `https://loop.firmiana.si/policy/v1/policy.json` |
| All items (CSV, UTF-8 with BOM) | `https://loop.firmiana.si/policy/v1/policy.csv` |
| JSON Schema | `https://loop.firmiana.si/policy/v1/policy.schema.json` |

Fields: `jurisdiction` (`cn`, `eu`, `us`), `date` and `date_kind` (published, adopted, signed, effective, applies),
`effective`, `kind` (law, regulation, executive-order, guidance, standard, consultation, export-control, milestone),
`issuer`, `title_original`, `title_en`, `title_zh`, `summary_en`, `summary_zh`, `url`, `checked_at`.

Items from the last 12 months also go to the Latest page (`policy/v1/news-items.json`, type `policy`).

## Sources and schedule

Items are entered by hand in [`data/items.yaml`](data/items.yaml); `npm run validate` rejects a link that is not on a
government or official-journal host (`*.gov.cn`, `cac.gov.cn`, `npc.gov.cn`, `tc260.org.cn`, `*.europa.eu`, `*.gov`).

| What | How |
|---|---|
| US Federal Register (official API) | weekly, Monday 03:10 UTC: new AI documents not in the list go to one issue labelled `policy-candidates` for review |
| China (cac.gov.cn, gov.cn, miit.gov.cn, tc260.org.cn), EU (eur-lex.europa.eu, digital-strategy.ec.europa.eu) | reviewed by hand |

Nothing is added automatically; a person reads the official page and writes the summary.
