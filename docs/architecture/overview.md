# ppt-generator 系统架构

本文描述当前实现。使用命令见[项目手册](../../README.md)，文稿制作见[工作流](../../workflows/README.md)，后续功能见[路线图](../../ROADMAP.md)。[阶段设计方案](../plans/2026-12-17-md-to-html-slides-design.md)保留最初的设计取舍。

## 1. 系统边界

ppt-generator 把**已分页的 Markdown** 编译成可直接放映的 HTML，也能用本机浏览器导出 16:9 PDF。内容编排、视觉风格和放映控制分别由文稿、主题 CSS 和播放器负责。

- **编排阶段**由作者或 AI 决定讲什么、分几页。输入普通文章时，先保留原文，再写独立的演示稿。编译器不会调用 AI，也不会按文章的小标题自动分页。
- **编译阶段**在本机读取文稿和样式，生成包含全部幻灯片的 HTML。修改主题后需重新生成 HTML，已有文件保留编译时的样式。
- **放映阶段**由浏览器切页、缩放和全屏，无需 Node.js 或后端服务。文稿图片仍按路径加载，分享含图演示稿时需要附带资源。

## 2. 技术选型

| 组件 | 职责与取舍 |
| --- | --- |
| [Node.js 与 TypeScript](../../tsconfig.json) | 编译端使用 ESM 和严格类型。文件读写、路径计算、调用浏览器都使用 Node.js 内置模块。 |
| [markdown-it](../../package.json) | 将每一页解析成有层级的标记序列。解析器据此区分列表、引用、表格和图片，再交给同一个渲染器输出 HTML。 |
| CSS 与原生 JavaScript | 基础样式定义布局，主题覆盖视觉细节。内联播放器直接使用浏览器接口，不需要加载前端框架。 |
| 本机 Chrome 或 Chromium | 复用浏览器的排版和打印能力，避免另外维护一套 PDF 布局。字体和浏览器环境会影响断行，交付前仍需逐页预览。 |

## 3. 整体架构与数据流

实线表示内容或资源的流向。虚线表示可独立运行的检查，检查报告不会作为编译输入。

```mermaid
flowchart TB
    Article["普通文章"] --> Edit["作者或 AI 编排"]
    Edit --> Source["分页稿 slides.md"]
    Source --> Parse["parser.ts 解析与排版"]
    Parse --> Deck["Deck 数据模型"]
    Source -.-> Check["check-deck.mjs"]
    Deck -.-> Check
    Check -.-> Report["错误与警告"]
    Deck --> Build["builder.ts 组装文档"]
    Assets["基础样式、主题、播放器"] --> Build
    Build --> HTML["HTML 演示稿"]
    HTML --> Show["浏览器放映"]
    HTML --> Print["Chrome 打印"]
    Print --> PDF["16:9 PDF"]
```

以[知识库原文](../../examples/knowledge-base/original.md)为例，作者或 AI 先按[文章转换工作流](../../workflows/article-to-slides.md)把读书场景改写成对比表，放在[分页稿](../../examples/knowledge-base/slides.md)的第 5 页。解析器据此生成 `slides[4]`，版式为 `content`。编译器将它写入 `data-index="4"` 的页面，放映时用 `#5` 定位。导出 PDF 时它仍是第 5 页。

## 4. 命令入口与模块分工

| 入口 | 实际执行路径 |
| --- | --- |
| [to-html.mjs](../../scripts/to-html.mjs) | 按需构建，启动 [CLI](../../src/cli.ts) 对应的 `dist/cli.js`。CLI 解析参数、读稿、调用编译模块并写文件。脚本额外处理 macOS 单份输出的 `--open`。 |
| [check-deck.mjs](../../scripts/check-deck.mjs) | 直接导入解析器和构建器，检查文稿、主题与本地图片。加 `--overflow` 才会组装临时 HTML 并启动浏览器测量。 |
| [to-pdf.mjs](../../scripts/to-pdf.mjs) | Markdown 输入会复用解析器和构建器生成临时 HTML。HTML 输入则直接打印，沿用其中已有的主题。 |
| [parser.ts](../../src/parser.ts) | `parseMarkdownDeck(source)` 完成元数据读取、分页、指令提取、版式推断和逐页渲染，返回 `Deck`。 |
| [builder.ts](../../src/builder.ts) | `buildHtml(deck, options)` 选择主题、修正图片路径、包装页面并注入资源，返回 HTML 字符串和所选主题，由调用方决定写到哪里。 |

`npm run build` 用 `tsc` 把 `src/` 下的 TypeScript 编译到 `dist/`。执行脚本需要这些产物时，会检查对应入口是否缺失，以及顶层 TypeScript 源文件是否更新。构建器每次组装文档时直接读取 `src/runtime/` 和 `themes/`。单独复制 `dist/` 会缺少这些编译资源。

### 一份文稿如何生成多个主题

```mermaid
sequenceDiagram
    participant C as CLI
    participant P as parser.ts
    participant B as builder.ts
    participant F as 本地文件
    C->>F: 读取分页稿
    F-->>C: Markdown 文本
    C->>P: parseMarkdownDeck
    P-->>C: 一份 Deck
    C->>B: listThemes
    B-->>C: 内置主题名称
    loop 每个主题
        C->>B: buildHtml 传入 Deck 和主题名
        B->>F: 读取基础样式、主题与播放器
        F-->>B: CSS 和 JavaScript
        B-->>C: 完整 HTML
        C->>F: 写入对应主题的文件
    end
```

`--all-themes` 只解析一次文稿，按主题名排序后逐个生成 `<文稿名>-<主题名>.html`。此时 `-o` 指向目录，默认是 `output/`。单主题模式的 `-o` 指向文件，省略时写到当前工作目录下的 `<文稿名>.html`。`--list-themes` 只列名称，无需输入文稿。

## 5. 数据模型与解析顺序

[解析器](../../src/parser.ts)先读取文档级元数据，再切页。每页依次提取指令、解析 Markdown、分组顶层内容块、确定版式、渲染 HTML 片段。

| 类型 | 关键字段 | 使用位置 |
| --- | --- | --- |
| `Deck` | `meta`、`slides` | 编译端共享的一份演示稿，数组顺序决定放映和打印顺序。 |
| `DeckMeta` | `title`、可选的 `author`、`date`、`theme`、`subtitle` | 标题用于浏览器标签和页脚。作者与日期只在第 1 页为封面时显示。`subtitle` 会读取，封面副标题仍需写在正文里。 |
| `Slide` | `index`、`layout`、`raw`、`html`、可选的 `notes` | `index` 从 0 开始。`raw` 保留切页后的原始内容供检查，`html` 已含版式结构，备注单独交给构建器。 |

**元数据**写在文件开头的一对 `---` 之间，称为 Frontmatter。解析器逐行读取支持的键值，按第一个冒号拆分，只支持简单字符串。标题依次取显式 `title`、首页首个可用标题、`Untitled Presentation`。

**分页符**是独占一行的 `---`，允许最多 3 个前导空格。切页器跟踪反引号和波浪号围栏，围栏中的分隔线保留在代码里。空片段会跳过，没有有效片段时抛错。可对照[收藏夹示例](../../examples/bookmarks.md)第 5 页的笔记模板。

**页面指令**在 Markdown 解析前按文本提取，写代码示例时要避免直接放入完整的指令注释。同页最后一条有效的 `layout` 生效。多条非空 `notes` 按顺序以空行拼接。

## 6. 版式选择与页面结构

有效的 `<!-- layout: ... -->` 优先。否则 `inferLayout` 按下表从上到下匹配，第一个命中的版式生效。判定基于顶层块。独立图片段落只包含图片、空白或换行，正文中的行内图片不算。

| 顺序 | 版式 | 自动匹配条件 |
| --- | --- | --- |
| 1 | `cover` | 包含一级标题，无列表、表格、代码块和独立图片。首页允许同时有二级标题，其他页要求没有二级标题。 |
| 2 | `split` | 有独立图片，同时至少有普通段落、列表、引用、代码块或表格中的一种。 |
| 3 | `quote` | 有引用块，且无列表、表格、代码块和独立图片。可以有普通段落或标题。 |
| 4 | `section` | 有标题，普通段落最多一段，没有列表、表格、代码块、引用块和独立图片。 |
| 5 | `content` | 前面的条件均未命中。 |
| 手动 | `center` | 只通过 `<!-- layout: center -->` 指定。 |

二级标题加一段正文会成为章节页。想保留普通页的顶部标题，可显式指定 `content`。二级标题加独立图片会落到普通内容页，补一段正文即可触发 `split`。章节编号和斜杠没有特殊语义。

`renderSlideHtml` 为不同版式生成不同结构。

- `cover`、`section`、`quote`、`center` 使用 `.slide-inner` 包裹内容。
- `content`、`split` 仅在首块为一级或二级标题时提取 `.slide-header`。普通页的其余内容放入 `.slide-body`。
- `split` 使用 `.slide-split-grid`，文字进入 `.slide-text`，独立图片进入 `.slide-media-col`。每幅图用 `figure.slide-media` 包裹，非空 `alt` 同时用作图注。

## 7. 主题、DOM 与资源

### 主题选择与样式覆盖

单主题模式按命令行 `--theme`、文稿 `theme`、默认 `minimal-light` 的顺序取值。内置名对应 [themes/](../../themes/) 下的同名 CSS。以 `.css` 结尾或含路径分隔符的值按文件路径解析，相对路径以执行命令的工作目录为基准。

构建器在 `#stage` 中放置 `#deck`，每张幻灯片对应一个 `section.slide`，用 `.is-<版式>` 表示布局，`.is-active` 表示当前页。所有页面共用一个 `footer.deck-chrome`，内含标题、`#deck-counter` 和 `#deck-progress-bar`。修改这些类名或 ID 时应检查 CSS、播放器和检查脚本中的引用。

[base.css](../../src/runtime/base.css) 先定义画布、布局、排版和打印规则，主题 CSS 随后注入。颜色常用 `--bg`、`--text`、`--accent`，字体和留白常用 `--font-display`、`--font-body`、`--pad-x`、`--pad-y`。例如 [ink-paper](../../themes/ink-paper.css) 只为独立引用页加朱砂红前引号，正文中的引用块保留竖线。两者都来自 Markdown 的 `>`。

### 离线分享与内容边界

基础样式、主题 CSS 和播放器直接写入 HTML。输入与输出目录不同时，`rewriteRelativeImagePaths` 会重算相对图片路径。例如编译 `examples/bookmarks.md` 到 `output/bookmarks.html`，图表地址由 `./bookmark-times.svg` 变为 `../examples/bookmark-times.svg`。HTTP(S)、`data:` 和根路径引用保持原值。仅发送 HTML 时，接收方仍需要能访问引用的图片。主题引用的外部字体和 CSS 资源也不会自动打包。

当前 `markdown-it` 开启了原始 HTML，文稿和自定义主题应来自可信来源。备注经过文本转义后写入 `aside.slide-notes[hidden]`，放映和默认打印时隐藏，查看 HTML 源码仍可读到。

## 8. 放映、检查与 PDF 导出

[播放器](../../src/runtime/player.js) 在初始化和窗口尺寸变化时计算 `min(窗口宽度 / 1280, 窗口高度 / 720)`，通过 `--scale` 等比缩放整个画布。内容始终按 `1280×720` 逻辑尺寸排版。窗口变小时，画布内的长段落不会自动移到下一页。

翻页键、触屏横滑和地址中的页码变化都会调用 `go()`。它限制页码范围、切换活动页、更新计数器与进度条，再通过 `history.replaceState` 同步从 1 开始的 Hash。按 `F` 使用浏览器全屏接口。

| 路径 | 行为与限制 |
| --- | --- |
| 普通检查 | 检查主题、代码围栏、显式版式、本地配图和[文稿密度](../../workflows/slide-authoring.md)。错误会使检查失败，`--strict` 会把警告也计入失败。直接编译不会自动执行这项检查。 |
| `--overflow` | 临时生成 HTML 并注入测量脚本，在无界面 Chrome 中逐页测量。当 `scrollHeight` 大于 722 像素（画布高度 720 加 2 像素容差）时报告警告。它只测垂直高度，不能发现所有横向裁切、断行或图文遮挡。 |
| 导出 PDF | 浏览器应用 `@media print` 和 `@page`，取消缩放与阴影，显示全部幻灯片，逐页分页并隐藏共享页脚。Markdown 输入产生的临时 HTML 在打印后清理。 |

定稿时建议从已验收的 HTML 导出 PDF。直接从 Markdown 导出会重新解析并读取当前主题。两种路径都应核对页数、图片和文字是否完整。

## 9. 修改入口与验证范围

| 需求 | 主要修改点 | 重点验证 |
| --- | --- | --- |
| 新增视觉主题 | 新增 `themes/<name>.css`，沿用语义类和变量 | 用[统一样张](../../examples/showcase.md)查看六种版式，再用[复杂示例](../../examples/bookmarks.md)检查长文、图表与代码。 |
| 新增版式 | 修改 `SlideLayout`、解析器和检查器各自的合法值集合、版式选择与渲染、基础样式及写作规范 | 检查显式覆盖、自动推断顺序、各主题的布局和打印效果。 |
| 调整分页或密度 | 解析器的切页逻辑、检查器的围栏与密度规则、写作规范 | 覆盖代码块中的分隔线、未闭合围栏、阈值边界和严格模式。 |
| 调整资源处理 | 构建器与传入输入、输出目录的调用方 | 检查同目录、跨目录、多主题输出、溢出检查及临时 PDF 页面中的图片。 |
| 修改放映或打印 | 播放器、基础 CSS，涉及 DOM 时同步核对构建器与全部主题 | 验证首尾页、Hash、缩放和打印分页，截图检查实际画面。 |

[生成器测试](../../tests/generator.test.ts)覆盖解析、版式、路径和 CLI 产物。[脚本测试](../../tests/scripts.test.ts)覆盖检查失败、严格模式和导出入口等行为。涉及实际排版时，还要用浏览器和导出的 PDF 复核。

## 10. 尚未实现的能力

当前没有图片自动内嵌、监听重编、缩略图总览或代码语法高亮。演讲者备注面板和独立演讲者窗口已暂缓。功能优先级由[路线图](../../ROADMAP.md)维护。
