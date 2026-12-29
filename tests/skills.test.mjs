import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const skillsDir = path.join(repoRoot, 'skills');

const SKILLS = {
  'project-log': {
    keywords: ['记录', '日志', '项目'],
    sections: ['## 记录流程', '## 开发工作日志规则', '## 月度 CHANGELOG 规则', '## 自检清单'],
    files: [
      'SKILL.md',
      'assets/PROJECT_LOG.template.md',
      'references/format.md',
      'scripts/check-log.mjs',
      'scripts/init-log.mjs'
    ]
  },
  'anti-overengineering': {
    keywords: ['过度', '最小'],
    sections: ['## 原则一', '## 原则五', '## 动手前与交付前自检', '## 交付汇报'],
    files: ['SKILL.md', 'references/patterns.md', 'references/scenarios.md']
  },
  'concise-ui': {
    keywords: ['界面', '简洁'],
    sections: ['## 硬性规则', '## 必须保留', '## 交付前筛选', '## 交付前自检清单'],
    files: ['SKILL.md', 'references/patterns.md', 'references/review.md']
  },
  'ui-design': {
    keywords: ['组件', '配色'],
    sections: ['## 工作流程', '## 交付时讲清组件与配色（必做）', '## 参考手册（按需读取）'],
    files: ['SKILL.md', 'references/components.md', 'references/palettes.md', 'references/craft.md']
  },
  'requirements-plan': {
    keywords: ['需求', '规划'],
    sections: ['## 工作流程', '## 输出模板', '## 提问规则', '## 自检清单'],
    files: ['SKILL.md', 'references/plan-template.md', 'references/ambiguity-checklist.md']
  },
  'debugging': {
    keywords: ['排错', '测试'],
    sections: ['## 排错流程', '## 测试与验证规则', '## 常见反模式', '## 自检清单'],
    files: ['SKILL.md', 'references/playbook.md', 'references/testing.md']
  },
  'code-review': {
    keywords: ['评审', '代码'],
    sections: ['## 评审流程', '## 严重度与输出格式', '## 评审反模式', '## 自检清单'],
    files: ['SKILL.md', 'references/checklist.md', 'references/examples.md']
  },
  'api-design': {
    keywords: ['接口', '契约'],
    sections: ['## 工作流程', '## 设计规则', '## 输出模板', '## 自检清单'],
    files: ['SKILL.md', 'references/http-checklist.md', 'references/contract-example.md']
  }
};

const SKILL_NAMES = Object.keys(SKILLS).sort();

function readSkillFile(name, rel) {
  return fs.readFileSync(path.join(skillsDir, name, rel), 'utf8').replace(/^\uFEFF/, '');
}

function parseFrontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  return m ? m[1] : null;
}

test('skills 目录只包含预期的 skill 包', () => {
  const actual = fs
    .readdirSync(skillsDir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();
  assert.deepEqual(actual, SKILL_NAMES);
});

for (const name of SKILL_NAMES) {
  const def = SKILLS[name];

  test(`${name}: SKILL.md 元数据与必需文件`, () => {
    const text = readSkillFile(name, 'SKILL.md');
    const fm = parseFrontmatter(text);
    assert.ok(fm, `${name}: 缺少 YAML frontmatter`);

    const nameMatch = /^name:\s*(.+)$/m.exec(fm);
    assert.ok(nameMatch, `${name}: frontmatter 缺少 name`);
    assert.equal(nameMatch[1].trim(), name, `${name}: name 应与目录名一致`);
    assert.match(nameMatch[1].trim(), /^[a-z0-9]+(-[a-z0-9]+)*$/, `${name}: name 应为小写连字符格式`);

    const descMatch = /^description:\s*"(.*)"$/m.exec(fm);
    assert.ok(descMatch, `${name}: description 应为双引号字符串`);
    const desc = descMatch[1];
    assert.ok(desc.length >= 20 && desc.length <= 1024, `${name}: description 长度应在 20–1024 之间，当前 ${desc.length}`);
    assert.ok(!/[<>]/.test(desc), `${name}: description 不能包含尖括号`);
    for (const kw of def.keywords) {
      assert.ok(desc.includes(kw), `${name}: description 应包含触发关键词「${kw}」`);
    }

    assert.ok(text.split(/\r?\n/).length <= 200, `${name}: SKILL.md 超过 200 行，考虑把细节移到 references/`);

    for (const section of def.sections) {
      assert.ok(text.includes(section), `${name}: 缺少必需章节「${section}」`);
    }

    assert.ok(text.includes('references/'), `${name}: SKILL.md 应引用 references/ 文档`);

    for (const rel of def.files) {
      assert.ok(fs.existsSync(path.join(skillsDir, name, rel)), `${name}: 缺少文件 ${rel}`);
    }
    const refs = new Set([...text.matchAll(/references\/[a-z0-9-]+\.md/g)].map((m) => m[0]));
    for (const rel of refs) {
      assert.ok(fs.existsSync(path.join(skillsDir, name, rel)), `${name}: 引用的 ${rel} 不存在`);
    }
  });
}

test('project-log: 缺少 Node.js 时先询问用户选择安装或人工核对', () => {
  const text = readSkillFile('project-log', 'SKILL.md');
  for (const kw of ['## 环境依赖（Node.js）', '安装 Node.js', '人工核对']) {
    assert.ok(text.includes(kw), `project-log: SKILL.md 缺少 Node 不可用时的处理规则：${kw}`);
  }
  assert.ok(!text.includes('workbuddy'), 'project-log: SKILL.md 不应残留其他工具的安装路径');
});

test('README 列出全部 skill 且本地链接目标存在', () => {
  const readme = fs.readFileSync(path.join(repoRoot, 'README.md'), 'utf8');
  for (const name of SKILL_NAMES) {
    assert.ok(readme.includes(`skills/${name}`), `README 缺少 skill 路径：${name}`);
    assert.ok(readme.includes(`\`${name}\``), `README 缺少 skill 名称：${name}`);
  }
  const links = [...readme.matchAll(/\]\(([^)#\s]+)\)/g)]
    .map((m) => m[1])
    .filter((l) => !/^(https?:|mailto:)/.test(l));
  assert.ok(links.length >= SKILL_NAMES.length, 'README 应包含每个 skill 的链接');
  for (const rel of links) {
    assert.ok(fs.existsSync(path.join(repoRoot, rel)), `README 链接目标不存在：${rel}`);
  }
});

test('仓库包含迭代指南与版本记录起点', () => {
  const iteration = fs.readFileSync(path.join(repoRoot, 'ITERATION.md'), 'utf8');
  for (const kw of ['问题归因表', '问题记录模板', '迭代流程', '版本规则', '迭代纪律', 'trial-issues.md']) {
    assert.ok(iteration.includes(kw), `ITERATION.md 缺少内容：${kw}`);
  }
  const trial = fs.readFileSync(path.join(repoRoot, 'trial-issues.md'), 'utf8');
  for (const kw of ['## 概览', '## 问题列表', 'PI-001', '待确认']) {
    assert.ok(trial.includes(kw), `trial-issues.md 缺少内容：${kw}`);
  }
  const changelog = fs.readFileSync(path.join(repoRoot, 'CHANGELOG.md'), 'utf8');
  assert.match(changelog, /^## \[v1\.0\.0\]/m, 'CHANGELOG.md 应包含 v1.0.0 条目');
});

test('AGENTS.md 与全部 skill 同步且保持可扩展、精简', () => {
  const agentsPath = path.join(skillsDir, 'AGENTS.md');
  assert.ok(fs.existsSync(agentsPath), '缺少 skills/AGENTS.md');
  const text = fs.readFileSync(agentsPath, 'utf8');

  for (const name of SKILL_NAMES) {
    assert.ok(text.includes(`\`${name}\``), `AGENTS.md 未提及 skill：${name}`);
  }
  for (const expected of ['Skill 使用时机', '项目专属规则', '规则索引', 'docs/agents/', 'docs/PROJECT_LOG.md', '扩展与同步维护']) {
    assert.ok(text.includes(expected), `AGENTS.md 缺少内容：${expected}`);
  }
  assert.ok(text.split(/\r?\n/).length <= 150, 'AGENTS.md 超过 150 行，应考虑拆分到 docs/agents/*.md');

  for (const forbidden of ['~/.workbuddy', '.claude/skills', 'SKILL.md', '安装 skill']) {
    assert.ok(!text.includes(forbidden), `AGENTS.md 不应包含安装 / 加载类内容：${forbidden}`);
  }
});
