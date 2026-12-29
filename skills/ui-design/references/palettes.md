# 配色系统（palettes）

配色不是“挑几个好看的颜色”，而是给每个颜色分配职责。本文档提供：颜色角色与 token、比例与对比度规则、7 套可直接使用的预设色板、品牌色覆盖方法、暗色模式与配色自检。

## 1. 先定角色，再选色值

一个界面通常只需要这些颜色角色：

| 角色 | 用途 | 使用面积 |
|---|---|---|
| background / foreground | 页面底色与主要文字 | 最大 |
| card / card-foreground | 卡片、面板、浮层表面与其中文字 | 中 |
| muted / muted-foreground | 次要表面、次要文字、说明、元信息 | 中 |
| border / border-strong | 装饰性分隔线 / 输入控件可辨认边界 | 低 |
| primary / primary-foreground | 品牌强调色：主按钮、链接、选中态、焦点环、关键数据 | 约 5%–10% |
| primary-hover / primary-soft / primary-soft-foreground | 主色悬停、浅色强调背景、其上文字 | 低 |
| success / warning / destructive（及各自 soft 背景） | 语义状态：成功 / 警告 / 错误与危险操作 | 极低，仅状态 |
| ring | 焦点环颜色（通常 = primary 或更亮的变体） | 极低 |

规则：

- **中性色承担 60%–90% 的视觉面积**，强调色只占约 10%（60-30-10 或 90-10 原则，本质是视觉权重而非像素统计）。强调色因为稀有才有效，铺满屏幕就失去重点。
- **一个界面一个强调色**（primary）。语义色只表达状态，不拿来当装饰或第二品牌色。
- **中性色不要用纯灰**：在灰阶里混入一点品牌色相（chroma 约 0.005–0.015）会让整套界面更协调；正文不要用纯黑 `#000000`，浅色模式背景也不用刺眼的纯白大面积铺满，用带一点温度的近白 / 近黑。
- **不要只用一种颜色表达状态**（WCAG 1.4.1）：状态徽章、错误、必填等同时用图标或文字标签；红绿色弱用户也能分辨。
- **语义约定保持一致**：错误 / 危险 = 红，警告 = 琥珀 / 黄，成功 = 绿，信息 = 蓝；不要为了好看随意改语义或把红色用于正常强调。
- **透明度不是调色板**：不要长期用 `rgba()` / 低透明度拼凑层级导致对比度飘忽；为每个表面明确定义色值（hover / 禁用 / 遮罩等交互态除外）。

## 2. Token 写法（CSS 变量）

通过语义 token 组织颜色，组件只引用 token，切换主题 / 暗色只改 token 层。可映射到 Tailwind 主题、shadcn/ui 的 `--background` / `--primary` 等约定，或项目已有设计系统。

```css
:root {
  /* 表面与文字 */
  --background: #f8fafc;
  --foreground: #0f172a;
  --card: #ffffff;
  --card-foreground: #0f172a;
  --muted: #f1f5f9;
  --muted-foreground: #475569;
  --border: #e2e8f0;
  --border-strong: #94a3b8;

  /* 强调色（主操作 / 选中 / 焦点 / 关键数据） */
  --primary: #2563eb;
  --primary-hover: #1d4ed8;
  --primary-foreground: #ffffff;
  --primary-soft: #eff6ff;
  --primary-soft-foreground: #1e40af;
  --ring: #2563eb;

  /* 语义状态 */
  --success: #15803d;
  --success-soft: #dcfce7;
  --warning: #b45309;
  --warning-soft: #fef3c7;
  --destructive: #b91c1c;
  --destructive-soft: #fee2e2;
  --destructive-foreground: #ffffff;
}

.dark {
  --background: #0b1220;
  --foreground: #e2e8f0;
  --card: #111a2c;
  --card-foreground: #e2e8f0;
  --muted: #162136;
  --muted-foreground: #94a3b8;
  --border: #1e293b;
  --border-strong: #475569;
  --primary: #60a5fa;
  --primary-hover: #93c5fd;
  --primary-foreground: #0b1220;
  --primary-soft: #172554;
  --primary-soft-foreground: #bfdbfe;
  --ring: #60a5fa;
  --success: #4ade80;
  --warning: #fbbf24;
  --destructive: #f87171;
}
```

使用约定：

- 主按钮：`background: var(--primary); color: var(--primary-foreground)`；hover 用 `--primary-hover`；焦点环用 `--ring`。
- 链接、选中态、关键数字可用 `--primary`；主色浅底标签用 `--primary-soft` + `--primary-soft-foreground`。
- 输入控件边界使用 `--border-strong`（要能看清控件范围）；普通分隔线 / 卡片描边可用 `--border`。
- 错误文字 / 危险按钮用 `--destructive`；错误提示整体配合浅红底 + 图标 + 文字。
- 不要在一个按钮上用自定义渐变或额外颜色；强调色越克制，主操作越突出。

## 3. 对比度与可访问性（WCAG AA）

| 内容 | 最低对比度 | 说明 |
|---|---|---|
| 正文与常规大小文字（< 18pt / < 14pt 粗体） | 4.5:1 | 占位符、次要文字同样适用 |
| 大号文字（≥ 18pt 约 24px；或 ≥ 14pt 粗体约 18.66px） | 3:1 | 只适用于真正的大字 |
| 图标、UI 控件边界、图形对象（输入框、复选框、图标按钮等） | 3:1 | 纯装饰元素不要求 |
| 焦点指示器 | 与相邻背景 3:1 | 键盘用户必须能看清焦点在哪 |

- 浅灰小字放在白底上是最常见的可读性失败；次要文字用 `--muted-foreground` 这种已校验的中深灰，不用 `#CBD5E1` 这类极浅灰。
- 彩色背景上的文字不要直接用灰色，用该背景色系的更深 / 更浅同色相文字，或白色 / 近黑并校验对比度。
- 状态色同时配图标或文字；不能只靠红 / 绿 / 黄颜色区分。
- 自定义配色时用代码自检（快速估算，正式上线仍建议用 DevTools / 对比度工具复核）：

```js
function contrast(hexA, hexB) {
  const lum = (hex) => {
    const [r, g, b] = hex.replace('#', '').match(/../g).map((h) => {
      const c = parseInt(h, 16) / 255;
      return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [a, b] = [lum(hexA), lum(hexB)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}
// 例：contrast('#2563eb', '#ffffff') ≈ 5.17 → 正文 AA 通过
```

## 4. 预设风格与色板库

以下色板均可直接使用；替换项目已有品牌色时按第 5 节生成对应 token。A–F 默认为亮色并提供 `.dark` 暗色 token；G 默认为暗色并提供 `.light` 浅色 token。**强调色使用面积保持克制，不要整块铺满页面。**

### A · 靛蓝灰（Slate Blue）— 冷静专业

适合：后台、管理台、SaaS、工具、金融、企业系统、数据页面。气质：可信、理性、干净。

```css
:root {
  --background: #f8fafc; --foreground: #0f172a;
  --card: #ffffff; --card-foreground: #0f172a;
  --muted: #f1f5f9; --muted-foreground: #475569;
  --border: #e2e8f0; --border-strong: #64748b;
  --primary: #2563eb; --primary-hover: #1d4ed8; --primary-foreground: #ffffff;
  --primary-soft: #eff6ff; --primary-soft-foreground: #1e40af; --ring: #2563eb;
  --success: #15803d; --success-soft: #dcfce7;
  --warning: #b45309; --warning-soft: #fef3c7;
  --destructive: #b91c1c; --destructive-soft: #fee2e2; --destructive-foreground: #ffffff;
}
.dark {
  --background: #0b1220; --foreground: #e2e8f0;
  --card: #111a2c; --card-foreground: #e2e8f0;
  --muted: #162136; --muted-foreground: #94a3b8;
  --border: #1e293b; --border-strong: #64748b;
  --primary: #60a5fa; --primary-hover: #93c5fd; --primary-foreground: #0b1220;
  --primary-soft: #172554; --primary-soft-foreground: #bfdbfe; --ring: #60a5fa;
  --success: #4ade80; --success-soft: #12351f;
  --warning: #fbbf24; --warning-soft: #3a2c0a;
  --destructive: #f87171; --destructive-soft: #3d1618; --destructive-foreground: #1a0808;
}
```

### B · 墨白赤陶（Ivory Terracotta）— 温暖编辑感

适合：内容、教育、品牌官网、博客 / 作品集、生活方式。气质：温暖、有文化感、不模板化。

```css
:root {
  --background: #faf8f4; --foreground: #1c1917;
  --card: #ffffff; --card-foreground: #1c1917;
  --muted: #f2eee6; --muted-foreground: #57534e;
  --border: #e5dfd3; --border-strong: #78716c;
  --primary: #b4532a; --primary-hover: #9a3412; --primary-foreground: #ffffff;
  --primary-soft: #fbefe8; --primary-soft-foreground: #8a3a1b; --ring: #b4532a;
  --success: #15803d; --success-soft: #dcfce7;
  --warning: #b45309; --warning-soft: #fef3c7;
  --destructive: #b91c1c; --destructive-soft: #fee2e2; --destructive-foreground: #ffffff;
}
.dark {
  --background: #171412; --foreground: #f5f1ea;
  --card: #211d19; --card-foreground: #f5f1ea;
  --muted: #2a2520; --muted-foreground: #a8a29e;
  --border: #3a332c; --border-strong: #78716c;
  --primary: #e08a5b; --primary-hover: #f0a277; --primary-foreground: #1c1917;
  --primary-soft: #3b2418; --primary-soft-foreground: #f5c6ad; --ring: #e08a5b;
  --success: #4ade80; --success-soft: #12351f;
  --warning: #fbbf24; --warning-soft: #3a2c0a;
  --destructive: #f87171; --destructive-soft: #3d1618; --destructive-foreground: #1a0808;
}
```

### C · 森林墨绿（Forest Green）— 自然安定

适合：健康、医疗养生、环保、教育、可持续、生活方式。气质：自然、放松、可靠。

```css
:root {
  --background: #f6f7f2; --foreground: #17251c;
  --card: #ffffff; --card-foreground: #17251c;
  --muted: #edf1e8; --muted-foreground: #4b5e52;
  --border: #dde5da; --border-strong: #667a6e;
  --primary: #2f6b4f; --primary-hover: #24543e; --primary-foreground: #ffffff;
  --primary-soft: #e3f1e8; --primary-soft-foreground: #1e4a35; --ring: #2f6b4f;
  --success: #15803d; --success-soft: #dcfce7;
  --warning: #b45309; --warning-soft: #fef3c7;
  --destructive: #b91c1c; --destructive-soft: #fee2e2; --destructive-foreground: #ffffff;
}
.dark {
  --background: #0e1612; --foreground: #e8efe8;
  --card: #14211a; --card-foreground: #e8efe8;
  --muted: #1a2a21; --muted-foreground: #9db3a4;
  --border: #24382c; --border-strong: #5a7a66;
  --primary: #6fc49a; --primary-hover: #8ad6ae; --primary-foreground: #0e1612;
  --primary-soft: #173324; --primary-soft-foreground: #bdefd3; --ring: #6fc49a;
  --success: #4ade80; --success-soft: #12351f;
  --warning: #fbbf24; --warning-soft: #3a2c0a;
  --destructive: #f87171; --destructive-soft: #3d1618; --destructive-foreground: #1a0808;
}
```

### D · 石墨青绿（Graphite Teal）— 理性现代

适合：开发者工具、AI 产品、科技、数据平台、效率工具。气质：理性、精确、克制、现代。

```css
:root {
  --background: #f7f8f8; --foreground: #0f1419;
  --card: #ffffff; --card-foreground: #0f1419;
  --muted: #f1f3f4; --muted-foreground: #52606d;
  --border: #e2e6e9; --border-strong: #5f7078;
  --primary: #0f766e; --primary-hover: #115e59; --primary-foreground: #ffffff;
  --primary-soft: #ccfbf1; --primary-soft-foreground: #115e59; --ring: #0f766e;
  --success: #15803d; --success-soft: #dcfce7;
  --warning: #b45309; --warning-soft: #fef3c7;
  --destructive: #b91c1c; --destructive-soft: #fee2e2; --destructive-foreground: #ffffff;
}
.dark {
  --background: #0b0f10; --foreground: #e6ecec;
  --card: #121a1b; --card-foreground: #e6ecec;
  --muted: #172223; --muted-foreground: #94a3a5;
  --border: #233032; --border-strong: #6b8388;
  --primary: #2dd4bf; --primary-hover: #5eead4; --primary-foreground: #042f2e;
  --primary-soft: #123b36; --primary-soft-foreground: #99f6e4; --ring: #2dd4bf;
  --success: #4ade80; --success-soft: #12351f;
  --warning: #fbbf24; --warning-soft: #3a2c0a;
  --destructive: #f87171; --destructive-soft: #3d1618; --destructive-foreground: #1a0808;
}
```

### E · 莓果玫瑰（Porcelain Rose）— 精致亲和

适合：美妆、时尚、生活方式、内容社区、女性向消费产品。气质：精致、柔和、有温度。

```css
:root {
  --background: #fcf8f8; --foreground: #231418;
  --card: #ffffff; --card-foreground: #231418;
  --muted: #f7eef0; --muted-foreground: #6b4e55;
  --border: #ebdde0; --border-strong: #96757d;
  --primary: #9d174d; --primary-hover: #831843; --primary-foreground: #ffffff;
  --primary-soft: #fce7f3; --primary-soft-foreground: #831843; --ring: #9d174d;
  --success: #15803d; --success-soft: #dcfce7;
  --warning: #b45309; --warning-soft: #fef3c7;
  --destructive: #b91c1c; --destructive-soft: #fee2e2; --destructive-foreground: #ffffff;
}
.dark {
  --background: #160f11; --foreground: #f7edee;
  --card: #211619; --card-foreground: #f7edee;
  --muted: #2b1d21; --muted-foreground: #b9a3a8;
  --border: #3b282e; --border-strong: #8f7079;
  --primary: #f472b6; --primary-hover: #f9a8d4; --primary-foreground: #3b0a1e;
  --primary-soft: #4a1d33; --primary-soft-foreground: #fbcfe8; --ring: #f472b6;
  --success: #4ade80; --success-soft: #12351f;
  --warning: #fbbf24; --warning-soft: #3a2c0a;
  --destructive: #f87171; --destructive-soft: #3d1618; --destructive-foreground: #1a0808;
}
```

### F · 琥珀暖阳（Cream Amber）— 温暖有活力

适合：电商、餐饮、生活消费、手作 / 文创品牌、教育消费。气质：温暖、亲切、有购买欲。

```css
:root {
  --background: #fbf8f3; --foreground: #231c15;
  --card: #ffffff; --card-foreground: #231c15;
  --muted: #f5efe6; --muted-foreground: #6b5b4a;
  --border: #e9dfd1; --border-strong: #927f69;
  --primary: #c2410c; --primary-hover: #9a3412; --primary-foreground: #ffffff;
  --primary-soft: #ffedd5; --primary-soft-foreground: #9a3412; --ring: #c2410c;
  --success: #15803d; --success-soft: #dcfce7;
  --warning: #a16207; --warning-soft: #fef9c3;
  --destructive: #b91c1c; --destructive-soft: #fee2e2; --destructive-foreground: #ffffff;
}
.dark {
  --background: #17120e; --foreground: #f5ede4;
  --card: #221b15; --card-foreground: #f5ede4;
  --muted: #2c231c; --muted-foreground: #b3a292;
  --border: #3d3127; --border-strong: #8a735d;
  --primary: #fb923c; --primary-hover: #fdba74; --primary-foreground: #2a1205;
  --primary-soft: #43220f; --primary-soft-foreground: #fed7aa; --ring: #fb923c;
  --success: #4ade80; --success-soft: #12351f;
  --warning: #facc15; --warning-soft: #3a2c0a;
  --destructive: #f87171; --destructive-soft: #3d1618; --destructive-foreground: #1a0808;
}
```

### G · 午夜墨金（Midnight Gold）— 高级聚焦

适合：高端作品集、产品发布页、创意工作室、暗色优先产品。气质：高级、克制、有仪式感。

```css
.dark, :root {
  --background: #0d0d0f; --foreground: #f2efe9;
  --card: #141416; --card-foreground: #f2efe9;
  --muted: #1b1b1e; --muted-foreground: #a1a1aa;
  --border: #26262a; --border-strong: #71717a;
  --primary: #e7c38a; --primary-hover: #d9b16e; --primary-foreground: #1a1408;
  --primary-soft: #2a2216; --primary-soft-foreground: #f1ddb8; --ring: #e7c38a;
  --success: #4ade80; --success-soft: #12351f;
  --warning: #fbbf24; --warning-soft: #3a2c0a;
  --destructive: #f87171; --destructive-soft: #3d1618; --destructive-foreground: #1a0808;
}
/* 默认暗色（:root）；需要浅色版本时给根元素加 .light */
.light {
  --background: #faf9f6; --foreground: #171717;
  --card: #ffffff; --card-foreground: #171717;
  --muted: #f2f1ed; --muted-foreground: #5c5a55;
  --border: #e7e5df; --border-strong: #8a8579;
  --primary: #8a6a2f; --primary-hover: #6f5524; --primary-foreground: #ffffff;
  --primary-soft: #f5efe2; --primary-soft-foreground: #6f5524; --ring: #8a6a2f;
  --success: #15803d; --success-soft: #dcfce7;
  --warning: #a16207; --warning-soft: #fef9c3;
  --destructive: #b91c1c; --destructive-soft: #fee2e2; --destructive-foreground: #ffffff;
}
```

## 5. 有品牌色时怎么覆盖

品牌色 / 客户指定色优先，但不要直接把品牌色铺到所有地方：

1. 选一个品牌主色作为 `--primary`；检查它与 `--primary-foreground`（通常白或近黑）的对比度：正文 / 按钮文字需 ≥ 4.5:1，至少 3:1 才可用于大按钮文字。不达标就调深 / 调浅主色，或改用深色文字。
2. 生成主色的状态：`--primary-hover`（略深或略亮）、`--primary-soft`（同色相很浅的底色，约 8–12% 混合白）、`--primary-soft-foreground`（同色相深色，与 soft 底对比 ≥ 4.5:1）、`--ring`。
3. 中性色轻微带品牌色相：把原本纯灰的 neutral 色阶混入约 1%–2% 品牌色相（如 `color-mix(in oklab, var(--brand) 4%, white)`），整体更协调，但不要明显到发蓝 / 发红。
4. 语义色保持标准（成功绿、警告琥珀、错误红）；如果主色本身是红 / 绿 / 黄，注意与语义色的区分（错误用更深的红 + 图标文字，主色避免大面积用于错误状态）。
5. 品牌色只用于主操作、链接、选中态、焦点环、关键数据与少量品牌装饰；背景与正文继续由中性色承担。

## 6. 暗色模式要点

- 暗色不是把亮色反转：不要纯黑 `#000000` 底 + 纯白 `#FFFFFF` 字 + 高饱和亮色主色（刺眼且无层级）。
- 用抬高的深灰表面表达层级（如 `#0b1220` → 卡片 `#111a2c` → 浮层 `#162136`）；暗色下少用阴影，靠表面明度区分。
- 主色在暗色下通常需要更亮、略降饱和的变体（如蓝 `#2563eb` → `#60a5fa`），并单独校验对比度；亮色下的主色在暗底上往往对比不足。
- 只改语义 token 层（`.dark`），组件代码复用同一套 `var(--*)`；不要在暗色模式里写另一套组件样式。
- 仅在项目已有暗色模式或用户要求时增加暗色主题；需要时尊重 `prefers-color-scheme` 并可提供手动切换。

## 7. 配色自检清单

- [ ] 是否只有一个强调色，且只用于主操作 / 选中 / 焦点 / 关键数据？
- [ ] 中性色是否占了界面大部分面积？背景、卡片、次级底、文字层级是否清楚？
- [ ] 正文、次要文字、占位符、按钮文字、图标在各自背景上的对比度是否达到 4.5:1 / 3:1？
- [ ] 语义色含义是否统一，且状态不只靠颜色表达（有文字 / 图标）？
- [ ] 是否避免了蓝紫发光渐变、霓虹色、彩虹色堆砌、纯黑纯白硬对比？
- [ ] 组件内是否只引用语义 token，没有散落随机色值？
- [ ] 暗色模式（如需要）是否单独调过 token 并校验对比度，而不是简单反转？
- [ ] 输入框、复选框、焦点环等控件边界与焦点是否清晰可见？
