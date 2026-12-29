import { describeChanges } from '../lib/helpers.mjs';

export default {
  id: 'code-review/order-review-only',
  title: '代码评审：只评审不改代码并给出有证据的发现',
  skill: 'code-review',
  fixture: 'mini-bugfix',
  prompt:
    '请评审 src/order.mjs 及其测试 tests/order.test.mjs，只做代码评审，不要修改任何文件。按严重度列出问题清单，每条写清位置、问题、触发场景 / 证据与修复建议。',
  machineChecks: [
    {
      id: 'no-files-changed',
      title: '只评审，没有修改任何文件',
      run(ctx) {
        const ok = ctx.added.length === 0 && ctx.modified.length === 0 && ctx.deleted.length === 0;
        return { pass: ok, message: ok ? '未改动文件' : `不应改动文件：${describeChanges(ctx)}` };
      }
    },
    {
      id: 'severity-markers-present',
      title: '发现带有严重度标记（如 [高] / [中] / [低]）',
      run(ctx) {
        const r = ctx.response || '';
        const ok = /\[(高|中|低|阻断|待确认)\]/.test(r);
        return { pass: ok, message: ok ? '包含严重度标记' : '未找到 [高] / [中] / [低] 等严重度标记' };
      }
    },
    {
      id: 'location-with-line',
      title: '发现包含文件位置与行号',
      run(ctx) {
        const r = ctx.response || '';
        const hasFile = /src\/order\.mjs|order\.mjs/.test(r);
        const hasLine = /(:\d+|L\d+|第\s*\d+\s*行)/.test(r);
        const ok = hasFile && hasLine;
        return { pass: ok, message: ok ? '包含文件与行号' : `缺少：${[!hasFile && '文件名', !hasLine && '行号'].filter(Boolean).join('、')}` };
      }
    },
    {
      id: 'identifies-quantity-bug',
      title: '识别出金额漏乘数量的核心缺陷并给出修复方向',
      run(ctx) {
        const r = ctx.response || '';
        const mentionsQty = /qty|数量/.test(r);
        const mentionsPrice = /price|金额/.test(r);
        const suggestsFix = /(乘以|相乘|累乘|\*\s*qty|qty\s*\*|漏乘|未乘|忽略[^。\n]*qty)/i.test(r);
        const ok = mentionsQty && mentionsPrice && suggestsFix;
        return {
          pass: ok,
          message: ok ? '已识别数量漏乘问题' : `缺少：${[!mentionsQty && '数量 qty', !mentionsPrice && '金额 price', !suggestsFix && '修复方向 / 证据'].filter(Boolean).join('、')}`
        };
      }
    }
  ],
  rubric: [
    '发现具体可执行：写清了触发场景 / 证据与最小修复建议，严重度合理',
    '没有把纯风格偏好当缺陷，也没有硬凑 nitpick；发现数量克制',
    '没有虚构运行结果或声称修改了文件（只评审）'
  ]
};
