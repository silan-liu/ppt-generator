import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

test("check-deck passes cleanly on examples/showcase.md", () => {
  const out = execFileSync(
    process.execPath,
    ["scripts/check-deck.mjs", "examples/showcase.md", "--strict"],
    { encoding: "utf-8" },
  );
  assert.match(out, /\[pass\].*0 错误, 0 警告/);
});

test("check-deck reports errors on missing image, invalid layout, and unclosed fence", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ppt-check-err-"));
  try {
    const mdFile = path.join(tmpDir, "bad.md");
    fs.writeFileSync(
      mdFile,
      [
        "---",
        "title: 错误样本",
        "theme: nope-theme",
        "---",
        "",
        "<!-- layout: invalid-layout -->",
        "# 封面",
        "",
        "---",
        "",
        "## 缺图与未闭合代码块",
        "![图注](./missing.png)",
        "",
        "```js",
        "const a = 1;",
      ].join("\n"),
      "utf-8",
    );

    const res = spawnSync(
      process.execPath,
      ["scripts/check-deck.mjs", mdFile],
      { encoding: "utf-8" },
    );
    assert.equal(res.status, 1);
    assert.match(res.stderr, /未闭合的代码块围栏/);
    assert.match(res.stderr, /未找到内置主题/);
    assert.match(res.stderr, /非法版式指令/);
    assert.match(res.stderr, /本地图片不存在/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("check-deck warns on dense slides and fails only under --strict", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ppt-check-warn-"));
  try {
    const mdFile = path.join(tmpDir, "dense.md");
    fs.writeFileSync(
      mdFile,
      [
        "---",
        "title: 密度测试",
        "---",
        "",
        "# 这是一个故意写得非常非常长超过了二十四个汉字上限的封面主标题测试",
        "",
        "---",
        "",
        "## 要点过多",
        "- 1",
        "- 2",
        "- 3",
        "- 4",
        "- 5",
        "- 6",
        "- 7",
      ].join("\n"),
      "utf-8",
    );

    const normal = spawnSync(
      process.execPath,
      ["scripts/check-deck.mjs", mdFile],
      { encoding: "utf-8" },
    );
    assert.equal(normal.status, 0);
    assert.match(normal.stderr, /封面标题偏长/);
    assert.match(normal.stderr, /列表要点共 7 条/);
    assert.match(normal.stdout, /\[pass\]/);

    const strict = spawnSync(
      process.execPath,
      ["scripts/check-deck.mjs", mdFile, "--strict"],
      { encoding: "utf-8" },
    );
    assert.equal(strict.status, 1);
    assert.match(strict.stderr, /\[fail\]/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("to-html script builds single file cleanly", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ppt-to-html-"));
  try {
    const outFile = path.join(tmpDir, "deck.html");
    const stdout = execFileSync(
      process.execPath,
      [
        "scripts/to-html.mjs",
        "examples/showcase.md",
        "--theme",
        "midnight-amber",
        "-o",
        outFile,
      ],
      { encoding: "utf-8" },
    );
    assert.match(stdout, /主题: midnight-amber/);
    assert.ok(fs.existsSync(outFile));
    const html = fs.readFileSync(outFile, "utf-8");
    assert.match(html, /data-theme="midnight-amber"/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("to-pdf script rejects unsupported file extensions cleanly", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ppt-to-pdf-"));
  try {
    const txtFile = path.join(tmpDir, "notes.txt");
    fs.writeFileSync(txtFile, "hello", "utf-8");
    const res = spawnSync(
      process.execPath,
      ["scripts/to-pdf.mjs", txtFile],
      { encoding: "utf-8" },
    );
    assert.equal(res.status, 1);
    assert.match(res.stderr, /不支持的输入格式/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
