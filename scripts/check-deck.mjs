#!/usr/bin/env node
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distParser = path.join(rootDir, "dist", "parser.js");
const distBuilder = path.join(rootDir, "dist", "builder.js");

const VALID_LAYOUTS = new Set([
  "cover",
  "section",
  "content",
  "split",
  "center",
  "quote",
]);

const LIMITS = {
  titleWeightedChars: 24,
  bulletsPerSlide: 6,
  bodyWeightedChars: 240,
  codeLines: 16,
  tableCols: 4,
  tableRows: 6,
};

function ensureBuilt() {
  let needsBuild = !fs.existsSync(distParser) || !fs.existsSync(distBuilder);
  if (!needsBuild) {
    const distMtime = Math.min(
      fs.statSync(distParser).mtimeMs,
      fs.statSync(distBuilder).mtimeMs,
    );
    const srcDir = path.join(rootDir, "src");
    for (const entry of fs.readdirSync(srcDir)) {
      if (!entry.endsWith(".ts")) continue;
      if (fs.statSync(path.join(srcDir, entry)).mtimeMs > distMtime) {
        needsBuild = true;
        break;
      }
    }
  }
  if (needsBuild) {
    const res = spawnSync("npm", ["run", "build"], {
      cwd: rootDir,
      stdio: "inherit",
    });
    if (res.status !== 0) {
      process.exit(res.status ?? 1);
    }
  }
}

function weightedLength(text) {
  let score = 0;
  for (const ch of text.trim()) {
    if (/\s/.test(ch)) continue;
    score += ch.charCodeAt(0) > 127 ? 1 : 0.5;
  }
  return Math.ceil(score);
}

function findUnclosedFence(markdown) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  let fenceChar = null;
  let fenceLen = 0;
  let startLine = -1;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const match = line.match(/^ {0,3}(`{3,}|~{3,})/);
    if (!match) continue;
    const marker = match[1];
    if (!fenceChar) {
      fenceChar = marker[0];
      fenceLen = marker.length;
      startLine = i + 1;
    } else if (
      marker[0] === fenceChar &&
      marker.length >= fenceLen &&
      line.trim() === marker
    ) {
      fenceChar = null;
      fenceLen = 0;
      startLine = -1;
    }
  }

  return fenceChar ? startLine : null;
}

function parseArgs(argv) {
  const opts = {
    input: undefined,
    theme: undefined,
    strict: false,
    overflow: false,
    chrome: undefined,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const tok = argv[i];
    if (tok === "-h" || tok === "--help") {
      opts.help = true;
    } else if (tok === "--strict") {
      opts.strict = true;
    } else if (tok === "--overflow") {
      opts.overflow = true;
    } else if (tok === "-t" || tok === "--theme") {
      opts.theme = argv[++i];
      if (!opts.theme) throw new Error("参数 --theme 缺少值。");
    } else if (tok === "--chrome") {
      opts.chrome = argv[++i];
      if (!opts.chrome) throw new Error("参数 --chrome 缺少路径。");
    } else if (tok.startsWith("-")) {
      throw new Error(`未知参数：${tok}`);
    } else if (!opts.input) {
      opts.input = tok;
    } else {
      throw new Error(`多余的位置参数：${tok}`);
    }
  }

  return opts;
}

function printHelp() {
  console.log(`用法：
  node scripts/check-deck.mjs <input.md> [--theme <name|path>] [--strict] [--overflow]

选项：
  -t, --theme <name>   校验指定主题（默认读取 Frontmatter 或 minimal-light）
  --strict             将所有密度警告视为失败（退出码 1）
  --overflow           调用本机 Chrome 实测每一页是否超出 1280×720 高度
  --chrome <path>      手动指定 Chrome 可执行文件路径（配合 --overflow）
  -h, --help           显示帮助信息`);
}

function findChromeBinary(explicitPath) {
  const candidates = [
    explicitPath,
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }

  for (const cmd of ["google-chrome", "chromium", "chromium-browser"]) {
    const found = spawnSync("which", [cmd], { encoding: "utf-8" });
    if (found.status === 0 && found.stdout.trim()) {
      return found.stdout.trim();
    }
  }
  return null;
}

function runOverflowCheck(html, chromePath) {
  const chrome = findChromeBinary(chromePath);
  if (!chrome) {
    throw new Error("启用 --overflow 需要本机 Chrome，未找到可用浏览器可执行文件。");
  }

  const probeScript = `
<script>
(function () {
  const slides = Array.from(document.querySelectorAll(".slide"));
  const report = [];
  for (const slide of slides) {
    const prevDisplay = slide.style.display;
    const prevPos = slide.style.position;
    slide.style.display = "flex";
    slide.style.position = "relative";
    const excess = Math.round(slide.scrollHeight - 720);
    if (excess > 2) {
      report.push({ page: Number(slide.dataset.index) + 1, excess });
    }
    slide.style.display = prevDisplay;
    slide.style.position = prevPos;
  }
  const meta = document.createElement("meta");
  meta.setAttribute("name", "ppt-overflow-report");
  meta.setAttribute("content", JSON.stringify(report));
  document.head.appendChild(meta);
})();
</script>`;

  const probeDir = path.join(rootDir, ".tmp", "check-overflow");
  fs.mkdirSync(probeDir, { recursive: true });
  const tempFile = path.join(probeDir, `probe-${Date.now()}-${process.pid}.html`);

  try {
    const injected = html.replace("</body>", `${probeScript}\n</body>`);
    fs.writeFileSync(tempFile, injected, "utf-8");

    const dom = execFileSync(
      chrome,
      [
        "--headless=new",
        "--disable-gpu",
        "--window-size=1280,720",
        "--dump-dom",
        pathToFileURL(tempFile).href,
      ],
      { encoding: "utf-8", stdio: ["ignore", "pipe", "pipe"] },
    );

    const match = dom.match(
      /<meta\s+name="ppt-overflow-report"\s+content="([^"]*)"/i,
    );
    if (!match) {
      throw new Error("未能从 Chrome 渲染结果读取溢出检测报告。");
    }
    const decoded = match[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&");
    return JSON.parse(decoded);
  } finally {
    if (fs.existsSync(tempFile)) {
      fs.unlinkSync(tempFile);
    }
  }
}

function inspectSlideRaw(raw, pageNo, layout, inputDir, errors, warnings) {
  // 1. Validate explicit layout directives
  const layoutRegex = /<!--\s*layout\s*:\s*([^>]+?)-->/gi;
  for (const match of raw.matchAll(layoutRegex)) {
    const value = match[1].trim().toLowerCase();
    if (!VALID_LAYOUTS.has(value)) {
      errors.push(
        `第 ${pageNo} 页：非法版式指令「${value}」，仅支持 ${Array.from(VALID_LAYOUTS).join(" / ")}`,
      );
    }
  }

  // Strip HTML comments before density analysis
  const withoutComments = raw.replace(/<!--[\s\S]*?-->/g, "");

  // 2. Inspect fenced code blocks (line count) and remove them for plain-text count
  let codeBlockIdx = 0;
  const withoutCode = withoutComments.replace(
    /^ {0,3}(`{3,}|~{3,})[^\n]*\n([\s\S]*?)^ {0,3}\1[ \t]*$/gm,
    (_full, _fence, body) => {
      codeBlockIdx += 1;
      const lineCount = body.replace(/\n$/, "").split("\n").length;
      if (lineCount > LIMITS.codeLines) {
        warnings.push(
          `第 ${pageNo} 页：第 ${codeBlockIdx} 个代码块共 ${lineCount} 行（建议 ≤ ${LIMITS.codeLines} 行）`,
        );
      }
      return "";
    },
  );

  // 3. Check Markdown images (existence & alt text)
  for (const match of withoutCode.matchAll(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
    const alt = match[1].trim();
    const src = match[2].trim();
    if (!alt) {
      warnings.push(`第 ${pageNo} 页：图片「${src}」缺少 alt 说明文字`);
    }
    if (!/^(?:https?:|data:|\/\/|\/|#)/i.test(src)) {
      const target = path.resolve(inputDir, src);
      if (!fs.existsSync(target)) {
        errors.push(`第 ${pageNo} 页：本地图片不存在「${src}」`);
      }
    }
  }

  // 4. Cover / Section heading length
  if (layout === "cover" || layout === "section") {
    const headingMatch = withoutCode.match(/^ {0,3}#{1,2}\s+(.+)$/m);
    if (headingMatch) {
      const titleText = headingMatch[1].replace(/[*_`~]/g, "").trim();
      const len = weightedLength(titleText);
      if (len > LIMITS.titleWeightedChars) {
        warnings.push(
          `第 ${pageNo} 页：${layout === "cover" ? "封面" : "章节"}标题偏长（约 ${len} 字，建议 ≤ ${LIMITS.titleWeightedChars} 字）`,
        );
      }
    }
  }

  // 5. Bullet / ordered list item count
  const listItems = withoutCode.match(/^ {0,3}(?:[-*+]|\d+\.)\s+/gm) ?? [];
  if (listItems.length > LIMITS.bulletsPerSlide) {
    warnings.push(
      `第 ${pageNo} 页：列表要点共 ${listItems.length} 条（建议 ≤ ${LIMITS.bulletsPerSlide} 条）`,
    );
  }

  // 6. Markdown table dimensions
  const tableLines = withoutCode
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("|") && line.endsWith("|"));
  if (tableLines.length >= 2) {
    const headerCols = tableLines[0]
      .slice(1, -1)
      .split("|")
      .map((s) => s.trim()).length;
    const dataRows = Math.max(0, tableLines.length - 2);
    if (headerCols > LIMITS.tableCols) {
      warnings.push(
        `第 ${pageNo} 页：表格共 ${headerCols} 列（建议 ≤ ${LIMITS.tableCols} 列）`,
      );
    }
    if (dataRows > LIMITS.tableRows) {
      warnings.push(
        `第 ${pageNo} 页：表格数据共 ${dataRows} 行（建议 ≤ ${LIMITS.tableRows} 行）`,
      );
    }
  }

  // 7. Plain-text density
  const plainText = withoutCode
    .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^ {0,3}#{1,6}\s+/gm, "")
    .replace(/^ {0,3}(?:[-*+>]|\d+\.)\s+/gm, "")
    .replace(/[*_`~|]/g, " ");
  const bodyLen = weightedLength(plainText);
  if (bodyLen > LIMITS.bodyWeightedChars) {
    warnings.push(
      `第 ${pageNo} 页：正文密度偏高（约 ${bodyLen} 折算字，建议 ≤ ${LIMITS.bodyWeightedChars} 字）`,
    );
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }
  if (!opts.input) {
    printHelp();
    process.exitCode = 1;
    return;
  }

  const inputPath = path.resolve(opts.input);
  if (!fs.existsSync(inputPath)) {
    throw new Error(`未找到输入文件：${opts.input}`);
  }

  ensureBuilt();

  const { parseFrontmatter, parseMarkdownDeck } = await import(
    pathToFileURL(distParser).href
  );
  const { buildHtml, resolveTheme } = await import(
    pathToFileURL(distBuilder).href
  );

  const source = fs.readFileSync(inputPath, "utf-8");
  const inputDir = path.dirname(inputPath);
  const errors = [];
  const warnings = [];

  const { meta: frontmatter, body } = parseFrontmatter(source);
  const unclosedLine = findUnclosedFence(body);
  if (unclosedLine !== null) {
    errors.push(`正文第 ${unclosedLine} 行附近存在未闭合的代码块围栏。`);
  }

  const themeCandidate = opts.theme ?? frontmatter.theme ?? "minimal-light";
  let resolvedThemeName = themeCandidate;
  try {
    resolvedThemeName = resolveTheme(themeCandidate, rootDir).name;
  } catch (err) {
    errors.push(err instanceof Error ? err.message : String(err));
  }

  let deck = null;
  try {
    deck = parseMarkdownDeck(source);
  } catch (err) {
    errors.push(err instanceof Error ? err.message : String(err));
  }

  if (deck) {
    deck.slides.forEach((slide, idx) => {
      inspectSlideRaw(
        slide.raw,
        idx + 1,
        slide.layout,
        inputDir,
        errors,
        warnings,
      );
    });

    if (opts.overflow && errors.length === 0) {
      const probeDir = path.join(rootDir, ".tmp", "check-overflow");
      const { html } = buildHtml(
        deck,
        {
          themeNameOrPath: themeCandidate,
          inputDir,
          outputDir: probeDir,
        },
        rootDir,
      );
      const overflowPages = runOverflowCheck(html, opts.chrome);
      for (const item of overflowPages) {
        warnings.push(
          `第 ${item.page} 页：实测内容超出 720px 画布高度约 ${item.excess}px（建议精简或拆页）`,
        );
      }
    }
  }

  for (const err of errors) {
    console.error(`[error] ${err}`);
  }
  for (const warn of warnings) {
    console.warn(`[warn]  ${warn}`);
  }

  const relFile = path.relative(process.cwd(), inputPath) || opts.input;
  const pageCount = deck ? deck.slides.length : 0;

  if (errors.length > 0 || (opts.strict && warnings.length > 0)) {
    console.error(
      `[fail] ${relFile} (${pageCount} 页, 主题: ${resolvedThemeName}) -- ${errors.length} 错误, ${warnings.length} 警告`,
    );
    process.exitCode = 1;
    return;
  }

  console.log(
    `[pass] ${relFile} (${pageCount} 页, 主题: ${resolvedThemeName}) -- 0 错误, ${warnings.length} 警告`,
  );
}

main().catch((err) => {
  console.error(`错误：${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
});
