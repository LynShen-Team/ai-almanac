# Loop router

One OpenAI-compatible key and base URL over the free LLM APIs you have keys for: Gemini, Groq, OpenRouter, NVIDIA,
Z.ai, SiliconFlow, Zhipu and more. `model: "auto"` tries the strongest free model first and moves to the next provider
when one is rate-limited or out of quota. The provider list, key pages and free models come from
[free-router.json](https://loop.firmiana.si/prices/v1/free-router.json), checked against each provider's own pages.

[中文](README.zh-CN.md)

## Run it yourself

```sh
npx loop-free-router init   # writes ~/.config/loop-router/config.json and lists where to get each key
npx loop-free-router        # http://127.0.0.1:4141/v1, key printed at start
```

Keys can also come from environment variables (`GROQ_API_KEY`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY`, …; several
keys separated by commas).

```sh
curl http://127.0.0.1:4141/v1/chat/completions -H "Authorization: Bearer $LOCAL_KEY" \
  -H 'Content-Type: application/json' -d '{"model":"auto","messages":[{"role":"user","content":"hi"}]}'
```

- `model`: `auto`, `<provider>/<model>` (for example `groq/openai/gpt-oss-120b`), or a model name that several
  providers serve. `GET /v1/models` lists them. The answer carries `x-loop-provider` and `x-loop-model`.
- Endpoints: `/v1/chat/completions` (streaming too), `/v1/completions`, `/v1/embeddings`, `/v1/models`.

## Hosted

Sign in to the console at https://loop.firmiana.si/console/ with Google or LINUX DO, add the free keys you have, and
use your Loop key (`lr-…`) with `https://loop.firmiana.si/router/v1`. Accounts are stored encrypted with a server key;
Loop keys and sessions only as hashes. An account with no keys of its own uses a small shared pool (a few requests a
day), only of providers whose terms let an app serve its users with its own key.

Respect each provider's terms: some free tiers are for development only, and none allow selling access.

## Licence

MIT. Made by LynShen-Team
