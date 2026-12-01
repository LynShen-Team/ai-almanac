# China generative AI filings

Every generative AI service filed (备案) or registered (登记) with the Cyberspace Administration of China (CAC),
as one searchable list. 1,245 filed and 955 registered up to 31 October 2026.

**Site:** https://loop.firmiana.si/filings/ · **中文：** [README.zh-CN.md](README.zh-CN.md)

- **Filed** (备案): a model service filed with the national CAC under the Interim Measures for generative AI services.
  Includes the separate lists of on-device (手机端侧) and companion-style (拟人化互动) services.
- **Registered** (登记): an app or feature that calls a filed model through its API, registered by a local CAC office.
- Names, companies, regions, numbers and dates are as printed in the official files. Each record links to the PDF it
  comes from.

## Use the data

| File | URL |
|---|---|
| All records and batches (JSON) | `https://loop.firmiana.si/filings/v1/filings.json` |
| All records (CSV, UTF-8 with BOM) | `https://loop.firmiana.si/filings/v1/filings.csv` |
| JSON Schema | `https://loop.firmiana.si/filings/v1/filings.schema.json` |

```sh
# Everything one company has filed or registered
curl -s https://loop.firmiana.si/filings/v1/filings.json | jq '.records[] | select(.org | contains("科大讯飞"))'
```

Fields of a record: `kind` (`filing` or `registration`), `scene` (`device`, `companion` or null), `seq` (序号 in the
official list), `region` (属地), `name`, `org`, `id` (备案编号 or 上线编号), `date` (备案/登记时间), `late` (补登),
`batch` and `period` (which batch published it), `source` (the PDF), `unverified` (`["id"]` when the number is cut
off in the PDF's text).

## Source and schedule

| Source | How |
|---|---|
| [国家互联网信息办公室关于发布生成式人工智能服务已备案信息的公告](https://www.cac.gov.cn/2024-04/02/c_1713729983803145.htm) and its attachments, one PDF per batch | weekly, Monday 02:40 UTC |

The CAC adds a batch about every two months. The page is fetched with a conditional request once a week; when a new
attachment appears, the PDF is read (`scripts/pdf.mjs`), checked (official numbers must run without gaps, every field
present) and committed to `data/batches/<YYYY-MM>.json`. A batch that fails the check opens an issue labelled
`filings-fetch-failure` and is not written.

Of 2,200 records, 17 have a number that is incomplete in the PDF's own text layer. They are kept as printed and
marked `unverified`.
