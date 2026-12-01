# Open source

AI repositories gaining the most GitHub stars, trending and new models on Hugging Face, and new models in the Ollama
library.

**Site:** https://loop.firmiana.si/opensource/ · **中文:** [README.zh-CN.md](README.zh-CN.md)

## Use the data

| file | stable URL |
|---|---|
| JSON: repositories with star growth, Hugging Face lists, Ollama models | `https://loop.firmiana.si/opensource/v1/opensource.json` |
| CSV: repositories with stars and 1 / 7 / 30-day gains | `https://loop.firmiana.si/opensource/v1/github-stars.csv` |
| JSON Schema | `https://loop.firmiana.si/opensource/v1/opensource.schema.json` |

```sh
# Top 10 by stars gained this week
curl -s https://loop.firmiana.si/opensource/v1/opensource.json \
  | jq -r '.github.repos | map(select(.gain_7d != null)) | sort_by(-.gain_7d)[:10][] | "\(.gain_7d)\t\(.repo)"'
```

## How the numbers are made

- **GitHub.** The trending page is not read. The search API is queried with the topic queries in
  [`data/sources.yaml`](data/sources.yaml) (repositories pushed in the last 7 days with at least 300 stars, plus AI
  repositories created in the last 30 days). The union is the tracked set. Its star counts are stored once per UTC
  day in [`data/github/stars/<date>.json`](data/github/stars) (35 days kept). Gains are today's count minus the count
  1, 7 and 30 days earlier; `compared_with` in the JSON says which day. A repository that did not exist on that day
  counts all its stars; one that existed but was not tracked yet has no gain (`null`). Gains start appearing one day
  after the first snapshot.
- **Hugging Face.** The public Hub API: the 50 trending models, and models created in the last 60 days by the
  official organisations listed in `sources.yaml`.
- **Ollama.** The public library page sorted by newest (robots.txt allows `/library`; `/api` is disallowed and not
  used). `first_seen` is when this job first saw a model; on the very first run it is the page's own updated time.

| source | how often |
|---|---|
| GitHub search API | once a day (first run of the UTC day) |
| Hugging Face Hub API | every 6 hours |
| Ollama library | every 6 hours, with ETag |

A source that cannot be read opens an issue labelled `opensource-fetch-failure`, closed automatically when it reads
again. To track another topic or organisation, edit `data/sources.yaml`.
