# 订阅推送

Loop 里的变化，做成一份 Feed，也能直接发到你自己的群和频道。

页面：https://loop.firmiana.si/push/zh/ · [English](README.md)

## Feed

推送事件就是网站的变更列表 [`news/v1/changes.json`](https://loop.firmiana.si/news/v1/changes.json)（也在
`api/v1/changes.json`），按下面的规则取。推送服务直接读这份列表；本栏目把同样的事件写到
`https://loop.firmiana.si/push/v1/events.json`（Schema `v1/events.schema.json`，Atom `v1/events.xml`），给页面和想要这种格式的人用。
只留近 30 天，新的在前；`id` 沿用变更列表的 id。

| type | 来自变更列表 |
|---|---|
| `new` 上新 | `new-model`、`platform-listing`、`plan-change` 新增 |
| `price` 调价 | `price-change`、`upcoming-price`、`plan-change` 改价（按新旧价格分 `cut` 降价、`increase` 涨价、`change` 调价） |
| `retire` 下架 | `removed`、`deprecation`、`plan-change` 移除 |
| `outage` 重大故障 | `incident-opened` 中厂商标为严重、或标为较重且影响 API 的；`incident-resolved` 记为 `phase: "resolved"` |
| `live` 直播开播 | `event`（直播），按开始时间 |

只取标为 `confirmed` 的。想加新的事件，加到变更列表里（见 `news/`）。

## 推送

页面先发一条测试消息，发到了才保存订阅。支持：

- 飞书 / Lark 自定义机器人，签名校验可开可不开
- 钉钉自定义机器人，加签或关键词都行（关键词填「Loop」，每条消息里都有）
- 企业微信群机器人
- Telegram：你自己的 bot Token 加 Chat ID（`@频道名` 或 `-100…`）
- Discord Webhook
- 任意 https Webhook：JSON POST，带签名

通用 Webhook 验签：`X-Almanac-Signature` 是 `sha256=` 加上用密钥对「`X-Almanac-Timestamp` + `.` + 原始正文」算的
HMAC-SHA256（十六进制）。密钥是你填的，没填就是订阅成功时显示的那一个，只显示一次。

什么时候发：

- 上新、调价、下架合并发：最后一次变化后 5 分钟发一条，最晚第一次变化后 30 分钟。一行一项，先新模型，再上新、降价、
  涨价、调价、下线，例如 `降价｜DeepSeek · DeepSeek V4.1 Flash　输入 ¥2 → ¥1（每百万 tokens）`。最多 20 行，其余给条数和链接。
- 重大故障马上发，同一家厂商 30 分钟内只发一次。恢复消息只发给收到过故障消息的群，写明持续多久；第一次看到时已经恢复的，
  只发一条并写明已恢复。
- 直播开播马上发。
- 一次读到超过 10 条故障或直播：前 10 条逐条发，其余合成一条汇总。

消息是纯文本，第一行是 `【Loop 故障】` 这样的标题，中文订阅用北京时间、英文用 UTC，最后一行是退订链接。

**还没在真实平台上实测过。** 消息格式和签名按各平台公开的 Webhook 文档写，测试里用模拟接收端核对过。消息显示不对或被拒收，
请开 issue 或 PR。

## 服务

[`server/`](server) 是页面背后的服务：一个 Go 程序加 SQLite。怎么自己部署见它的 README。

## 更新频率

| 内容 | 频率 |
|---|---|
| Feed | 每次网站构建：每次提交、状态更新的每 30 分钟、每天一次 |
| 推送 | 服务每 5 分钟读一次 Feed |
