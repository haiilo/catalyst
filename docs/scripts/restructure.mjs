#!/usr/bin/env node
/**
 * One-time restructure of the imported Zeroheight content into the site's own
 * information architecture (shadcn/base-ui shaped).
 *
 * After this runs, `content/` is hand-authored: this script exists to bootstrap
 * the tree from the crawl and is not part of the build.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DOCS = path.resolve(HERE, "..");
const CONTENT = path.join(DOCS, "content");
const pages = JSON.parse(fs.readFileSync(path.join(HERE, "zeroheight/pages.json"), "utf8")).pages;

const byName = new Map();
for (const page of pages) {
  if (!page.content_node) continue;
  byName.set(page.name.trim(), page);
}

const slug = (s) =>
  s
    .normalize("NFKD")
    .replace(/[^\x00-\x7F]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();

const read = (file) => {
  const raw = Array.isArray(file) ? file : file?.content ?? [];
  return raw.map((t) => t.text ?? "").join("");
};

const inline = (node) => {
  if (!node) return "";
  if (node.type === "text") {
    let text = node.text ?? "";
    const marks = (node.marks ?? []).map((m) => m.type);
    const isCode = marks.includes("code");
    if (!isCode) text = text.replace(/</g, "&lt;").replace(/\{/g, "&#123;");
    if (isCode) text = "`" + text + "`";
    if (marks.includes("strong")) text = text.replace(/^(\s*)([\s\S]*?)(\s*)$/, "$1**$2**$3");
    if (marks.includes("em")) text = text.replace(/^(\s*)([\s\S]*?)(\s*)$/, "$1*$2*$3");
    return text;
  }
  if (node.type === "hardBreak") return "<br />";
  return (node.content ?? []).map(inline).join("");
};

const list = (node, depth = 0, ordered = false) =>
  (node.content ?? [])
    .map((item, i) => {
      const marker = ordered ? `${i + 1}.` : "-";
      const indent = "  ".repeat(depth);
      const parts = (item.content ?? []).map((child) => {
        if (child.type === "bulletList") return list(child, depth + 1, false);
        if (child.type === "orderedList") return list(child, depth + 1, true);
        return inline(child).trim();
      });
      return `${indent}${marker} ${parts.filter(Boolean).join(`\n${indent}  `)}`;
    })
    .join("\n");


// ---------------------------------------------------------------- tokens

const tokenIndex = new Map();
const flattenTokens = (node, prefix) => {
  if (Array.isArray(node)) return node.forEach((c, i) => flattenTokens(c, `${prefix}.${i}`));
  if (!node || typeof node !== "object") return;
  if ("$value" in node) {
    tokenIndex.set(prefix, node);
    if (typeof node.cssProp === "string") tokenIndex.set(node.cssProp, node);
    return;
  }
  for (const [key, value] of Object.entries(node)) {
    if (key.startsWith("$")) continue;
    flattenTokens(value, prefix ? `${prefix}.${key}` : key);
  }
};
const loadTokens = (dir) => {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) loadTokens(full);
    else if (entry.name.endsWith(".json")) {
      try {
        flattenTokens(JSON.parse(fs.readFileSync(full, "utf8")), "");
      } catch {
        /* not a token file */
      }
    }
  }
};
loadTokens(path.resolve(DOCS, "../tokens/src"));

const tokenValue = (token, seen = new Set()) => {
  let value = token?.$value;
  if (value && typeof value === "object") value = value.value ?? value.$value;
  if (typeof value !== "string") return value;
  const alias = /^\{([^}]+)\}$/.exec(value.trim());
  if (!alias || seen.has(alias[1])) return value;
  seen.add(alias[1]);
  const target = tokenIndex.get(alias[1]);
  return target ? tokenValue(target, seen) : value;
};

const renderTokens = (node) => {
  const tokens = node.attrs?.tokens ?? [];
  if (!tokens.length) return "";
  const rows = tokens.map((t) => {
    const token = tokenIndex.get(t.path);
    if (!token) return `| \`${t.path}\` | — | — |`;
    const value = tokenValue(token);
    const rendered =
      value === undefined ? "—" : typeof value === "object" ? `\`${JSON.stringify(value)}\`` : `\`${String(value)}\``;
    return `| \`${t.path}\` | ${token.$type ?? ""} | ${rendered} |`;
  });
  return ["| Token | Type | Value |", "| --- | --- | --- |", ...rows].join("\n");
};

const renderDesignUploads = (node) => {
  const versions = (node.attrs?.versions ?? []).slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  if (!versions.length) return "";
  return [
    "| Variant | Example text |",
    "| --- | --- |",
    ...versions.map((v) => `| ${v.name ?? ""} | ${v.exampleText ?? ""} |`),
  ].join("\n");
};

const CALLOUT = { calloutBackground1: "warning", calloutBackground2: "note", calloutBackground4: "info" };

const block = (node, nested = false) => {
  switch (node.type) {
    case "paragraph":
      return inline(node).trim();
    case "heading":
      return nested ? `**${inline(node).trim()}**` : `### ${inline(node).trim()}`;
    case "bulletList":
      return list(node, 0, false);
    case "orderedList":
      return list(node, 0, true);
    case "table": {
      const rows = (node.content ?? []).map((row) =>
        (row.content ?? []).map((cell) => (cell.content ?? []).map((n) => inline(n)).join(" ").trim()),
      );
      if (!rows.length) return "";
      const width = Math.max(...rows.map((r) => r.length));
      const line = (cells) => `| ${Array.from({ length: width }, (_, i) => cells[i] ?? "").join(" | ")} |`;
      return [line(rows[0]), `|${"---|".repeat(width)}`, ...rows.slice(1).map(line)].join("\n");
    }
    case "callout": {
      const kind = CALLOUT[node.attrs?.type] ?? "note";
      return `:::${kind}\n${(node.content ?? []).map((n) => block(n, true)).join("\n\n")}\n:::`;
    }
    case "blockquote":
      return (node.content ?? []).map((n) => `> ${inline(n).trim()}`).join("\n>\n");
    case "horizontalRule":
      return "---";
    case "rules":
      return (node.attrs?.data ?? [])
        .map((rule) => {
          const badge = rule.type === "do" ? "✅" : rule.type === "dont" ? "❌" : "•";
          return `${badge} ${rule.text ?? ""}`;
        })
        .join("\n\n");
    default:
      return "";
  }
};

/** Rendered prose for a run of nodes, skipping examples/embeds (handled apart). */
const prose = (nodes) =>
  (nodes ?? [])
    .filter((n) => !["livecode", "embed", "shortcut-tiles", "statusTable"].includes(n.type))
    .map((n) => (n.type === "tokensManagement" ? renderTokens(n) : n.type === "design-uploads" ? renderDesignUploads(n) : block(n)))
    .filter((s) => s && s.trim())
    .join("\n\n");

/** Ordered blocks of a page: intro prose plus heading sections with examples. */
function sections(page) {
  const doc = JSON.parse(page.content_node);
  const nodes = doc.tabs
    ? Object.values(doc.tabs)
        .sort((a, b) => a.order - b.order)
        .flatMap((tab) => tab.contentNode?.content ?? [])
    : doc.content ?? [];

  const intro = [];
  const groups = [];
  let current = null;

  for (const node of nodes) {
    if (node.type === "heading") {
      current = { title: inline(node).trim(), nodes: [] };
      groups.push(current);
      continue;
    }
    if (current) current.nodes.push(node);
    else intro.push(node);
  }
  return { intro, groups };
}

const introText = (page) => {
  const doc = page.introduction_node ? JSON.parse(page.introduction_node) : null;
  return (doc?.content ?? []).map((n) => inline(n).trim()).filter(Boolean).join("\n\n");
};

const COMPONENTS = [
  ["Alert", "alert", "cat-alert"],
  ["Avatar", "avatar", "cat-avatar"],
  ["Badge", "badge", "cat-badge"],
  ["Button", "button", "cat-button"],
  ["Button Group", "button-group", "cat-button-group"],
  ["Card", "card", "cat-card"],
  ["Checkbox", "checkbox", "cat-checkbox"],
  ["Datepicker (new)", "datepicker", "cat-datepicker"],
  ["Timepicker", "timepicker", "cat-time"],
  ["Dialog", "dialog", null],
  ["Divider", "divider", null],
  ["Dropdown", "dropdown", "cat-dropdown"],
  ["Menu", "menu", "cat-menu"],
  ["Form Group", "form-group", "cat-form-group"],
  ["Icon", "icon", "cat-icon"],
  ["Input", "input", "cat-input"],
  ["Label", "label", null],
  ["Navigation", "navigation", null],
  ["Notification", "notification", null],
  ["Pagination", "pagination", "cat-pagination"],
  ["Radio", "radio", "cat-radio"],
  ["Radio Group", "radio-group", "cat-radio-group"],
  ["Scrollable", "scrollable", "cat-scrollable"],
  ["Segmented Control", "segmented-control", "cat-segmented-control"],
  ["Select", "select", "cat-select"],
  ["Skeleton", "skeleton", "cat-skeleton"],
  ["Spinner", "spinner", "cat-spinner"],
  ["Tags", "tags", "cat-tag"],
  ["Tabs", "tabs", "cat-tabs"],
  ["Textarea", "textarea", "cat-textarea"],
  ["Toggle", "toggle", "cat-toggle"],
  ["Tooltip", "tooltip", "cat-tooltip"],
];

/** Examples collected per component slug by split-examples.mjs. */
const manifest = (slugName) => {
  const file = path.join(DOCS, "examples", slugName, "manifest.json");
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : [];
};

const EXAMPLE_SUFFIX = { add: 0 };

/**
 * Examples are assigned to sections in document order: the split previews of
 * each old livecode block land under the heading they sat beneath.
 */
function pageExamples(page, slugName) {
  const all = manifest(slugName);
  const bySection = new Map();
  for (const preview of all) {
    const key = (preview.section ?? "").trim();
    if (!bySection.has(key)) bySection.set(key, []);
    bySection.get(key).push(preview);
  }
  return { result: bySection, all };
}

function componentPage([oldName, slugName, tag]) {
  const page = byName.get(oldName);
  if (!page) throw new Error(`missing page ${oldName}`);
  const { intro, groups } = sections(page);
  const { result, all } = pageExamples(page, slugName);

  const accessibility = groups.find((g) => /accessibility/i.test(g.title));
  const usage = all[0];

  const out = [];
  out.push(`## Usage\n`);
  if (usage) out.push(`<Component path="${slugName}/${usage.file}" />\n`);
  else out.push(`_No standalone example yet._\n`);

  const introProse = prose(intro);
  if (introProse) out.push(`${introProse}\n`);

  const examples = groups.filter((g) => !/accessibility|overview/i.test(g.title));
  if (examples.length) {
    out.push(`## Examples\n`);
    for (const group of examples) {
      const previews = result.get(group.title) ?? [];
      const text = prose(group.nodes);
      out.push(`### ${group.title}\n`);
      if (text) out.push(`${text}\n`);
      for (const preview of previews) out.push(`<Component path="${slugName}/${preview.file}" />\n`);
    }
  }

  if (tag) out.push(`## API\n\n<include>/_api/${tag}.md</include>\n`);

  out.push(`## Accessibility\n`);
  const a11y = accessibility ? prose(accessibility.nodes).replace(/^### .*$/gm, "").trim() : "";
  out.push(
    `${a11y || `Catalyst targets [WCAG 2.1 AA](https://www.w3.org/TR/WCAG21/). The notes above cover what this component does or requires on top of that baseline.`}\n`,
  );

  return { frontmatter: { title: slugName === "datepicker" ? "Datepicker" : oldName, description: descriptionOf(page) }, body: out.join("\n") };
}

const descriptionOf = (page) => introText(page).replace(/\n+/g, " ").trim();

/** Dead links authored as literal markdown in the source ("[angular](path)"). */
const neutralise = (body) =>
  body.replace(/\[([^\]]+)\]\(([^)]*)\)/g, (match, label, target) =>
    /^(https?:|mailto:|\/|#)/.test(target) ? match : `${label} (${target.replace(/^\*+|\*+$/g, "")})`,
  );

function write(file, frontmatter, body) {
  const fm = Object.entries(frontmatter)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
    .join("\n");
  const target = path.join(CONTENT, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, `---\n${fm}\n---\n\n${neutralise(body)}`);
}

// ---------------------------------------------------------------- foundations

/** Concatenate several old pages into one page, keeping their headings. */
function merged(oldNames, title, description) {
  const parts = [];
  for (const name of oldNames) {
    const page = byName.get(name);
    if (!page) continue;
    const { intro, groups } = sections(page);
    const text = prose(intro);
    if (text) parts.push(text);
    for (const group of groups) {
      const body = prose(group.nodes);
      if (!body) continue;
      parts.push(`## ${group.title}\n\n${body}`);
    }
  }
  // Drop a leading "## Overview" heading, which repeats the page title.
  const body = parts.join("\n\n").replace(/^## Overview\n\n/, "");
  return { title, description, body, parts };
}

// ---------------------------------------------------------------- emit

fs.rmSync(path.join(CONTENT, "components"), { recursive: true, force: true });
fs.rmSync(path.join(CONTENT, "tokens"), { recursive: true, force: true });
fs.rmSync(path.join(CONTENT, "start"), { recursive: true, force: true });
fs.rmSync(path.join(CONTENT, "recipies"), { recursive: true, force: true });

for (const component of COMPONENTS) {
  const { frontmatter, body } = componentPage(component);
  write(`components/${component[1]}.mdx`, frontmatter, body);
}

// utilities + contributing keep their pages, moved
for (const name of ["Aspect ratio", "Border", "Color", "Display", "Elevation", "Layout", "Media", "Spacing", "Typography", "Visibility"]) {
  const page = byName.get(name);
  if (!page) continue;
  const { intro, groups } = sections(page);
  const body = [prose(intro), ...groups.map((g) => `## ${g.title}\n\n${prose(g.nodes)}`)].filter((s) => s && s.trim()).join("\n\n");
  write(`utilities/${slug(name)}.mdx`, { title: name, description: descriptionOf(page) }, `${body}\n`);
}
for (const [oldName, file] of [
  ["Project", "project"],
  ["Code style", "code-style"],
  ["Code Guidelines", "code-guidelines"],
  ["Workflows", "workflows"],
]) {
  const page = byName.get(oldName);
  if (!page) continue;
  const { intro, groups } = sections(page);
  const body = [prose(intro), ...groups.map((g) => `## ${g.title}\n\n${prose(g.nodes)}`)].filter((s) => s && s.trim()).join("\n\n");
  write(`contributing/${file}.mdx`, { title: oldName, description: descriptionOf(page) }, `${body}\n`);
}

const foundations = [
  [["Colors", "Color"], "Color", "The Catalyst palette, from raw base colors to the semantic tokens components consume."],
  [["Typography", "Font"], "Typography", "Type families, weights and the article styles that ship with Catalyst."],
  [["Time"], "Motion", "Transition, delay and duration tokens for consistent motion."],
  [["Size", "Opacity"], "Spacing & sizing", "Spacing, border, modal, screen and opacity tokens."],
  [["Theming", "What are tokens?", "Development"], "Theming", "How tokens become CSS custom properties, and how to override them at runtime."],
  [["Shadow DOM", "Before you start"], "Shadow DOM & styling", "How Catalyst's web components encapsulate styles, and the three ways to render into them."],
  [["Style Reset"], "Style reset", "The small reset Catalyst applies before your own styles."],
  [["Internationalization"], "Internationalization", "Translating built-in strings and formatting dates, times and numbers per locale."],
  [["Debugging"], "Debugging", "Inspecting shadow roots, shadow parts and the CSS custom properties a component resolves."],
  [["Icons"], "Icons", "The icon set, its three styles, and registering your own icons."],
];

for (const [names, title, description] of foundations) {
  const { body } = merged(names, title, description);
  write(`foundations/${slug(title)}.mdx`, { title, description }, `${body}\n`);
}

// changelog keeps its index, workflows moves to contributing
const changelog = byName.get("Changelog");
if (changelog) {
  const { intro, groups } = sections(changelog);
  const body = [prose(intro), ...groups.map((g) => `## ${g.title}\n\n${prose(g.nodes)}`)].filter((s) => s && s.trim()).join("\n\n");
  write("changelog/index.mdx", { title: "Changelog", description: "Release notes for the Catalyst packages." }, `${body}\n`);
}

// ---------------------------------------------------------------- nav meta

const meta = (title, pagesList, extra = {}) =>
  `import { defineMeta } from "blume";\n\nexport default defineMeta({\n  title: ${JSON.stringify(title)},\n${Object.entries(
    extra,
  )
    .map(([k, v]) => `  ${k}: ${JSON.stringify(v)},\n`)
    .join("")}  pages: ${JSON.stringify(pagesList, null, 2).replace(/\n/g, "\n  ")},\n});\n`;

fs.writeFileSync(path.join(CONTENT, "foundations/meta.ts"), meta("Foundations", ["color", "typography", "spacing-sizing", "motion", "theming", "shadow-dom-styling", "style-reset", "internationalization", "debugging", "icons"], { order: 3 }));
fs.writeFileSync(path.join(CONTENT, "components/meta.ts"), meta("Components", COMPONENTS.map((c) => c[1]), { order: 4 }));
fs.writeFileSync(path.join(CONTENT, "utilities/meta.ts"), meta("Utilities", ["aspect-ratio", "border", "color", "display", "elevation", "layout", "media", "spacing", "typography", "visibility"], { order: 5 }));
fs.writeFileSync(path.join(CONTENT, "contributing/meta.ts"), meta("Contributing", ["project", "code-style", "code-guidelines"], { order: 6 }));

console.log("restructured");
