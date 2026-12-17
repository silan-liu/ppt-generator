# ppt-generator

极简的 Markdown 转单文件 HTML 演示文稿生成器，专注于沉淀和复用多套个人视觉风格，并配齐规范写作、自动检查与一键导出 16:9 PDF 流程。

## 核心功能

- **单文件离线放映**：输出自包含 `.html` 文件（CSS 与原生 JS 全内联），无需后端服务，双击即可全屏演示。
- **纯 CSS 风格资产库**：`themes/` 下每个 `.css` 文件即一套独立风格，目前内置 4 套风格，支持一键换肤或批量渲染对比。
- **固定 16:9 画布缩放**：按 `1280×720` 逻辑画布等比缩放适配任意屏幕。
- **规范化脚本闭环**：内置 `check-deck`（语法、配图与密度检查）、`to-html`（自动编译转 HTML）与 `to-pdf`（调用本机 Chrome 一键导出 16:9 PDF）。

## 快速开始

运行前提：Node.js 20+ 与 npm（一键导出 PDF 与实测 `--overflow` 需本机已安装 Google Chrome）。

```bash
npm install
npm run build
npm run showcase
```

运行后会在 `output/` 下为每套内置风格生成对应的样张 HTML，直接用浏览器打开即可对比。

## 使用说明

```bash
# 1. 自动检查语法、本地图片与单页密度（可选 --strict / --overflow）
node scripts/check-deck.mjs examples/showcase.md

# 2. 编译为单文件 HTML（支持 --theme、--all-themes、--open）
node scripts/to-html.mjs examples/showcase.md --theme ink-paper -o output/deck.html
node scripts/to-html.mjs examples/showcase.md --all-themes -o output

# 3. 一键导出 16:9 PDF（支持直接传 .md 或已生成的 .html）
node scripts/to-pdf.mjs examples/showcase.md --theme midnight-amber -o output/deck.pdf

# 查看当前已沉淀的风格列表
node scripts/to-html.mjs --list-themes
```

放映快捷键：`←` / `→` / `Space` 翻页、`Home` / `End` 跳首尾页、`F` 键切换全屏。

## 新增自定义风格

在 `themes/` 目录下新建 `<your-style>.css`，覆写 `:root` 中的配色与字体变量（如 `--bg`、`--text`、`--accent`、`--font-display`），并按需为 `.slide.is-cover`、`.slide.is-section` 等语义类添加专属装饰样式即可。

## 相关文档

- [写作规范与 4 步制作流程](workflows/README.md)
- [写法、分页语法与防爆版规范](workflows/slide-authoring.md)
- [项目进度与验证](ROADMAP.md)
- [设计方案（极简风格资产版）](docs/plans/2026-12-17-md-to-html-slides-design.md)
