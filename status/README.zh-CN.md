# 大模型 API 故障与可用率

把各家大模型 API（OpenAI、Anthropic、Google Gemini、xAI、Mistral、DeepSeek、阿里云、火山引擎、Kimi、MiniMax 等）
官方状态页上的事故汇总成一份开放数据。

**网站：** https://lynshen-team.github.io/ai-almanac/status/zh/ · **English:** [README.md](README.md)

- 只读官方状态页，不自己探测，不测量，也不猜。
- 每条事故都有开始和结束时间、持续多久、影响的组件或模型、厂商自己标的严重程度，以及官方链接。
- GitHub Actions 每 30 分钟读一遍所有页面，把新事故和有变化的事故提交进仓库。读不到的页面会自动开 issue，不会悄悄跳过。

## 使用数据

| 文件 | 固定网址 |
|---|---|
| JSON（厂商、每天和每月数据、全部事故） | `https://lynshen-team.github.io/ai-almanac/status/v1/incidents.json` |
| CSV，每条事故一行 | `https://lynshen-team.github.io/ai-almanac/status/v1/incidents.csv` |
| CSV，每家每天的可用率（近 90 天，UTC） | `https://lynshen-team.github.io/ai-almanac/status/v1/daily.csv` |
| CSV，每家每月的可用率 | `https://lynshen-team.github.io/ai-almanac/status/v1/monthly.csv` |
| `incidents.json` 的 JSON Schema | `https://lynshen-team.github.io/ai-almanac/status/v1/incidents.schema.json` |
| 单家原始文件的 JSON Schema | `https://lynshen-team.github.io/ai-almanac/status/v1/provider.schema.json` |

`v1` 路径下的格式不会做不兼容的改动；真要改会放到 `v2`，`v1` 保留。字段说明见 [README.md](README.md#shape-of-incidentsjson)。

```sh
# 现在还没结束的事故
curl -s https://lynshen-team.github.io/ai-almanac/status/v1/incidents.json | jq '.incidents[] | select(.ongoing)'
```

原始数据在仓库里，每家一个文件：[`data/incidents/<厂商>.json`](data/incidents)。厂商列表、状态页地址、哪些组件算 API，
写在 [`data/sources.yaml`](data/sources.yaml)。

## 数据口径

- **来源**：只认厂商官方状态页或官方状态订阅源，不用第三方监控。没有状态页的厂商，网站上直接写明，不给数字。
- **事故时长**：从官方写的开始时间到结束时间；没结束的算到构建那一刻。官方记录里结束早于开始的（补录的旧事故），开始时间按结束时间算。
- **API 事故**：状态页上还有聊天应用、控制台、编程工具等。事故影响的组件匹配 `sources.yaml` 里该厂商的 `api` 规则，才算 API 事故（没列组件的看标题）。其他事故照样列出，标"非 API"。
- **可用率** = 1 −（至少有一条 API 事故未结束的分钟数）÷（这段时间的总分钟数）。重叠的事故只算一次。不论严重程度都算，只排除官方标为"无影响"的。按 UTC 分天、分月。这是厂商自己承认的问题，不是对你请求的实测。
- **严重程度**：按各家自己的标注归成 `minor`（性能下降）、`major`（部分中断）、`critical`（严重或全部中断），原文保留在 `severity_raw`。来源没写严重程度的记为 `unknown`。
- **计划维护**不计入。

| 厂商 | 官方来源 |
|---|---|
| OpenAI | [status.openai.com](https://status.openai.com/) |
| Anthropic | [status.claude.com](https://status.claude.com/) |
| Google Gemini | [status.cloud.google.com](https://status.cloud.google.com/)（只取 Vertex AI 和 Gemini 产品） |
| xAI | [status.x.ai](https://status.x.ai/)（官方 RSS） |
| Mistral | [status.mistral.ai](https://status.mistral.ai/) |
| Cohere | [status.cohere.com](https://status.cohere.com/) |
| Perplexity | [status.perplexity.com](https://status.perplexity.com/) |
| DeepSeek | [status.deepseek.com](https://status.deepseek.com/) |
| 阿里云 | [status.aliyun.com](https://status.aliyun.com/)（健康看板，只发布大范围事件；百炼没有单独状态页） |
| 火山引擎（方舟） | [status.volcengine.com](https://status.volcengine.com/)（方舟华北2 订阅源，不标严重程度） |
| Kimi（月之暗面） | [status.moonshot.cn](https://status.moonshot.cn/) |
| MiniMax | [status.minimaxi.com](https://status.minimaxi.com/) |
| 智谱（GLM） | 没有找到官方状态页 |
| 阶跃星辰 | 没有找到官方状态页 |

## 常见问题

**OpenAI（或 Claude、Gemini、DeepSeek……）是不是挂了？**
看网站最上面的"过去 24 小时"，或者对 JSON 执行 `jq '.incidents[] | select(.ongoing)'`。这里显示的是厂商已经发布的内容，
比官方页面最多晚约 30 分钟。官方页面什么都没写的话，问题可能在你本地、某个地区，或者厂商还没确认。

**哪家最稳？**
可以先看近 90 天可用率，但要小心解读。发什么、怎么标，由各家自己决定：有的连小幅报错上升都发，有的只发大故障。
发得勤的看起来更差，其实可能更透明。建议同时看事故数、时长，再点开具体事故看。

**为什么有的厂商没有数字？**
它没有官方状态页（智谱、阶跃星辰）。本项目不自己探测，所以没有官方数据可展示。如果出现了官方状态页，欢迎开 issue。

**为什么这里的可用率比我实际感受的高？**
这里只反映厂商公布的事故。限流、地区性问题、单个模型的问题、没有公布的问题都不会出现。

**数据能追溯多久？**
网站显示近 90 天。每家的原始文件保留所有抓到的事故，包括项目开始时来源一并返回的更早记录。

**状态页改版了，数据不更新了怎么办？**
更新任务会开一个 `fetch-failure` 标签的 issue，页面能读到后自动关闭。欢迎提 PR 修 `scripts/adapters.mjs` 里的读取代码。

**能商用吗？**
可以。数据是 CC BY 4.0，代码是 MIT。

## 许可

- 数据（`data/` 以及生成的 `incidents.json`、`incidents.csv`、`daily.csv`、`monthly.csv`）：[CC BY 4.0](../DATA_LICENSE.md)。
- 代码（脚本、网站、工作流）：[MIT](../LICENSE)。

事故文字是各家原话，均附来源链接。厂商和产品名称归各自所有者。

属于 [AI 年鉴](../README.zh-CN.md)。
