# ppt-generator ROADMAP

> 本项目进度快照源；同一事项只留一个当前状态，历史「下一步」不构成授权。

## 当前阶段

Phase 1 已完成：极简 Markdown 转单文件 HTML 编译引擎、固定 `1280×720` 缩放播放器与 3 套起步风格已跑通并完成视觉验收。

## 进行中

- 无

## 待办

- Phase 2：增加 `--watch` 实时监听重编、演讲者备注开关（`N` 键）、缩略图总览（`O` 键）、代码高亮与 `--inline-images`
- 按个人审美继续往 `themes/` 补充和打磨更多风格

## 阻塞与待确认

- 无

## 最近完成

- 2026-12-17 18:04：按风格收敛结果移除 `themes/editorial-warm.css`（保留 `ink-paper` 作为主力浅色书卷风），并去掉 `ink-paper`、`dark-tech`、`midnight-amber` 三套主题的标题底线；当前内置 4 套高区分度风格
- 2026-12-17 15:59：落地 `workflows/`（写作、分页语法与 4 步闭环规范）与 `scripts/` 3 个一键脚本（`to-html.mjs`、`check-deck.mjs`、`to-pdf.mjs`），并同步更新 `AGENTS.md`、`README.md` 与 `package.json`
- 2026-12-17 15:49：移除 `editorial-warm` 封面顶部橙色装饰线，并沿「暖调纸感 + 深色剧场」两个方向新增 2 套风格（`themes/ink-paper.css`、`themes/midnight-amber.css`），内置风格扩充至 5 套
- 2026-12-17 15:43：完成 Phase 1 极简编译器（`parser.ts` / `builder.ts` / `cli.ts`）、原生播放器（`base.css` / `player.js`）、统一验皮样张（`examples/showcase.md`）与 3 套起步风格（`minimal-light`、`editorial-warm`、`dark-tech`）
- 2026-12-17 15:36：完成仓库初始化、根文档及 Phase 1 设计文档落盘（`docs/plans/2026-12-17-md-to-html-slides-design.md`）

## 最近验证

- 2026-12-17 18:04：通过 `npm run check`（13/13 项测试通过）与 `npm run showcase`（4 套内置风格全量编译成功），并截图复检 `ink-paper`、`dark-tech`、`midnight-amber` 去掉标题底线后的第 5 页版面效果
- 2026-12-17 15:59：通过 `npm run check`（13/13 项测试通过，含新增 5 项脚本测试）、`check-deck.mjs --overflow --strict`（Chrome 实测 7 页零溢出）以及 `to-pdf.mjs` 实测导出 `output/showcase-editorial-warm.pdf`（524.4 KB，逐页读取验收 7/7 页全出血 16:9 矢量效果无空白页、配图清晰）
- 2026-12-17 15:49：通过 `npm run check`（8/8 项通过）与 `npm run showcase`（5 套主题全量编译成功），并用 headless Chrome 截图复检 `editorial-warm` 封面及 `ink-paper` / `midnight-amber` 封面、表格代码与引用页，排版与视觉对比均通过
- 2026-12-17 15:43：通过 `npm run check`（`tsc --noEmit` + `tsc` + 8 项单元与 CLI 测试全通过）、`npm run showcase`（3 套主题全量编译 7 页样张成功），并通过 headless Chrome 实际渲染截图检查 3 套主题封面、图文分栏、表格代码与引用页，修复封面折行与首屏进度条过渡跳动后复验通过
- 2026-12-17 15:40：根文档初始化自检通过（`AGENTS.md`、`README.md`、`ROADMAP.md` 无残留模板占位符，`git diff --check` 无输出）
