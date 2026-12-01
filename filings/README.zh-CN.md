# 生成式 AI 备案清单

国家网信办公布的全部生成式人工智能服务备案（备案）和登记（登记）信息，整理成一份可搜索的清单。截至 2026 年 10 月 31 日：备案 1245 款，登记 955 款。

**网站：** https://loop.firmiana.si/filings/zh/ · **English:** [README.md](README.md)

- **备案**：按《生成式人工智能服务管理暂行办法》在国家网信办备案的模型服务，含单独公布的手机端侧、拟人化互动服务。
- **登记**：通过 API 调用已备案模型的应用或功能，由地方网信办登记。
- 名称、单位、属地、编号、时间都照官方文件原样，每条都链接到它所在的 PDF。

## 使用数据

| 文件 | 网址 |
|---|---|
| 全部条目和批次（JSON） | `https://loop.firmiana.si/filings/v1/filings.json` |
| 全部条目（CSV，UTF-8 带 BOM，Excel 可直接打开） | `https://loop.firmiana.si/filings/v1/filings.csv` |
| JSON Schema | `https://loop.firmiana.si/filings/v1/filings.schema.json` |

字段说明见 [README.md](README.md#use-the-data)。

## 来源和更新

来源：[国家互联网信息办公室关于发布生成式人工智能服务已备案信息的公告](https://www.cac.gov.cn/2024-04/02/c_1713729983803145.htm) 及其附件，每批一个 PDF。

网信办大约两个月公布一批。每周一 02:40 UTC 用条件请求检查一次公告页；出现新附件就读取 PDF，检查（官方序号必须连续、各字段不为空）后写入
`data/batches/<年-月>.json`。检查不通过会开 `filings-fetch-failure` 标签的 issue，不写入数据。

2200 条里有 17 条的编号在官方 PDF 的文字层里就不完整，原样保留并标为 `unverified`。
