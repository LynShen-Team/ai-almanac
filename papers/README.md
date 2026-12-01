# Papers

The most upvoted papers of each day on Hugging Face Daily Papers, and every new arXiv paper in cs.AI, cs.CL and
cs.LG from the latest announcement.

**Site:** https://loop.firmiana.si/papers/ · **中文:** [README.zh-CN.md](README.zh-CN.md)

Each paper has its title, authors (first six and a total), organisation when Hugging Face lists one, the opening of
its abstract (at most 280 characters), a link to the source, and for Daily Papers the upvote count. Read the paper
at its source; nothing else is copied.

## Use the data

| file | stable URL |
|---|---|
| JSON: Daily Papers for the last 30 days and the latest arXiv day | `https://loop.firmiana.si/papers/v1/papers.json` |
| CSV: Daily Papers, one row per paper per day, with rank | `https://loop.firmiana.si/papers/v1/hf-daily.csv` |
| CSV: the latest arXiv day | `https://loop.firmiana.si/papers/v1/arxiv.csv` |
| JSON Schema | `https://loop.firmiana.si/papers/v1/papers.schema.json` |

```sh
# Today's top 5 on Daily Papers
curl -s https://loop.firmiana.si/papers/v1/papers.json | jq -r '.hf_daily[0].papers[:5][] | "\(.upvotes)\t\(.title)"'
```

## Where the papers come from

| source | how | how often |
|---|---|---|
| [Hugging Face Daily Papers](https://huggingface.co/papers) | public API `huggingface.co/api/daily_papers?date=…`; the last 3 days are read again so upvotes stay current | every 6 hours |
| [arXiv](https://arxiv.org/) cs.AI, cs.CL, cs.LG | official RSS `rss.arxiv.org/rss/cs.AI+cs.CL+cs.LG`, new submissions only (no cross-lists or revisions), with ETag | every 6 hours; arXiv announces once a day, Sunday to Thursday |

The arXiv API at `export.arxiv.org` is not used because its robots.txt disallows all robots; the RSS listing is
what arXiv publishes for daily new papers. arXiv metadata is CC0.

Stored data lives in [`data/hf/<date>.json`](data/hf) (30 days kept) and [`data/arxiv/latest.json`](data/arxiv).
A source that cannot be read opens an issue labelled `papers-fetch-failure`, which closes itself when it reads again.
