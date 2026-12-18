# ppt-generator

极简的 Markdown 转单文件 HTML 演示文稿生成器，专注于沉淀和复用多套个人视觉风格，并配齐规范写作、自动检查与一键导出 16:9 PDF 流程。

## 核心功能

- **离线放映**：HTML 内嵌基础样式、主题 CSS 和原生播放器，双击即可放映。文稿图片仍按路径加载，分享时请保留本地图片的相对路径，或直接发送 PDF。
- **纯 CSS 风格资产库**：`themes/` 下每个 `.css` 文件即一套独立风格，目前内置 3 套风格，支持一键换肤或批量渲染对比。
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

## 把普通文章做成 PPT

把原文交给 AI，说“把这篇文章做成 PPT”即可。AI 按[文章转换工作流](workflows/article-to-slides.md)另写一份分页稿，再用下面的脚本生成 HTML 和 PDF。命令行脚本本身只处理已经分页的演示稿。

示例《AI 时代，个人知识库还有必要吗？》可对照阅读[原始文章](examples/knowledge-base/original.md)和 [10 页演示稿](examples/knowledge-base/slides.md)。

## 选择主题

在文稿的 Frontmatter 中写入 `theme: pine-journal` 即可使用松林志。临时换肤可在编译时传入 `--theme <名称>`。

| 名称 | 视觉特点 | 适用场景 |
| --- | --- | --- |
| `pine-journal` | 米白底色、松绿衬线标题，配图由文稿提供 | 自然杂志、旅行随笔、专题分享 |
| `ink-paper` | 居中扉页、朱印、宋体标题与三线表 | 读书笔记、人文演讲 |
| `minimal-light` | 白底与钴蓝点缀，默认主题 | 产品复盘、通用汇报 |

## 使用说明

```bash
# 1. 自动检查语法、本地图片与单页密度（可选 --strict / --overflow）
node scripts/check-deck.mjs examples/showcase.md

# 2. 编译为单文件 HTML（支持 --theme、--all-themes、--open）
node scripts/to-html.mjs examples/showcase.md --theme ink-paper -o output/deck.html
node scripts/to-html.mjs examples/showcase.md --all-themes -o output

# 3. 一键导出 16:9 PDF（支持直接传 .md 或已生成的 .html）
node scripts/to-pdf.mjs examples/showcase.md --theme pine-journal -o output/deck.pdf

# 查看当前已沉淀的风格列表
node scripts/to-html.mjs --list-themes
```

放映快捷键：`←` / `→` / `Space` 翻页、`Home` / `End` 跳首尾页、`F` 键切换全屏。

## 新增自定义风格

在 `themes/` 目录下新建 `<your-style>.css`，覆写 `:root` 中的配色与字体变量（如 `--bg`、`--text`、`--accent`、`--font-display`），并按需为 `.slide.is-cover`、`.slide.is-section` 等语义类添加专属装饰样式即可。

## 相关文档

- [系统架构、版式推断与主题扩展](docs/architecture/overview.md)
- [写作规范与 4 步制作流程](workflows/README.md)
- [写法、分页语法与防爆版规范](workflows/slide-authoring.md)
- [项目进度与验证](ROADMAP.md)
- [Phase 1 初始设计方案](docs/plans/2026-12-17-md-to-html-slides-design.md)
