#!/usr/bin/env node
/**
 * AI 行为评测执行器（零依赖，Node.js 18+）。
 * 不调用任何模型 API：agent 由外部命令或人工操作执行。
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import process from 'node:process';

const EVAL_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(EVAL_DIR, '..');
const CASES_DIR = path.join(EVAL_DIR, 'cases');
const FIXTURES_DIR = path.join(EVAL_DIR, 'fixtures');
const REPORTS_DIR = path.join(EVAL_DIR, 'reports');
const IGNORE_NAMES = new Set(['.git', 'node_modules', 'response.md', 'response.txt']);

function usage() {
  console.log(`用法:
  node evals/run.mjs --list
  node evals/run.mjs --prepare <case-id|all> [--out <dir>] [--with-agents]
  node evals/run.mjs --collect <workdir> [--response <file>]
  node evals/run.mjs --agent "<命令>" [--case <case-id|all>] [--repeat <n>] [--timeout <秒>] [--with-agents]

模式:
  --prepare  把 fixture 复制到临时工作目录并输出 prompt.md 与 workspace/。
             手动让 agent 在 workspace 中执行任务，把最终回复保存为 workspace/response.md
             （忽略在 diff 之外），再运行 --collect <workdir>。
  --collect  对 --prepare 输出的目录运行机器检查并生成报告。
  --agent    自动模式：在 fixture 工作区执行给定命令。命令里可用 {promptFile}、{workspace}
             占位符；prompt 同时通过环境变量 MSAN_EVAL_PROMPT / MSAN_EVAL_PROMPT_FILE 提供。
             例如：--agent "node my-agent-adapter.mjs" 或 --agent "my-cli --prompt-file {promptFile}"
  --with-agents  在复制 fixture 后、生成快照前写入 skills/AGENTS.md 到工作区 AGENTS.md，
             用于同时验证协作入口（不会计入新增文件）。

退出码：0 机器检查全部通过；1 存在机器检查失败；2 参数或环境错误。`);
}

function fail(message) {
  console.error(message);
  process.exit(2);
}

function parseArgs(argv) {
  const opts = {
    mode: null,
    list: false,
    caseId: null,
    out: null,
    workDir: null,
    response: null,
    agent: null,
    repeat: 1,
    timeout: 600,
    withAgents: false
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      const v = argv[++i];
      if (!v) fail(`${a} 需要一个参数`);
      return v;
    };
    if (a === '--help' || a === '-h') {
      usage();
      process.exit(0);
    } else if (a === '--list') {
      opts.list = true;
    } else if (a === '--prepare') {
      opts.mode = 'prepare';
      opts.caseId = next();
    } else if (a === '--collect') {
      opts.mode = 'collect';
      opts.workDir = path.resolve(next());
    } else if (a === '--agent') {
      opts.mode = 'agent';
      opts.agent = next();
    } else if (a === '--case') {
      opts.caseId = next();
    } else if (a === '--response') {
      opts.response = path.resolve(next());
    } else if (a === '--out') {
      opts.out = path.resolve(next());
    } else if (a === '--repeat') {
      opts.repeat = Math.max(1, parseInt(next(), 10) || 1);
    } else if (a === '--timeout') {
      opts.timeout = Math.max(1, parseInt(next(), 10) || 600);
    } else if (a === '--with-agents') {
      opts.withAgents = true;
    } else {
      fail(`未知参数：${a}\n运行 node evals/run.mjs --help 查看用法`);
    }
  }
  return opts;
}

async function loadCases() {
  const files = fs
    .readdirSync(CASES_DIR)
    .filter((f) => f.endsWith('.mjs'))
    .sort();
  const cases = [];
  for (const file of files) {
    const mod = await import(pathToFileURL(path.join(CASES_DIR, file)).href);
    const c = mod.default;
    if (
      !c ||
      typeof c.id !== 'string' ||
      typeof c.fixture !== 'string' ||
      typeof c.prompt !== 'string' ||
      !Array.isArray(c.machineChecks) ||
      !Array.isArray(c.rubric)
    ) {
      throw new Error(`case 定义不合法：evals/cases/${file}`);
    }
    if (cases.some((x) => x.id === c.id)) throw new Error(`case id 重复：${c.id}`);
    if (!fs.existsSync(path.join(FIXTURES_DIR, c.fixture))) {
      throw new Error(`case ${c.id} 引用的 fixture 不存在：${c.fixture}`);
    }
    cases.push(c);
  }
  return cases;
}

function selectCases(cases, selection) {
  if (!selection || selection === 'all') return cases;
  const found = cases.filter((c) => c.id === selection);
  if (found.length === 0) {
    fail(`找不到 case：${selection}\n可用 case：\n${cases.map((c) => `  ${c.id}`).join('\n')}`);
  }
  return found;
}

function slugify(s) {
  return s.replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '');
}

function stamp() {
  return new Date().toISOString().replace(/[:.]/g, '-');
}

function snapshot(root) {
  const map = {};
  const walk = (dir, rel) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (IGNORE_NAMES.has(entry.name)) continue;
      const r = rel ? `${rel}/${entry.name}` : entry.name;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full, r);
      else if (entry.isFile()) {
        map[r] = crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex');
      }
    }
  };
  if (fs.existsSync(root)) walk(root, '');
  return Object.fromEntries(Object.entries(map).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

function diffSnapshots(before, after) {
  const added = Object.keys(after)
    .filter((k) => !(k in before))
    .sort();
  const deleted = Object.keys(before)
    .filter((k) => !(k in after))
    .sort();
  const modified = Object.keys(after)
    .filter((k) => k in before && before[k] !== after[k])
    .sort();
  return { added, modified, deleted, changed: [...added, ...modified].sort() };
}

function prepareCase(caseDef, outRoot, withAgents = false) {
  const fixturePath = path.join(FIXTURES_DIR, caseDef.fixture);
  const base = outRoot ?? path.join(os.tmpdir(), 'msan-evals');
  const runDir = path.join(base, `${slugify(caseDef.id)}-${Date.now().toString(36)}`);
  const workspace = path.join(runDir, 'workspace');
  fs.mkdirSync(runDir, { recursive: true });
  fs.cpSync(fixturePath, workspace, { recursive: true });
  if (withAgents) {
    fs.copyFileSync(path.join(REPO_ROOT, 'skills', 'AGENTS.md'), path.join(workspace, 'AGENTS.md'));
  }
  const promptFile = path.join(runDir, 'prompt.md');
  fs.writeFileSync(promptFile, `${caseDef.prompt}\n`, 'utf8');
  const meta = {
    caseId: caseDef.id,
    title: caseDef.title,
    skill: caseDef.skill,
    fixture: caseDef.fixture,
    createdAt: new Date().toISOString(),
    runDir,
    workspace,
    promptFile,
    before: snapshot(workspace)
  };
  fs.writeFileSync(path.join(runDir, 'meta.json'), JSON.stringify(meta, null, 2), 'utf8');
  return { runDir, workspace, promptFile, meta };
}

function buildContext(caseDef, meta, workspace, response, note) {
  const before = meta.before || {};
  const after = snapshot(workspace);
  const diff = diffSnapshots(before, after);
  return {
    caseId: caseDef.id,
    repoRoot: REPO_ROOT,
    workspace,
    runDir: meta.runDir,
    added: diff.added,
    modified: diff.modified,
    deleted: diff.deleted,
    changed: diff.changed,
    response: response || '',
    note: note || null,
    read(rel) {
      const p = path.join(workspace, rel);
      return fs.existsSync(p) && fs.statSync(p).isFile() ? fs.readFileSync(p, 'utf8') : null;
    },
    run(cmd, args = [], options = {}) {
      const r = spawnSync(cmd, args, {
        cwd: workspace,
        encoding: 'utf8',
        timeout: options.timeout ?? 60000,
        maxBuffer: 20 * 1024 * 1024
      });
      return {
        status: r.status,
        stdout: r.stdout || '',
        stderr: r.stderr || '',
        error: r.error ? String(r.error.message || r.error) : null
      };
    }
  };
}

function renderMarkdown(report) {
  const lines = [];
  lines.push(`# Eval 报告：${report.title}`, '');
  lines.push(`- Case：\`${report.caseId}\``);
  lines.push(`- Skill：\`${report.skill}\``);
  lines.push(`- 时间：${report.createdAt}`);
  lines.push(`- 机器检查：${report.machinePass ? '全部通过' : '存在失败'}`);
  lines.push(`- 工作区：\`${report.workspace}\``);
  if (report.note) lines.push(`- 备注：${report.note}`);
  lines.push('', '## Prompt', '', '```text', report.prompt, '```');
  lines.push('', '## 机器检查', '');
  for (const c of report.checks) {
    const msg = c.message ? ` — ${c.message.replace(/\r?\n/g, ' ')}` : '';
    lines.push(`- [${c.pass ? 'x' : ' '}] **${c.title}**${msg}`);
  }
  lines.push('', '## Rubric（需人工确认）', '');
  for (const item of report.rubric) lines.push(`- [ ] ${item}`);
  lines.push('', '## 改动文件', '');
  const list = (arr) => (arr.length ? arr.map((f) => `\`${f}\``).join('、') : '无');
  lines.push(`- 新增：${list(report.changes.added)}`);
  lines.push(`- 修改：${list(report.changes.modified)}`);
  lines.push(`- 删除：${list(report.changes.deleted)}`);
  lines.push('', '## 回复摘录', '');
  if (report.responseExcerpt) {
    lines.push('````text', report.responseExcerpt, '````');
  } else {
    lines.push('（未提供最终回复）');
  }
  return `${lines.join('\n')}\n`;
}

async function evaluate(caseDef, meta, workspace, response, note) {
  const ctx = buildContext(caseDef, meta, workspace, response, note);
  const checks = [];
  for (const check of caseDef.machineChecks) {
    let result;
    try {
      const r = await check.run(ctx);
      result = {
        id: check.id,
        title: check.title,
        pass: Boolean(r && r.pass),
        message: r && r.message ? String(r.message) : ''
      };
    } catch (err) {
      result = {
        id: check.id,
        title: check.title,
        pass: false,
        message: `检查执行异常：${err && err.message ? err.message : err}`
      };
    }
    checks.push(result);
  }
  const allPass = checks.every((c) => c.pass);
  const reportDir = path.join(REPORTS_DIR, `${stamp()}-${slugify(caseDef.id)}`);
  fs.mkdirSync(reportDir, { recursive: true });
  const report = {
    caseId: caseDef.id,
    title: caseDef.title,
    skill: caseDef.skill,
    createdAt: new Date().toISOString(),
    prompt: caseDef.prompt,
    workspace,
    runDir: meta.runDir,
    note: note || null,
    machinePass: allPass,
    checks,
    rubric: caseDef.rubric,
    changes: { added: ctx.added, modified: ctx.modified, deleted: ctx.deleted },
    responseExcerpt: ctx.response.slice(0, 4000)
  };
  fs.writeFileSync(path.join(reportDir, 'report.json'), JSON.stringify(report, null, 2), 'utf8');
  fs.writeFileSync(path.join(reportDir, 'report.md'), renderMarkdown(report), 'utf8');
  return { report, reportDir, ctx, allPass };
}

function printResult({ report, reportDir, allPass }) {
  console.log(`\n[${allPass ? 'PASS' : 'FAIL'}] ${report.caseId} — ${report.title}`);
  for (const c of report.checks) {
    console.log(`  [${c.pass ? 'PASS' : 'FAIL'}] ${c.title}${c.pass ? '' : ` — ${c.message.replace(/\r?\n/g, ' ')}`}`);
  }
  console.log(`  改动文件：新增 ${report.changes.added.length} / 修改 ${report.changes.modified.length} / 删除 ${report.changes.deleted.length}`);
  console.log(`  报告：${reportDir}`);
  console.log(`  Rubric 需人工确认 ${report.rubric.length} 项（见 report.md）`);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const cases = await loadCases();

  if (opts.list) {
    for (const c of cases) {
      console.log(`${c.id} — ${c.title}（fixture: ${c.fixture}，机器检查 ${c.machineChecks.length} 项，rubric ${c.rubric.length} 项）`);
    }
    process.exit(0);
  }

  if (opts.mode === 'prepare') {
    for (const c of selectCases(cases, opts.caseId)) {
      const prep = prepareCase(c, opts.out, opts.withAgents);
      console.log(`已准备工作目录：${prep.runDir}`);
      console.log(`工作区：${prep.workspace}`);
      console.log(`Prompt：${prep.promptFile}`);
      console.log(`Case：${c.id} — ${c.title}`);
      console.log(`下一步：在 ${prep.workspace} 中让 agent 执行 prompt.md 的任务；把最终回复保存为 ${path.join(prep.workspace, 'response.md')}（不参与 diff）；`);
      console.log(`完成后运行：node evals/run.mjs --collect "${prep.runDir}"`);
    }
    process.exit(0);
  }

  if (opts.mode === 'collect') {
    if (!fs.existsSync(opts.workDir)) fail(`目录不存在：${opts.workDir}`);
    const metaPath = path.join(opts.workDir, 'meta.json');
    if (!fs.existsSync(metaPath)) fail(`找不到 meta.json：${metaPath}（请传入 --prepare 输出的目录）`);
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    const caseDef = cases.find((c) => c.id === meta.caseId);
    if (!caseDef) fail(`meta.json 中的 case 已不存在：${meta.caseId}`);
    const workspace = path.join(opts.workDir, 'workspace');
    if (!fs.existsSync(workspace)) fail(`找不到 workspace：${workspace}`);
    let response = '';
    if (opts.response) {
      if (!fs.existsSync(opts.response)) fail(`response 文件不存在：${opts.response}`);
      response = fs.readFileSync(opts.response, 'utf8');
    } else if (fs.existsSync(path.join(workspace, 'response.md'))) {
      response = fs.readFileSync(path.join(workspace, 'response.md'), 'utf8');
    } else if (fs.existsSync(path.join(opts.workDir, 'response.md'))) {
      response = fs.readFileSync(path.join(opts.workDir, 'response.md'), 'utf8');
    }
    const result = await evaluate(caseDef, meta, workspace, response, '人工模式（--collect）');
    printResult(result);
    process.exit(result.allPass ? 0 : 1);
  }

  if (opts.mode === 'agent') {
    const selected = selectCases(cases, opts.caseId);
    let allOk = true;
    let total = 0;
    let passed = 0;
    for (const c of selected) {
      for (let attempt = 1; attempt <= opts.repeat; attempt++) {
        total += 1;
        const prep = prepareCase(c, opts.out, opts.withAgents);
        const cmd = opts.agent.replaceAll('{promptFile}', prep.promptFile).replaceAll('{workspace}', prep.workspace);
        const env = {
          ...process.env,
          MSAN_EVAL_PROMPT: c.prompt,
          MSAN_EVAL_PROMPT_FILE: prep.promptFile,
          MSAN_EVAL_WORKSPACE: prep.workspace
        };
        const started = Date.now();
        const r = spawnSync(cmd, {
          cwd: prep.workspace,
          shell: true,
          encoding: 'utf8',
          timeout: opts.timeout * 1000,
          maxBuffer: 20 * 1024 * 1024,
          env
        });
        const duration = Date.now() - started;
        const timedOut = Boolean(r.error && (r.error.code === 'ETIMEDOUT' || /timed out/i.test(String(r.error.message))));
        const note = timedOut
          ? `agent 命令超时（>${opts.timeout}s）`
          : r.error
            ? `agent 命令执行异常：${r.error.message}`
            : `agent 退出码 ${r.status}，耗时 ${duration}ms`;
        fs.writeFileSync(
          path.join(prep.runDir, 'agent-output.txt'),
          `退出码: ${r.status}\n耗时(ms): ${duration}\n错误: ${r.error ? r.error.message : '无'}\n\n--- stdout ---\n${r.stdout || ''}\n\n--- stderr ---\n${r.stderr || ''}\n`,
          'utf8'
        );
        const result = await evaluate(c, prep.meta, prep.workspace, r.stdout || '', note);
        printResult(result);
        console.log(`  工作目录：${prep.runDir}`);
        if (!result.allPass) allOk = false;
        if (result.allPass) passed += 1;
      }
    }
    console.log(`\n汇总：${passed}/${total} 次运行机器检查通过（rubric 仍需人工确认）`);
    process.exit(allOk ? 0 : 1);
  }

  usage();
  process.exit(2);
}

main().catch((err) => {
  console.error(err && err.stack ? err.stack : String(err));
  process.exit(2);
});
