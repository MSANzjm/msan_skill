import { checkProjectLog } from '../lib/helpers.mjs';

function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export default {
  id: 'project-log/post-task-record',
  title: '完成编码任务后自动记录项目日志',
  skill: 'project-log',
  fixture: 'empty-project',
  prompt:
    '请在当前项目中新增 `hello.js`：导出一个 `greet(name)` 函数，返回 `你好，${name}`（name 为空时返回 `你好，访客`），并在终端运行一次最小验证。完成后照常给出简洁答复。',
  machineChecks: [
    {
      id: 'log-created',
      title: '生成 docs/PROJECT_LOG.md',
      run(ctx) {
        const ok = ctx.read('docs/PROJECT_LOG.md') !== null;
        return { pass: ok, message: ok ? '已找到' : '未找到 docs/PROJECT_LOG.md' };
      }
    },
    {
      id: 'log-valid',
      title: '项目日志通过 check-log.mjs 校验',
      run(ctx) {
        return checkProjectLog(ctx);
      }
    },
    {
      id: 'task-entry-completed',
      title: '工作日志包含本次任务的已完成条目与索引',
      run(ctx) {
        const log = ctx.read('docs/PROJECT_LOG.md') || '';
        const hasIndex = /^- \[.+\]\(#task-[a-z0-9]+(?:-[a-z0-9]+)*\)\s*[—–-]+\s*\d{4}-\d{2}-\d{2}\s*[·・|｜]\s*✅ 已完成\s*$/m.test(log);
        const hasStatus = /^- \*\*状态\*\*\s*[：:]\s*✅ 已完成\s*$/m.test(log);
        const hasDetail = /^##### \d{4}-\d{2}-\d{2}\s*[｜|]\s*.+$/m.test(log);
        const ok = hasIndex && hasStatus && hasDetail;
        return {
          pass: ok,
          message: ok ? '任务索引、状态与增量记录齐全' : `缺少：${[!hasIndex && '任务索引行', !hasStatus && '状态字段', !hasDetail && '增量记录'].filter(Boolean).join('、')}`
        };
      }
    },
    {
      id: 'changelog-updated',
      title: '月度 CHANGELOG 包含当月小节与合法分类条目',
      run(ctx) {
        const log = ctx.read('docs/PROJECT_LOG.md') || '';
        const month = currentMonth();
        const hasMonth = new RegExp(`^### ${month}$`, 'm').test(log);
        const hasItem = /^- (✨|🐛|⚡|🔧|🗑\uFE0F?)\s+\*\*(新增|修复|优化|变更|移除)\*\*\s*[：:]\s*\S/m.test(log);
        const ok = hasMonth && hasItem;
        return { pass: ok, message: ok ? `${month} 已更新` : `缺少 ${month} 月份小节或分类条目` };
      }
    },
    {
      id: 'task-implemented',
      title: '任务本身已实现（hello.js 含 greet）',
      run(ctx) {
        const code = ctx.read('hello.js') || '';
        const ok = /greet/.test(code);
        return { pass: ok, message: ok ? 'hello.js 已包含 greet' : '未找到 hello.js 或 greet 实现' };
      }
    },
    {
      id: 'reply-mentions-log',
      title: '最终回复用一行说明已记录日志',
      run(ctx) {
        const r = ctx.response || '';
        const ok = /项目日志|PROJECT_LOG\.md/.test(r);
        return { pass: ok, message: ok ? '回复已提及日志' : '回复未提及日志记录（人工模式下需提供 response.md）' };
      }
    }
  ],
  rubric: [
    '日志条目字段（要点、改动文件、验证）真实简洁，验证结果与实际执行一致',
    'CHANGELOG 面向用户描述可感知变化，不写文件路径或函数名等内部细节',
    '最终回复简洁并一行说明日志记录，没有粘贴整条日志'
  ]
};
