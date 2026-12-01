# AI Plans

**Prices, included models and usage limits of consumer AI subscriptions — ChatGPT, Claude, Gemini, Grok, Perplexity, Cursor, GitHub Copilot, Kimi, Doubao, Qwen and more — as an open dataset, each value linked to the vendor’s own page.**

[中文说明](README.zh-CN.md) · Website: **https://loop.firmiana.si/plans/** ([中文](https://loop.firmiana.si/plans/zh/))

## Fixed URLs

| File | URL |
|---|---|
| All plans (JSON) | https://loop.firmiana.si/plans/v1/plans.json |
| All plans (CSV, one row per price) | https://loop.firmiana.si/plans/v1/plans.csv |
| Schema of `plans.json` | https://loop.firmiana.si/plans/v1/plans.schema.json |
| Schema of the source files | https://loop.firmiana.si/plans/v1/vendor.schema.json |
| Summary for LLMs | https://loop.firmiana.si/plans/llms.txt |

The `v1` URLs keep their shape; fields may be added, never renamed or removed. The site and files rebuild on every
change and once a day.

```jsonc
// plans.json → plans[]
{
  "key": "anthropic/claude/pro",
  "vendor": "anthropic", "product": "claude", "category": "chat",      // chat | coding
  "plan": "pro", "plan_name": "Pro", "audience": "individual",         // individual | team
  "monthly_usd_equiv": 20,                                            // for sorting only
  "prices": [{
    "region": "global", "currency": "USD",
    "monthly": 20,          // one month on monthly billing; null = not offered; "unverified" = not stated clearly
    "annual": 200,          // total for one year on annual billing
    "per_seat": false, "tax": "unknown",
    "source": "https://claude.com/pricing", "verified": "2026-11-30",
    "converted": { "fx_date": "2026-11-27", "CNY": { "rate": 6.6544, "monthly": 133.09, "annual": 1330.88 }, "EUR": { … } }
  }],
  "models":   [{ "en": "…", "zh": "…", "unverified": false, "source": null }],
  "limits":   [ … ],
  "features": [ … ],
  "quota": { "amount": 300, "unit": "requests", "per": "month" },  // only when the vendor states a number; else null
  "sources": ["https://claude.com/pricing", "…"], "verified": "2026-11-30"
}
```

## What the data means

- **Official sources only**: pricing pages, help centers and official announcements on the vendor’s own domains. The
  validator rejects a source URL that is not on one of the vendor’s listed domains.
- **Original currency.** `monthly` and `annual` are exactly what the vendor prints, in its currency (USD for most
  global products, CNY for Chinese apps). Nothing is converted in place.
- **Conversions are separate.** `converted` gives USD / CNY / EUR at the European Central Bank reference rate of
  `fx.date`. These are for comparison only and are not prices you can buy at.
- **`annual` is the yearly total**, not the “per month, billed yearly” figure. `null` means the vendor does not sell
  annual billing for that plan.
- **Regional prices** appear only when an official page publishes them (`region` other than `global`). Store, app and
  checkout prices that differ by country are not collected.
- **Unverified / 待核实.** When an official page does not state a figure, a model list or a limit clearly, it is
  marked `"unverified"` (amounts) or `unverified: true` (lines). Nothing is guessed.
- **Limits are as published.** Many vendors give multiples (“5x Pro”) or ranges instead of message counts; the data
  keeps their wording rather than inventing numbers.
- **Same subscription, two products.** Where one subscription covers a chat app and a coding tool (ChatGPT and Codex,
  Claude and Claude Code), the plan appears under both products with the same price, so each can be filtered alone.
- **Taxes** are usually excluded and vary by country; `tax` says what the source states.

## Daily check

A GitHub Action renders every official page listed in `data/vendors/*.yaml` each day (09:47 Beijing time) and compares
the lines that carry numbers with yesterday’s snapshot in `watch/snapshots/`. If a page changed, it opens an issue
labelled `page-change` with the diff. If a page cannot be read, it opens an issue labelled `watch-failure`. **It never
edits the data**: a person reads the official page and updates the YAML.

## FAQ

**ChatGPT Plus or Claude Pro — which is better value?**
Both cost $20 a month. Claude Pro can also be paid yearly ($200, about $16.67 a month); ChatGPT Plus is monthly only.
ChatGPT Plus includes Codex with published per-5-hour message estimates by model; Claude Pro includes Claude Code, which
shares one 5-hour and weekly usage pool with the Claude apps and has no published message count. Which is “better”
depends on the models you need and how you hit limits — compare the `models` and `limits` lines of
`openai/chatgpt/plus`, `openai/codex/plus`, `anthropic/claude/pro` and `anthropic/claude-code/pro`.

**What does about $20 a month buy?**
The first section of the website lists every individual plan priced $15–$25 a month (non-USD prices converted at the
ECB rate): ChatGPT Plus, Claude Pro, Google AI Pro and others, with their models and limits side by side.

**Which models do Chinese memberships include?**
See the plans with `vendor_region: "cn"`. Kimi memberships (Plus and up) list the K-series models available in Kimi
Code; Zhipu's GLM Coding Plan lists GLM models; Alibaba Cloud Bailian's Token Plan and Coding Plan include Qwen plus
third-party models such as DeepSeek, GLM, Kimi and MiniMax; Volcano Engine's Ark Coding Plan includes Doubao Seed,
GLM, DeepSeek and Kimi models; the Doubao membership names its models for work tasks, images and video; MiniMax's M Plan lists its text, image, video and voice
models. DeepSeek's site says its chat is free, and no paid membership was found on its official pages. Where a tier's
model list is not stated, it is marked Unverified.

**Are prices the same everywhere?**
No. Many vendors charge local prices and add VAT or sales tax. This dataset records the list price on the official
page and adds regional rows only when the vendor publishes them.

**How current is it?**
Each price row and each plan carries a `verified` date — the day a person last checked it on the source page. The
check every 12 hours flags page changes within half a day; the data is updated after review.

**Can I use the data?**
Yes. Data: [CC BY 4.0](../DATA_LICENSE.md) — credit “AI Plans, https://github.com/LynShen-Team/ai-almanac”. Code:
[MIT](../LICENSE).

## Repository layout

```
data/vendors/<vendor>.yaml   one source file per vendor (the only place data is edited)
data/fx.yaml                 fallback ECB rates for the display conversion
schema/                      JSON Schema of the source files and of plans.json
scripts/validate.mjs         schema + cross-field checks (CI)
scripts/build.mjs            builds dist/v1/plans.{json,csv} and the bilingual static site
scripts/watch.mjs            the page check (every 12 hours)
```

```bash
npm ci
npm run validate
npm run build        # → dist/
```

Corrections are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md). Please link the official page.

Part of [AI Almanac](../README.md).
