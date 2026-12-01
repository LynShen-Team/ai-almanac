# 开源动态

GitHub 上涨星最快的 AI 仓库，Hugging Face 热门和新发布的模型，Ollama 模型库新上架的模型。

**网站：** https://loop.firmiana.si/opensource/zh/ · **English:** [README.md](README.md)

## 使用数据

| 文件 | 固定网址 |
|---|---|
| JSON：仓库和涨星数、Hugging Face 列表、Ollama 模型 | `https://loop.firmiana.si/opensource/v1/opensource.json` |
| CSV：仓库星数和 1 / 7 / 30 天涨星 | `https://loop.firmiana.si/opensource/v1/github-stars.csv` |
| JSON Schema | `https://loop.firmiana.si/opensource/v1/opensource.schema.json` |

## 数字怎么来的

- **GitHub**：不读 trending 页面。按 [`data/sources.yaml`](data/sources.yaml) 里的主题用搜索 API 查（近 7 天有提交、300 星以上，
  加上近 30 天新建的 AI 仓库），合起来就是跟踪名单。每个 UTC 日记一次星数，存 35 天。涨星 = 今天的星数 − 1、7、30 天前记下的星数；
  JSON 里的 `compared_with` 写着对比的是哪天。那天还不存在的仓库，星数全算涨星；那天已存在但还没被跟踪的，涨星记为 `null`。
  第一次记录后第二天开始有涨星数。
- **Hugging Face**：公开 Hub API，取热门前 50，和 `sources.yaml` 里官方组织近 60 天新建的模型。
- **Ollama**：公开的模型库页面，按最新排序（robots.txt 允许 `/library`；`/api` 禁止，不用）。`first_seen` 是本任务第一次看到的时间；
  第一次运行时用页面上的更新时间。

| 来源 | 多久一次 |
|---|---|
| GitHub 搜索 API | 每天一次（UTC 当天第一次运行） |
| Hugging Face Hub API | 每 6 小时 |
| Ollama 模型库 | 每 6 小时，带 ETag |
