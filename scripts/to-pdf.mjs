#!/usr/bin/env node
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distParser = path.join(rootDir, "dist", "parser.js");
const distBuilder = path.join(rootDir, "dist", "builder.js");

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

function parseArgs(argv) {
  const opts = {
    input: undefined,
    output: undefined,
    theme: undefined,
    chrome: undefined,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const tok = argv[i];
    if (tok === "-h" || tok === "--help") {
      opts.help = true;
    } else if (tok === "-o" || tok === "--output") {
      opts.output = argv[++i];
      if (!opts.output) throw new Error("参数 -o / --output 缺少目标 PDF 路径。");
    } else if (tok === "-t" || tok === "--theme") {
      opts.theme = argv[++i];
      if (!opts.theme) throw new Error("参数 -t / --theme 缺少主题名称或 CSS 路径。");
    } else if (tok === "--chrome") {
      opts.chrome = argv[++i];
      if (!opts.chrome) throw new Error("参数 --chrome 缺少浏览器路径。");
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
  node scripts/to-pdf.mjs <input.md | deck.html> [-o <output.pdf>] [--theme <name|path>]

选项：
  -o, --output <path>   输出 PDF 文件路径（默认与输入同名 .pdf，落入 output/ 或同目录）
  -t, --theme <name>    输入为 .md 时指定内置主题名或自定义 .css 路径
  --chrome <path>       手动指定 Chrome / Chromium 可执行文件路径
  -h, --help            显示帮助信息`);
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

  const chrome = findChromeBinary(opts.chrome);
  if (!chrome) {
    throw new Error(
      "未找到本机 Chrome / Chromium，请安装 Google Chrome 或通过 --chrome / CHROME_PATH 指定路径。",
    );
  }

  const ext = path.extname(inputPath).toLowerCase();
  const baseName = path.basename(inputPath, ext);
  const outPdf = path.resolve(
    opts.output ?? path.join("output", `${baseName}.pdf`),
  );
  fs.mkdirSync(path.dirname(outPdf), { recursive: true });

  let htmlPath = inputPath;
  let tempHtmlPath = null;
  let themeLabel = null;

  if (ext === ".md" || ext === ".markdown") {
    ensureBuilt();
    const { parseMarkdownDeck } = await import(pathToFileURL(distParser).href);
    const { buildHtml } = await import(pathToFileURL(distBuilder).href);

    const markdown = fs.readFileSync(inputPath, "utf-8");
    const deck = parseMarkdownDeck(markdown);
    const tempDir = path.join(rootDir, ".tmp", "pdf-export");
    fs.mkdirSync(tempDir, { recursive: true });
    tempHtmlPath = path.join(
      tempDir,
      `${baseName}-${Date.now()}-${process.pid}.html`,
    );

    const { html, theme } = buildHtml(
      deck,
      {
        themeNameOrPath: opts.theme,
        inputDir: path.dirname(inputPath),
        outputDir: tempDir,
      },
      rootDir,
    );
    fs.writeFileSync(tempHtmlPath, html, "utf-8");
    htmlPath = tempHtmlPath;
    themeLabel = theme.name;
  } else if (ext !== ".html" && ext !== ".htm") {
    throw new Error(`不支持的输入格式「${ext}」，仅支持 .md 或 .html 文件。`);
  }

  try {
    execFileSync(
      chrome,
      [
        "--headless=new",
        "--disable-gpu",
        "--no-pdf-header-footer",
        `--print-to-pdf=${outPdf}`,
        pathToFileURL(htmlPath).href,
      ],
      { stdio: ["ignore", "pipe", "pipe"] },
    );
  } finally {
    if (tempHtmlPath && fs.existsSync(tempHtmlPath)) {
      fs.unlinkSync(tempHtmlPath);
    }
  }

  if (!fs.existsSync(outPdf) || fs.statSync(outPdf).size === 0) {
    throw new Error("PDF 导出失败：未生成有效文件。");
  }

  const sizeKb = (fs.statSync(outPdf).size / 1024).toFixed(1);
  const relPdf = path.relative(process.cwd(), outPdf);
  const extra = themeLabel ? `, 主题: ${themeLabel}` : "";
  console.log(`[ok] ${relPdf} (${sizeKb} KB${extra})`);
}

main().catch((err) => {
  console.error(`错误：${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
});
