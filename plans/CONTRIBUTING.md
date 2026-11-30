# Contributing

Every plan in this dataset must come from an **official** page of the vendor: its pricing page, help center or
official announcement. Reviews, blogs, news articles, reseller pages and screenshots are not sources.

## Rules

1. **One YAML file per vendor** in `data/vendors/<vendor-id>.yaml`, validated against
   [`schema/vendor.schema.json`](schema/vendor.schema.json) (`npm run validate`).
2. **Original currency only.** Write the price exactly as the vendor prints it, in the vendor's currency. Never convert
   and store the result as a price. Conversions are computed at build time into separate fields that name the
   exchange rate and its date.
3. **Regional prices only when published.** Add a row with `region: IN`, `region: CN`, … only when an official page
   states that price. Do not copy prices seen in an app store or a checkout page of another country.
4. **`annual` is the total for one year**, not the per-month equivalent. If the page says "$200/year" write `200`; if
   it says "$16.67/month billed annually" write `200.04` only when the page also states that the bill is yearly — and
   say so in `note`.
5. **Don't guess.** If a figure, a limit or a model is not stated clearly, write `"unverified"` (for amounts) or
   `unverified: true` (for a models / limits / features line). The site shows these as *Unverified / 待核实*.
6. **Source and date for everything.** Each price row has its own `source` and `verified` date. Each plan has
   `sources` and `verified`. A line of `models`, `limits` or `features` that comes from another official page carries
   its own `source`.
7. Every source URL must be on one of the vendor's `domains`.

## File format

```yaml
vendor:
  id: example                    # file name without .yaml
  name: Example AI
  name_zh: 示例
  region: intl                   # intl | cn
  website: https://example.com
  domains: [example.com]         # every source URL must be on these
  pages:                         # pages the daily check renders
    - url: https://example.com/pricing
    - url: https://help.example.com/limits
      expect_prices: false       # help page without prices
products:
  - id: example-chat
    name: Example Chat
    category: chat               # chat | coding
    url: https://example.com/chat
    plans:
      - id: pro
        name: Pro
        audience: individual     # individual | team
        prices:
          - currency: USD
            monthly: 20          # number | null (not offered) | "unverified"
            annual: 200          # total per year
            source: https://example.com/pricing
            verified: 2026-11-30
          - region: IN           # only when the vendor publishes it
            currency: INR
            monthly: 1999
            annual: null
            source: https://example.com/pricing
            verified: 2026-11-30
        models:
          - text: { en: "Example 3 and Example 3 Mini", zh: "Example 3 和 Example 3 Mini" }
        limits:
          - text: { en: "About 5x the usage of Free", zh: "用量约为免费版的 5 倍" }
          - text: { en: "Exact message cap not published", zh: "具体条数未公布" }
            unverified: true
        features:
          - text: { en: "Deep research", zh: "深度研究" }
        sources: [https://example.com/pricing]
        verified: 2026-11-30
```

## Daily check

`.github/workflows/plans-watch.yml` renders every page in `vendor.pages` each day, keeps the lines that carry digits, and
compares them with `watch/snapshots/`. When something changed it pushes the new snapshots to the branch
`watch/plan-pages` and opens (or updates) an issue labelled `page-change`. Pages that cannot be read open an issue
labelled `watch-failure`. **The check never edits `data/`** — a person reads the page and updates the YAML.
