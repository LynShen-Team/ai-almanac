# AI Almanac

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

## 数据从哪来

- API 价格只取厂商自己的价格页和文档，每条都带来源网址和核对日期。云平台和路由平台的价格单独放在 `offers.json`，只作参考。
- 会员套餐取各家官网的定价页和帮助中心。
- 故障记录取各家官方状态页。没有状态页的厂商会写明，不猜。

官网上找不到的值留空，并列进 `unverified`。

## 推送到群里

在 https://loop.firmiana.si/push/zh/ 填上群机器人的地址，每有变化就推过去。支持飞书、钉钉、企业微信、Telegram、
Discord 和通用 Webhook（JSON，带 HMAC 签名）。推送服务在 [`push/server`](push/server)，也可以自己部署。

## 多久更新

- 故障：每 30 分钟读一遍状态页。
- 价格页和套餐页：每天抓一次，和上次的快照比；有变化就开 issue，人核对官网后再改数据，不会自动改价格。
- OpenRouter、DeepInfra 这类有官方价格接口的平台：每 6 小时同步一次。
- 网站每天重建一次，已公布的调价到日子自动生效。

## 纠错

在 [issues](https://github.com/LynShen-Team/ai-almanac/issues) 里贴出错的条目和官网链接就行。想直接改也可以：数据都是 YAML，改 `prices/data/`、`plans/data/` 下对应的文件，跑一遍

```sh
npm ci && npm run build
```

构建会按 schema 校验，通过了再提 PR。来源只认官方页面。

## 旧网址

这个仓库由 `llm-pricebook`、`ai-plans`、`llm-uptime` 三个项目合并而来，旧仓库已归档。旧的 `lynshen-team.github.io/...` 网页会跳到新网址；旧的数据网址（比如 `lynshen-team.github.io/llm-pricebook/v1/models.json`）保留到 2027-03-31，之后不再提供，请换成上面的新网址。

## 许可证

数据 [CC BY 4.0](DATA_LICENSE.md)，代码 [MIT](LICENSE)。`prices/site/icons/` 里的厂商图标沿用它们自己的许可证。

Made by LynShen-Team
