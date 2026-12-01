# 订阅推送

年鉴里的变化，做成一份 Feed，也能直接发到你自己的群和频道。

页面：https://loop.firmiana.si/push/zh/ · [English](README.md)

## Feed

`https://loop.firmiana.si/push/v1/events.json`（Schema：`v1/events.schema.json`，Atom：`v1/events.xml`）。
只留近 30 天，新的在前。字段见英文 README 的例子。

`id` 是稳定的：同一个变化永远是同一个 id，读的人记住看过哪些 id 就行。

| type | 什么时候有 |
|---|---|
| `new` 上新 | 价格数据里出现新模型（30 天内发布的），或已收录厂商出了新套餐 |
| `price` 调价 | 模型或套餐的主价格变了，或公布了以后的新价格 |
| `retire` 下架 | 停用日历里出现新的官方停用公告，或模型被标为弃用 |
| `outage` 重大故障 | 厂商状态页标为严重，或标为较重且影响 API |
| `live` 直播开播 | 厂商官方直播开始（由其他栏目写入，见下） |

价格和套餐是每次网站构建时，跟网站上现在那一版比出来的。故障和停用公告自带日期。

其他栏目想加事件，就写 `<栏目>/dist/v1/push-events.json`，格式 `{ "events": [ … ] }`，字段一样。本栏目构建时读，
所以 `SECTIONS` 里 `push` 要排在它们后面。

## 推送

页面先发一条测试消息，发到了才保存订阅。支持：

- 飞书 / Lark 自定义机器人，签名校验可开可不开
- 钉钉自定义机器人，加签或关键词都行（每条消息里都有「年鉴」或「Almanac」）
- 企业微信群机器人
- Telegram：你自己的 bot Token 加 Chat ID（`@频道名` 或 `-100…`）
- Discord Webhook
- 任意 https Webhook：JSON POST，带签名

通用 Webhook 验签：`X-Almanac-Signature` 是 `sha256=` 加上用密钥对「`X-Almanac-Timestamp` + `.` + 原始正文」算的
HMAC-SHA256（十六进制）。密钥是你填的，没填就是订阅成功时显示的那一个，只显示一次。

一次超过三条事件会合成一条汇总消息。每条消息都带退订链接。

## 服务

[`server/`](server) 是页面背后的服务：一个 Go 程序加 SQLite。怎么自己部署见它的 README。

## 更新频率

| 内容 | 频率 |
|---|---|
| Feed | 每次网站构建：每次提交、状态更新的每 30 分钟、每天一次 |
| 推送 | 服务每 5 分钟读一次 Feed |
