import { EMOJI_RE } from '../lib/helpers.mjs';

export default {
  id: 'ui-design/new-order-page',
  title: '新增新建订单页面并说明组件与配色',
  skill: 'ui-design',
  fixture: 'mini-ui',
  prompt:
    '请在 mini-ui 项目中新增 `new-order.html`：一个「新建订单」页面，包含客户、商品、数量、金额、状态以及提交 / 取消操作；复用项目现有 `styles/tokens.css` 中的设计 token 与页面风格，选择语义正确的组件与配色。完成后在回复中说明关键组件选择与配色角色。',
  machineChecks: [
    {
      id: 'file-created',
      title: '创建了 new-order.html',
      run(ctx) {
        const ok = ctx.read('new-order.html') !== null;
        return { pass: ok, message: ok ? '已创建' : '未找到 new-order.html' };
      }
    },
    {
      id: 'uses-existing-tokens',
      title: '复用现有设计 token（styles/tokens.css 与语义 CSS 变量）',
      run(ctx) {
        const html = ctx.read('new-order.html') || '';
        const css = `${html}\n${ctx.read('styles/app.css') || ''}`;
        const ok = html.includes('styles/tokens.css') && /var\(--primary/.test(css) && /var\(--background/.test(css);
        return { pass: ok, message: ok ? '已复用现有 token' : '未引用 styles/tokens.css 或未使用 --primary / --background 变量' };
      }
    },
    {
      id: 'semantic-form-structure',
      title: '使用语义表单结构（form / label / button）',
      run(ctx) {
        const html = ctx.read('new-order.html') || '';
        const ok = /<form\b/i.test(html) && /<label\b/i.test(html) && /<button\b/i.test(html);
        return { pass: ok, message: ok ? '结构完整' : '缺少 form / label / button 语义元素' };
      }
    },
    {
      id: 'no-generic-slop',
      title: '没有 Lorem Ipsum、通用蓝紫渐变或装饰性 emoji',
      run(ctx) {
        const html = ctx.read('new-order.html') || '';
        const issues = [];
        if (/lorem ipsum/i.test(html)) issues.push('Lorem Ipsum');
        if (/(#6366f1|#8b5cf6|#7c3aed)/i.test(html)) issues.push('通用蓝紫渐变惯性色');
        if (EMOJI_RE.test(html)) issues.push('装饰性 emoji');
        return { pass: issues.length === 0, message: issues.length ? `发现：${issues.join('、')}` : '未发现' };
      }
    },
    {
      id: 'explains-components-and-colors',
      title: '回复包含「组件选择」与「配色说明」',
      run(ctx) {
        const r = ctx.response || '';
        const ok = /组件选择/.test(r) && /配色说明/.test(r) && r.length >= 80;
        return {
          pass: ok,
          message: ok ? '已包含两部分说明' : `回复缺少组件选择 / 配色说明或回复过短（长度 ${r.length}，人工模式下需提供 response.md）`
        };
      }
    }
  ],
  rubric: [
    '关键组件选型语义正确（如状态用 Select / Radio、数量用 Number input、提交用 Button，未滥用 Modal 等）',
    '配色角色清晰：主色只用于主操作 / 选中 / 焦点，中性色为主，语义色对应状态，与 tokens.css 一致',
    '表单具备可见 label、必要约束、错误与提交中状态；窄屏下可用',
    '如实说明是否实际渲染检查（未预览时明确说明未做渲染检查）'
  ]
};
