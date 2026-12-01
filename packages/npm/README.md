# loop-ai-data

This package was called `ai-almanac-data` until December 2026. The old name stays on the registry but gets no new versions.

Official LLM API prices and AI subscription plans, as JSON with a few helpers. The data is the same as on
[loop.firmiana.si](https://loop.firmiana.si/): every price links to the provider's own page and has the date it was
last checked.

A new version comes out when the data changes, at most once a day. The version is the date: `2026.12.2`.

```sh
npm install loop-ai-data
```

```js
import { model, price, cost, cheapest, plans } from 'loop-ai-data';

price('claude-opus-5-5');
// { tier: 'standard', currency: 'USD', input: 4, output: 20, cache_read: 0.2, source: 'https://…', … }

cost('deepseek-v4-pro', { input: 3_000_000, output: 500_000 }, { currency: 'USD' });
// { total: …, input: …, output: …, cacheRead: 0, cacheWrite: 0, currency: 'USD' }

cheapest({ capability: 'vision', limit: 5 });
plans({ product: 'chatgpt' });
```

| Function | Returns |
|---|---|
| `models({ provider, capability, all })` | current models (`all: true` adds legacy and deprecated) |
| `model(name)` | one model by `provider/id`, id or alias |
| `price(name, { tier, region, currency })` | a price row, per 1M tokens; `currency` converts to USD, CNY or EUR |
| `cost(name, { input, output, cacheRead, cacheWrite }, opts)` | cost of that many tokens |
| `cheapest({ by, currency, provider, capability, limit })` | cheapest current models, blended 3:1 input:output by default |
| `plans({ vendor, product, audience })`, `plan(key)` | subscription plans |
| `convert(amount, from, to)` | currency conversion at the ECB rate in `meta.fx` |
| `meta` | version, data date, exchange rates |

Prices are stored in the currency each provider publishes (Chinese providers in CNY). Converted amounts use the ECB
reference rate of the date in `meta.fx` and are for comparison only.

Raw files: `loop-ai-data/data/models.json`, `…/plans.json`, `…/meta.json`.

Code MIT, data CC BY 4.0. Please credit "Loop" with a link when you publish numbers from it.
