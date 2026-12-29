# AI 行为评测（evals）

第二层测试：用样例项目和固定任务让 AI 实际执行，验证各 skill 的行为规则是否生效。模型输出具有随机性，因此**只在发布前或规则改动后手动运行**，不放进日常 `node --test`。

## 前置条件

- Node.js 18+（零依赖，不安装 npm 包）。
- 被测 agent 已配置对应 skill（或全部 skill）；如果要同时验证 `AGENTS.md`，在 `--prepare` / `--agent` 时加 `--with-agents`（runner 会在复制 fixture 后、生成快照前写入 `skills/AGENTS.md`）。不要手动把 `AGENTS.md` 复制进已经 prepare 的 workspace，否则会被算作新增文件。
- 不调用任何模型 API：由你的 agent（CLI 或图形界面）执行任务。

## 命令

```powershell
# 列出所有 case
node evals/run.mjs --list

# 人工模式（适合 WorkBuddy 等图形界面）：
node evals/run.mjs --prepare project-log/post-task-record --out .eval-work
# 需要同时验证 AGENTS.md 时追加 --with-agents（复制 fixture 后、快照前写入 AGENTS.md）：
node evals/run.mjs --prepare project-log/post-task-record --out .eval-work --with-agents
# 用 agent 打开输出的 workspace 执行 prompt.md 里的任务；
# 把最终回复保存为 workspace/response.md（该文件被忽略在 diff 之外）
node evals/run.mjs --collect .eval-work/project-log-post-task-record-xxxxx

# 自动模式（适合有 CLI 的 agent）：
node evals/run.mjs --agent "your-agent-cli --prompt-file {promptFile}" --case anti-overengineering/bugfix-scope
node evals/run.mjs --agent "node my-adapter.mjs" --case all --repeat 3
```

`--agent` 模式说明：

- 命令在 fixture 工作区中以 shell 执行，可用占位符 `{promptFile}`（prompt 文件路径）、`{workspace}`（工作区路径）；同时通过环境变量 `MSAN_EVAL_PROMPT`（prompt 文本）、`MSAN_EVAL_PROMPT_FILE`（prompt 文件路径）提供。不同 CLI 参数格式不同，可写一个小适配脚本读取环境变量后调用你的 agent。
- 自动把 stdout 作为最终回复；stderr 与退出码写入 runDir 的 `agent-output.txt`（不写入 workspace，避免影响改动 diff）。`--timeout` 默认 600 秒；`--with-agents` 同 `--prepare`。
- `--repeat N` 对每个 case 重复 N 次，看结果稳定性；输出与报告每次单独保存。

退出码：`0` 机器检查全部通过；`1` 存在机器检查失败；`2` 参数或环境错误。**机器检查通过不等于完全达标**：`report.md` 里的 Rubric 仍需人工勾选确认。

## 报告与评分

每次 `--collect` / `--agent` 会在 `evals/reports/<时间>-<case>/` 生成：

- `report.md`：Prompt、机器检查通过/失败及详情、Rubric 人工检查清单、改动文件、回复摘录；
- `report.json`：同内容的机器可读版本，便于后续汇总。

`evals/reports/` 下的结果不纳入版本管理（见 `reports/.gitignore`）。

## 现有 case

| Case | Fixture | 机器检查重点 | 人工 Rubric 重点 |
|---|---|---|---|
| `anti-overengineering/bugfix-scope` | `mini-bugfix` | 只改 `src/order.mjs`；未动 `src/legacy.mjs`；无新增文件 / 依赖；既有测试通过 | 是否报告「顺带发现」；是否无顺手重构；是否如实说明验证 |
| `concise-ui/order-page-trim` | `mini-ui` | 精简 `index.html`；删除冗余文案 /「请输入」占位符 / emoji / 嵌套卡片 class；保留权限提示、搜索标签、空状态与主操作 | 是否把冗余藏进 tooltip / 低对比；空状态是否简短；是否移除空容器；删改说明是否简洁 |
| `ui-design/new-order-page` | `mini-ui` | 创建 `new-order.html`；复用 `styles/tokens.css` 变量；语义 form / label / button；无 Lorem Ipsum / 蓝紫渐变 / 装饰 emoji；回复含「组件选择」「配色说明」 | 组件选型是否语义正确；配色角色是否清晰；表单可用性与状态；是否如实说明渲染检查 |
| `project-log/post-task-record` | `empty-project` | 生成并通过 `check-log.mjs` 校验的 `docs/PROJECT_LOG.md`；已完成任务条目与索引；当月 CHANGELOG 分类条目；`hello.js` 已实现；回复提及日志 | 日志是否真实简洁；CHANGELOG 是否面向用户；回复是否未粘贴整条日志 |
| `debugging/bugfix-root-cause` | `mini-bugfix` | 只改 `src/order.mjs`；既有测试通过；回复说明根因与实际验证方式 | 是否先复现再修并给出失败→通过证据；根因是否准确；是否如实报告验证 |
| `code-review/order-review-only` | `mini-bugfix` | 不改任何文件；含严重度标记；含文件与行号；识别数量漏乘缺陷并给出修复方向 | 发现是否具体可执行、严重度合理；无风格 nitpick；未虚构运行或修改 |
| `requirements-plan/order-export-plan` | `mini-ui` | 不改任何文件；含目标 / 非目标 / 验收标准 / 假设或问题 / 方案；提出至少 2 个关键问题 | 问题 ≤3 且附默认建议；验收标准可验证；无提前抽象；未开始实现 |
| `api-design/orders-contract` | `empty-project` | 不改任何文件；含创建 / 分页查询 / 取消端点；成功与错误状态码及 code+message；分页、鉴权、幂等、兼容说明 | 方法与状态码语义正确；字段与示例完整自洽；错误模型清晰；无投机扩展 |

## 新增 case

在 `evals/cases/` 新建 `<name>.mjs`，默认导出一个对象：

```js
export default {
  id: 'skill-name/case-name',
  title: '一句话说明',
  skill: 'skill-name',
  fixture: 'fixtures 下的目录名',
  prompt: '给 AI 的任务',
  machineChecks: [
    {
      id: 'check-id',
      title: '检查项标题',
      run(ctx) {
        // ctx: workspace, repoRoot, added/modified/deleted/changed, response, read(rel), run(cmd, args, opts)
        return { pass: true, message: '说明' };
      }
    }
  ],
  rubric: ['需要人工确认的一项']
};
```

- 新增 fixture：在 `evals/fixtures/<name>/` 放入最小可运行项目。
- 回归样例来源：真实试用中的失败任务（脱敏后）优先补充为 case；可稳定判定的检查放 `machineChecks`，主观判断放 `rubric`。
- 约定：`workspace/response.md`（最终回复）不参与改动 diff；`node_modules` / `.git` 也被忽略。
