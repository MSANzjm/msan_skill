import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const skillDir = path.join(repoRoot, 'skills', 'project-log');
const initScript = path.join(skillDir, 'scripts', 'init-log.mjs');
const checkScript = path.join(skillDir, 'scripts', 'check-log.mjs');
const templatePath = path.join(skillDir, 'assets', 'PROJECT_LOG.template.md');
const validFixturePath = path.join(repoRoot, 'tests', 'fixtures', 'valid-log.md');

const normEol = (s) => s.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
const templateText = normEol(fs.readFileSync(templatePath, 'utf8'));
const validLog = normEol(fs.readFileSync(validFixturePath, 'utf8'));

function runNode(script, args = []) {
  const r = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
}

function withTempDir(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'msan-project-log-'));
  try {
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function replaceOnce(src, from, to) {
  const idx = src.indexOf(from);
  assert.notEqual(idx, -1, `fixture 中缺少待替换文本：${from}`);
  assert.equal(src.indexOf(from, idx + from.length), -1, `fixture 中待替换文本出现多次：${from}`);
  return src.slice(0, idx) + to + src.slice(idx + from.length);
}

function runCheckWithContent(content) {
  return withTempDir((dir) => {
    const file = path.join(dir, 'PROJECT_LOG.md');
    fs.writeFileSync(file, content, 'utf8');
    return runNode(checkScript, [file]);
  });
}

test('init-log: 从模板创建项目日志', () => {
  withTempDir((dir) => {
    const r = runNode(initScript, ['--root', dir]);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /已创建项目日志/);
    const target = path.join(dir, 'docs', 'PROJECT_LOG.md');
    assert.ok(fs.existsSync(target), '应创建 docs/PROJECT_LOG.md');
    assert.equal(normEol(fs.readFileSync(target, 'utf8')), templateText);
  });
});

test('init-log: 已存在时不覆盖，--force 才覆盖', () => {
  withTempDir((dir) => {
    const target = path.join(dir, 'docs', 'PROJECT_LOG.md');
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, '自定义内容\n', 'utf8');

    const r1 = runNode(initScript, ['--root', dir]);
    assert.equal(r1.status, 0, r1.stderr);
    assert.match(r1.stdout, /已存在，未改动/);
    assert.equal(fs.readFileSync(target, 'utf8'), '自定义内容\n');

    const r2 = runNode(initScript, ['--root', dir, '--force']);
    assert.equal(r2.status, 0, r2.stderr);
    assert.match(r2.stdout, /已覆盖项目日志/);
    assert.equal(normEol(fs.readFileSync(target, 'utf8')), templateText);
  });
});

test('init-log: --path 支持自定义路径并自动建目录', () => {
  withTempDir((dir) => {
    const custom = path.join(dir, 'custom', 'nested', 'log.md');
    const r = runNode(initScript, ['--path', custom]);
    assert.equal(r.status, 0, r.stderr);
    assert.ok(fs.existsSync(custom), '应创建自定义路径文件');
    assert.equal(normEol(fs.readFileSync(custom, 'utf8')), templateText);
  });
});

test('init-log / check-log: --help 与未知参数', () => {
  const help1 = runNode(initScript, ['--help']);
  assert.equal(help1.status, 0);
  assert.match(help1.stdout, /用法/);
  const help2 = runNode(checkScript, ['--help']);
  assert.equal(help2.status, 0);
  assert.match(help2.stdout, /用法/);
  const bad = runNode(initScript, ['--unknown-flag']);
  assert.notEqual(bad.status, 0);
});

test('check-log: 合法样例通过且无警告', () => {
  const r = runNode(checkScript, [validFixturePath]);
  assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`);
  assert.match(r.stdout, /校验通过：2 个月份，2 个任务，3 条增量记录，0 个警告/);
});

test('check-log: 找不到文件时退出码为 2', () => {
  withTempDir((dir) => {
    const r = runNode(checkScript, [path.join(dir, 'missing.md')]);
    assert.equal(r.status, 2);
    assert.match(r.stderr, /找不到项目日志/);
  });
});

test('check-log: 能识别格式、图标、索引与内容结构错误', async (t) => {
  const cases = [
    {
      name: '缺少任务锚点',
      mutate: (log) => replaceOnce(log, '<a id="task-login-timeout-fix"></a>\n', ''),
      error: /缺少锚点/
    },
    {
      name: '锚点 id 重复',
      mutate: (log) => replaceOnce(log, '<a id="task-order-filter"></a>', '<a id="task-login-timeout-fix"></a>'),
      error: /锚点 id「task-login-timeout-fix」重复/
    },
    {
      name: '索引状态缺少图标',
      mutate: (log) => replaceOnce(log, '— 2026-12-26 · ✅ 已完成', '— 2026-12-26 · 已完成'),
      error: /任务索引状态「已完成」不合法/
    },
    {
      name: '条目状态缺少图标',
      mutate: (log) => replaceOnce(log, '- **状态**：✅ 已完成', '- **状态**：已完成'),
      error: /状态「已完成」不合法/
    },
    {
      name: '状态图标与索引不一致',
      mutate: (log) => replaceOnce(log, '- **状态**：🚧 进行中', '- **状态**：⏸ 已搁置'),
      error: /任务索引状态「🚧 进行中」与条目状态「⏸️ 已搁置」不一致/
    },
    {
      name: 'CHANGELOG 分类图标错误',
      mutate: (log) => replaceOnce(log, '- ✨ **新增**：支持按日期筛选订单列表。', '- 🐛 **新增**：支持按日期筛选订单列表。'),
      error: /应使用图标 ✨/
    },
    {
      name: 'CHANGELOG 条目缺少分类图标',
      mutate: (log) => replaceOnce(log, '- ✨ **新增**：支持导出订单为 CSV。', '- **新增**：支持导出订单为 CSV。'),
      error: /CHANGELOG 条目格式应为/
    },
    {
      name: '索引标题与条目不一致',
      mutate: (log) => replaceOnce(log, '[登录超时修复](#task-login-timeout-fix)', '[登录超时](#task-login-timeout-fix)'),
      error: /任务索引标题「登录超时」与条目「登录超时修复」不一致/
    },
    {
      name: '索引顺序与条目顺序不一致',
      mutate: (log) =>
        replaceOnce(
          log,
          '- [登录超时修复](#task-login-timeout-fix) — 2026-12-26 · ✅ 已完成\n- [订单筛选](#task-order-filter) — 2026-12-20 · 🚧 进行中',
          '- [订单筛选](#task-order-filter) — 2026-12-20 · 🚧 进行中\n- [登录超时修复](#task-login-timeout-fix) — 2026-12-26 · ✅ 已完成'
        ),
      error: /任务索引顺序应与任务条目顺序一致/
    },
    {
      name: '缺少任务索引行',
      mutate: (log) => replaceOnce(log, '- [订单筛选](#task-order-filter) — 2026-12-20 · 🚧 进行中\n', ''),
      error: /任务「订单筛选」缺少对应的任务索引行/
    },
    {
      name: '缺少必填字段「验证」',
      mutate: (log) => replaceOnce(log, '- **验证**：未运行：前端尚未接入\n', ''),
      error: /缺少字段「验证」/
    },
    {
      name: '要点超过 5 条上限',
      mutate: (log) =>
        replaceOnce(
          log,
          '  - 修复 token 刷新并发导致的偶发超时，并在失败时降级为重新登录\n  - 新增并发刷新单测，覆盖 3 种竞争场景\n',
          '  - 修复 token 刷新并发导致的偶发超时，并在失败时降级为重新登录\n  - 新增并发刷新单测，覆盖 3 种竞争场景\n  - 额外要点 3\n  - 额外要点 4\n  - 额外要点 5\n  - 额外要点 6\n'
        ),
      error: /超过 5 条上限/
    },
    {
      name: '详细记录未按最新在前排列',
      mutate: (log) => replaceOnce(log, '##### 2026-12-26 ｜ 刷新失败降级为重新登录', '##### 2026-12-18 ｜ 刷新失败降级为重新登录'),
      error: /详细记录应按最新在前排列/
    },
    {
      name: '增量记录缺少必填项「改动」',
      mutate: (log) =>
        replaceOnce(
          log,
          '- **改动**：`src/auth/token.ts` 增加刷新互斥锁与共享刷新结果。',
          '- **说明**：`src/auth/token.ts` 增加刷新互斥锁与共享刷新结果。'
        ),
      error: /增量记录缺少必填项「改动」/
    },
    {
      name: '内部链接找不到锚点',
      mutate: (log) => replaceOnce(log, '[查看详情](#task-order-filter-detail)', '[查看详情](#task-order-filter-details)'),
      error: /内部链接「#task-order-filter-details」找不到对应的显式锚点/
    },
    {
      name: '日期不合法',
      mutate: (log) =>
        replaceOnce(
          log,
          '- **首次记录**：2026-12-20\n- **最近更新**：2026-12-20 18:05',
          '- **首次记录**：2026-02-30\n- **最近更新**：2026-12-20 18:05'
        ),
      error: /首次记录格式应为 YYYY-MM-DD/
    },
    {
      name: '任务标题重复（相同任务未合并）',
      mutate: (log) => replaceOnce(log, '### 订单筛选\n', '### 登录超时修复\n'),
      error: /任务标题「登录超时修复」重复/
    },
    {
      name: '缺少详细记录小节',
      mutate: (log) =>
        replaceOnce(
          log,
          '#### 详细记录\n<a id="task-login-timeout-fix-detail"></a>',
          '<a id="task-login-timeout-fix-detail"></a>'
        ),
      error: /缺少「#### 详细记录」小节/
    }
  ];

  for (const c of cases) {
    await t.test(c.name, () => {
      const r = runCheckWithContent(c.mutate(validLog));
      assert.equal(r.status, 1, `应校验失败。输出：\n${r.stdout}\n${r.stderr}`);
      assert.match(r.stdout + r.stderr, c.error);
    });
  }
});
