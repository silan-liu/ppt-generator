# ppt-generator 项目规范

## 项目定位与核心功能

面向个人视觉风格沉淀的极简 Markdown 转 HTML 演示文稿生成器（TypeScript + Node.js + `markdown-it`），将标准 Markdown 编译为单文件离线可放映的 16:9 HTML 幻灯片，并支持一键检查与导出 PDF。

- 1 个 `.css` 文件对应 1 套独立风格，新增或打磨风格无需改动编译代码
- 固定 `1280×720` 逻辑画布等比缩放，支持键盘翻页、全屏、Hash 同步与一键导出 16:9 PDF

## 核心目录结构

```text
ppt-generator/
├── themes/          # 个人风格资产库（1 个 .css = 1 套完整主题）
├── workflows/       # 写法、分页语法与 4 步标准制作流程（总入口：workflows/README.md）
├── scripts/         # 一键脚本：转 HTML、自动检查、一键导出 PDF
├── examples/        # 统一验皮样张 showcase.md 与示例资源
├── src/             # TypeScript 编译源码与极轻浏览器运行时
│   └── runtime/     # base.css（固定画布、版式骨架、打印样式）与 player.js
├── tests/           # 解析、版式推断、产物与脚本测试
└── docs/            # 设计方案与项目文档
```

## 核心工作流

收到普通 Markdown 文章转 PPT 的请求时，先按 `workflows/article-to-slides.md` 保留原文并编排独立演示稿，再接第 2 步。下列脚本的 Markdown 输入为已分页稿。

```text
[1] 按规范起草与分页    ->  workflows/slide-authoring.md
 |
 v
[2] 自动结构与密度检查  ->  node scripts/check-deck.mjs <input.md>
 |
 v
[3] 编译 HTML 与挑风格  ->  node scripts/to-html.mjs <input.md> [--theme <name> | --all-themes]
 |
 v
[4] 一键导出 16:9 PDF   ->  node scripts/to-pdf.mjs <input.md | deck.html>
```

## 文档入口

- 项目说明与使用手册：`README.md`
- 现行系统架构、模块边界与扩展约定：`docs/architecture/overview.md`
- 当前进度与验证快照：`ROADMAP.md`
- 写作规范与制作流程总入口：`workflows/README.md`
- Phase 1 设计方案：`docs/plans/2026-12-17-md-to-html-slides-design.md`

## 约定与注意事项

- 工具与风格：使用原生 Node.js（ESM）+ `npm` + 严格模式 TypeScript；保持极简零框架运行时，`src/runtime/player.js` 仅使用原生浏览器 JS。
- 标杆与禁区：新增风格直接写入 `themes/<name>.css` 并遵守 `src/runtime/base.css` 定义的语义类名与 CSS 变量契约；`dist/` 与 `output/` 为构建产物目录，勿手改。
- 常见雷区：Markdown 代码块内的 `---` 不得触发分页；输出 HTML 与源 Markdown 不在同一目录时，相对图片路径需自动修正；`scripts/to-pdf.mjs` 与 `--overflow` 依赖本机 Google Chrome。

## 项目红线

- 不向浏览器产物引入 React / Vue 等前端框架或外部 CDN 强依赖，保证单文件离线可用。
- 不破坏既有 `themes/*.css` 依赖的 DOM 骨架与 CSS 变量契约（变更语义类名需同步检查全部主题）。
- `workflows/slide-authoring.md` 与 `scripts/check-deck.mjs` 的分页和密度规则保持同步。

## 常用命令与验证

日常制作一键脚本：

```bash
node scripts/check-deck.mjs examples/showcase.md
node scripts/to-html.mjs examples/showcase.md --theme ink-paper -o output/deck.html
node scripts/to-pdf.mjs examples/showcase.md --theme ink-paper -o output/deck.pdf
```

日常工程改动（定向快验）：

```bash
npm run typecheck
npm test
```

跨模块核心改动或发布前（全量校验与全主题样张编译）：

```bash
npm run check
npm run showcase
```
