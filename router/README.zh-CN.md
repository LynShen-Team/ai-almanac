# Loop 路由

把你手上的各家免费大模型 key（Gemini、Groq、OpenRouter、NVIDIA、智谱、硅基流动等）合成一个 OpenAI 兼容的 key 和 base URL。
`model` 填 `auto` 时先用最强的免费模型，某家限速或额度用完就自动换下一家。服务商列表、申请 key 的地址和免费模型来自
[free-router.json](https://loop.firmiana.si/prices/v1/free-router.json)，都对照过各家官网。

[English](README.md)

## 自己运行

```sh
npx loop-free-router init   # 生成 ~/.config/loop-router/config.json，并列出每家 key 的申请地址
npx loop-free-router        # 地址 http://127.0.0.1:4141/v1，启动时打印本地 key
```

key 也可以放在环境变量里（`GROQ_API_KEY`、`GEMINI_API_KEY`、`OPENROUTER_API_KEY` 等，多个用逗号隔开）。

- `model`：`auto`、`服务商/模型`（如 `groq/openai/gpt-oss-120b`），或几家都有的模型名。`GET /v1/models` 列出全部。
  响应头 `x-loop-provider`、`x-loop-model` 说明是谁答的。
- 接口：`/v1/chat/completions`（支持流式）、`/v1/completions`、`/v1/embeddings`、`/v1/models`。

## 托管版

在 https://loop.firmiana.si/prices/zh/free.html 填上你的 key，拿到一个 Loop key（`lr-…`），base URL 是
`https://loop.firmiana.si/router/v1`。你的 key 用 Loop key 派生的密钥加密保存，我们只存 Loop key 的哈希，光拿到存储文件解不开。
另有一个小的公用池（`lrp-…`，每天几次），只放条款允许「应用用自己的 key 服务用户」的服务商。

请遵守各家条款：有的免费档只能用于开发测试，所有服务商都不允许转卖。

## 许可证

MIT。Made by LynShen-Team
