import MarkdownIt from "markdown-it";
import type Token from "markdown-it/lib/token.mjs";

export type SlideLayout =
  | "cover"
  | "section"
  | "content"
  | "split"
  | "center"
  | "quote";

export interface DeckMeta {
  title: string;
  author?: string;
  date?: string;
  theme?: string;
  subtitle?: string;
}

export interface Slide {
  index: number;
  layout: SlideLayout;
  html: string;
  notes?: string;
  raw: string;
}

export interface Deck {
  meta: DeckMeta;
  slides: Slide[];
}

const VALID_LAYOUTS = new Set<SlideLayout>([
  "cover",
  "section",
  "content",
  "split",
  "center",
  "quote",
]);

const md = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: false,
});

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function unquote(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

export function parseFrontmatter(source: string): {
  meta: Partial<DeckMeta>;
  body: string;
} {
  const normalized = source.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  const match = normalized.match(/^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/);
  if (!match) {
    return { meta: {}, body: normalized };
  }

  const meta: Partial<DeckMeta> = {};
  const rawYaml = match[1];
  for (const line of rawYaml.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const colonIdx = trimmed.indexOf(":");
    if (colonIdx === -1) continue;
    const key = trimmed.slice(0, colonIdx).trim();
    const val = unquote(trimmed.slice(colonIdx + 1));
    if (!val) continue;
    if (
      key === "title" ||
      key === "author" ||
      key === "date" ||
      key === "theme" ||
      key === "subtitle"
    ) {
      meta[key] = val;
    }
  }

  return {
    meta,
    body: normalized.slice(match[0].length),
  };
}

export function splitSlides(markdown: string): string[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const chunks: string[] = [];
  let current: string[] = [];
  let fenceChar: string | null = null;
  let fenceLen = 0;

  for (const line of lines) {
    const fenceMatch = line.match(/^ {0,3}(`{3,}|~{3,})/);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      if (!fenceChar) {
        fenceChar = marker[0];
        fenceLen = marker.length;
      } else if (
        marker[0] === fenceChar &&
        marker.length >= fenceLen &&
        line.trim() === marker
      ) {
        fenceChar = null;
        fenceLen = 0;
      }
      current.push(line);
      continue;
    }

    if (!fenceChar && /^ {0,3}---[ \t]*$/.test(line)) {
      const text = current.join("\n").trim();
      if (text) chunks.push(text);
      current = [];
      continue;
    }

    current.push(line);
  }

  const tail = current.join("\n").trim();
  if (tail) chunks.push(tail);

  return chunks;
}

function extractDirectives(raw: string): {
  content: string;
  explicitLayout?: SlideLayout;
  notes?: string;
} {
  let explicitLayout: SlideLayout | undefined;
  const noteParts: string[] = [];

  let content = raw.replace(
    /<!--\s*notes\s*:([\s\S]*?)-->/gi,
    (_full, noteBody: string) => {
      const cleaned = noteBody.trim();
      if (cleaned) noteParts.push(cleaned);
      return "";
    },
  );

  content = content.replace(
    /<!--\s*layout\s*:\s*([a-z-]+)\s*-->/gi,
    (_full, candidate: string) => {
      const normalized = candidate.trim().toLowerCase() as SlideLayout;
      if (VALID_LAYOUTS.has(normalized)) {
        explicitLayout = normalized;
      }
      return "";
    },
  );

  return {
    content: content.trim(),
    explicitLayout,
    notes: noteParts.length > 0 ? noteParts.join("\n\n") : undefined,
  };
}

interface TopLevelBlock {
  type: string;
  tag: string;
  tokens: Token[];
  isImageOnly: boolean;
  hasImage: boolean;
}

function groupTopLevelBlocks(tokens: Token[]): TopLevelBlock[] {
  const blocks: TopLevelBlock[] = [];
  let i = 0;

  while (i < tokens.length) {
    const start = tokens[i];
    if (start.nesting === 1) {
      const group: Token[] = [start];
      let depth = 1;
      i += 1;
      while (i < tokens.length && depth > 0) {
        const tok = tokens[i];
        depth += tok.nesting;
        group.push(tok);
        i += 1;
      }
      const { isImageOnly, hasImage } = inspectImages(group);
      blocks.push({
        type: start.type,
        tag: start.tag,
        tokens: group,
        isImageOnly,
        hasImage,
      });
    } else {
      blocks.push({
        type: start.type,
        tag: start.tag,
        tokens: [start],
        isImageOnly: false,
        hasImage: false,
      });
      i += 1;
    }
  }

  return blocks;
}

function inspectImages(group: Token[]): {
  isImageOnly: boolean;
  hasImage: boolean;
} {
  if (group[0]?.type !== "paragraph_open") {
    return { isImageOnly: false, hasImage: false };
  }
  const inlineTok = group.find((t) => t.type === "inline");
  if (!inlineTok || !inlineTok.children || inlineTok.children.length === 0) {
    return { isImageOnly: false, hasImage: false };
  }

  let imageCount = 0;
  let nonImageMeaningful = 0;

  for (const child of inlineTok.children) {
    if (child.type === "image") {
      imageCount += 1;
    } else if (child.type === "softbreak" || child.type === "hardbreak") {
      continue;
    } else if (child.type === "text" && child.content.trim() === "") {
      continue;
    } else {
      nonImageMeaningful += 1;
    }
  }

  return {
    hasImage: imageCount > 0,
    isImageOnly: imageCount > 0 && nonImageMeaningful === 0,
  };
}

function inferLayout(blocks: TopLevelBlock[], index: number): SlideLayout {
  const headings = blocks.filter((b) => b.type === "heading_open");
  const hasH1 = headings.some((h) => h.tag === "h1");
  const hasH2 = headings.some((h) => h.tag === "h2");
  const hasList = blocks.some(
    (b) => b.type === "bullet_list_open" || b.type === "ordered_list_open",
  );
  const hasTable = blocks.some((b) => b.type === "table_open");
  const hasCode = blocks.some(
    (b) => b.type === "fence" || b.type === "code_block",
  );
  const hasQuote = blocks.some((b) => b.type === "blockquote_open");
  const imageBlocks = blocks.filter((b) => b.isImageOnly);
  const paragraphs = blocks.filter(
    (b) => b.type === "paragraph_open" && !b.isImageOnly,
  );

  if (
    hasH1 &&
    !hasH2 &&
    !hasList &&
    !hasTable &&
    !hasCode &&
    imageBlocks.length === 0
  ) {
    return "cover";
  }

  if (
    index === 0 &&
    hasH1 &&
    !hasList &&
    !hasTable &&
    !hasCode &&
    imageBlocks.length === 0
  ) {
    return "cover";
  }

  if (
    imageBlocks.length > 0 &&
    (hasList || paragraphs.length > 0 || hasQuote || hasCode || hasTable)
  ) {
    return "split";
  }

  if (
    hasQuote &&
    !hasList &&
    !hasTable &&
    !hasCode &&
    imageBlocks.length === 0
  ) {
    return "quote";
  }

  if (
    headings.length > 0 &&
    !hasList &&
    !hasTable &&
    !hasCode &&
    !hasQuote &&
    imageBlocks.length === 0 &&
    paragraphs.length <= 1
  ) {
    return "section";
  }

  return "content";
}

function renderTokens(tokens: Token[]): string {
  if (tokens.length === 0) return "";
  return md.renderer.render(tokens, md.options, {});
}

function renderMediaBlock(block: TopLevelBlock): string {
  const inlineTok = block.tokens.find((t) => t.type === "inline");
  if (!inlineTok?.children) {
    return `<div class="slide-media">${renderTokens(block.tokens)}</div>`;
  }

  const figures: string[] = [];
  for (const child of inlineTok.children) {
    if (child.type !== "image") continue;
    const src = child.attrGet("src") ?? "";
    const alt = child.content.trim();
    const caption = alt
      ? `<figcaption>${escapeHtml(alt)}</figcaption>`
      : "";
    figures.push(
      `<figure class="slide-media"><img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="lazy" />${caption}</figure>`,
    );
  }
  return figures.join("\n");
}

function renderSlideHtml(
  blocks: TopLevelBlock[],
  layout: SlideLayout,
  meta: Partial<DeckMeta>,
  index: number,
): string {
  if (layout === "cover") {
    const inner = renderTokens(blocks.flatMap((b) => b.tokens));
    const metaItems: string[] = [];
    if (index === 0 && meta.author) {
      metaItems.push(`<span>${escapeHtml(meta.author)}</span>`);
    }
    if (index === 0 && meta.date) {
      metaItems.push(`<span>${escapeHtml(meta.date)}</span>`);
    }
    const metaHtml =
      metaItems.length > 0
        ? `<div class="slide-meta">${metaItems.join('<span class="meta-sep">/</span>')}</div>`
        : "";
    return `<div class="slide-inner">${inner}${metaHtml}</div>`;
  }

  if (layout === "section" || layout === "center" || layout === "quote") {
    const inner = renderTokens(blocks.flatMap((b) => b.tokens));
    return `<div class="slide-inner">${inner}</div>`;
  }

  let headerHtml = "";
  let rest = blocks;
  if (
    blocks.length > 0 &&
    blocks[0].type === "heading_open" &&
    (blocks[0].tag === "h1" || blocks[0].tag === "h2")
  ) {
    headerHtml = `<header class="slide-header">${renderTokens(blocks[0].tokens)}</header>`;
    rest = blocks.slice(1);
  }

  if (layout === "split") {
    const mediaBlocks = rest.filter((b) => b.isImageOnly);
    const textBlocks = rest.filter((b) => !b.isImageOnly);
    const textHtml = renderTokens(textBlocks.flatMap((b) => b.tokens));
    const mediaHtml = mediaBlocks.map(renderMediaBlock).join("\n");
    return `${headerHtml}<div class="slide-split-grid"><div class="slide-text">${textHtml}</div><div class="slide-media-col">${mediaHtml}</div></div>`;
  }

  const bodyHtml = renderTokens(rest.flatMap((b) => b.tokens));
  return `${headerHtml}<div class="slide-body">${bodyHtml}</div>`;
}

function extractFirstHeadingText(tokens: Token[]): string | undefined {
  for (let i = 0; i < tokens.length; i += 1) {
    if (tokens[i].type === "heading_open" && tokens[i + 1]?.type === "inline") {
      const text = tokens[i + 1].content.trim();
      if (text) return text;
    }
  }
  return undefined;
}

export function parseMarkdownDeck(source: string): Deck {
  const { meta: rawMeta, body } = parseFrontmatter(source);
  const rawSlides = splitSlides(body);

  if (rawSlides.length === 0) {
    throw new Error("Markdown 内容为空，未能解析出任何幻灯片。");
  }

  let inferredTitle: string | undefined;
  const slides: Slide[] = rawSlides.map((raw, index) => {
    const { content, explicitLayout, notes } = extractDirectives(raw);
    const tokens = md.parse(content, {});
    if (index === 0) {
      inferredTitle = extractFirstHeadingText(tokens);
    }
    const blocks = groupTopLevelBlocks(tokens);
    const layout = explicitLayout ?? inferLayout(blocks, index);
    const html = renderSlideHtml(blocks, layout, rawMeta, index);

    return {
      index,
      layout,
      html,
      notes,
      raw,
    };
  });

  const meta: DeckMeta = {
    ...rawMeta,
    title: rawMeta.title ?? inferredTitle ?? "Untitled Presentation",
  };

  return { meta, slides };
}
