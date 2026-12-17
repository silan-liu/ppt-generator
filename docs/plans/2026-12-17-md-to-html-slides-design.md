# Markdown 转 HTML 演示文稿设计文档（极简风格资产版）

状态：Phase 1 已落地（Phase 2 / 3 待按需推进）
日期：2026-12-17

## 1. 目标与核心原则

打造一个极简、可长期沉淀个人视觉风格的 Markdown 转 HTML 演示文稿生成器：

- **单文件离线交付**：输入一份标准 Markdown，编译输出单个自包含 `.html` 文件（CSS 与极简原生 JS 全部内联），无需后端服务，浏览器双击即可全屏放映。
- **1 个 CSS 文件 = 1 套风格**：风格库（`themes/`）作为项目顶层一等资产，新增或打磨风格只改 CSS，不触碰编译代码。
- **固定逻辑画布等比缩放**：所有幻灯片按 `1280×720` 固定画布排版，运行时用 `transform: scale()` 等比适配任意窗口，保证真实 PPT 质感而不像普通网页乱折行。
- **约定大于配置**：零自定义 DSL，靠标准 Markdown 自动推断版式，仅保留极轻 HTML 注释逃生舱。

## 2. 产品边界

### MVP（Phase 1）包含

- **CLI 编译**：支持单主题编译（`--theme <name|path>`）、批量渲染全部主题对比（`--all-themes`）和列出可用主题（`--list-themes`）。
- **Markdown 约定**：可选 YAML Frontmatter（`title`、`author`、`date`、`theme`）、`---` 显式分页（忽略代码块内部 `---`）、演讲者备注提取（`<!-- notes: ... -->`）。
- **6 种语义版式**：自动推断 `cover`、`section`、`content`、`split`、`quote`，并支持 `<!-- layout: center|quote|... -->` 单页覆盖。
- **极轻浏览器播放器**：键盘翻页（方向键 / 空格 / Home / End）、触屏滑动、URL Hash 同步（`#1`）、`F` 键全屏、进度条与页码、`@media print` 导出 16:9 PDF。
- **统一验皮样张 + 3 套起步风格**：`examples/showcase.md` 搭配 `minimal-light`、`editorial-warm`、`dark-tech`。

### 明确不做（防膨胀红线）

- 不引入 React / Vue 等前端框架运行时。
- 不做可视化编辑器、不做复杂转场动画引擎。
- 不内置 AI 写稿（AI 应作为上游独立产出 Markdown，与本工具解耦）。

## 3. 架构与数据流

```text
input.md --> parser.ts (Frontmatter + --- 切页 + 版式推断 + markdown-it)
         --> builder.ts (相对图片路径修正 + 注入 base.css / theme.css / player.js)
         --> deck.html (单文件离线放映 & 原生打印导出 PDF)
```

### 主题两层契约（稳定性的核心）

1. **固定语义 DOM 骨架**：编译器始终输出 `.slide`、`is-cover` / `is-section` / `is-content` / `is-split` / `is-center` / `is-quote`、`.slide-body`、`.slide-split-grid`、`.slide-text`、`.slide-media`、`.slide-footer`。
2. **Design Tokens + 自由样式**：每个主题通过覆写约 10 个核心 CSS 变量（`--bg`、`--text`、`--accent`、`--font-display`、`--font-body`、`--font-mono`、`--radius`、`--pad-x`、`--pad-y` 等）即可快速换肤，同时可自由叠加底纹、边线、封面排版等纯 CSS 装饰。

## 4. 目录结构

```text
ppt-generator/
├── themes/                 # 风格资产库：1 个 .css = 1 套风格
├── examples/               # 统一风格验皮样张与示例资源
├── src/
│   ├── cli.ts              # 命令行入口
│   ├── parser.ts           # Frontmatter、分页、版式识别与 Markdown 渲染
│   ├── builder.ts          # 组装自包含单文件 HTML
│   └── runtime/
│       ├── base.css        # 1280×720 等比缩放、基础网格、打印样式
│       └── player.js       # 原生 JS 播放器（~70 行）
├── tests/                  # 单元测试与端到端产物校验
└── docs/plans/             # 设计方案文档
```

## 5. 分阶段路线

- **Phase 1（当前）**：完成编译器、原生播放器、验皮样张、3 套反差起步风格、自动化测试与截图视觉验收。
- **Phase 2（按需）**：增加 `--watch` 实时预览、演讲者备注面板（`N` 键）、缩略图总览（`O` 键）、代码块高亮与 `--inline-images`（本地图 Base64 内联）。
- **Phase 3（按需）**：支持更多个人主题与纯前端粘贴预览页。
