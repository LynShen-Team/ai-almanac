# AI 年鉴

大模型 API 官方价格、AI 会员套餐、各家 API 的故障与可用率，一份开放数据，一个网站。

**网站：** https://lynshen-team.github.io/ai-almanac/zh/ · **English:** [README.md](README.md)

| 栏目 | 回答什么 | 网页 | 数据 |
|---|---|---|---|
| [API 价格](prices/) | 每个模型每百万 token 多少钱？ | [/prices/zh/](https://lynshen-team.github.io/ai-almanac/prices/zh/) | `prices/v1/models.json`、`models.csv` |
| [会员套餐](plans/) | ChatGPT Plus、Claude Pro、Cursor、Kimi 会员……花同样的钱各给什么？ | [/plans/zh/](https://lynshen-team.github.io/ai-almanac/plans/zh/) | `plans/v1/plans.json`、`plans.csv` |
| [服务状态](status/) | OpenAI（或 Claude、DeepSeek……）是不是挂了？哪家 API 最稳？ | [/status/zh/](https://lynshen-team.github.io/ai-almanac/status/zh/) | `status/v1/incidents.json`、`incidents.csv`、`daily.csv`、`monthly.csv` |

每个数字都来自厂商自己的价格页、套餐页或状态页，并附链接；不自己测，也不猜。数据网址都在
`https://lynshen-team.github.io/ai-almanac/<栏目>/v1/` 下，不会做不兼容的改动；字段和 JSON Schema 见各栏目的 README。

## 怎么保持更新

| 任务 | 频率 | 做什么 |
|---|---|---|
| `status-update.yml` | 每 30 分钟 | 读各家官方状态页，提交新事故，重建网站 |
| `prices-watch.yml` | 每天 | 给官方价格页拍快照，有变化就开 issue，由人核对 |
| `plans-watch.yml` | 每天 | 同上，针对会员套餐页 |
| `prices-sync.yml` | 每 6 小时 | 从有官方价格接口的平台刷新参考价 |
| `pages.yml` | 每次推送、每天 | 重建并发布网站 |

价格和套餐只在有人核对官网后才改。读不到的页面会自动开 `<栏目>-fetch-failure` 标签的 issue，不会悄悄跳过。

本仓库由三个旧项目合并而来，保留了各自的提交历史：`llm-pricebook`、`ai-plans`、`llm-uptime`（已归档）。

## 常见问题

**OpenAI / Claude / Gemini / DeepSeek 是不是挂了？**
首页和[服务状态](https://lynshen-team.github.io/ai-almanac/status/zh/)列出各家过去 24 小时在官方状态页发布的事故，最多晚约 30 分钟。

**哪家大模型 API 最便宜？**
[API 价格](https://lynshen-team.github.io/ai-almanac/prices/zh/)按价格排出各家旗舰模型，可以任选模型对比，美元、人民币都能看，每个价格附官方来源。

**ChatGPT Plus 和 Claude Pro 哪个划算？**
[会员套餐](https://lynshen-team.github.io/ai-almanac/plans/zh/)把同价位的套餐放在一起：能用哪些模型、用量限制、包含什么，都附官方来源。

**能商用吗？**
可以。数据 CC BY 4.0，代码 MIT。

## 许可

- 数据：[CC BY 4.0](DATA_LICENSE.md)。代码：[MIT](LICENSE)。
- `prices/site/icons/` 里的厂商图标沿用其原许可（见该目录下的文件）。

Made by LynShen-Team
