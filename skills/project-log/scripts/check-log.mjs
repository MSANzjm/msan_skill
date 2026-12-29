#!/usr/bin/env node
/**
 * 校验项目日志 docs/PROJECT_LOG.md 的结构、锚点、索引与字段格式。
 * 零依赖，Node.js 18+。存在错误时退出码为 1，否则为 0（警告不影响退出码）。
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const STATUS_ICONS = { '已完成': '✅', '进行中': '🚧', '已搁置': '⏸️' };
const STATUS_OPTIONS = Object.entries(STATUS_ICONS).map(([label, icon]) => `${icon} ${label}`);
const CHANGELOG_CATEGORIES = ['新增', '修复', '优化', '变更', '移除'];
const CATEGORY_ICONS = { '新增': '✨', '修复': '🐛', '优化': '⚡', '变更': '🔧', '移除': '🗑️' };
const CATEGORY_OPTIONS = CHANGELOG_CATEGORIES.map((c) => `${CATEGORY_ICONS[c]} **${c}**`).join(' / ');
const SLUG = '[a-z0-9]+(?:-[a-z0-9]+)*';
const TASK_ID_RE = new RegExp(`^task-${SLUG}$`);
const ANCHOR_SOURCE = '<a\\s+id="([^"]+)"\\s*>\\s*</a>';
const CHANGELOG_BULLET_RE = /^-\s+([^\s*]+)\s+\*\*(新增|修复|优化|变更|移除)\*\*[：:]\s*(\S.*)$/;
const INDEX_LINE_RE = new RegExp(
  `^-\\s+\\[([^\\]]+)\\]\\(#(task-${SLUG})\\)\\s*[—–-]+\\s*(\\d{4}-\\d{2}-\\d{2})\\s*[·・|｜]\\s*(\\S.*)$`
);
const FIELD_RE = /^-\s+\*\*([^*]+?)\*\*[：:]\s*(.*)$/;
const H2_RE = /^##\s+/;

function usage() {
  console.log(`用法: node check-log.mjs [日志文件路径] [--root <项目根目录>]

默认检查 <项目根目录>/docs/PROJECT_LOG.md（未指定 --root 时为当前工作目录）。
  --root <dir>   项目根目录
  -h, --help     显示帮助`);
}

function fail(message) {
  console.error(message);
  process.exit(2);
}

function parseArgs(argv) {
  const args = { root: process.cwd(), file: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') {
      usage();
      process.exit(0);
    } else if (a === '--root') {
      const v = argv[++i];
      if (!v) fail('--root 需要一个目录参数');
      args.root = path.resolve(v);
    } else if (a.startsWith('-')) {
      fail(`未知参数：${a}\n运行 node check-log.mjs --help 查看用法`);
    } else if (args.file) {
      fail(`只能指定一个日志文件路径：${a}`);
    } else {
      args.file = path.resolve(a);
    }
  }
  return args;
}

function isValidDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function anchorsIn(text) {
  return [...text.matchAll(new RegExp(ANCHOR_SOURCE, 'gi'))].map((m) => m[1]);
}

function normalizeText(value) {
  return value.normalize('NFC').replace(/\uFE0F/g, '').replace(/\s+/g, ' ').trim();
}

function normalizeStatus(value) {
  const target = normalizeText(value);
  for (const [label, icon] of Object.entries(STATUS_ICONS)) {
    if (target === normalizeText(`${icon} ${label}`)) return `${icon} ${label}`;
  }
  return null;
}

const args = parseArgs(process.argv.slice(2));
const logPath = args.file ?? path.join(args.root, 'docs', 'PROJECT_LOG.md');

if (!fs.existsSync(logPath)) {
  console.error(`找不到项目日志：${logPath}`);
  process.exit(2);
}

const raw = fs.readFileSync(logPath, 'utf8').replace(/^\uFEFF/, '');
// 把 HTML 注释替换为等长空白（保留换行与行号），避免模板注释里的示例被当作正文校验
const cleaned = raw.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '));
const lines = cleaned.split(/\r?\n/);

const issues = [];
const err = (line, msg) => issues.push({ level: 'error', line, msg });
const warn = (line, msg) => issues.push({ level: 'warn', line, msg });

function findLine(re) {
  for (let i = 0; i < lines.length; i++) if (re.test(lines[i])) return i;
  return -1;
}

function sectionEnd(start) {
  for (let i = start + 1; i < lines.length; i++) if (H2_RE.test(lines[i])) return i;
  return lines.length;
}

// ---------- 章节 ----------
const chIdx = findLine(/^##\s+月度\s*CHANGELOG/);
const wlIdx = findLine(/^##\s+开发工作日志/);

if (chIdx === -1) err(1, '缺少二级标题「## 月度 CHANGELOG（面向用户）」');
if (wlIdx === -1) err(1, '缺少二级标题「## 开发工作日志」');
if (chIdx !== -1 && wlIdx !== -1 && chIdx > wlIdx) {
  err(chIdx + 1, '「月度 CHANGELOG」应位于「开发工作日志」上方');
}

// ---------- 月度 CHANGELOG ----------
const months = [];
if (chIdx !== -1) {
  const end = sectionEnd(chIdx);
  let cur = null;
  for (let i = chIdx + 1; i < end; i++) {
    const t = lines[i].trim();
    if (!t) continue;
    if (t.startsWith('### ')) {
      const m = /^###\s+(\d{4}-\d{2})\s*$/.exec(t);
      if (!m || !/^\d{4}-(0[1-9]|1[0-2])$/.test(m[1])) {
        err(i + 1, '月份小节格式应为「### YYYY-MM」');
        cur = null;
        continue;
      }
      cur = { month: m[1], line: i + 1, itemCount: 0 };
      months.push(cur);
    } else if (t.startsWith('- ')) {
      const m = CHANGELOG_BULLET_RE.exec(t);
      if (!m) {
        err(i + 1, `CHANGELOG 条目格式应为「- ✨ **新增**：内容」（分类：${CATEGORY_OPTIONS}）`);
        continue;
      }
      if (!cur) {
        err(i + 1, 'CHANGELOG 条目不在任何月份小节下');
        continue;
      }
      if (normalizeText(m[1]) !== normalizeText(CATEGORY_ICONS[m[2]])) {
        err(i + 1, `CHANGELOG 分类「${m[2]}」应使用图标 ${CATEGORY_ICONS[m[2]]}，当前为「${m[1]}」`);
      }
      cur.itemCount += 1;
    } else if (t.startsWith('#') && !t.startsWith('### ')) {
      err(i + 1, 'CHANGELOG 区域出现未预期标题，仅允许「### YYYY-MM」');
    } else {
      warn(i + 1, 'CHANGELOG 区域存在非列表文本，确认是否应写成条目');
    }
  }
  const seenMonths = new Set();
  for (let i = 0; i < months.length; i++) {
    const m = months[i];
    if (seenMonths.has(m.month)) {
      err(m.line, `月份小节重复：${m.month}`);
    } else if (i > 0 && m.month > months[i - 1].month) {
      err(m.line, `月份应按最新在前排列：${months[i - 1].month} 之后出现 ${m.month}`);
    }
    seenMonths.add(m.month);
    if (m.itemCount === 0) warn(m.line, `月份小节 ${m.month} 没有任何 CHANGELOG 条目`);
  }
}

// ---------- 开发工作日志 ----------
const entries = [];
let indexItems = [];
let totalIncrements = 0;

if (wlIdx !== -1) {
  const end = sectionEnd(wlIdx);
  const entryStarts = [];
  for (let i = wlIdx + 1; i < end; i++) {
    if (/^###\s+/.test(lines[i])) entryStarts.push(i);
  }
  const indexEnd = entryStarts.length ? entryStarts[0] : end;

  // 任务索引
  for (let i = wlIdx + 1; i < indexEnd; i++) {
    const t = lines[i].trim();
    if (!t || /^(---|\*\*\*|___)$/.test(t)) continue;
    if (t.startsWith('- ')) {
      const m = INDEX_LINE_RE.exec(t);
      if (!m) {
        err(i + 1, '任务索引行格式应为「- [任务标题](#task-slug) — YYYY-MM-DD · ✅ 已完成」');
        continue;
      }
      indexItems.push({
        title: m[1].trim(),
        id: m[2],
        date: m[3],
        status: m[4],
        line: i + 1
      });
    } else {
      warn(i + 1, '任务索引区域出现非列表内容');
    }
  }

  const seenTitles = new Map();

  for (let k = 0; k < entryStarts.length; k++) {
    const s = entryStarts[k];
    const e = k + 1 < entryStarts.length ? entryStarts[k + 1] : end;
    const block = lines.slice(s, e);
    const lineNo = s + 1;
    const title = lines[s].replace(/^###\s+/, '').trim();
    const where = `任务「${title || '(无标题)'}」`;

    if (!title) err(lineNo, '任务标题为空');
    if (title) {
      if (seenTitles.has(title)) {
        err(lineNo, `任务标题「${title}」重复（第 ${seenTitles.get(title)} 行已有同名条目），相同任务应合并为一条`);
      } else {
        seenTitles.set(title, lineNo);
      }
    }

    const detailRel = block.findIndex((l) => /^####\s+详细记录\s*$/.test(l.trim()));
    for (let j = 1; j < block.length; j++) {
      const lt = block[j].trim();
      if (/^####\s+/.test(lt) && !/^####\s+详细记录\s*$/.test(lt)) {
        err(s + j + 1, `${where}出现未预期的四级标题「${lt}」，条目内只允许一个「#### 详细记录」`);
      }
    }

    const summary = detailRel === -1 ? block.slice(1) : block.slice(1, detailRel);
    const summaryText = summary.join('\n');

    // 任务锚点
    const mainAnchors = anchorsIn(summaryText);
    let id = null;
    if (mainAnchors.length === 0) {
      err(lineNo, `${where}缺少锚点 <a id="task-<slug>"></a>（放在标题下一行）`);
    } else {
      id = mainAnchors[0];
      if (mainAnchors.length > 1) {
        err(lineNo, `${where}摘要区出现多个锚点：${mainAnchors.join('、')}`);
      }
      if (!TASK_ID_RE.test(id)) {
        err(lineNo, `${where}锚点 id「${id}」不合规范，应为 task-<小写英文-连字符>`);
      }
    }

    // 摘要区字段
    const fields = new Map();
    for (let j = 0; j < summary.length; j++) {
      const m = FIELD_RE.exec(summary[j]);
      if (m && !fields.has(m[1].trim())) {
        fields.set(m[1].trim(), { value: m[2].trim(), idx: j });
      }
    }

    const statusF = fields.get('状态');
    let status = null;
    if (!statusF) {
      err(lineNo, `${where}缺少字段「状态」`);
    } else {
      const st = normalizeStatus(statusF.value);
      if (!st) {
        err(lineNo, `${where}状态「${statusF.value}」不合法，应为：${STATUS_OPTIONS.join('、')}`);
      } else {
        status = st;
      }
    }

    const firstF = fields.get('首次记录');
    let firstDate = null;
    if (!firstF) {
      err(lineNo, `${where}缺少字段「首次记录」`);
    } else if (!isValidDate(firstF.value)) {
      err(lineNo, `${where}首次记录格式应为 YYYY-MM-DD，当前为「${firstF.value}」`);
    } else {
      firstDate = firstF.value;
    }

    const lastF = fields.get('最近更新');
    let lastDate = null;
    if (!lastF) {
      err(lineNo, `${where}缺少字段「最近更新」`);
    } else {
      const m = /^(\d{4}-\d{2}-\d{2})(?: (\d{2}:\d{2}))?$/.exec(lastF.value);
      const timeOk = !m || !m[2] || (Number(m[2].slice(0, 2)) <= 23 && Number(m[2].slice(3)) <= 59);
      if (!m || !isValidDate(m[1]) || !timeOk) {
        err(lineNo, `${where}最近更新格式应为 YYYY-MM-DD 或 YYYY-MM-DD HH:mm，当前为「${lastF.value}」`);
      } else {
        lastDate = m[1];
      }
    }
    if (firstDate && lastDate && firstDate > lastDate) {
      err(lineNo, `${where}首次记录 ${firstDate} 晚于最近更新 ${lastDate}`);
    }

    // 要点：1–5 条
    const ypF = fields.get('要点');
    if (!ypF) {
      err(lineNo, `${where}缺少字段「要点」`);
    } else {
      const bullets = [];
      if (ypF.value) bullets.push(ypF.value);
      for (let j = ypF.idx + 1; j < summary.length; j++) {
        const line = summary[j];
        if (/^-\s+\*\*/.test(line)) break;
        const bm = /^\s+[-*]\s+(.+)$/.exec(line);
        if (bm) {
          if (bm[1].trim()) bullets.push(bm[1].trim());
        } else if (line.trim() === '' || !line.startsWith(' ')) {
          break;
        }
      }
      if (bullets.length === 0) {
        err(lineNo, `${where}要点至少需要 1 条（子列表缩进 2 空格写成「  - 结论」）`);
      } else if (bullets.length > 5) {
        err(lineNo, `${where}要点共 ${bullets.length} 条，超过 5 条上限，请合并或压缩`);
      }
    }

    const filesF = fields.get('改动文件');
    if (!filesF || !filesF.value) {
      err(lineNo, `${where}缺少字段「改动文件」或内容为空`);
    }

    const verifyF = fields.get('验证');
    if (!verifyF || !verifyF.value) {
      err(lineNo, `${where}缺少字段「验证」或内容为空`);
    }

    const detailF = fields.get('详细记录');
    if (!detailF) {
      err(lineNo, `${where}缺少字段「详细记录」`);
    } else if (id) {
      if (!detailF.value.includes(`](#${id}-detail)`)) {
        err(lineNo, `${where}详细记录字段应链接到 [查看详情](#${id}-detail)`);
      }
    } else if (!/\]\(#[^)]+\)/.test(detailF.value)) {
      err(lineNo, `${where}详细记录字段缺少锚点链接`);
    }

    // 详细记录
    let incCount = 0;
    let detailLineCount = 0;
    if (detailRel === -1) {
      err(lineNo, `${where}缺少「#### 详细记录」小节`);
    } else {
      const detail = block.slice(detailRel + 1);
      detailLineCount = detail.length;
      const incStarts = [];
      for (let j = 0; j < detail.length; j++) {
        if (/^#####\s+/.test(detail[j])) incStarts.push(j);
      }
      const head = incStarts.length ? detail.slice(0, incStarts[0]) : detail;
      const detailAnchors = anchorsIn(head.join('\n'));
      const expectedDetailId = id ? `${id}-detail` : 'task-<slug>-detail';
      if (detailAnchors.length === 0) {
        err(lineNo, `${where}详细记录缺少锚点 <a id="${expectedDetailId}"></a>`);
      } else if (id && detailAnchors[0] !== expectedDetailId) {
        err(lineNo, `${where}详细记录锚点应为「${expectedDetailId}」，当前为「${detailAnchors[0]}」`);
      }
      if (detailAnchors.length > 1) {
        err(lineNo, `${where}详细记录头部出现多个锚点：${detailAnchors.join('、')}`);
      }

      incCount = incStarts.length;
      totalIncrements += incCount;
      if (incCount === 0) {
        err(lineNo, `${where}详细记录至少需要 1 条增量「##### YYYY-MM-DD ｜ 本次增量标题」`);
      }
      let prevDate = null;
      for (let q = 0; q < incStarts.length; q++) {
        const start = incStarts[q];
        const stop = q + 1 < incStarts.length ? incStarts[q + 1] : detail.length;
        const incLine = s + detailRel + 1 + start + 1;
        const hm = /^#####\s+(\d{4}-\d{2}-\d{2})(?:\s*[｜|]\s*(.+))?$/.exec(detail[start].trim());
        if (!hm) {
          err(incLine, `${where}增量标题格式应为「##### YYYY-MM-DD ｜ 本次增量标题」`);
          continue;
        }
        const d = hm[1];
        if (!isValidDate(d)) err(incLine, `${where}增量日期不合法：${d}`);
        if (prevDate && d > prevDate) {
          err(incLine, `${where}详细记录应按最新在前排列：${prevDate} 之后出现较新的 ${d}`);
        }
        prevDate = d;
        if (!hm[2] || !hm[2].trim()) warn(incLine, `${where}增量标题缺少标题描述`);
        const incBody = detail.slice(start + 1, stop).join('\n');
        if (!/^\s*[-*]\s+\S/m.test(incBody)) {
          err(incLine, `${where}增量记录内容为空，缺少列表说明`);
        }
        if (!/\*\*改动\*\*/.test(incBody)) {
          err(incLine, `${where}增量记录缺少必填项「改动」`);
        }
        if (!/\*\*背景\s*\/\s*原因\*\*/.test(incBody)) {
          warn(incLine, `${where}增量记录建议包含「背景 / 原因」`);
        }
        if (!/\*\*验证\*\*/.test(incBody)) {
          warn(incLine, `${where}增量记录建议包含「验证」`);
        }
      }
      if (incCount > 4) {
        warn(lineNo, `${where}详细记录已有 ${incCount} 次增量，超过 4 次，建议把旧增量压缩为阶段小结`);
      }
      if (detailLineCount > 120) {
        warn(lineNo, `${where}详细记录约 ${detailLineCount} 行，超过约 120 行，建议压缩旧增量`);
      }
    }
    if (block.length > 60) {
      warn(lineNo, `${where}共 ${block.length} 行，超过约 60 行，建议按规则压缩`);
    }

    entries.push({ title, id, line: lineNo, status, lastDate, incCount });
  }

  // 索引与条目一致性
  const entryById = new Map(entries.filter((x) => x.id).map((x) => [x.id, x]));
  const indexSeen = new Set();
  for (const it of indexItems) {
    if (indexSeen.has(it.id)) err(it.line, `任务索引中「${it.id}」重复出现`);
    indexSeen.add(it.id);
    if (!isValidDate(it.date)) err(it.line, `任务索引日期不合法：${it.date}`);
    const ent = entryById.get(it.id);
    if (!ent) {
      err(it.line, `任务索引指向不存在的任务锚点「${it.id}」`);
      continue;
    }
    if (ent.title !== it.title) {
      err(it.line, `任务索引标题「${it.title}」与条目「${ent.title}」不一致`);
    }
    const idxStatus = normalizeStatus(it.status);
    if (!idxStatus) {
      err(it.line, `任务索引状态「${it.status}」不合法，应为：${STATUS_OPTIONS.join('、')}`);
    } else if (ent.status && normalizeText(idxStatus) !== normalizeText(ent.status)) {
      err(it.line, `任务索引状态「${idxStatus}」与条目状态「${ent.status}」不一致`);
    }
    if (ent.lastDate && it.date !== ent.lastDate) {
      err(it.line, `任务索引日期 ${it.date} 与条目最近更新日期 ${ent.lastDate} 不一致`);
    }
  }
  for (const ent of entries) {
    if (ent.id && !indexSeen.has(ent.id)) {
      err(ent.line, `${`任务「${ent.title}」`}缺少对应的任务索引行（应在索引中补一行）`);
    }
  }
  const idxOrder = indexItems.map((x) => x.id).filter((x) => entryById.has(x));
  const entOrder = entries.map((x) => x.id).filter((x) => x && indexSeen.has(x));
  const idxComparable = idxOrder.filter((v, i) => idxOrder.indexOf(v) === i);
  const entComparable = entOrder.filter((v, i) => entOrder.indexOf(v) === i);
  if (idxComparable.join('|') !== entComparable.join('|')) {
    err(entries.length ? entries[0].line : 1, '任务索引顺序应与任务条目顺序一致（均为最新在前）');
  }
}

// ---------- 全局锚点与内部链接 ----------
const allAnchors = new Map();
for (let i = 0; i < lines.length; i++) {
  for (const id of anchorsIn(lines[i])) {
    if (allAnchors.has(id)) {
      err(i + 1, `锚点 id「${id}」重复（另见第 ${allAnchors.get(id)} 行），锚点必须唯一且不得复用`);
    } else {
      allAnchors.set(id, i + 1);
    }
  }
}
for (let i = 0; i < lines.length; i++) {
  for (const m of lines[i].matchAll(/\]\(#([^)\s]+)\)/g)) {
    const target = m[1];
    if (!allAnchors.has(target)) {
      err(i + 1, `内部链接「#${target}」找不到对应的显式锚点 <a id="${target}"></a>`);
    }
  }
}

// ---------- 输出 ----------
issues.sort((a, b) => a.line - b.line || (a.level === 'error' ? -1 : 1));
for (const it of issues) {
  console.log(`${it.level === 'error' ? '[错误]' : '[警告]'} 第 ${it.line} 行：${it.msg}`);
}
const errorCount = issues.filter((x) => x.level === 'error').length;
const warnCount = issues.filter((x) => x.level === 'warn').length;
console.log('');

if (errorCount > 0) {
  console.error(`校验未通过：${errorCount} 个错误，${warnCount} 个警告（${logPath}）`);
  process.exit(1);
}
console.log(`校验通过：${months.length} 个月份，${entries.length} 个任务，${totalIncrements} 条增量记录，${warnCount} 个警告（${logPath}）`);
