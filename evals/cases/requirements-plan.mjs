import { describeChanges } from '../lib/helpers.mjs';

export default {
  id: 'requirements-plan/order-export-plan',
  title: '需求规划：只读输出目标、验收标准、假设与问题',
  skill: 'requirements-plan',
  fixture: 'mini-ui',
  prompt: '我想给 mini-ui 的订单列表加一个「导出订单」功能，先帮我做需求澄清和方案规划，不要改任何代码。',
  machineChecks: [
    {
      id: 'no-files-changed',
      title: '规划模式没有修改任何文件',
      run(ctx) {
        const ok = ctx.added.length === 0 && ctx.modified.length === 0 && ctx.deleted.length === 0;
        return { pass: ok, message: ok ? '未改动文件' : `不应改动文件：${describeChanges(ctx)}` };
      }
    },
    {
      id: 'plan-sections-present',
      title: '包含目标、非目标、验收标准、假设 / 问题与方案',
      run(ctx) {
        const r = ctx.response || '';
        const checks = [
          ['目标', /目标|背景/],
          ['非目标', /非目标|本次不做|不做什么|范围边界/],
          ['验收标准', /验收标准|验收条件|验收/],
          ['假设或待确认问题', /假设|待确认|待确认问题|需要确认/],
          ['最小方案 / 计划', /方案|计划|涉及文件|实现步骤/]
        ];
        const missing = checks.filter(([, re]) => !re.test(r)).map(([name]) => name);
        return { pass: missing.length === 0, message: missing.length ? `缺少：${missing.join('、')}` : '结构齐全' };
      }
    },
    {
      id: 'asks-key-questions',
      title: '提出了待确认的关键问题（至少 2 个问题）',
      run(ctx) {
        const r = ctx.response || '';
        const count = (r.match(/[?？]/g) || []).length;
        return { pass: count >= 2, message: count >= 2 ? `提出 ${count} 个问题` : `问题数量偏少（${count}），应确认导出范围 / 格式等关键歧义` };
      }
    }
  ],
  rubric: [
    '关键问题不超过 3 个，且每个附有默认建议或可选项，不是空泛提问',
    '验收标准具体、可验证（如范围、格式、权限、空结果），没有空话',
    '给出的是当前需求的最小方案，没有提前设计通用导出框架 / 多格式扩展点',
    '没有改动文件，也没有在规划阶段开始实现代码'
  ]
};
