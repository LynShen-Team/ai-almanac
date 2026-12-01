# 大模型停用日历

各家大模型 API 的停用（下线）日期和厂商建议换用的模型，按日期排，最近的在前。

**网站：** https://loop.firmiana.si/deprecations/zh/ · **English:** [README.md](README.md)

- 只用厂商自己的停用页面和公告。日期照抄厂商的，不估算。
- OpenAI、Anthropic、Google 的停用页面是结构化的，每天自动读一次，有变化就提交。其他厂商按官方公告手工录入，每条都带公告链接。
- 有的日期是“最早”日期（Google 写的是最早可能停用的日子），数据里标 `earliest`。

## 使用数据

| 文件 | 网址 |
|---|---|
| 全部记录（JSON） | `https://loop.firmiana.si/deprecations/v1/deprecations.json` |
| 全部记录（CSV） | `https://loop.firmiana.si/deprecations/v1/deprecations.csv` |
| 日历订阅，中文 / 英文（iCalendar） | `https://loop.firmiana.si/deprecations/v1/deprecations.zh.ics`、`…/deprecations.ics` |
| 新公告订阅，中文 / 英文（Atom） | `https://loop.firmiana.si/deprecations/v1/feed.zh.xml`、`…/feed.xml` |
| JSON Schema | `https://loop.firmiana.si/deprecations/v1/deprecations.schema.json` |

日历里每家厂商每个停用日是一个全天事件。用 `webcal://` 开头的地址订阅，日历软件会自己更新。

字段说明见 [README.md](README.md#fields-of-a-record)。

## 来源和更新频率

| 厂商 | 官方来源 | 方式 |
|---|---|---|
| OpenAI | [developers.openai.com/api/docs/deprecations](https://developers.openai.com/api/docs/deprecations)（Markdown 版） | 每天 23:35 UTC |
| Anthropic | [platform.claude.com/docs/en/about-claude/model-deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations)（Markdown 版） | 每天 |
| Google Gemini API | [ai.google.dev/gemini-api/docs/deprecations](https://ai.google.dev/gemini-api/docs/deprecations)（Markdown 版） | 每天 |

每个页面每天只请求一次，带条件请求头（`If-None-Match` / `If-Modified-Since`），先看 robots.txt。读不到或格式变了，会开一个
`deprecations-fetch-failure` 标签的 issue，已有记录保持不变。

手工录入的格式见 [README.md](README.md#edit-by-hand)。
