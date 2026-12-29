import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const skillDir = path.join(repoRoot, 'skills', 'ui-design');

const REQUIRED_TOKENS = [
  'background', 'foreground', 'card', 'card-foreground', 'muted', 'muted-foreground',
  'border', 'border-strong', 'primary', 'primary-hover', 'primary-foreground',
  'primary-soft', 'primary-soft-foreground', 'ring',
  'success', 'success-soft', 'warning', 'warning-soft',
  'destructive', 'destructive-soft', 'destructive-foreground'
];

// [文字色, 背景色, 最低对比度, 说明]
const CONTRAST_RULES = [
  ['foreground', 'background', 4.5, '正文/页面背景'],
  ['card-foreground', 'card', 4.5, '正文/卡片'],
  ['muted-foreground', 'background', 4.5, '次要文字/页面背景'],
  ['muted-foreground', 'card', 4.5, '次要文字/卡片'],
  ['primary-foreground', 'primary', 4.5, '主按钮文字/主色'],
  ['destructive-foreground', 'destructive', 4.5, '危险按钮文字/危险色'],
  ['primary', 'background', 4.5, '链接/主色文字在页面背景'],
  ['primary', 'card', 4.5, '链接/主色文字在卡片'],
  ['primary-soft-foreground', 'primary-soft', 4.5, '浅色强调标签文字'],
  ['success', 'background', 4.5, '成功色文字在页面背景'],
  ['success', 'success-soft', 4.5, '成功色文字在浅色底'],
  ['warning', 'background', 4.5, '警告色文字在页面背景'],
  ['warning', 'warning-soft', 4.5, '警告色文字在浅色底'],
  ['destructive', 'background', 4.5, '错误色文字在页面背景'],
  ['destructive', 'destructive-soft', 4.5, '错误色文字在浅色底'],
  ['border-strong', 'background', 3.0, '控件边界/页面背景'],
  ['border-strong', 'card', 3.0, '控件边界/卡片'],
  ['ring', 'background', 3.0, '焦点环/页面背景']
];

function relativeLuminance(hex) {
  const channels = hex
    .replace('#', '')
    .match(/../g)
    .map((h) => {
      const c = parseInt(h, 16) / 255;
      return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(hexA, hexB) {
  const [hi, lo] = [relativeLuminance(hexA), relativeLuminance(hexB)].sort((a, b) => b - a);
  return (hi + 0.05) / (lo + 0.05);
}

function parsePalettes() {
  const source = fs.readFileSync(path.join(skillDir, 'references', 'palettes.md'), 'utf8');
  const parts = source.split(/^### ([A-G]) · /m);
  const palettes = {};
  for (let i = 1; i < parts.length; i += 2) {
    const key = parts[i];
    const section = parts[i + 1];
    const cssMatch = /```css\n([\s\S]*?)```/.exec(section);
    assert.ok(cssMatch, `色板 ${key} 缺少 css 代码块`);
    const css = cssMatch[1].replace(/\/\*[\s\S]*?\*\//g, '');
    const rules = css
      .split('}')
      .map((r) => r.trim())
      .filter(Boolean);
    const modes = {};
    for (const rule of rules) {
      const idx = rule.indexOf('{');
      if (idx === -1) continue;
      const selector = rule.slice(0, idx).trim();
      const tokens = {};
      for (const m of rule.slice(idx + 1).matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) {
        tokens[m[1]] = m[2].toLowerCase();
      }
      if (selector === ':root') modes.light = tokens;
      else if (selector === '.dark') modes.dark = tokens;
      else if (selector === '.dark, :root') modes.dark = tokens;
      else if (selector === '.light') modes.light = tokens;
    }
    palettes[key] = modes;
  }
  return palettes;
}

test('palettes.md: 包含 A–G 七套色板且亮/暗模式齐全', () => {
  const palettes = parsePalettes();
  assert.deepEqual(Object.keys(palettes), ['A', 'B', 'C', 'D', 'E', 'F', 'G']);
  for (const key of ['A', 'B', 'C', 'D', 'E', 'F']) {
    assert.deepEqual(Object.keys(palettes[key]).sort(), ['dark', 'light'], `色板 ${key} 应有 dark 与 light 两套 token`);
  }
  assert.deepEqual(Object.keys(palettes.G).sort(), ['dark', 'light'], '色板 G 应有 dark 与 light 两套 token');
});

test('palettes.md: 每套色板 token 完整且对比度达标', () => {
  const palettes = parsePalettes();
  for (const [key, modes] of Object.entries(palettes)) {
    for (const [mode, tokens] of Object.entries(modes)) {
      const where = `色板 ${key} ${mode}`;
      for (const token of REQUIRED_TOKENS) {
        assert.ok(tokens[token], `${where}: 缺少 --${token}`);
        assert.match(tokens[token], /^#[0-9a-f]{6}$/, `${where}: --${token} 应为 6 位十六进制色值`);
      }
      for (const [fg, bg, min, label] of CONTRAST_RULES) {
        const ratio = contrast(tokens[fg], tokens[bg]);
        assert.ok(
          ratio + 1e-6 >= min,
          `${where}: ${label}（--${fg} ${tokens[fg]} / --${bg} ${tokens[bg]}）对比度 ${ratio.toFixed(2)} < ${min}`
        );
      }
    }
  }
});

test('components.md: 组件字典与易混对照保持完整', () => {
  const text = fs.readFileSync(path.join(skillDir, 'references', 'components.md'), 'utf8');
  for (const expected of [
    '## 2. 按意图速查',
    '## 3. 组件字典',
    '## 4. 易混组件对照',
    '## 5. 组件状态与可访问性通用要求',
    'Modal / Drawer / Page / Popover',
    'Toast / Alert / Inline message / Modal',
    'Tabs / Segmented / Radio / Select / Steps',
    'Checkbox / Switch / Radio'
  ]) {
    assert.ok(text.includes(expected), `components.md 缺少内容：${expected}`);
  }
  for (const component of [
    'Button', 'Link', 'Icon button', 'Tabs', 'Segmented control', 'Radio group',
    'Breadcrumb', 'Pagination', 'Steps', 'DropdownMenu', 'Input', 'Textarea',
    'Select', 'Combobox', 'Checkbox', 'Switch', 'Slider', 'Date / Time Picker',
    'Upload', 'Table / Data grid', 'List', 'Card', 'Badge', 'Tag', 'Avatar',
    'Tooltip', 'Popover', 'Accordion', 'Collapsible', 'Empty state', 'Skeleton',
    'Chart', 'Alert / Banner', 'Toast / Snackbar', 'Modal / Dialog', 'Confirm dialog',
    'Drawer / Sheet', 'Popconfirm'
  ]) {
    assert.ok(text.includes(component), `components.md 缺少组件：${component}`);
  }
});

test('craft.md: 视觉工艺、页面套路与验收清单保持完整', () => {
  const text = fs.readFileSync(path.join(skillDir, 'references', 'craft.md'), 'utf8');
  for (const expected of [
    '## 1. 排版',
    '## 2. 间距与布局',
    '## 3. 视觉层级',
    '## 6. 动效',
    '## 7. 响应式',
    '## 9. 可访问性底线',
    '## 10. 反 AI 味清单',
    '## 11. 页面类型布局套路',
    '## 12. 验收清单',
    'prefers-reduced-motion',
    '44'
  ]) {
    assert.ok(text.includes(expected), `craft.md 缺少内容：${expected}`);
  }
});
