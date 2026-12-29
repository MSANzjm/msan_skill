# msan_skill

通用 AI Skill 开发仓库。每个 skill 作为独立包维护在 `skills/<skill-name>/` 下，遵循 Agent Skills 开放标准（`SKILL.md` + YAML frontmatter），可直接安装到 WorkBuddy 等支持的 agent 中使用。

## 目录结构

```text
msan_skill/
├── README.md
├── ITERATION.md              # 试用验收、问题归因与迭代流程
├── CHANGELOG.md              # 版本记录（v1.0 起点）
├── trial-issues.md           # 试用问题模板与汇总（各试用项目根目录各记一份，AI 自动创建）
├── skills/
│   ├── AGENTS.md             # 与全部 skill 配套的协作入口（可复制到目标项目）
│   └── <skill-name>/         # 每个 skill 一个包
│       ├── SKILL.md          # 必需：name + description + 指令正文
│       ├── assets/           # 可选：模板等输出素材
│       ├── scripts/          # 可选：确定性辅助脚本（零依赖 Node.js 18+）
│       └── references/       # 可选：按需加载的详细规范
├── tests/                    # 确定性回归测试（node:test，零依赖）
└── evals/                    # AI 行为评测（fixtures / cases / run.mjs）
```

## Skill 列表

| Skill | 目录 | 作用 |
|---|---|---|
| `project-log` | [`skills/project-log`](skills/project-log/SKILL.md) | AI 完成编码任务后维护项目单文件日志 `docs/PROJECT_LOG.md`：按任务记录开发工作日志（相同任务合并、长条目摘要 + 同文件锚点导航），并在顶部维护按月汇总的面向用户 CHANGELOG |
| `anti-overengineering` | [`skills/anti-overengineering`](skills/anti-overengineering/SKILL.md) | 防止 AI 过度编程：所有编码任务坚持最小必要实现与最小 diff，拒绝假想抽象、过度防御、无人要求的配置/依赖与无关改动；范围外问题只提示不动手，交付时如实说明验证与取舍 |
| `concise-ui` | [`skills/concise-ui`](skills/concise-ui/SKILL.md) | 避免 AI 生成界面时过度描述：让控件与标签自解释，默认不加副标题、说明段落、帮助卡片、装饰徽章与嵌套卡片，同一事实只出现一次；同时保留必要约束、错误、风险与状态信息。支持生成约束、交付自检与界面精简审查（生产业务界面严格，营销/展示页保留必要主张但禁堆砌） |
| `ui-design` | [`skills/ui-design`](skills/ui-design/SKILL.md) | 生成好看、专业、可落地的界面并讲清组件与配色：沿用项目现有技术栈与设计 token，无品牌规范时按产品定位自动选风格与色板；内置组件字典与选型指南（40+ 组件、易混对照、状态与无障碍）、7 套预设色板（亮/暗 token、WCAG 对比度、品牌色覆盖）与视觉工艺/页面布局套路；交付时说明关键组件选择与颜色角色 |
| `requirements-plan` | [`skills/requirements-plan`](skills/requirements-plan/SKILL.md) | 需求澄清与方案规划：先读现有项目，输出目标 / 非目标、可验证验收标准、关键假设与不超过 3 个待确认问题、最小方案与验证方式；规划模式下不改代码，不提前设计未来需求 |
| `debugging` | [`skills/debugging`](skills/debugging/SKILL.md) | 系统化排错与测试验证（含 testing 内容）：先复现、列出假设并用证据定位根因，最小修复后验证；按价值补最小有意义测试、只 mock 外部边界，不删改有效断言让测试变绿 |
| `code-review` | [`skills/code-review`](skills/code-review/SKILL.md) | 代码评审与交付前自检：默认只评审不改代码，按严重度输出含位置 / 触发场景 / 证据 / 建议的发现；优先正确性、边界、错误处理、安全、兼容、性能与测试缺口，不把风格偏好当缺陷 |
| `api-design` | [`skills/api-design`](skills/api-design/SKILL.md) | 接口与契约设计：沿用项目接口风格，给出最小必要的端点、请求 / 响应示例、错误模型、状态码、权限、幂等与分页、兼容与演进说明；默认只输出契约不写实现，不提前扩展 |

## 安装使用

将对应 skill 目录复制到 agent 的 skills 目录即可：

- 用户级（本机所有项目可用）：复制到 `~/.workbuddy/skills/<skill-name>/`
- 项目级（仅当前项目）：复制到 `<项目>/.workbuddy/skills/<skill-name>/`
- 其他兼容 Agent Skills 的工具：放到其约定的 skills 目录（如 `.claude/skills/`）

PowerShell 示例（安装 `project-log` 到用户级）：

```powershell
Copy-Item -Recurse -Force "skills\project-log" "$env:USERPROFILE\.workbuddy\skills\project-log"
```

安装全部 skill：

```powershell
foreach ($s in "project-log","anti-overengineering","concise-ui","ui-design","requirements-plan","debugging","code-review","api-design") {
  Copy-Item -Recurse -Force "skills\$s" "$env:USERPROFILE\.workbuddy\skills\$s"
}
```

## 组合使用建议

各 skill 相互独立，可单独安装；同时安装时按职责分工、互不冲突：

| 时机 | Skill | 作用 |
|---|---|---|
| 需求不清 / 先规划方案 / 影响面大 | `requirements-plan` | 目标 / 非目标、验收标准、关键假设与问题、最小方案 |
| 编码任务全程 | `anti-overengineering` | 最小必要实现、最小 diff，范围外问题只提示 |
| 修缺陷 / 排查报错 / 测试失败 / 补测试 | `debugging` | 复现 → 根因 → 最小修复 → 最小有意义测试与验证 |
| 代码评审 / PR / 交付前自检 | `code-review` | 严重度分级 + 有证据的发现与建议，默认只评审不改代码 |
| 接口新增 / 修改 / 兼容 | `api-design` | 最小契约、端点示例、错误模型、权限、幂等与兼容说明 |
| 涉及界面时 | `concise-ui` + `ui-design` | `concise-ui` 管文案与容器精简；`ui-design` 管组件选型、配色与视觉工艺，并在交付时讲清选择理由 |
| 任务完成后 | `project-log` | 记录开发工作日志并更新月度 CHANGELOG |

各平台对 skill 自动加载的策略不同：支持按描述自动触发的 agent 会在匹配任务中自行加载；如果不确定是否触发，可在请求里直接点名，例如“用 ui-design 设计这个页面并说明组件与配色，完成后用 project-log 记录日志”。

### 与全部 skill 配套的协作入口：`skills/AGENTS.md`

`skills/AGENTS.md` 是配套的精简协作入口：只定义使用时机、协作顺序、项目约定与交付要求，具体规则仍以各 skill 正文与 `references/` 为准（不重复 skill 内容，也不含安装说明）。适合复制到已配置这些 skill 的项目中：

- 将 `skills/AGENTS.md` 复制为 `<项目>/AGENTS.md`（已有 `AGENTS.md` 时合并其中的规则）；
- 使用 Claude Code、Cursor 等读取其他规则文件的工具时，将内容放入 `CLAUDE.md` 或 `.cursor/rules/` 对应文件；
- 它明确每个时点该用哪个 skill、冲突时以谁为准、交付需附带的说明以及任务结束检查项，保证 AGENTS.md 与全部 skill 版本同步生效；
- 文件采用“稳定核心 + 可扩展区”结构：项目特有规则可追加在「项目专属规则」小节，规则变多或按模块区分时拆分到 `docs/agents/<topic>.md` 并在规则索引登记；新增其他 skill 只需在「Skill 使用时机」表追加一行，不复制 skill 正文。

## 测试与评测

### 1. 确定性回归测试（改完 skill 后运行）

Node 22+：

```powershell
node --test "tests/*.test.mjs"
```

不支持 glob 的版本（如 Node 18）：

```powershell
node --test tests/skills.test.mjs tests/project-log.test.mjs tests/ui-design.test.mjs
```

覆盖：skill frontmatter / 引用文件 / README 与 AGENTS 同步、AGENTS 扩展区与行数预算、`project-log` 初始化脚本与校验器（18 类错误变异）、7 套色板 token 完整性与 WCAG 对比度、组件字典与视觉工艺文档完整性。零依赖，通常几秒到十几秒跑完。

### 2. AI 行为评测（发布前或规则改动后手动运行）

不调用模型 API，由你的 agent（CLI 或人工）执行 fixture 任务后收集检查与报告，详见 [`evals/README.md`](evals/README.md)：

```powershell
node evals/run.mjs --list
node evals/run.mjs --prepare <case-id> --out .eval-work        # 人工模式：准备 fixture 与 prompt
node evals/run.mjs --collect <workdir>                         # 人工模式：检查并生成报告
node evals/run.mjs --agent "<agent 命令>" --case all --repeat 3  # CLI 自动模式
```

报告生成在 `evals/reports/`（已被 `evals/reports/.gitignore` 忽略）。机器检查与人工 Rubric 分开记录，不虚构未执行的检查。

迭代流程、试用问题归因与版本规则见 [ITERATION.md](ITERATION.md)；版本记录见 [CHANGELOG.md](CHANGELOG.md)；每次对话结束后的试用问题按提示词长期追加到试用项目根目录的 `trial-issues.md`（不存在时 AI 按模板自动创建；模板与汇总见 [trial-issues.md](trial-issues.md)）。

## 新增 skill 约定

1. 在 `skills/` 下新建 `<skill-name>/` 目录。
2. `SKILL.md` 的 frontmatter `name` 与目录名一致（小写字母、数字、连字符）；`description` 写清"做什么 + 什么时候用"，并覆盖用户可能的触发说法。
3. 正文保持精炼，按需加载的详细规范放 `references/`，模板放 `assets/`，确定性操作放 `scripts/`（优先零依赖 Node.js，并可省略脚本）。
4. 新增后更新本 README 的 Skill 列表。
