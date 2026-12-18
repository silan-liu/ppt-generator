# PPT 制作工作流

本目录沉淀本项目的标准制作流程与写作规范，供人与 AI 共同遵守。

## 从哪里开始

手里只有普通文章、读书笔记或产品方案时，先按[普通 Markdown 转演示文稿](article-to-slides.md)保留原文、提炼观点、生成独立的 `slides.md`，再接下方第 2 步。可以对照[原文](../examples/knowledge-base/original.md)和[演示稿](../examples/knowledge-base/slides.md)查看同一篇文章如何拆成 10 页。

直接起草幻灯片时从第 1 步开始。已有分页稿时从第 2 步开始。下文的 `<input.md>` 均指已分页的演示稿。

## 标准 4 步闭环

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
[4] 一键导出 16:9 PDF   ->  node scripts/to-pdf.mjs <input.md | deck.html> [-o <out.pdf>]
```

## 每步验收门槛

1. **起草阶段**：先定主题、受众与页数骨架，再按 `workflows/slide-authoring.md` 写正文；坚持「一页一观点」，不把长文章原文直接塞进单页。
2. **检查阶段**：运行 `node scripts/check-deck.mjs <input.md>`，必须先清零全部 **错误（Error）**；对 **警告（Warn）** 视页面内容精简或拆页；需要确认真实渲染高度时可加 `--overflow`。
3. **选皮阶段**：运行 `node scripts/to-html.mjs <input.md> --all-themes -o output` 横向比较内置风格，或通过 `--theme <name|path>` 输出目标单文件 HTML。
4. **导出阶段**：定稿后运行 `node scripts/to-pdf.mjs <input.md> --theme <name> -o output/<name>.pdf`，输出 16:9 原生矢量 PDF 用于外发或存档。

## 文档索引

- 写法、分页语法与防爆版密度规范：[slide-authoring.md](slide-authoring.md)
