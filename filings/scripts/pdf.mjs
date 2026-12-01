// Read one attachment (PDF) of the CAC generative-AI filing announcement into rows.
// The PDFs are tables with a title line per table ("生成式人工智能服务已备案信息", "…已登记信息",
// "提供手机端侧…", "拟人化互动…", "…已备案变更信息") and a header row (序号 属地 大模型名称 备案单位 备案编号 备案时间 …).
// Cells wrap over several lines. Each text item goes to the column whose header centre is nearest to its own centre,
// and to the row whose 序号 is nearest vertically. Throws when the layout is not recognised.
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

const COLS = [
  ['seq', /^序号$/],
  ['region', /^属地$/],
  ['name', /名称$|^大模型$/],
  ['org', /单位$/],
  ['id', /编号$|备案号$/],
  ['date', /^(备案|登记)时间$/],
  ['scene', /^适用场景$/],
  ['changed', /^变更时间$/],
];

function tableType(title) {
  if (/变更/.test(title)) return 'change';
  if (/登记/.test(title)) return 'registration';
  if (/端侧/.test(title)) return 'filing:device';
  if (/拟人化/.test(title)) return 'filing:companion';
  return 'filing';
}

// 属地 values: provinces and the national SASAC entry. Used to tell region text from name text that wraps leftwards
// into the region column, and to mend a region split across two rows.
export const REGIONS = ['北京市', '天津市', '上海市', '重庆市', '河北省', '山西省', '辽宁省', '吉林省', '黑龙江省', '江苏省', '浙江省', '安徽省', '福建省', '江西省', '山东省', '河南省', '湖北省', '湖南省', '广东省', '海南省', '四川省', '贵州省', '云南省', '陕西省', '甘肃省', '青海省', '台湾省', '内蒙古自治区', '广西壮族自治区', '西藏自治区', '宁夏回族自治区', '新疆维吾尔自治区', '新疆生产建设兵团', '国资委', '中央企业'];

function fixRegions(rows) {
  const text = (r) => r.cells.region.slice().sort((a, b) => b.y - a.y || a.x - b.x).map((i) => i.s.trim()).join('');
  // A region cut in two by the row split ("广西壮族自治" + "区" in the next row): move the tail back.
  rows.forEach((r, k) => {
    const t = text(r);
    if (REGIONS.includes(t)) return;
    const full = REGIONS.find((R) => R.startsWith(t) && t.length >= 2);
    if (!full) return;
    const tail = full.slice(t.length);
    for (const n of [rows[k + 1], rows[k - 1]].filter(Boolean)) {
      const it = n.cells.region.find((i) => i.s.trim() === tail);
      if (it) {
        n.cells.region.splice(n.cells.region.indexOf(it), 1);
        r.cells.region.push(it);
        return;
      }
    }
  });
  // Anything in the region column that is not part of the region belongs to the name.
  for (const r of rows) {
    const t = text(r);
    if (REGIONS.includes(t)) continue;
    const chars = t.replace(/[“”"「」\s]/g, '');
    const R = REGIONS.filter((x) => [...x].every((c) => chars.includes(c))).sort((a, b) => b.length - a.length)[0];
    if (!R) continue;
    const keep = [];
    for (const it of r.cells.region) {
      const s = it.s.trim();
      if ([...s].every((c) => R.includes(c))) keep.push(it);
      else if ([...s].some((c) => R.includes(c))) {
        // Mixed item: split it; the non-region part keeps the item's position for ordering.
        const inR = [...s].filter((c) => R.includes(c)).join('');
        const rest = [...s].filter((c) => !R.includes(c)).join('');
        keep.push({ ...it, s: inR });
        r.cells.name.push({ ...it, s: rest, x: s.indexOf(rest[0]) > 0 ? it.x + it.w : it.x - 1 });
      } else r.cells.name.push(it);
    }
    r.cells.region = keep;
  }
}

const isAscii = (s) => /^[\x21-\x7e]/.test(s);
function joinCell(items) {
  items.sort((a, b) => b.y - a.y || a.x - b.x);
  let out = '';
  let prev = null;
  for (const it of items) {
    const s = it.s.trim();
    if (!s) continue;
    // Same line, both sides Latin: keep a space ("Xiaomi miclaw"); otherwise CJK wraps join directly.
    if (prev && Math.abs(prev.y - it.y) <= 2 && /[A-Za-z0-9]$/.test(out) && isAscii(s)) out += ' ';
    out += s;
    prev = it;
  }
  return out.replace(/\s+/g, ' ').trim();
}

export async function parsePdf(data) {
  const doc = await getDocument({ data: new Uint8Array(data), useSystemFonts: true, disableFontFace: true, isEvalSupported: false, verbosity: 0 }).promise;
  const tables = [];
  let cur = null;
  let period = null;
  let cols = null;
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const items = (await page.getTextContent()).items
      .filter((it) => it.str && it.str.trim())
      .map((it) => ({ s: it.str, x: it.transform[4], y: it.transform[5], w: it.width }));
    // Lines, top to bottom.
    const lines = [];
    for (const it of [...items].sort((a, b) => b.y - a.y)) {
      const l = lines.find((q) => Math.abs(q.y - it.y) <= 2);
      if (l) l.items.push(it);
      else lines.push({ y: it.y, items: [it] });
    }
    for (const l of lines) l.text = l.items.sort((a, b) => a.x - b.x).map((i) => i.s).join('').replace(/\s+/g, '');
    const headIdx = lines.findIndex((l) => /^序号/.test(l.text) && /属地/.test(l.text));
    let headY = Infinity;
    if (headIdx >= 0) {
      const head = lines[headIdx];
      headY = head.y;
      // Title and period above the header, if this page starts a new table.
      const above = lines.slice(0, headIdx).map((l) => l.text);
      const title = above.find((t) => /生成式人工智能/.test(t));
      const per = above.find((t) => /^[（(].*月[）)]$/.test(t));
      if (per) period = per.replace(/[（）()]/g, '');
      // "应用 / 功能名称" can come as three items; the last one names the column.
      const labels = head.items.filter((it) => !/^(应用|\/|应用\s*\/)$/.test(it.s.trim()));
      cols = labels.map((it) => {
        const c = COLS.find(([, re]) => re.test(it.s.trim()));
        return c ? { key: c[0], cx: it.x + it.w / 2 } : null;
      });
      if (cols.some((c) => !c)) throw new Error(`page ${p}: unknown header ${head.items.map((i) => i.s).join(' ')}`);
      const keys = cols.map((c) => c.key).join(',');
      const regHead = /登记/.test(head.text);
      // A new table starts with a title or period line above the header, or a different header.
      if (title || per || !cur || cur.keys !== keys || (regHead && cur.type !== 'registration')) {
        cur = { type: title ? tableType(title) : regHead ? 'registration' : null, title: title || '', period, keys, rows: [] };
        tables.push(cur);
      }
    } else if (!cols) throw new Error(`page ${p}: no header row`);
    const seqCol = cols.find((c) => c.key === 'seq');
    const footer = new Set(lines.filter((l) => /^第\d+页[，,]?共\d+页$/.test(l.text)).flatMap((l) => l.items));
    const body = items.filter((it) => it.y < headY - 3 && !footer.has(it));
    const nearest = (it) => cols.reduce((a, c) => (Math.abs(c.cx - (it.x + it.w / 2)) < Math.abs(a.cx - (it.x + it.w / 2)) ? c : a));
    const anchors = body.filter((it) => nearest(it) === seqCol && /^\d+$/.test(it.s.trim())).sort((a, b) => b.y - a.y);
    // Footer line ("第 1 页，共 24 页") sits low on the page; anything far below the last row is dropped.
    const rows = anchors.map((a) => ({ y: a.y, cells: Object.fromEntries(cols.map((c) => [c.key, []])) }));
    for (const it of body) {
      if (!rows.length) break;
      const r = rows.reduce((a, b) => (Math.abs(b.y - it.y) < Math.abs(a.y - it.y) ? b : a));
      if (Math.abs(r.y - it.y) > 40) continue;
      r.cells[nearest(it).key].push(it);
    }
    fixRegions(rows);
    // Ids wrap over two or three lines and the rows are tight, so id lines can land in the wrong row. Read the id
    // column as one stream (plus digit fragments that spill into the date column) and cut it after each number.
    const idCol = cols.find((c) => c.key === 'id');
    const dateCol = cols.find((c) => c.key === 'date');
    if (idCol && rows.length) {
      const top = rows[0].y + 40;
      const stream = body.filter((it) => it.y <= top && (nearest(it) === idCol || (nearest(it) === dateCol && /^(-|\d{2,6}|S\d{1,4})$/.test(it.s.trim()))));
      const lineOf = [];
      for (const it of stream.sort((a, b) => b.y - a.y)) {
        const l = lineOf.find((q) => Math.abs(q.y - it.y) <= 2);
        if (l) l.items.push(it);
        else lineOf.push({ y: it.y, items: [it] });
      }
      const text = lineOf.map((l) => l.items.sort((a, b) => a.x - b.x).map((i) => i.s).join('')).join('').replace(/\s+/g, '');
      const ids = text.match(/.+?(?:\d{8}S\d{4}|\d{12}|\d{8})(?=[A-Za-z]|$)/g) || [];
      if (ids.length === rows.length) {
        rows.forEach((r, k) => {
          r.idText = ids[k];
          r.cells.date = r.cells.date.filter((it) => !/^(-|\d{2,6}|S\d{1,4})$/.test(it.s.trim()));
        });
      }
    }
    for (const r of rows) cur.rows.push({ ...Object.fromEntries(Object.entries(r.cells).map(([k, v]) => [k, joinCell(v)])), ...(r.idText ? { id: r.idText } : {}) });
  }
  // Tables without a readable title: registration ids end in "S" and four digits (20260901S0210).
  for (const t of tables) {
    if (t.type) continue;
    const reg = t.rows.filter((r) => /\d{6,8}\s*S\s*\d{3,4}$/.test(r.id || '')).length;
    t.type = reg > t.rows.length / 2 ? 'registration' : 'filing';
  }
  // Same kind of table continued across a page break without a header change.
  return tables.filter((t) => t.rows.length);
}
