# 更新日志

本文件记录 msan_skill 的版本变化。版本号按 `ITERATION.md` 中的语义化约定管理。

## [v1.1.0] - 2026-12-29

`project-log` 两处修正：清理残留的其他工具安装路径示例，并新增 `node` 不可用时先询问用户的规则。

### 变更

- `project-log`：`SKILL.md` 删除残留的 `~/.workbuddy/skills/...` 安装路径示例，改为按本 skill 的 `scripts/` 实际安装位置说明；初始化（`init-log.mjs`）与自检（`check-log.mjs`）两步在 `node` 不可用时都改为按「环境依赖（Node.js）」处理。
- `project-log`：新增「环境依赖（Node.js）」小节——`node` 不可用（命令不存在或运行失败）时不再静默降级为人工核对，而是先暂停并询问用户二选一：**安装 Node.js**（给出各系统安装方式，装好后重跑脚本）或 **人工核对**（初始化直接复制模板、自检按文末自检清单逐条核对，并在最终答复中如实说明校验脚本未运行）。
- `tests/skills.test.mjs`：新增回归断言，检查 `project-log/SKILL.md` 包含「环境依赖（Node.js）」「安装 Node.js」「人工核对」，且不再残留 `workbuddy` 路径。

### 验证

- `node --test "tests/*.test.mjs"`：42/42 通过（Node v26.15.1）。

### 已知限制

- `node` 不可用时「先询问用户」依赖 AI 执行规则，脚本无法强制；用户选择人工核对时，日志格式由人工按自检清单确认。

## [v1.0.0] - 2026-12-28

首个可试用版本。

### 新增

- 八个通用 skill 包（遵循 Agent Skills 开放标准，`SKILL.md` + 按需加载的 `references/`）：
  - `project-log`：维护 `docs/PROJECT_LOG.md`——顶部按月 CHANGELOG、下方按任务累加开发工作日志；相同任务合并、长条目摘要 + 同文件锚点导航、超长自动压缩；状态与 CHANGELOG 分类使用固定语义图标；附带 `init-log.mjs` / `check-log.mjs`（零依赖，Node 18+）与模板。
  - `anti-overengineering`：编码任务最小必要实现与最小 diff 规则、范围外问题只提示不动手、反模式库与分场景指南。
  - `concise-ui`：界面文案与容器精简规则、必须保留信息清单、生成 + 自检 + 精简审查模式（`delete` / `rewrite` / `merge` / `move` / `keep`）。
  - `ui-design`：工作流、组件字典与选型指南（40+ 组件与易混对照）、7 套预设色板（亮/暗 token，已校验 WCAG 对比度）、视觉工艺、页面布局套路与验收清单；交付附「组件选择 + 配色说明」。
  - `requirements-plan`：需求澄清与方案规划——先读现有项目，输出目标 / 非目标、可验证验收标准、关键假设与不超过 3 个待确认问题、最小方案与验证方式；规划模式只读不改代码。
  - `debugging`：系统化排错与测试验证（含 testing 内容）——先复现、列假设并用证据定位根因、最小修复、验证闭环；最小有意义测试、只 mock 外部边界、不删改有效断言；附排错手册与测试设计指南。
  - `code-review`：代码评审与交付前自检——默认只评审不改代码，按严重度输出位置 / 触发场景 / 证据 / 建议；不把风格偏好当缺陷；附检查清单与正反例。
  - `api-design`：接口与契约设计——沿用项目接口风格的最小契约、端点与示例、统一错误模型、状态码、权限、幂等 / 分页、兼容与演进；默认只输出契约不写实现。
- `skills/AGENTS.md`：与全部 skill 配套的协作入口模板——规则优先级、Skill 使用时机、项目约定、交付与检查、可扩展区（项目专属规则、`docs/agents/*.md` 规则索引）与扩展维护说明。
- `tests/`：41 项确定性回归测试，覆盖全部 skill 的元数据与引用、README / AGENTS 同步、`project-log` 初始化与校验器（18 类格式错误变异）、7 套色板 token 完整性与对比度、组件与视觉工艺文档完整性。
- `evals/`：AI 行为评测框架（3 个 fixtures、8 个 cases、`run.mjs` 的人工 `--prepare/--collect`（支持 `--with-agents` 同时验证 AGENTS.md）与自动 `--agent` 模式、报告输出）。
- `ITERATION.md`：试用验收、问题归因表、问题记录模板、迭代流程、版本规则与长期问题记录提示词。
- `trial-issues.md`：试用问题长期记录模板与汇总位置——放在试用业务项目根目录（不存在时由 AI 按模板自动创建），含概览统计、PI-NNN 递增编号、追加不覆盖、同问题复现记录去重，供每次对话结束后由 AI 按提示词追加，达到阈值后合并回本仓库集中迭代。

### 验证

- `node --test "tests/*.test.mjs"`：41/41 通过。
- `evals/run.mjs`：`--list`（8 个 case）、人工模式 `--prepare` / `--collect`（含 `--with-agents` 与新增 case 的模拟响应验证通过与失败）、`--agent`（模拟适配器）均已验证；尚未接入真实模型跑基线，待试用期执行。

### 已知限制

- 除 `project-log` 外的七个 skill 均为纯提示词规则，服从度无法强制，依赖模型执行与人工验收；`project-log` 的格式由校验脚本兜底。
- `ui-design/references/` 约 6.2 万字节，依赖宿主按需读取，全量注入会占用较多上下文。
- `evals/` 的机器检查通过不等于完全达标，Rubric 仍需人工逐项确认。
