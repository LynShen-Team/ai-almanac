# AI 政策法规

中国、欧盟、美国关于人工智能的法律、规章和官方动作。只收官方来源（政府网站和官方公报）。每条有日期、一两句我们自己写的摘要和原文链接。

**网站：** https://loop.firmiana.si/policy/zh/ · **English:** [README.md](README.md)

## 使用数据

| 文件 | 网址 |
|---|---|
| 全部条目（JSON） | `https://loop.firmiana.si/policy/v1/policy.json` |
| 全部条目（CSV，UTF-8 带 BOM） | `https://loop.firmiana.si/policy/v1/policy.csv` |
| JSON Schema | `https://loop.firmiana.si/policy/v1/policy.schema.json` |

近 12 个月的条目也会进入「最新动态」（`policy/v1/news-items.json`，类型 `policy`）。字段说明见 [README.md](README.md)。

## 来源和更新

条目手工写在 [`data/items.yaml`](data/items.yaml)；`npm run validate` 会拒绝不在政府或官方公报域名上的链接。

| 内容 | 方式 |
|---|---|
| 美国联邦公报（官方 API） | 每周一 03:10 UTC 检查，列表里没有的 AI 相关文件发到 `policy-candidates` 标签的 issue 里待人工审阅 |
| 中国（网信办、国务院、工信部、信安标委）、欧盟（EUR-Lex、欧盟委员会） | 人工审阅 |

不会自动加入条目；都由人读过官方原文再写摘要。
