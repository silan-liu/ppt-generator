# ppt-generator ROADMAP

> 本项目进度快照源；同一事项只留一个当前状态，历史「下一步」不构成授权。

## 当前阶段

Phase 1 已完成。Markdown 转 HTML 编译器与固定 `1280×720` 缩放播放器已跑通，目前内置 `minimal-light`、`ink-paper` 和 `pine-journal` 三套主题。

## 进行中

- 无

## 待办

- Phase 2：增加 `--watch` 实时监听重编、缩略图总览（`O` 键）、代码高亮与 `--inline-images`
- 暂缓实现演讲者备注面板（`N` 键）与独立演讲者窗口（`P` 键）。当前备注保留在 HTML 源码中，放映时隐藏。
- 按个人审美继续往 `themes/` 补充和打磨更多风格

## 阻塞与待确认

- 无

## 最近完成

- 2026-12-18 16:27：`ink-paper` 内容页统一标题位置，独立引用页增加朱砂红前引号，正文引用保留竖线。新增 `examples/bookmarks.md` 与配套 SVG，展示多级列表、图表、代码和表格。
- 2026-12-18 16:02：新增 `workflows/article-to-slides.md`，把普通文章的提炼、分页和交付接入原有制作流程。`examples/knowledge-base/` 提供原文和 10 页演示稿，使用 `ink-paper` 生成 HTML 与 PDF。
- 2026-12-18 15:39：`pine-journal` 统一使用米白底色，移除封面、章节页和结束页的默认插画。配图由文稿提供。
- 2026-12-18 15:32：移除 `midnight-amber`、`dark-tech` 及对应 HTML 样张，同步更新使用说明与主题测试。
- 2026-12-18 15:21：新增自然杂志主题 `pine-journal`，在 CSS 内嵌松林湖景插画。调整 `ink-paper` 的扉页、提纲与引文留白，优化 `dark-tech` 的图文比例、表格和代码块。默认主题仍为 `minimal-light`。
- 2026-12-17 18:04：按风格收敛结果移除 `themes/editorial-warm.css`（保留 `ink-paper` 作为主力浅色书卷风），并去掉 `ink-paper`、`dark-tech`、`midnight-amber` 三套主题的标题底线；当前内置 4 套高区分度风格
- 2026-12-17 15:59：落地 `workflows/`（写作、分页语法与 4 步闭环规范）与 `scripts/` 3 个一键脚本（`to-html.mjs`、`check-deck.mjs`、`to-pdf.mjs`），并同步更新 `AGENTS.md`、`README.md` 与 `package.json`
- 2026-12-17 15:49：移除 `editorial-warm` 封面顶部橙色装饰线，并沿「暖调纸感 + 深色剧场」两个方向新增 2 套风格（`themes/ink-paper.css`、`themes/midnight-amber.css`），内置风格扩充至 5 套
- 2026-12-17 15:43：完成 Phase 1 极简编译器（`parser.ts` / `builder.ts` / `cli.ts`）、原生播放器（`base.css` / `player.js`）、统一验皮样张（`examples/showcase.md`）与 3 套起步风格（`minimal-light`、`editorial-warm`、`dark-tech`）
- 2026-12-17 15:36：完成仓库初始化、根文档及 Phase 1 设计文档落盘（`docs/plans/2026-12-17-md-to-html-slides-design.md`）

## 最近验证

- 2026-12-18 16:27：提交前核对本轮验证结果。主题相关测试 3/3 通过，收藏夹示例在 3 套主题下均通过严格溢出检查。引用样式调整后，`ink-paper` 的 3 份演示稿共 31 页通过检查，截图复核有无署名的引用页与正文引用，知识库 PDF 末页显示正常。
- 2026-12-18 16:02：知识库示例通过 `check-deck.mjs --strict --overflow`。逐页检查 HTML 和 16:9 PDF 共 10 页，核对末页与原文一致、10 条备注均隐藏且未出现在 PDF 中。工作流文档链接检查通过。
- 2026-12-18 15:39：`pine-journal` 的 7 页样张通过 `check-deck.mjs --strict --overflow`。Chrome 截图确认第 1、2、7 页无默认插画，第 4 页文稿配图正常。
- 2026-12-18 15:32：主题发现、批量编译和单主题脚本测试 3/3 通过。`--all-themes` 仅生成保留的 3 套样张，除相对图片路径外与现有 HTML 一致。指定已移除的主题会报错并列出可用主题。
- 2026-12-18 15:21：`pine-journal`、`ink-paper`、`dark-tech` 各 7 页样张通过 `check-deck.mjs --strict --overflow`。用本机 Chrome 复查放映截图，逐页检查 3 份 16:9 PDF 共 21 页，并用 24 字标题、6 条要点和 16 行短代码检查版面边界。未覆盖其他系统的字体替换。
- 2026-12-17 18:04：通过 `npm run check`（13/13 项测试通过）与 `npm run showcase`（4 套内置风格全量编译成功），并截图复检 `ink-paper`、`dark-tech`、`midnight-amber` 去掉标题底线后的第 5 页版面效果
- 2026-12-17 15:59：通过 `npm run check`（13/13 项测试通过，含新增 5 项脚本测试）、`check-deck.mjs --overflow --strict`（Chrome 实测 7 页零溢出）以及 `to-pdf.mjs` 实测导出 `output/showcase-editorial-warm.pdf`（524.4 KB，逐页读取验收 7/7 页全出血 16:9 矢量效果无空白页、配图清晰）
- 2026-12-17 15:49：通过 `npm run check`（8/8 项通过）与 `npm run showcase`（5 套主题全量编译成功），并用 headless Chrome 截图复检 `editorial-warm` 封面及 `ink-paper` / `midnight-amber` 封面、表格代码与引用页，排版与视觉对比均通过
- 2026-12-17 15:43：通过 `npm run check`（`tsc --noEmit` + `tsc` + 8 项单元与 CLI 测试全通过）、`npm run showcase`（3 套主题全量编译 7 页样张成功），并通过 headless Chrome 实际渲染截图检查 3 套主题封面、图文分栏、表格代码与引用页，修复封面折行与首屏进度条过渡跳动后复验通过
- 2026-12-17 15:40：根文档初始化自检通过（`AGENTS.md`、`README.md`、`ROADMAP.md` 无残留模板占位符，`git diff --check` 无输出）
