#!/usr/bin/env node
/**
 * Migrates the Zeroheight styleguide at design.haiilo.com into Blume content.
 *
 * Input (committed, so the run is reproducible):
 *   scripts/zeroheight/pages.json  – POST /api/styleguide/load_pages
 *   scripts/zeroheight/nav.json    – sidebar links scraped from the SPA
 *
 * Output:
 *   content/**\/*.mdx   one page per Zeroheight page (tabs become sections)
 *   content/**\/meta.ts  sidebar groups and ordering
 *   public/uploads/**   images referenced by the pages
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DOCS = path.resolve(HERE, "..");
const CONTENT = path.join(DOCS, "content");
const PUBLIC = path.join(DOCS, "public");

const pages = JSON.parse(fs.readFileSync(path.join(HERE, "zeroheight/pages.json"), "utf8")).pages;
const nav = JSON.parse(fs.readFileSync(path.join(HERE, "zeroheight/nav.json"), "utf8"));

// ---------------------------------------------------------------- helpers

const log = (...a) => console.log(...a);
const warnings = [];
const warn = (msg) => warnings.push(msg);

const slugify = (s) =>
  s
    .normalize("NFKD")
    .replace(/[^\x00-\x7F]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();

const htmlEscape = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Escape text that MDX would otherwise read as JSX or an expression. */
const mdxEscape = (s) =>
  s.replace(/</g, "&lt;").replace(/\{/g, "&#123;").replace(/\[/g, "\\[").replace(/\]/g, "\\]");

const codeSpan = (s) => {
  const ticks = s.includes("`") ? "``" : "`";
  return `${ticks}${s}${ticks}`;
};

// ---------------------------------------------------------------- sort ids

// Every page's own blocks are prefixed `page-<shortid>-`; embedded blocks from
// other pages carry theirs too, so score the candidates by frequency + slug.
const SHORT_RE = /page-([0-9a-f]{6})-/;
const navLabelByShort = new Map();
for (const entry of nav) {
  const m = /\/p\/([0-9a-f]{6})-/.exec(entry.h);
  if (m && !navLabelByShort.has(m[1])) navLabelByShort.set(m[1], entry.t);
}

for (const page of pages) {
  const counts = new Map();
  for (const key of ["introduction_node", "content_node"]) {
    const raw = page[key];
    if (!raw) continue;
    for (const m of raw.matchAll(new RegExp(SHORT_RE, "g"))) {
      counts.set(m[1], (counts.get(m[1]) ?? 0) + 1);
    }
  }
  const wanted = slugify(page.name);
  const scored = [...counts.entries()]
    .map(([short, n]) => {
      const label = navLabelByShort.get(short);
      const match = label && slugify(label) === wanted ? 1 : 0;
      return { short, score: match * 1000 + n };
    })
    .sort((a, b) => b.score - a.score);
  page._short = scored[0]?.short;
  page._doc = page.content_node ? JSON.parse(page.content_node) : null;
  page._intro = page.introduction_node ? JSON.parse(page.introduction_node) : null;
}

// ---------------------------------------------------------------- nav tree

const BOUNDARIES = [
  { label: "Start", folder: "start", title: "Start" },
  { label: "Style Reset", folder: "start/basics", title: "Basics" },
  { label: "What are tokens?", folder: "tokens", title: "Tokens" },
  { label: "Components", folder: "components", title: "Components" },
  { label: "Utilities", folder: "utilities", title: "Utilities" },
  { label: "Recipies", folder: "recipies", title: "Recipies" },
  { label: "Changelog", folder: "changelog", title: "Changelog" },
];

const tree = BOUNDARIES.map((b) => ({ ...b, pages: [], index: null }));
let bound = 0;

nav.forEach((entry, order) => {
  while (bound + 1 < BOUNDARIES.length && entry.t === BOUNDARIES[bound + 1].label && entry.depth >= 11) {
    bound++;
  }
  const group = tree[bound];
  const short = /\/p\/([0-9a-f]{6})-/.exec(entry.h)?.[1];
  if (entry.depth <= 11) {
    group.index = { label: entry.t, short, order };
    return;
  }
  if (entry.depth === 14) {
    group.pages.push({ label: entry.t, short, tabs: [], order });
    return;
  }
  const parent = group.pages[group.pages.length - 1];
  if (!parent) return;
  const uid = /\/b\/([0-9a-f]+)$/.exec(entry.h)?.[1];
  if (uid) parent.tabs.push({ label: entry.t, uid });
});

// ---------------------------------------------------------------- resolve content

const used = new Set();
const byName = (name) => pages.filter((p) => p.name === name && !used.has(p.id));

function resolve(node) {
  const candidates = pages.filter((p) => p._short === node.short && !used.has(p.id));

  // A tab uid only exists on its own page, so it is the strongest signal.
  const tabs = node.tabs ?? [];
  if (tabs.length) {
    for (const page of candidates) {
      const pageTabs = page._doc?.tabs ?? {};
      if (tabs.every((t) => pageTabs[t.uid])) return page;
    }
  }
  for (const page of candidates) return page;

  const named = byName(node.label);
  if (named.length === 1) return named[0];
  if (named.length > 1) {
    warn(`ambiguous page reference "${node.label}" (${named.map((p) => p.id).join(", ")}), took the first`);
    return named[0];
  }
  return null;
}

// ---------------------------------------------------------------- routes

const routeByShort = new Map();

for (const group of tree) {
  if (group.index) {
    routeByShort.set(group.index.short, `/${group.folder}`);
    group.indexPage = resolve(group.index);
    if (group.indexPage) used.add(group.indexPage.id);
  }
  for (const node of group.pages) {
    const page = resolve(node);
    node.page = page;
    if (page) used.add(page.id);
    node.route = `/${group.folder}/${slugify(node.label)}`;
    routeByShort.set(node.short, node.route);
    node.slug = slugify(node.label);
    if (!page) warn(`no content found for sidebar entry "${node.label}" (${node.short})`);
  }
}

const cover = pages.find((p) => p.name === "___cover");

// A zeroheight link is /7a807c8eb/p/<shortid> possibly followed by a slug.
const rewriteLink = (href) => {
  const m = /(?:design\.haiilo\.com\/[0-9a-z]+|haiilo\.zeroheight\.com\/styleguide\/s\/\d+)\/p\/([0-9a-f]{6})/.exec(
    href,
  );
  if (!m) return href;
  return routeByShort.get(m[1]) ?? href;
};

// ---------------------------------------------------------------- to markdown

const usedUploads = new Set();

/** Keep surrounding whitespace outside the emphasis markers: `**a **b` is not emphasis. */
function wrapMark(text, marker) {
  const match = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
  if (!match?.[2]) return text;
  return `${match[1]}${marker}${match[2]}${marker}${match[3]}`;
}

function marks(text, node = {}) {
  let out = text;
  for (const mark of node.marks ?? []) {
    if (mark.type === "code") out = codeSpan(out);
    else if (mark.type === "strong") out = wrapMark(out, "**");
    else if (mark.type === "em") out = wrapMark(out, "*");
    else if (mark.type === "link") {
      const href = mark.attrs?.href;
      out = href && /^(https?:|mailto:|\/)/.test(href) ? `[${out}](${rewriteLink(href)})` : out;
    }
  }
  return out;
}

function inline(node) {
  if (!node) return "";
  if (node.type === "text") {
    const isCode = (node.marks ?? []).some((m) => m.type === "code");
    return marks(isCode ? node.text : mdxEscape(node.text), node);
  }
  if (node.type === "hardBreak") return "<br />";
  return (node.content ?? []).map(inline).join("");
}

function renderTable(node) {
  const rows = (node.content ?? []).map((row) =>
    (row.content ?? []).map((cell) => (cell.content ?? []).map((n) => inline(n)).join(" ").trim()),
  );
  if (!rows.length) return "";

  const blocky = (node.content ?? []).some((row) =>
    (row.content ?? []).some((cell) => (cell.content ?? []).some((n) => n.type !== "paragraph")),
  );
  if (blocky) {
    const head = rows[0];
    const body = rows.slice(1);
    return [
      "<table>",
      `<thead><tr>${head.map((c) => `<th>${c}</th>`).join("")}</tr></thead>`,
      `<tbody>${body
        .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`)
        .join("")}</tbody>`,
      "</table>",
    ].join("\n");
  }

  const width = Math.max(...rows.map((r) => r.length));
  const line = (cells) => `| ${Array.from({ length: width }, (_, i) => cells[i] ?? "").join(" | ")} |`;
  return [line(rows[0]), `|${"---|".repeat(width)}`, ...rows.slice(1).map(line)].join("\n");
}

function renderList(node, depth, ordered) {
  return (node.content ?? [])
    .map((item, index) => {
      const marker = ordered ? `${index + 1}.` : "-";
      const parts = (item.content ?? []).map((child) => {
        if (child.type === "bulletList") return renderList(child, depth + 1, false);
        if (child.type === "orderedList") return renderList(child, depth + 1, true);
        return inline(child).trim();
      });
      const indent = "  ".repeat(depth);
      const [first, ...rest] = parts;
      const body = [first, ...rest.filter(Boolean)].join(`\n${indent}  `);
      return `${indent}${marker} ${body}`;
    })
    .join("\n");
}

const CALLOUT_KIND = {
  calloutBackground1: "warning",
  calloutBackground2: "note",
  calloutBackground3: "tip",
  calloutBackground4: "info",
  calloutBackground5: "danger",
};

/** Collect the declarations of rules that only target html/body. */
const frameDeclarations = (css) => {
  const out = [];
  css.replace(/([^{}]+)\{([^{}]*)\}/g, (rule, selectors, body) => {
    const targets = selectors
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (targets.length && targets.every((s) => s === "html" || s === "body")) {
      out.push(body.trim());
    }
    return rule;
  });
  return out;
};

/**
 * The old pages sized and centred their output inside a fixed-height frame. The
 * Blume example frame already centres and pads, so keep only the layout that
 * arranges the example's own children (flex, gap, direction) and move it onto a
 * wrapper element.
 */
const stripFrameCss = (css) =>
  css
    .replace(/([^{}]+)\{([^{}]*)\}/g, (rule, selectors) => {
      const targets = selectors
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      const isFrame = targets.length > 0 && targets.every((s) => s === "html" || s === "body" || s === "*");
      return isFrame ? "" : rule;
    })
    .replace(/\n{3,}/g, "\n\n")
    .trim();

const wrapperCss = (css) => {
  const layout = {
    display: "flex",
    "flex-wrap": "wrap",
    "align-items": "center",
    "justify-content": "center",
    gap: "1rem",
  };

  // The source rules win over these defaults, keyed by property.
  for (const decl of frameDeclarations(css).join(";").split(";")) {
    const [prop, ...rest] = decl.split(":");
    const name = prop?.trim().toLowerCase();
    const value = rest.join(":").trim();
    if (!name || !value) continue;
    if (/^(min-height|height|margin|padding)$/.test(name)) continue;
    layout[name] = value;
  }

  return Object.entries(layout)
    .map(([prop, value]) => `  ${prop}: ${value};`)
    .join("\n");
};

const VOID_TAGS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);

/**
 * The old snippets are hand-written HTML with a few typos such as
 * `<cat-time …></cat-date>`; Astro refuses to compile a mismatched close.
 * Rewrite a stray closing tag to the element that is actually open.
 */
function balanceTags(html) {
  const stack = [];
  return html.replace(/<(\/?)([a-z][\w-]*)([^>]*?)(\/?)>/gi, (match, closing, rawName, attrs, selfClose) => {
    const name = rawName.toLowerCase();
    if (VOID_TAGS.has(name) || selfClose) return match;

    if (!closing) {
      stack.push(name);
      return match;
    }
    if (stack[stack.length - 1] === name) {
      stack.pop();
      return match;
    }
    if (!stack.includes(name)) {
      // Nothing of this name is open: close whatever actually is.
      const open = stack.pop();
      return open ? `</${open}>` : "";
    }
    let repaired = "";
    while (stack.length && stack[stack.length - 1] !== name) {
      repaired += `</${stack.pop()}>`;
    }
    stack.pop();
    return `${repaired}</${name}>`;
  });
}

/** Write an example file and return the `<Component>` tag that renders it. */
function emitExample(ctx, index, html, css) {
  const name = `${String(index).padStart(2, "0")}-${ctx.heading ?? "example"}`;
  const file = path.join(DOCS, "examples", ctx.pageSlug, `${name}.astro`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const body = [`<div class="preview">\n${balanceTags(html)}\n</div>`];
  const styles = [`.preview {\n${wrapperCss(css ?? "")}\n}`];
  const extra = stripFrameCss(css ?? "");
  if (extra) styles.push(`\n${extra}`);
  body.push(`\n<style>\n${styles.join("\n")}\n</style>\n`);
  fs.writeFileSync(file, body.join("\n"));
  return `<Component path="${ctx.pageSlug}/${name}" />`;
}

const CODE_LANG = {
  ".html": "html",
  ".js": "js",
  ".ts": "ts",
  ".tsx": "tsx",
  ".css": "css",
  ".scss": "scss",
  ".sh": "bash",
  ".json": "json",
  ".md": "md",
};

/** Four backticks when the snippet itself contains a fence. */
const fence = (code) => (code.includes("```") ? "````" : "```");

function renderCodeFiles(files, read) {
  return files
    .filter((file) => file.attrs?.name && file.attrs.name !== "/package.json")
    .map((file) => {
      const code = read(file).trim();
      if (!code) return "";
      const name = file.attrs.name.replace(/^\//, "");
      const lang = CODE_LANG[path.extname(name)] ?? "";
      const ticks = fence(code);
      return `\`${name}\`\n\n${ticks}${lang}\n${code}\n${ticks}`;
    })
    .filter(Boolean)
    .join("\n\n");
}

function renderLivecode(node, ctx) {
  const files = node.content ?? [];
  const html = files.find((f) => f.attrs?.name === "/index.html");
  const css = files.find((f) => f.attrs?.name === "/styles.css");
  const read = (f) => (f?.content ?? []).map((t) => t.text ?? "").join("");
  const source = read(html).trim();

  // Code-only blocks (import snippets, SCSS mixins) have no preview to show.
  if (!source) return renderCodeFiles(files, read);

  ctx.examples = (ctx.examples ?? 0) + 1;
  return emitExample(ctx, ctx.examples, source, read(css));
}

function renderEmbed(node) {
  const link = node.attrs?.link ?? "";
  const readme = /github\.com\/[^/]+\/[^/]+\/blob\/(?:main|master)\/(core\/src\/components\/(cat-[\w-]+)\/readme\.md)/.exec(
    link,
  );
  if (readme) return `<include>/_api/${readme[2]}.md</include>`;

  const changelog = /github\.com\/[^/]+\/[^/]+\/blob\/main\/(.+CHANGELOG\.md)/.exec(link);
  if (changelog) return `<include>/_changelog/${changelogName(changelog[1])}</include>`;

  return `:::note[Embedded page]\n[${link}](${link})\n:::`;
}

/** `core/CHANGELOG.md` → `core-changelog.md` */
const changelogName = (relative) => relative.replace(/\/?CHANGELOG\.md$/, "").replace(/\//g, "-") + "-changelog.md";

function renderRules(node) {
  const items = node.attrs?.data ?? [];
  const lines = [];
  for (const rule of items) {
    const badge = rule.type === "do" ? "✅" : rule.type === "dont" ? "❌" : "•";
    if (rule.image) {
      const src = registerUpload(rule.image);
      if (src) lines.push(`${badge} ${mdxEscape(rule.text ?? "")}\n\n![${badge} ${rule.text ?? ""}](${src})`);
      else lines.push(`${badge} ${mdxEscape(rule.text ?? "")}`);
    } else {
      lines.push(`${badge} ${mdxEscape(rule.text ?? "")}`);
    }
  }
  return lines.join("\n\n");
}

function renderShortcuts(node) {
  return (node.attrs?.shortcutTiles ?? [])
    .filter((tile) => tile.link)
    .map((tile) => {
      const label = tile.title || tile.link;
      const desc = tile.description ? ` — ${mdxEscape(tile.description)}` : "";
      return `- [${mdxEscape(label)}](${rewriteLink(tile.link)})${desc}`;
    })
    .join("\n");
}

function renderStatusTable(node) {
  const rows = (node.attrs?.selectedPages ?? []).map((short) => {
    const route = routeByShort.get(short);
    const label = navLabelByShort.get(short);
    if (!route || !label) {
      warn(`status table entry ${short} has no matching page`);
      return null;
    }
    return `| [${label}](${route}) |`;
  });
  return ["| Component |", "| --- |", ...rows.filter(Boolean)].join("\n");
}

function renderTokens(node) {
  const tokens = node.attrs?.tokens ?? [];
  if (!tokens.length) return "";
  const missing = [];
  const rows = tokens.map((t) => {
    const token = tokenIndex.get(t.path);
    if (!token) {
      // The styleguide still lists a few token names that were renamed since.
      missing.push(t.path);
      return `| ${codeSpan(t.path)} | — | — |`;
    }
    const value = tokenValue(token);
    const type = token.$type ?? "";
    const rendered =
      value === undefined
        ? "—"
        : typeof value === "object"
          ? codeSpan(JSON.stringify(value))
          : codeSpan(String(value));
    return `| ${codeSpan(t.path)} | ${type} | ${rendered} |`;
  });
  if (missing.length) warn(`token values not found for ${missing.length} path(s), first: ${missing[0]}`);
  return ["| Token | Type | Value |", "| --- | --- | --- |", ...rows].join("\n");
}

function renderDesignUploads(node) {
  const versions = (node.attrs?.versions ?? []).slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  if (!versions.length) return "";
  const rows = versions.map((v) => `| ${mdxEscape(v.name ?? "")} | ${mdxEscape(v.exampleText ?? "")} |`);
  return [
    ":::note[Design specification]",
    "These variants are maintained in Figma. The table lists the specimens that were embedded on the original page.",
    ":::",
    "",
    "| Variant | Example text |",
    "| --- | --- |",
    ...rows,
  ].join("\n");
}

function registerUpload(p) {
  if (!p) return null;
  const name = path.basename(p);
  usedUploads.add(name);
  return `/uploads/${name}`;
}

function block(node, ctx) {
  switch (node.type) {
    case "paragraph":
      return inline(node).trim();
    case "heading": {
      const level = Math.min((node.attrs?.level ?? 2) + (ctx.headingOffset ?? 0), 6);
      return `${"#".repeat(level)} ${inline(node).trim()}`;
    }
    case "bulletList":
      return renderList(node, 0, false);
    case "orderedList":
      return renderList(node, 0, true);
    case "blockquote":
      return (node.content ?? []).map((n) => `> ${inline(n).trim()}`).join("\n>\n");
    case "horizontalRule":
      return "---";
    case "table":
      return renderTable(node);
    case "callout": {
      const kind = CALLOUT_KIND[node.attrs?.type] ?? "note";
      const body = (node.content ?? []).map((n) => block(n, ctx)).join("\n\n");
      return `:::${kind}\n${body}\n:::`;
    }
    case "livecode":
      return renderLivecode(node, ctx);
    case "embed":
      return renderEmbed(node);
    case "image": {
      const src = registerUpload(node.attrs?.image);
      if (!src) return "";
      const alt = mdxEscape(node.attrs?.altText || node.attrs?.caption || "");
      const caption = node.attrs?.caption ? `\n\n*${mdxEscape(node.attrs.caption)}*` : "";
      return `![${alt}](${src})${caption}`;
    }
    case "rules":
      return renderRules(node);
    case "shortcut-tiles":
      return renderShortcuts(node);
    case "statusTable":
      return renderStatusTable(node);
    case "tokensManagement":
      return renderTokens(node);
    case "design-uploads":
      return renderDesignUploads(node);
    default:
      warn(`unhandled node type "${node.type}"`);
      return "";
  }
}

function renderDoc(doc, ctx = {}) {
  return (doc?.content ?? [])
    .map((node) => {
      // Examples are named after the section they illustrate.
      if (node.type === "heading") ctx.heading = slugify(inline(node)) || ctx.heading;
      return block(node, ctx);
    })
    .filter((s) => s && s.trim())
    .join("\n\n");
}

// ---------------------------------------------------------------- token index

const tokenIndex = new Map();

function flattenTokens(node, prefix, out) {
  if (Array.isArray(node)) {
    node.forEach((child, i) => flattenTokens(child, `${prefix}.${i}`, out));
    return;
  }
  if (!node || typeof node !== "object") return;

  if ("$value" in node) {
    out.set(prefix, node);
    // Theme tokens advertise the CSS custom property they generate; the old
    // docs reference them by that name rather than the dotted path.
    if (typeof node.cssProp === "string") out.set(node.cssProp, node);
    return;
  }
  for (const [key, value] of Object.entries(node)) {
    if (key.startsWith("$")) continue;
    flattenTokens(value, prefix ? `${prefix}.${key}` : key, out);
  }
}

function loadTokens(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      loadTokens(full);
      continue;
    }
    if (!entry.name.endsWith(".json")) continue;
    try {
      flattenTokens(JSON.parse(fs.readFileSync(full, "utf8")), "", tokenIndex);
    } catch {
      /* not a token file */
    }
  }
}
loadTokens(path.resolve(DOCS, "..", "tokens/src"));

/** Resolve `{color.base.neutral.700}` style aliases, a few hops deep. */
function tokenValue(token, seen = new Set()) {
  let value = token?.$value;
  if (value && typeof value === "object") value = value.value ?? value.$value;
  if (typeof value !== "string") return value;
  const alias = /^\{([^}]+)\}$/.exec(value.trim());
  if (!alias || seen.has(alias[1])) return value;
  seen.add(alias[1]);
  const target = tokenIndex.get(alias[1]);
  return target ? tokenValue(target, seen) : value;
}


// ---------------------------------------------------------------- emit pages

fs.rmSync(CONTENT, { recursive: true, force: true });
fs.mkdirSync(CONTENT, { recursive: true });
fs.rmSync(path.join(DOCS, "examples"), { recursive: true, force: true });

const introText = (page) => {
  const text = (page?._intro?.content ?? [])
    .map((n) => (n.content ?? []).map((t) => t.text ?? "").join(""))
    .join("\n\n")
    .trim();
  return text;
};

function frontmatter(fields) {
  const lines = Object.entries(fields)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `${k}: ${JSON.stringify(v)}`);
  return `---\n${lines.join("\n")}\n---\n`;
}

function pageBody(page, pageSlug) {
  const doc = page._doc;
  if (!doc) return "";
  const tabs = doc.tabs ? Object.entries(doc.tabs).sort((a, b) => a[1].order - b[1].order) : null;
  if (!tabs?.length) return renderDoc(doc, { pageSlug });

  return tabs
    .map(([, tab]) => {
      const name = tab.name?.trim() || "Details";
      const body = renderDoc(tab.contentNode, {
        headingOffset: 1,
        examples: 0,
        pageSlug,
        heading: slugify(name),
      });
      return body ? `## ${name}\n\n${body}` : `## ${name}`;
    })
    .join("\n\n");
}

/**
 * Zeroheight content sometimes carries hand-written markdown in plain text
 * nodes (e.g. `[angular](angular/projects/catalyst)`), which would turn into a
 * dead link. Render those as text instead.
 */
const neutraliseLinks = (mdx) =>
  mdx.replace(/(\\?)\[([^\]]+)\\?\]\((\\?\()?([^)]*)\)/g, (match, _open, label, _paren, target) =>
    /^(https?:|mailto:|\/|#)/.test(target) ? match : `${label} (${target.replace(/^\*+|\*+$/g, "")})`,
  );

let written = 0;

function writePage(file, node, page, extra = {}) {
  const title = extra.title ?? node.label;
  const description = page ? introText(page) : "";
  const body = page ? pageBody(page, slugify(node.label ?? title)) : "";
  const fm = frontmatter({ title, description, ...extra.frontmatter });
  const dir = path.dirname(path.join(CONTENT, file));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(CONTENT, file), `${fm}\n${neutraliseLinks(body)}\n`);
  written++;
  return { title, body };
}

const exampleCount = () => tree.reduce((n, g) => n + g.pages.length, 0);

// landing page (the zeroheight cover)
if (cover) {
  fs.writeFileSync(
    path.join(CONTENT, "index.mdx"),
    `${frontmatter({
      title: "Catalyst",
      description: introText(cover) || "A framework-agnostic design system and component library.",
    })}
Catalyst is the design system used by Haiilo, developed in-house and published as a set of packages that all version together:

- \`@haiilo/catalyst\` — the Stencil web components
- \`@haiilo/catalyst-tokens\` — the design tokens
- \`@haiilo/catalyst-angular\` — Angular bindings
- \`@haiilo/catalyst-react\` — React bindings

Start with [Start](/start) if you are new, or jump straight into the [components](/components).
`,
  );
  written++;
}

const metas = [];

for (const group of tree) {
  const pagesOut = [];

  if (group.indexPage && group.index) {
    writePage(`${group.folder}/index.mdx`, group.index, group.indexPage);
    pagesOut.push("index");
  } else if (!group.indexPage) {
    // groups without a landing page still need a folder
    fs.mkdirSync(path.join(CONTENT, group.folder), { recursive: true });
  }

  for (const node of group.pages) {
    if (!node.page) continue;
    writePage(`${group.folder}/${node.slug}.mdx`, node, node.page);
    pagesOut.push(node.slug);
  }

  metas.push({ folder: group.folder, title: group.title, pages: pagesOut, order: group.index?.order ?? Infinity });
}

// A group whose folder sits inside another group's folder is a sidebar
// subgroup (Basics inside Start) — slot its folder name into the parent list.
for (const meta of metas) {
  const parent = metas
    .filter((m) => m !== meta && meta.folder.startsWith(`${m.folder}/`))
    .sort((a, b) => b.folder.length - a.folder.length)[0];
  if (!parent) continue;

  const child = meta.folder.slice(parent.folder.length + 1);
  const group = tree.find((g) => g.folder === meta.folder);
  const firstOrder = group.pages[0]?.order ?? Infinity;
  const before = group ? tree.find((g) => g.folder === parent.folder) : null;
  const insertAt = before
    ? before.pages.filter((p) => p.order < firstOrder).length + (before.index ? 1 : 0)
    : parent.pages.length;

  parent.pages.splice(insertAt, 0, child);
}

for (const [index, meta] of metas.entries()) {
  fs.writeFileSync(
    path.join(CONTENT, meta.folder, "meta.ts"),
    `import { defineMeta } from "blume";\n\nexport default defineMeta({\n  title: ${JSON.stringify(
      meta.title,
    )},\n  order: ${index + 1},\n  pages: ${JSON.stringify(meta.pages, null, 2).replace(/\n/g, "\n  ")},\n});\n`,
  );
}

// ---------------------------------------------------------------- api + changelog snippets

const REPO = path.resolve(DOCS, "..");
const apiDir = path.join(CONTENT, "_api");
const changelogDir = path.join(CONTENT, "_changelog");
fs.mkdirSync(apiDir, { recursive: true });
fs.mkdirSync(changelogDir, { recursive: true });

const componentDir = path.join(REPO, "core/src/components");

/**
 * Braces are JSX expressions in MDX, so escape the ones that sit in prose.
 * Braces inside inline code and fenced blocks are left alone. Headings are also
 * demoted so a spliced readme does not flood the page's table of contents.
 */
function sanitizeMarkdown(text, demote = 0) {
  let fenced = false;
  return text
    .split("\n")
    .filter((line) => !(demote > 0 && /^\s*#\s+cat-/.test(line)))
    .filter((line) => !/^\s*<!--.*-->\s*$/.test(line))
    .filter((line) => !/^Made with love in Hamburg, Germany\s*$/.test(line))
    .map((line) => {
      if (/^\s*(```|~~~)/.test(line)) {
        fenced = !fenced;
        return line;
      }
      if (fenced) return line;
      const heading = /^(\s*)(#{1,6})\s+(.*)$/.exec(line);
      if (heading) {
        const level = Math.min(heading[2].length + demote, 6);
        return `${heading[1]}${"#".repeat(level)} ${heading[3]}`;
      }
      // The readmes link to sibling components with relative paths that do not
      // exist as routes here; keep the name, drop the dead link.
      const localised = line.replace(
        /(?<!!)\[([^\]]+)\]\((?![a-z]+:|\/|#)([^)\s]*)\)/gi,
        (_, label) => codeSpan(label),
      );
      return localised
        .split(/(`+[^`]*`+)/g)
        .map((chunk, i) =>
          i % 2 === 1 ? chunk : chunk.replace(/\{/g, "&#123;").replace(/\}/g, "&#125;"),
        )
        .join("");
    })
    .join("\n")
    .replace(/\n-{3,}\s*$/u, "");
}

let apis = 0;
for (const entry of fs.readdirSync(componentDir, { withFileTypes: true })) {
  if (!entry.isDirectory() || !entry.name.startsWith("cat-")) continue;
  const readme = path.join(componentDir, entry.name, "readme.md");
  if (!fs.existsSync(readme)) continue;
  // The generated dependency lists and graph repeat what the component pages say and
  // include internal demo components, so they are left out of the API snippets.
  const api = sanitizeMarkdown(fs.readFileSync(readme, "utf8"), 2).replace(/^#{3,5} Dependencies\s*$[\s\S]*$/m, "").trimEnd();
  fs.writeFileSync(path.join(apiDir, `${entry.name}.md`), `${api}\n`);
  apis++;
}

const changelog = [
  ["core/CHANGELOG.md"],
  ["tokens/CHANGELOG.md"],
  ["angular/projects/catalyst/CHANGELOG.md"],
];
for (const [rel] of changelog) {
  const src = path.join(REPO, rel);
  if (!fs.existsSync(src)) continue;
  fs.writeFileSync(path.join(changelogDir, changelogName(rel)), sanitizeMarkdown(fs.readFileSync(src, "utf8"), 2));
}

// ---------------------------------------------------------------- uploads

async function downloadUploads() {
  fs.mkdirSync(path.join(PUBLIC, "uploads"), { recursive: true });
  const missing = [];
  for (const name of usedUploads) {
    const target = path.join(PUBLIC, "uploads", name);
    if (fs.existsSync(target)) continue;
    const url = `https://design.haiilo.com/uploads/${name}`;
    const res = await fetch(url);
    if (!res.ok) {
      missing.push(`${name} (${res.status})`);
      continue;
    }
    fs.writeFileSync(target, Buffer.from(await res.arrayBuffer()));
  }
  return missing;
}

const missingUploads = await downloadUploads();

// ---------------------------------------------------------------- report

log(`\nMigrated ${written} pages, ${apis} API snippets, ${usedUploads.size} images.`);
if (missingUploads.length) log(`Missing uploads: ${missingUploads.join(", ")}`);
const unused = pages.filter((p) => !used.has(p.id) && p.name !== "___cover");
if (unused.length) log(`Pages not reachable from the sidebar: ${unused.map((p) => p.name).join(", ")}`);
if (warnings.length) {
  log(`\n${warnings.length} warning(s):`);
  for (const w of warnings) log(`  - ${w}`);
}
