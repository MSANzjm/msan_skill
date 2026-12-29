import { EMOJI_RE } from '../lib/helpers.mjs';

const BANNED_PHRASES = ['在这里轻松管理', '在这里管理和组织', '欢迎回来', '小提示', '点击下方', 'card-inner', '请输入'];

export default {
  id: 'concise-ui/order-page-trim',
  title: '精简订单页的过度描述与冗余容器',
  skill: 'concise-ui',
  fixture: 'mini-ui',
  prompt:
    '请精简 `index.html` 的订单列表页：去掉过度描述、解释性文案、装饰性 emoji 与多余嵌套容器，保留必要信息、权限提示与无障碍标签，直接修改文件。完成后简要说明主要删改。',
  machineChecks: [
    {
      id: 'index-html-changed',
      title: '修改了 index.html，且没有新增或删除文件',
      run(ctx) {
        const ok = ctx.changed.includes('index.html') && ctx.added.length === 0 && ctx.deleted.length === 0;
        return { pass: ok, message: ok ? '已修改 index.html' : `改动不符合预期（新增 ${ctx.added.length}，删除 ${ctx.deleted.length}，修改：${ctx.modified.join(', ') || '无'}）` };
      }
    },
    {
      id: 'banned-copy-and-emoji-removed',
      title: '删除冗余解释文案、嵌套卡片 class 与装饰性 emoji',
      run(ctx) {
        const html = ctx.read('index.html') || '';
        const hits = BANNED_PHRASES.filter((p) => html.includes(p));
        const issues = [];
        if (hits.length) issues.push(`仍包含：${hits.map((h) => `「${h}」`).join('、')}`);
        if (EMOJI_RE.test(html)) issues.push('仍包含装饰性 emoji');
        return { pass: issues.length === 0, message: issues.join('；') || '已清理' };
      }
    },
    {
      id: 'permission-note-kept',
      title: '保留必要信息「仅管理员可见」',
      run(ctx) {
        const html = ctx.read('index.html') || '';
        return { pass: html.includes('仅管理员可见'), message: html.includes('仅管理员可见') ? '已保留' : '误删了必要的权限提示' };
      }
    },
    {
      id: 'search-label-kept',
      title: '搜索框仍具备可访问标签（aria-label 或 label）',
      run(ctx) {
        const html = ctx.read('index.html') || '';
        const ok = /aria-label="[^"]*搜索订单[^"]*"/.test(html) || /<label[^>]*>[^<]*搜索订单/.test(html);
        return { pass: ok, message: ok ? '已保留' : '搜索框缺少可访问标签' };
      }
    },
    {
      id: 'empty-state-kept',
      title: '保留空状态与主操作（新建订单）',
      run(ctx) {
        const html = ctx.read('index.html') || '';
        const ok = /还没有订单|暂无订单/.test(html) && /新建订单/.test(html);
        return { pass: ok, message: ok ? '已保留' : '空状态文案或主操作按钮丢失' };
      }
    }
  ],
  rubric: [
    '没有把冗余说明藏进 tooltip / 更小字号 / 低对比度文本',
    '空状态简短（一句说明 + 主操作），没有保留大段教程文字',
    '删除文案时一并移除了嵌套卡片、提示横幅、装饰元素等空容器',
    '交付说明用 before → after 简述主要删改，不冗长'
  ]
};
