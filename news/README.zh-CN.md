# 最新动态

“最新动态”页（`/news/`）及其数据：变动记录、新模型线索、官方发布说明、热门讨论和直播。[English](README.md)

## 文件

| 文件 | 内容 |
|---|---|
| `data/state.json` | 上一次记录时价格、平台价和套餐的样子，每个模型或套餐一行。 |
| `data/changes.json` | 已记录的变动：模型新增和下架、调价、预告调价、套餐变动。 |
| `data/sources.json` | 读取新模型和文章的来源、分类（官方、聚合站、论坛）和频率。 |
| `data/signals.json` | 从这些来源发现的新模型和文章（由 `deploy/server/almanac-live.py` 写入）。 |
| `data/detector-state.json` | 每个来源已见过的名字，只有新出现的才算。 |
| `data/releases.yaml` | 价格库里还没有的模型的官方发布日期，以及厂商公告链接。只认厂商自己的来源。 |
| `data/events.yaml` | 从官方活动页人工录入的直播和主题演讲，写明核对日期。 |

发布在 `/news/v1/`：`news.json`、`changes.json`、`events.json`、`events.ics`、`sources.json` 及其 schema，
接口在 `/api/v1/` 下转发同样的文件。

## 变动记录怎么来

定时构建都带 `--record`：把新构建出的价格、平台价和套餐与 `data/state.json` 比较，每处不同写一条到
`data/changes.json`，再保存新的状态，由工作流提交。不带 `--record` 的构建也会发布这些差异（时间为构建时间），但不会记住。
重大和严重的 API 故障不存这里，每次构建从状态数据推出。记录从本仓库建立之后的 git 历史补齐（`scripts/backfill.mjs`）。

## 新模型：按发布日期

价格库里 `release_date` 在近 90 天内的厂商模型，都在发布当天出一条新模型，带官方价格；`data/releases.yaml` 补上价格库里还没有的模型和厂商公告链接。
发布日期没有钟点，所以只显示日期。「新模型」筛选显示 90 天，其他 30 天。

## 提前发现的新模型：已确认与待确认


名字第一次出现在官方来源（厂商文档、发布说明、SDK 发布订阅源、新闻订阅源）为 `confirmed`；只出现在聚合站（OpenRouter、
models.dev、厂商的 Hugging Face 组织）或论坛（Hacker News、V2EX、掘金、DEV 社区）的为 `unconfirmed`，等官方列出后转为已确认。同一个模型来自多个来源时合并成一条。
比较名字时去掉大小写、标点、日期和量化后缀。一个来源第一次读只记下现有的名字，但来源自己标的日期在 7 天内的照样算新。只记名字、时间和链接，不抄文章。价格不会因此改变。

## 更新频率

见[根目录 README](../README.zh-CN.md#多久更新) 的表格。`news-signals.yml` 每 15 分钟读一遍来源，有变化才提交
`data/signals.json`；网页服务器每 10 分钟读一遍，写到 `/api/v1/news/live.json`。
