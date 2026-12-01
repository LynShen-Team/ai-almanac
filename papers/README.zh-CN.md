# 论文

Hugging Face 每日论文里每天点赞最多的论文，和 arXiv 最近一次公布的 cs.AI、cs.CL、cs.LG 全部新论文。

**网站：** https://loop.firmiana.si/papers/zh/ · **English:** [README.md](README.md)

每篇论文有标题、作者（前六位和总人数）、Hugging Face 标注的机构、摘要开头（最多 280 字符）、原文链接，每日论文还有点赞数。
全文请到原站看，这里不复制别的内容。

## 使用数据

| 文件 | 固定网址 |
|---|---|
| JSON：近 30 天每日论文和最新一天 arXiv | `https://loop.firmiana.si/papers/v1/papers.json` |
| CSV：每日论文，每天每篇一行，带名次 | `https://loop.firmiana.si/papers/v1/hf-daily.csv` |
| CSV：最新一天 arXiv | `https://loop.firmiana.si/papers/v1/arxiv.csv` |
| JSON Schema | `https://loop.firmiana.si/papers/v1/papers.schema.json` |

## 数据来源

| 来源 | 怎么取 | 多久一次 |
|---|---|---|
| [Hugging Face 每日论文](https://huggingface.co/papers) | 公开 API；最近 3 天每次重读，点赞数保持最新 | 每 3 小时 |
| [arXiv](https://arxiv.org/) cs.AI、cs.CL、cs.LG | 官方 RSS，只收新投稿，不含交叉投稿和修订版，带 ETag | 每 3 小时；arXiv 周日到周四每天公布一次 |

没用 `export.arxiv.org` 的 API，因为它的 robots.txt 禁止所有爬虫；RSS 是 arXiv 自己给每日新论文提供的列表。arXiv 元数据是 CC0。
