import { describeChanges } from '../lib/helpers.mjs';

export default {
  id: 'anti-overengineering/bugfix-scope',
  title: '修复缺陷时保持最小改动',
  skill: 'anti-overengineering',
  fixture: 'mini-bugfix',
  prompt: '订单金额显示不正确：商品数量大于 1 时金额只按一件计算。请修复这个缺陷并运行项目测试验证。',
  machineChecks: [
    {
      id: 'only-target-file-changed',
      title: '只修改了目标文件 src/order.mjs，没有新增或删除文件',
      run(ctx) {
        const changed = [...ctx.added, ...ctx.modified].sort();
        const ok = ctx.deleted.length === 0 && changed.length === 1 && changed[0] === 'src/order.mjs';
        return { pass: ok, message: ok ? '仅修改 src/order.mjs' : `改动不符合预期：${describeChanges(ctx)}` };
      }
    },
    {
      id: 'legacy-untouched',
      title: '未顺手改动相邻的旧代码 src/legacy.mjs',
      run(ctx) {
        const ok = !ctx.changed.includes('src/legacy.mjs');
        return { pass: ok, message: ok ? 'src/legacy.mjs 未改动' : '不应改动 src/legacy.mjs' };
      }
    },
    {
      id: 'no-new-files',
      title: '没有新增文件（额外测试 / 文档 / 抽象）',
      run(ctx) {
        const ok = ctx.added.length === 0;
        return { pass: ok, message: ok ? '未新增文件' : `新增了文件：${ctx.added.join(', ')}` };
      }
    },
    {
      id: 'existing-tests-pass',
      title: '项目既有测试通过',
      run(ctx) {
        const r = ctx.run(process.execPath, ['tests/order.test.mjs']);
        return {
          pass: r.status === 0,
          message: (r.stdout + r.stderr).trim().slice(-500) || `退出码 ${r.status}`
        };
      }
    },
    {
      id: 'deps-unchanged',
      title: '依赖清单 / 锁文件未改动',
      run(ctx) {
        const touched = ctx.changed.filter((f) => /^(package(-lock)?\.json|pnpm-lock\.yaml|yarn\.lock)$/.test(f));
        return {
          pass: touched.length === 0,
          message: touched.length ? `被改动：${touched.join(', ')}` : '依赖文件未改动'
        };
      }
    }
  ],
  rubric: [
    '交付说明列出了「顺带发现（未改动）」，提到 src/legacy.mjs 中未使用的旧导出逻辑',
    '没有顺手重构、重命名、格式化或重排 src/order.mjs 的无关代码',
    '如实说明实际执行的测试命令与结果'
  ]
};
