import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  buildHtml,
  listThemes,
  resolveTheme,
  rewriteRelativeImagePaths,
} from "../dist/builder.js";
import {
  parseFrontmatter,
  parseMarkdownDeck,
  splitSlides,
} from "../dist/parser.js";

test("parseFrontmatter extracts metadata and handles CRLF", () => {
  const src =
    '---\r\ntitle: "季度复盘"\r\nauthor: Summer\r\ntheme: ink-paper\r\n---\r\n\r\n# 标题';
  const { meta, body } = parseFrontmatter(src);
  assert.equal(meta.title, "季度复盘");
  assert.equal(meta.author, "Summer");
  assert.equal(meta.theme, "ink-paper");
  assert.equal(body.trim(), "# 标题");
});

test("splitSlides ignores --- inside fenced code blocks", () => {
  const md = [
    "# 第一页",
    "",
    "```yaml",
    "---",
    "key: value",
    "---",
    "```",
    "",
    "---",
    "",
    "## 第二页",
  ].join("\n");

  const slides = splitSlides(md);
  assert.equal(slides.length, 2);
  assert.match(slides[0], /key: value/);
  assert.equal(slides[1], "## 第二页");
});

test("parseMarkdownDeck infers all layouts, overrides, and notes", () => {
  const md = [
    "---",
    "author: Summer",
    "date: 2026-12-17",
    "---",
    "",
    "# 封面主标题",
    "副标题说明",
    "<!-- notes: 封面备注 -->",
    "",
    "---",
    "",
    "## 章节过渡",
    "章节副标题",
    "",
    "---",
    "",
    "## 图文页",
    "- 要点一",
    "- 要点二",
    "",
    "![架构图](./architecture.svg)",
    "",
    "---",
    "",
    "> 一句有力量的引文",
    "",
    "-- 作者",
    "",
    "---",
    "",
    "<!-- layout: center -->",
    "## 居中强调页",
    "一句话收尾",
  ].join("\n");

  const deck = parseMarkdownDeck(md);
  assert.equal(deck.meta.title, "封面主标题");
  assert.equal(deck.slides.length, 5);
  assert.deepEqual(
    deck.slides.map((s) => s.layout),
    ["cover", "section", "split", "quote", "center"],
  );
  assert.equal(deck.slides[0].notes, "封面备注");
  assert.match(deck.slides[0].html, /slide-meta/);
  assert.match(deck.slides[2].html, /slide-split-grid/);
  assert.match(deck.slides[2].html, /<figcaption>架构图<\/figcaption>/);
});

test("parseMarkdownDeck rejects empty markdown", () => {
  assert.throws(() => parseMarkdownDeck("   \n---\n   "), /未能解析出任何幻灯片/);
});

test("rewriteRelativeImagePaths adjusts local paths and preserves URLs", () => {
  const html = [
    '<img src="./arch.svg" alt="local" />',
    '<img src="https://example.com/a.png" alt="remote" />',
    '<img src="data:image/png;base64,abc" alt="inline" />',
  ].join("");

  const rewritten = rewriteRelativeImagePaths(
    html,
    "/tmp/project/examples",
    "/tmp/project/output",
  );
  assert.match(rewritten, /src="\.\.\/examples\/arch\.svg"/);
  assert.match(rewritten, /src="https:\/\/example\.com\/a\.png"/);
  assert.match(rewritten, /src="data:image\/png;base64,abc"/);
});

test("listThemes and resolveTheme handle built-in, custom path, and missing theme", () => {
  const themes = listThemes();
  assert.ok(themes.includes("minimal-light"));
  assert.ok(themes.includes("ink-paper"));
  assert.ok(themes.includes("pine-journal"));

  const builtIn = resolveTheme("pine-journal");
  assert.equal(builtIn.name, "pine-journal");
  assert.match(builtIn.css, /--bg:/);

  assert.throws(() => resolveTheme("nonexistent-style"), /未找到内置主题/);
  assert.throws(() => resolveTheme("./missing-theme.css"), /未找到自定义主题文件/);
});

test("buildHtml produces self-contained HTML and CLI compiles all themes", () => {
  const deck = parseMarkdownDeck(
    fs.readFileSync(path.resolve("examples/showcase.md"), "utf-8"),
  );
  const { html } = buildHtml(deck, {
    themeNameOrPath: "ink-paper",
    inputDir: path.resolve("examples"),
    outputDir: path.resolve("output"),
  });

  assert.match(html, /<!doctype html>/i);
  assert.match(html, /data-theme="ink-paper"/);
  assert.match(html, /<style id="base-style">/);
  assert.match(html, /<style id="theme-style" data-theme="ink-paper">/);
  assert.match(html, /<script>/);
  assert.match(html, /\.\.\/examples\/architecture\.svg/);
  assert.match(html, /@media print/);

  const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), "ppt-gen-test-"));
  try {
    execFileSync(
      process.execPath,
      ["dist/cli.js", "examples/showcase.md", "--all-themes", "-o", tmpOut],
      { encoding: "utf-8" },
    );

    const themes = listThemes();
    assert.deepEqual(
      fs.readdirSync(tmpOut).sort(),
      themes.map((name) => `showcase-${name}.html`).sort(),
    );
    for (const name of themes) {
      const outFile = path.join(tmpOut, `showcase-${name}.html`);
      assert.ok(fs.existsSync(outFile), `Expected ${outFile} to exist`);
      const content = fs.readFileSync(outFile, "utf-8");
      assert.match(content, new RegExp(`data-theme="${name}"`));
    }
  } finally {
    fs.rmSync(tmpOut, { recursive: true, force: true });
  }
});

test("CLI fails cleanly on missing input file", () => {
  assert.throws(
    () =>
      execFileSync(process.execPath, ["dist/cli.js", "does-not-exist.md"], {
        stdio: "pipe",
      }),
    (err: unknown) => {
      const stderr = String((err as { stderr?: Buffer }).stderr ?? "");
      return stderr.includes("未找到输入文件");
    },
  );
});
