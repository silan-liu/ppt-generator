#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { buildHtml, listThemes } from "./builder.js";
import { parseMarkdownDeck } from "./parser.js";

interface CliArgs {
  input?: string;
  output?: string;
  theme?: string;
  allThemes: boolean;
  listThemesOnly: boolean;
  help: boolean;
}

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = {
    allThemes: false,
    listThemesOnly: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "-h" || token === "--help") {
      args.help = true;
    } else if (token === "--list-themes") {
      args.listThemesOnly = true;
    } else if (token === "--all-themes") {
      args.allThemes = true;
    } else if (token === "-o" || token === "--output") {
      args.output = argv[++i];
      if (!args.output) {
        throw new Error("参数 -o / --output 缺少目标路径。");
      }
    } else if (token === "-t" || token === "--theme") {
      args.theme = argv[++i];
      if (!args.theme) {
        throw new Error("参数 -t / --theme 缺少主题名称或 CSS 路径。");
      }
    } else if (token.startsWith("-")) {
      throw new Error(`未知参数：${token}（使用 --help 查看用法）`);
    } else if (!args.input) {
      args.input = token;
    } else {
      throw new Error(`多余的位置参数：${token}`);
    }
  }

  return args;
}

function printHelp(): void {
  console.log(`用法：
  md2slides <input.md> [-o <output.html | dir>] [--theme <name|path>]
  md2slides <input.md> --all-themes [-o <outputDir>]
  md2slides --list-themes

选项：
  -o, --output <path>   输出 HTML 文件路径（配合 --all-themes 时为输出目录）
  -t, --theme <name>    内置主题名或自定义 .css 文件路径
  --all-themes          使用 themes/ 下全部内置主题批量生成，便于对比风格
  --list-themes         列出当前所有内置主题
  -h, --help            显示帮助信息`);
}

function main(): void {
  const args = parseArgs(process.argv.slice(2));

  if (args.help) {
    printHelp();
    return;
  }

  if (args.listThemesOnly) {
    const themes = listThemes();
    if (themes.length === 0) {
      console.log("themes/ 目录下暂无主题文件。");
      return;
    }
    console.log("当前可用内置主题：");
    for (const name of themes) {
      console.log(`  - ${name}`);
    }
    return;
  }

  if (!args.input) {
    printHelp();
    process.exitCode = 1;
    return;
  }

  const inputPath = path.resolve(args.input);
  if (!fs.existsSync(inputPath)) {
    throw new Error(`未找到输入文件：${args.input}`);
  }

  const markdown = fs.readFileSync(inputPath, "utf-8");
  const deck = parseMarkdownDeck(markdown);
  const inputDir = path.dirname(inputPath);
  const baseName = path.basename(inputPath, path.extname(inputPath));

  if (args.allThemes) {
    const themes = listThemes();
    if (themes.length === 0) {
      throw new Error("themes/ 目录下没有任何 .css 主题文件。");
    }
    const outDir = path.resolve(args.output ?? "output");
    fs.mkdirSync(outDir, { recursive: true });

    for (const themeName of themes) {
      const { html } = buildHtml(deck, {
        themeNameOrPath: themeName,
        inputDir,
        outputDir: outDir,
      });
      const outFile = path.join(outDir, `${baseName}-${themeName}.html`);
      fs.writeFileSync(outFile, html, "utf-8");
      console.log(
        `[ok] ${path.relative(process.cwd(), outFile)} (${deck.slides.length} 页, 主题: ${themeName})`,
      );
    }
    return;
  }

  const outFile = path.resolve(args.output ?? `${baseName}.html`);
  const outDir = path.dirname(outFile);
  fs.mkdirSync(outDir, { recursive: true });

  const { html, theme } = buildHtml(deck, {
    themeNameOrPath: args.theme,
    inputDir,
    outputDir: outDir,
  });
  fs.writeFileSync(outFile, html, "utf-8");
  console.log(
    `[ok] ${path.relative(process.cwd(), outFile)} (${deck.slides.length} 页, 主题: ${theme.name})`,
  );
}

try {
  main();
} catch (err) {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`错误：${message}`);
  process.exitCode = 1;
}
