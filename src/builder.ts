import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Deck } from "./parser.js";

export interface ResolvedTheme {
  name: string;
  css: string;
  filePath: string;
}

export interface BuildOptions {
  themeNameOrPath?: string;
  inputDir?: string;
  outputDir?: string;
}

export function findProjectRoot(): string {
  let dir = path.dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 6; i += 1) {
    if (fs.existsSync(path.join(dir, "package.json"))) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return process.cwd();
}

export function listThemes(projectRoot = findProjectRoot()): string[] {
  const themesDir = path.join(projectRoot, "themes");
  if (!fs.existsSync(themesDir)) return [];
  return fs
    .readdirSync(themesDir)
    .filter((file) => file.endsWith(".css"))
    .map((file) => file.slice(0, -4))
    .sort();
}

export function resolveTheme(
  themeNameOrPath = "minimal-light",
  projectRoot = findProjectRoot(),
): ResolvedTheme {
  const isExplicitPath =
    themeNameOrPath.endsWith(".css") ||
    themeNameOrPath.includes("/") ||
    themeNameOrPath.includes("\\");

  if (isExplicitPath) {
    const absPath = path.resolve(themeNameOrPath);
    if (!fs.existsSync(absPath)) {
      throw new Error(`未找到自定义主题文件：${themeNameOrPath}`);
    }
    return {
      name: path.basename(absPath, ".css"),
      css: fs.readFileSync(absPath, "utf-8"),
      filePath: absPath,
    };
  }

  const builtInPath = path.join(projectRoot, "themes", `${themeNameOrPath}.css`);
  if (!fs.existsSync(builtInPath)) {
    const available = listThemes(projectRoot);
    const hint =
      available.length > 0 ? `可用主题：${available.join(", ")}` : "themes/ 目录暂无主题";
    throw new Error(`未找到内置主题「${themeNameOrPath}」。${hint}`);
  }

  return {
    name: themeNameOrPath,
    css: fs.readFileSync(builtInPath, "utf-8"),
    filePath: builtInPath,
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function safeInlineCss(css: string): string {
  return css.replace(/<\/style/gi, "<\\/style");
}

function safeInlineJs(js: string): string {
  return js.replace(/<\/script/gi, "<\\/script");
}

export function rewriteRelativeImagePaths(
  html: string,
  inputDir: string,
  outputDir: string,
): string {
  const resolvedInput = path.resolve(inputDir);
  const resolvedOutput = path.resolve(outputDir);
  if (resolvedInput === resolvedOutput) return html;

  return html.replace(
    /(<img\b[^>]*?\bsrc=")([^"]+)(")/gi,
    (full, prefix: string, src: string, suffix: string) => {
      if (/^(?:https?:|data:|\/\/|\/|#)/i.test(src)) {
        return full;
      }
      const absTarget = path.resolve(resolvedInput, src);
      const relTarget = path
        .relative(resolvedOutput, absTarget)
        .split(path.sep)
        .join("/");
      return `${prefix}${relTarget}${suffix}`;
    },
  );
}

export function buildHtml(
  deck: Deck,
  options: BuildOptions = {},
  projectRoot = findProjectRoot(),
): { html: string; theme: ResolvedTheme } {
  const theme = resolveTheme(
    options.themeNameOrPath ?? deck.meta.theme ?? "minimal-light",
    projectRoot,
  );
  const baseCssPath = path.join(projectRoot, "src", "runtime", "base.css");
  const playerJsPath = path.join(projectRoot, "src", "runtime", "player.js");

  const baseCss = fs.readFileSync(baseCssPath, "utf-8");
  const playerJs = fs.readFileSync(playerJsPath, "utf-8");

  const slideSections = deck.slides
    .map((slide, idx) => {
      let slideHtml = slide.html;
      if (options.inputDir && options.outputDir) {
        slideHtml = rewriteRelativeImagePaths(
          slideHtml,
          options.inputDir,
          options.outputDir,
        );
      }
      const notesHtml = slide.notes
        ? `<aside class="slide-notes" hidden>${escapeHtml(slide.notes)}</aside>`
        : "";
      const activeClass = idx === 0 ? " is-active" : "";
      return [
        `      <section class="slide is-${slide.layout}${activeClass}" data-index="${idx}" data-layout="${slide.layout}">`,
        `        ${slideHtml}`,
        notesHtml ? `        ${notesHtml}` : "",
        `      </section>`,
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n");

  const html = `<!doctype html>
<html lang="zh-CN" data-theme="${escapeHtml(theme.name)}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(deck.meta.title)}</title>
  <style id="base-style">
${safeInlineCss(baseCss)}
  </style>
  <style id="theme-style" data-theme="${escapeHtml(theme.name)}">
${safeInlineCss(theme.css)}
  </style>
</head>
<body>
  <main id="stage">
    <div id="deck" data-total="${deck.slides.length}">
${slideSections}
      <footer class="deck-chrome">
        <span class="deck-title-mark">${escapeHtml(deck.meta.title)}</span>
        <span class="deck-counter" id="deck-counter" aria-live="polite">1 / ${deck.slides.length}</span>
        <div class="deck-progress" aria-hidden="true">
          <div class="deck-progress-bar" id="deck-progress-bar"></div>
        </div>
      </footer>
    </div>
  </main>
  <script>
${safeInlineJs(playerJs)}
  </script>
</body>
</html>
`;

  return { html, theme };
}
