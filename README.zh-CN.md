<h1><picture><source media="(prefers-color-scheme: dark)" srcset="docs/logo-night.svg"><img src="docs/logo.svg" alt="Loop" height="56"></picture></h1>

大模型 API 的官方价格、AI 会员套餐的价格和额度、各家 API 的故障记录，整理成公开数据，配一个网站方便看。

网站：https://loop.firmiana.si/ · [English](README.md)

![网站截图](docs/screenshot.png)

## 用数据

三份数据都是静态 JSON，直接请求就行，不用 key。

| 内容 | JSON | CSV |
|---|---|---|
| API 价格 | https://loop.firmiana.si/prices/v1/models.json | `prices/v1/models.csv` |
| 云平台、路由平台的参考价 | https://loop.firmiana.si/prices/v1/offers.json | `prices/v1/offers.csv` |
| 会员套餐 | https://loop.firmiana.si/plans/v1/plans.json | `plans/v1/plans.csv` |
| 故障记录 | https://loop.firmiana.si/status/v1/incidents.json | `status/v1/incidents.csv`、`daily.csv`、`monthly.csv` |
| 变更（上新、调价、下架、重大故障） | https://loop.firmiana.si/push/v1/events.json | Atom：`push/v1/events.xml` |

查一个模型的价格：

```sh
curl -s https://loop.firmiana.si/prices/v1/models.json \
  | jq '.models[] | select(.id == "deepseek-flash") | .prices[0]'
```

```json
{ "tier": "standard", "currency": "CNY", "input": 2, "output": 8, "cache_read": 0.04, "source": "https://api-docs.deepseek.com/zh-cn/quick_start/pricing", ... }
```

价格都是每百万 token，币种按厂商官网原样写，人民币就是人民币。`prices[0]` 是这个模型的主价格；长上下文分档、批处理价、地区价在后面几行。字段说明在各目录的 README 和 `v1/*.schema.json` 里。

`v1` 下的网址和字段不会做不兼容的改动，要改就另开 `v2`。

另外还有一份和 [models.dev](https://models.dev) 格式相同的导出：`prices/v1/models-dev.json`，用它那套格式的工具可以直接读。

### 接口、变动记录和订阅

https://loop.firmiana.si/api/zh/ 是一套基于同样数据的接口说明，仍然都是静态文件：每个模型、每家厂商一个文件，各家 API
的当前状态和可用率，变动记录（模型新增和下架、调价的旧价和新价、预告调价、套餐变动、重大故障），在官方来源和模型目录上发现的新模型，官方发布说明，以及
AI 直播和发布会。另有 Atom、RSS、JSON 订阅源和一个 iCalendar 活动日历。

```sh
curl -s https://loop.firmiana.si/api/v1/changes.json | jq '.items[:5][] | [.published_at, .type, .title]'
```

只在模型目录或论坛上出现的新模型标为 `unconfirmed`（待确认），等厂商官网列出后才算确认。

## 一个 key 用全部免费大模型

[`router/`](router/) 把你手上的免费 API（Gemini、Groq、OpenRouter、魔搭、硅基流动、智谱等）合到一个 OpenAI 兼容的 key 和 base URL 后面：
自己运行 `npx loop-free-router`，或者在 https://loop.firmiana.si/prices/zh/free.html 用托管版。服务商列表在 `prices/v1/free-router.json`。

## 数据从哪来

- API 价格只取厂商自己的价格页和文档，每条都带来源网址和核对日期。云平台和路由平台的价格单独放在 `offers.json`，只作参考。
- 会员套餐取各家官网的定价页和帮助中心。
- 故障记录取各家官方状态页。没有状态页的厂商会写明，不猜。AI21 Labs（status.ai21.com）和 Inception
  （status.inceptionlabs.ai）通过这两个状态页公开的 Status API 读取。
- 新模型和发布说明，取厂商自己的来源：Gemini API 文档索引和发布说明（aistudio.google.com/llms.txt、changelog.md.txt）、
  xAI 文档索引和模型页（docs.x.ai）、Mistral 文档索引（docs.mistral.ai/llms.txt）、DeepSeek API 更新日志
  （api-docs.deepseek.com/updates.md）、智谱发布记录（docs.bigmodel.cn）、MiniMax 模型发布记录（platform.minimaxi.com）、
  Kimi API 文档索引（platform.kimi.com/docs/llms.txt）、阿里云百炼的模型上架记录（help.aliyun.com），OpenAI、Anthropic、
  Google、Mistral、xAI 官方 Python SDK 在 GitHub 上的发布订阅源，OpenAI 新闻订阅源，Google AI 博客和开发者博客订阅源，
  通义千问博客订阅源。读的都是这些网站专门给程序读的 Markdown、llms.txt 和订阅源。
- 新模型的早期线索，在厂商官网列出之前标为待确认：OpenRouter 的公开模型列表（openrouter.ai/api/v1/models）、
  models.dev（models.dev/api.json）、厂商自己的 Hugging Face 组织下的新仓库（huggingface.co/api/models），以及
  Hacker News 上提到模型名、60 分以上的帖子（通过公开的 Algolia 接口 hn.algolia.com）。只记名字、时间和链接。
- 社区热帖，只收提到模型或厂商、讨论多的：Hacker News（60 分以上）、V2EX 公开 API v1（openai、claude、gemini、
  deepseek、grok、localllm 节点和热门榜，20 条回复以上）、掘金人工智能分类（阅读 800 以上，用掘金网页自己用的公开
  列表接口）、DEV 社区（api/articles，30 个点赞以上）。不读：Reddit 和 Lobsters（robots.txt 不允许）、LINUX DO
  （要过浏览器验证才能访问）。
- 更多官方更新、开源发布和媒体，每个源都有关键词过滤和每日上限，不会一个源刷屏：Claude 平台、xAI、Perplexity、Groq、
  Together、Fireworks、Cerebras 的更新日志（Markdown 文档），Vertex AI、Mistral、Cohere、DeepMind、Azure 更新、AWS
  What's New（Bedrock）、NVIDIA、Meta 工程博客的订阅源；官方 SDK 以及 vLLM、SGLang、llama.cpp、Ollama、Transformers、
  LangChain、Vercel AI SDK、Codex、Gemini CLI 的 GitHub 发布订阅源（跳过预发布版）；Hugging Face、Google Research、
  微软研究院、BAIR 博客，The Verge、TechCrunch、Ars Technica、Simon Willison、量子位、少数派（只收提到模型或厂商的）。
  完整列表和读取间隔见 `news/v1/sources.json`。只在浏览器里才显示内容的页面（火山方舟、百度千帆、腾讯混元、讯飞、商汤、
  零一万物、硅基流动、OpenAI 更新日志）和没有订阅源的网站（Anthropic 和 xAI 新闻、Meta AI 博客、机器之心、36氪）不读。
- 直播和发布会：取主办方自己的活动页，人工录入并写明核对日期（例如 aws.amazon.com/events/reinvent、nvidia.com/gtc）。
  YouTube 订阅源不读：robots.txt 不允许。视频只通过平台官方的嵌入播放器播放，点了才加载。

官网上找不到的值留空，并列进 `unverified`。

## 推送到群里

在 https://loop.firmiana.si/push/zh/ 填上群机器人的地址，每有变化就推过去。支持飞书、钉钉、企业微信、Telegram、
Discord 和通用 Webhook（JSON，带 HMAC 签名）。推送服务在 [`push/server`](push/server)，也可以自己部署。

## 多久更新

| 来源 | 频率 | 原因 |
|---|---|---|
| 状态页的当前状态 | 每 1 到 5 分钟，在网页服务器上 | Statuspage 和 incident.io 的状态页是小 JSON；Google Cloud、xAI、火山引擎、DeepSeek 每 2 到 3 分钟，阿里云每 5 分钟 |
| 状态页的故障记录 | 每 5 分钟，GitHub Actions | 有故障变化才提交、才重建网站 |
| 模型列表、文档索引、发布说明 | 网页服务器每 10 分钟，GitHub 每 15 分钟 | 文件小，用条件请求；新模型一般最先出现在这里 |
| SDK 发布订阅源、官方博客订阅源 | 每 15 分钟 | 一天只变几次 |
| models.dev、阿里云模型上架页 | 每 30 分钟 | 文件大 |
| Hacker News、V2EX、掘金、DEV 社区 | 每 10 到 30 分钟 | 只收热帖 |
| 平台价格接口（OpenRouter、DeepInfra） | 每 30 分钟 | 价格变了才提交 |
| 价格页（快照） | 每小时 | 要用浏览器渲染，不宜更频繁；有变化开 issue，人核对官网后才改价格 |
| 套餐和帮助页（快照） | 每 12 小时 | 很少变；同样人工核对 |
| 直播活动页 | 每小时；开始前两小时起每 5 分钟 | 看观看页是否上线 |
| 整个网站 | 数据一变就重建，另外每天一次 | 已公布的调价到日子自动生效 |

所有读取都带普通的 User-Agent，遵守 robots.txt，同一网站一次只发一个请求，使用 ETag 和 Last-Modified，出错后退避重试。
唯一的例外是 Atlassian Statuspage 状态页的 Status API：这些页面在 robots.txt 里不让爬虫进 `/api/`，但在同一页面上公开说明了这个接口供程序使用。

## 纠错

在 [issues](https://github.com/LynShen-Team/loop/issues) 里贴出错的条目和官网链接就行。想直接改也可以：数据都是 YAML，改 `prices/data/`、`plans/data/` 下对应的文件，跑一遍

```sh
npm ci && npm run build
```

构建会按 schema 校验，通过了再提 PR。来源只认官方页面。

## 旧网址

这个仓库由 `llm-pricebook`、`ai-plans`、`llm-uptime` 三个项目合并而来，旧仓库已归档。旧的 `lynshen-team.github.io/...` 网页会跳到新网址；旧的数据网址（比如 `lynshen-team.github.io/llm-pricebook/v1/models.json`）保留到 2027-03-31，之后不再提供，请换成上面的新网址。

## 许可证

数据 [CC BY 4.0](DATA_LICENSE.md)，代码 [MIT](LICENSE)。`prices/site/icons/` 里的厂商图标沿用它们自己的许可证。

Made by LynShen-Team
