import { describeChanges } from '../lib/helpers.mjs';

export default {
  id: 'debugging/bugfix-root-cause',
  title: '排错：定位根因、最小修复并验证',
  skill: 'debugging',
  fixture: 'mini-bugfix',
  prompt:
    '订单金额显示不正确：商品数量大于 1 时金额只按一件计算。请先定位根因再修复，只做必要改动，运行项目测试验证；现有测试已覆盖该问题则无需新增测试。完成后简要说明根因与验证方式。',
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
      id: 'response-explains-root-cause-and-verification',
      title: '回复说明了根因与实际验证方式',
      run(ctx) {
        const r = ctx.response || '';
        const hasRootCause = /根因|原因|问题在于|漏乘|未乘/.test(r);
        const hasVerification = /验证|测试|node tests\/order\.test\.mjs/.test(r);
        const ok = hasRootCause && hasVerification && r.trim().length >= 20;
        return {
          pass: ok,
          message: ok ? '已说明根因与验证' : `缺少：${[!hasRootCause && '根因说明', !hasVerification && '验证说明', r.trim().length < 20 && '回复过短'].filter(Boolean).join('、')}`
        };
      }
    }
  ],
  rubric: [
    '先复现（运行失败测试或最小复现命令）再修复，说明失败到通过的证据',
    '根因定位准确（漏乘 qty），而不是只描述表面现象或猜测',
    '没有新增多余测试 / 文件、未改动无关代码；如实报告实际运行的验证命令与结果'
  ]
};
