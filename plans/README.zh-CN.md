# AI 会员对比（AI Plans）

**面向个人的 AI 会员套餐开放数据：ChatGPT、Claude、Gemini、Grok、Perplexity、Cursor、GitHub Copilot、Kimi、通义/百炼、智谱、MiniMax 等的价格、包含模型和用量额度，每一项都链接到厂商官网。**

[English](README.md) · 网站：**https://loop.firmiana.si/plans/zh/**

## 固定网址

| 文件 | 网址 |
|---|---|
| 全部套餐（JSON） | https://loop.firmiana.si/plans/v1/plans.json |
| 全部套餐（CSV，每个价格一行） | https://loop.firmiana.si/plans/v1/plans.csv |
| `plans.json` 的 Schema | https://loop.firmiana.si/plans/v1/plans.schema.json |
| 源文件 Schema | https://loop.firmiana.si/plans/v1/vendor.schema.json |

`v1` 网址结构不变：只会加字段，不改名、不删字段。字段说明见 [README.md](README.md#fixed-urls)。

## 数据口径

- **只认官方来源**：厂商自己域名下的定价页、帮助中心和官方公告。来源网址不在厂商域名内，校验直接报错。
- **原币种**：`monthly`、`annual` 是官网标的价格和币种（海外多为美元，国内为人民币），不换算冒充官方价。
- **换算另放**：`converted` 按欧洲央行 `fx.date` 当天参考汇率换成美元/人民币/欧元，只用于比较。
- **`annual` 是一年总价**，不是“按年付折合每月”。`null` 表示该档不卖年付。
- **地区价**：只有官网公布的才写（`region` 不是 `global` 的行）。应用商店、结算页的各国价格不收。
- **待核实**：官网没写清楚的金额写 `"unverified"`，模型/额度/功能行标 `unverified: true`，不猜。
- **额度照官网原话**：很多家只给倍数（“Pro 的 5 倍”）或区间，不给条数，数据保留原话，不自己编数字。
- **`quota`**：官网写了具体数目的（如每月 300 次高级请求、1,000 点），另记成 `{ amount, unit, per }`，用于编程工具对比和排序；只给倍数的不填。
- **同一个订阅两个产品**：ChatGPT 和 Codex、Claude 和 Claude Code 是同一份会员，两边各列一次、价格相同，方便按“聊天/编程”分别筛选。

## 每 12 小时检查

GitHub Actions 每 12 小时（北京时间 09:47 和 21:47）打开所有官方页面，只保留带数字的行，和 `watch/snapshots/` 里上一次的快照比较。有变化就开 `page-change` 标签的 issue 并附差异；打不开的页面开 `watch-failure` issue。**它不会改数据**，由人看过官网后再改 YAML。

## 常见问题

**ChatGPT Plus 和 Claude Pro 哪个划算？**
两者月付都是 20 美元。Claude Pro 可以年付 200 美元（约合每月 16.67 美元），ChatGPT Plus 只有月付。ChatGPT Plus 含 Codex，官网按模型给了每 5 小时消息数的估算区间；Claude Pro 含 Claude Code，和 Claude 应用共用 5 小时额度和每周额度，官网不公布具体条数。哪个划算取决于你要用的模型和用量，可以对比 `openai/chatgpt/plus`、`openai/codex/plus`、`anthropic/claude/pro`、`anthropic/claude-code/pro` 的 `models` 和 `limits`。

**每月 20 美元左右能买到什么？**
网站第一屏列出月付 15–25 美元（非美元价按欧洲央行汇率换算）的全部个人套餐，模型和额度并排显示。

**国内会员能用哪些模型？**
看 `vendor_region` 为 `cn` 的套餐。Kimi 会员（Plus 及以上）写了 Kimi Code 可用的 K 系列模型；智谱 GLM Coding Plan 写了 GLM 系列模型；阿里云百炼的 Token Plan / Coding Plan 除千问外还含 DeepSeek、GLM、Kimi、MiniMax 等第三方模型；火山方舟 Coding Plan 含豆包 Seed、GLM、DeepSeek、Kimi 模型；豆包会员写了工作任务、生图、生视频用的模型；MiniMax 的 M Plan 写了文本、图片、视频、声音模型。DeepSeek 官网写明可免费使用，官方页面上没看到付费会员。官网没写清楚每档能用哪些模型的，标“待核实”。

**各国价格一样吗？**
不一样。很多厂商按地区定价，还要另加增值税或销售税。这里记录官网标价，厂商公布了地区价才另加一行。

**数据多新？**
每个价格行和每个套餐都有 `verified` 日期，是人最后一次在来源页核对的日期。每日检查一天内发现页面变化，人工核对后更新。

**数据能用吗？**
可以。数据 [CC BY 4.0](../DATA_LICENSE.md)，注明“AI Plans, https://github.com/LynShen-Team/ai-almanac”即可；代码 [MIT](../LICENSE)。

## 本地构建

```bash
npm ci
npm run validate
npm run build        # 输出到 dist/
```

欢迎纠错，见 [CONTRIBUTING.md](CONTRIBUTING.md)，请附官网链接。

属于 [AI 年鉴](../README.zh-CN.md)。
