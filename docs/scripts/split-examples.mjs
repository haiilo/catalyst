#!/usr/bin/env node
/**
 * One-time transform: splits the Zeroheight live examples into one preview per
 * state/attribute (shadcn-style) and writes them to examples/<component>/.
 *
 *   node scripts/split-examples.mjs            # all components
 *   node scripts/split-examples.mjs button     # a single component (dry inspect)
 *
 * Writes examples/<component>/<nn>-<label>.astro plus a manifest.json that the
 * page author uses as a checklist.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DOCS = path.resolve(HERE, "..");
const FRAME_CSS = path.join(DOCS, "styles", "example-frame.css");
const pages = JSON.parse(fs.readFileSync(path.join(HERE, "zeroheight/pages.json"), "utf8")).pages;

const VOID_TAGS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);

const slug = (s) =>
  s
    .normalize("NFKD")
    .replace(/[^\x00-\x7F]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();

/** Top-level element ranges of an HTML fragment. */
function topLevelNodes(html) {
  const nodes = [];
  const tag = /<(\/?)([a-z][\w-]*)([^>]*?)(\/?)>/gi;
  let depth = 0;
  let start = null;
  let name = "";
  for (const m of html.matchAll(tag)) {
    const [raw, closing, tagName, attrs, selfClose] = m;
    const lower = tagName.toLowerCase();
    if (VOID_TAGS.has(lower) || selfClose) {
      if (depth === 0) nodes.push({ html: raw, tag: lower, attrs });
      continue;
    }
    if (!closing) {
      if (depth === 0) {
        start = m.index;
        name = lower;
      }
      depth++;
      continue;
    }
    depth--;
    if (depth === 0 && start !== null) {
      nodes.push({ html: html.slice(start, m.index + raw.length), tag: name, attrs: "" });
      start = null;
    }
  }
  return nodes;
}


/**
 * A few snippets have typos such as `<cat-time …></cat-date>`; Astro refuses to
 * compile a mismatched close, so rewrite the stray tag to the open element.
 */
function balanceTags(html) {
  const stack = [];
  return html.replace(/<(\/?)([a-z][\w-]*)([^>]*?)(\/?)>/gi, (match, closing, rawName, _attrs, selfClose) => {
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
      const open = stack.pop();
      return open ? `</${open}>` : "";
    }
    let repaired = "";
    while (stack.length && stack[stack.length - 1] !== name) repaired += `</${stack.pop()}>`;
    stack.pop();
    return `${repaired}</${name}>`;
  });
}

const attrValue = (html, name) => {
  const m = new RegExp(`\\b${name}=["']([^"']*)["']`, "i").exec(html);
  return m?.[1];
};

const textOf = (html) =>
  html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const humanize = (value) =>
  value
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/\bIcon Only\b/i, "Icon only")
    .trim();

const DESCRIPTIVE_ATTRS = ["variant", "color", "size", "shape", "icon-only", "icon-right", "state", "type", "position", "placement", "appearance", "round"];

const SIZE_WORDS = { xs: "Extra small", s: "Small", m: "Medium", l: "Large", xl: "Extra large" };

const humanizeValue = (attr, value) => {
  if (attr === "size" && SIZE_WORDS[value.toLowerCase()]) return SIZE_WORDS[value.toLowerCase()];
  if (attr === "icon-only") {
    if (/^(true|)$/i.test(value)) return "Icon only";
    if (SIZE_WORDS[value.toLowerCase()]) return `Icon only, ${SIZE_WORDS[value.toLowerCase()].toLowerCase()}`;
    return `Icon only (${value})`;
  }
  if (attr === "icon-right" && /^true$/i.test(value)) return "Icon right";
  return humanize(value);
};

/** The value a group shares for one attribute, or null when it varies. */
const uniformValue = (group, attr) => {
  const values = group.children.map((child) => attrValue(child.html ?? "", attr)).filter(Boolean);
  if (!values.length || values.length !== group.children.length) return null;
  const unique = [...new Set(values)];
  return unique.length === 1 ? unique[0] : null;
};

/**
 * Label a set of groups by the attribute that actually differs between them
 * (a variants grid shares `variant` inside a row but varies `color` between
 * rows). Falls back to a group's own uniform attribute, then to its text.
 */
function labelGroups(groups) {
  if (groups.length > 1) {
    for (const attr of DESCRIPTIVE_ATTRS) {
      const values = groups.map((group) => uniformValue(group, attr));
      if (values.some((v) => v === null)) continue;
      if (new Set(values).size < 2) continue;
      groups.forEach((group, i) => (group.label = humanizeValue(attr, values[i])));
      return;
    }
  }
  for (const group of groups) {
    let labelled = false;
    for (const attr of DESCRIPTIVE_ATTRS) {
      const value = uniformValue(group, attr);
      if (!value) continue;
      group.label = humanizeValue(attr, value);
      labelled = true;
      break;
    }
    if (labelled) continue;
    const text = textOf(group.html);
    group.label = text && text.length <= 32 ? humanize(text) : "";
  }
}

/** Split one source block into `{ label, html }` previews. */
function splitIntoPreviews(html, fallback = "") {
  const nodes = topLevelNodes(html);
  const containers = nodes.filter((n) => n.tag === "div");
  const usable = containers.length === nodes.length && containers.length > 1;

  let groups;
  if (usable) {
    groups = containers.map((container) => ({
      html: container.html,
      children: topLevelNodes(container.html),
    }));
  } else if (nodes.length > 1 && new Set(nodes.map((n) => n.tag)).size === 1) {
    groups = nodes.map((node) => ({ html: node.html, children: [node] }));
  } else {
    groups = [{ html, children: nodes }];
  }
  labelGroups(groups);
  if (fallback) {
    for (const group of groups) {
      // Name the example after its section when the markup itself is anonymous.
      group.label = group.label ? `${fallback} ${group.label.toLowerCase()}` : fallback;
    }
  }
  return groups.map(({ label, html: groupHtml }) => ({ label, html: groupHtml }));
}

const stripFrameCss = (css) =>
  css
    .replace(/([^{}]+)\{([^{}]*)\}/g, (rule, selectors) => {
      const targets = selectors.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
      return targets.length && targets.every((s) => s === "html" || s === "body" || s === "*") ? "" : rule;
    })
    .replace(/\n{3,}/g, "\n\n")
    .trim();

const frameLayout = (css) => {
  const layout = { display: "flex", "flex-wrap": "wrap", "align-items": "center", "justify-content": "center", gap: "1rem" };
  const collect = [];
  css.replace(/([^{}]+)\{([^{}]*)\}/g, (rule, selectors, body) => {
    const targets = selectors.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (targets.length && targets.every((s) => s === "html" || s === "body")) collect.push(body);
    return rule;
  });
  for (const decl of collect.join(";").split(";")) {
    const [prop, ...rest] = decl.split(":");
    const name = prop?.trim().toLowerCase();
    const value = rest.join(":").trim();
    // Backgrounds are dropped: the source pages used a white wrapper, which would
    // paint a light box inside the dark preview background.
    if (!name || !value || /^(min-height|height|margin|padding|background|background-color)$/.test(name)) continue;
    layout[name] = value;
  }
  return layout;
};

/**
 * Frame CSS for every example lives in one stylesheet, not in the example files,
 * so the code tab shows only the component markup. Each rule is keyed by the
 * example's frame path (`html[data-example="<comp>/<nn>-<slug>"]`, set by
 * integrations/catalyst-previews.mjs), so a `:root` or `div {}` rule from one
 * example cannot leak into the previews of others.
 */
// Catalyst has no dark theme, so its surfaces keep their light colours. In the
// dark docs theme, paint the preview surface with Blume's dark muted tone, use
// light text on it, and keep text dark on the light Catalyst surfaces (cards,
// date pickers, select options). The select label is the one light part.
const frameRules = [
  `html[data-theme="dark"] body {\n  background: var(--blume-muted);\n  color: var(--blume-foreground);\n}`,
  `html[data-theme="dark"] cat-card,\nhtml[data-theme="dark"] cat-date-inline {\n  color: #1f2328;\n}`,
  `html[data-theme="dark"] cat-date-inline {\n  background: #fff;\n  border-radius: 0.5rem;\n  padding: 0.75rem;\n}`,
  `html[data-theme="dark"] cat-select {\n  color: #1f2328;\n}`,
  `html[data-theme="dark"] cat-select::part(label) {\n  color: var(--blume-foreground);\n}`,
  // Field surfaces are white in both themes, so their typed text must stay dark.
  `html[data-theme="dark"] cat-input::part(input),\nhtml[data-theme="dark"] cat-tag::part(input),\nhtml[data-theme="dark"] cat-textarea::part(textarea) {\n  color: #1f2328;\n}`,
  // Secondary text and link buttons take their dark text from the component, which is invisible on the dark frame.
  `html[data-theme="dark"] cat-button[color="secondary"][variant="text"]::part(content),\nhtml[data-theme="dark"] cat-button[color="secondary"][variant="link"]::part(content) {\n  color: var(--blume-foreground);\n}`,
  // Utility demos draw white boxes (and shadows, which need a light stage), so their text stays dark.
  `html[data-example^="layout/"] [data-blume-example] span,\nhtml[data-example^="spacing/"] [data-blume-example] span,\nhtml[data-example^="elevation/"] [data-blume-example] div {\n  color: #1f2328;\n}`,
  `html[data-example^="elevation/"] [data-blume-example] {\n  background: #f2f4f7;\n  padding: 2rem 3rem;\n  border-radius: 0.5rem;\n}`,
  // Theme text colors (secondary is dark grey) are made for light surfaces, so show them on one.
  `html[data-example^="color/"] [data-blume-example] {\n  background: #fff;\n  color: #1f2328;\n  padding: 1.5rem 2rem;\n  border-radius: 0.5rem;\n}`,
  // Skeletons have no intrinsic width: give every skeleton frame (also merged ones) a width to fill.
  `html[data-example^="skeleton/"] [data-blume-example] {\n  min-width: 100%;\n}`,
  `html[data-example^="skeleton/"] [data-blume-example] cat-skeleton {\n  width: 80%;\n}`,
  // The aspect-ratio source styled its boxes elsewhere; give them a visible fill.
  `html[data-example^="aspect-ratio/"] [data-blume-example] .cat-ratio > div {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  background: #005961;\n  color: #fff;\n  border-radius: 0.25rem;\n}`,
  // Source pages size every skeleton to 80%; square and circle keep their own size and sit centred.
  `html[data-example] [data-blume-example] cat-skeleton[variant="square"],\nhtml[data-example] [data-blume-example] cat-skeleton[variant="circle"] {\n  width: auto;\n}`,
];
const WRAPPER = "[data-blume-example]";

const scopeSelector = (selector, scope) => {
  const s = selector.trim();
  if (s === ".preview") return WRAPPER;
  if (s.startsWith(":root")) return `${scope}${s.slice(":root".length)}`;
  return `${scope} ${WRAPPER} ${s}`;
};

/** Re-key an example's own CSS under its frame path; the wrapper's background is dropped. */
const scopeCss = (css, scope) => {
  const rules = [];
  css.replace(/([^{}]+)\{([^{}]*)\}/g, (rule, selectors, body) => {
    const declarations = body
      .split(";")
      .map((d) => d.trim())
      .filter(Boolean);
    const isWrapper = selectors.trim() === ".preview";
    const kept = declarations.filter((d) => !(isWrapper && /^background(-color)?\s*:/i.test(d)));
    const scoped = selectors
      .split(",")
      .map((sel) => scopeSelector(sel, scope))
      .join(", ");
    if (kept.length) rules.push(`${scoped} {\n  ${kept.join(";\n  ")};\n}`);
    return rule;
  });
  return rules;
};

/** Zeroheight pages reference a `index.js` that is not part of the docs and leave the tag unclosed. */
const dropZeroheightScripts = (html) => {
  const pattern = /<script\b[^>]*\bsrc="index\.js"[^>]*>(\s*<\/script>)?/gi;
  let out = html;
  let previous;
  do {
    previous = out;
    out = out.replace(pattern, "");
  } while (out !== previous);
  return out;
};

/** Rules of each written example, keyed by "<dir>/<file>", without its wrapper layout. */
const exampleRules = new Map();

/**
 * Zeroheight demos use page-local `.row` / `.box` helpers. Those pages go away,
 * so the markup uses Catalyst utility classes and their CSS rules are dropped.
 */
const HELPER_CLASSES = {
  row: "cat-flex cat-flex-wrap cat-items-center cat-gap-s",
  box: "cat-flex cat-flex-col cat-gap-m cat-border cat-p-m",
};
const useUtilityClasses = (html) =>
  html.replace(/class="(row|box)"/g, (_, name) => `class="${HELPER_CLASSES[name]}"`);
const dropHelperRules = (css) =>
  css.replace(/([^{}]+)\{[^{}]*\}/g, (rule, selectors) =>
    selectors.split(",").some((sel) => /^\s*\.(row|box)\b/.test(sel)) ? "" : rule);

// A segmented control starts on its first enabled segment, the normal use case. The source
// pages leave it unselected, so the docs preview would show no state.
const preselectSegments = (html) => html.replace(/<cat-segmented-control\b([^>]*)>([\s\S]*?)<\/cat-segmented-control>/g, (block, attrs, inner) => {
  if (/\bvalue=/.test(attrs)) return block;
  const first = [...inner.matchAll(/<cat-segment\b([^>]*)>/g)].find((m) => !/\bdisabled\b/.test(m[1]));
  const value = first && /\bvalue="([^"]*)"/.exec(first[1]);
  if (!value) return block;
  return `<cat-segmented-control value="${value[1]}"${attrs}>${inner}</cat-segmented-control>`;
});

// Tabs start on their first tab, the normal use case. Each tab bar gets its own id prefix so
// several bars in one preview do not share ids.
const preselectTabs = (html) => {
  let bar = 0;
  return html.replace(/<cat-tabs\b([^>]*)>([\s\S]*?)<\/cat-tabs>/g, (block, attrs, inner) => {
    bar += 1;
    if (/\bactive-tab=/.test(attrs)) return block;
    const first = [...inner.matchAll(/<cat-tab\b([^>]*)>/g)].find((m) => !/\bdeactivated\b/.test(m[1]));
    if (!first) return block;
    const existing = /\bid="([^"]*)"/.exec(first[1]);
    const id = existing ? existing[1] : `cat-preview-tab-${bar}`;
    const open = existing ? first[0] : `<cat-tab id="${id}"${first[1]}>`;
    const nextInner = inner.replace(first[0], open);
    return `<cat-tabs active-tab="${id}"${attrs}>${nextInner}</cat-tabs>`;
  });
};

// Popups (date, select, dropdown) need room below the example and sit at the top of the stage.
// The top edge is the main axis for column layouts (justify-content), and the cross axis otherwise.
const popupStageRule = (selector, html, column, centered) => {
  const tall = /<cat-(date|datepicker|time|timepicker)[\s>]/.test(html);
  const short = /<cat-(select|dropdown)[\s>]/.test(html);
  if (!tall && !short) return null;
  const topAlign = column
    ? (centered ? "  justify-content: flex-start;\n" : "")
    : "  align-items: flex-start;\n";
  return `${selector} {\n${topAlign}  padding: 1rem 0;\n  min-height: ${tall ? "34rem" : "24rem"};\n}`;
};

const writeExample = (dir, key, index, label, rawHtml, rawCss) => {
  const html = (() => {
    const base = useUtilityClasses(rawHtml);
    if (key === "segmented-control") return preselectSegments(base);
    if (key === "tabs") return preselectTabs(base);
    return base;
  })();
  const css = rawCss == null ? rawCss : dropHelperRules(rawCss);
  const name = `${String(index).padStart(2, "0")}-${slug(label) || "example"}`;
  const scope = `html[data-example="${key}/${name}"]`;
  // Segmented control previews sit on a white card in both themes, the stage included.
  if (key === "segmented-control") {
    frameRules.push(`${scope} body,\n${scope} ${WRAPPER} {\n  background: #ffffff;\n  padding: 1.5rem;\n  border-radius: 0.5rem;\n}`);
  }
  const layout = frameLayout(css ?? "");
  const layoutDecls = Object.entries(layout).map(([p, v]) => `  ${p}: ${v};`).join("\n");
  frameRules.push(`${scope} ${WRAPPER} {\n${layoutDecls}\n}`);
  const own = scopeCss(stripFrameCss(css ?? ""), scope);
  // An aspect-ratio box has no intrinsic width, so it needs a size of its own inside the frame.
  const ratio = /class="cat-ratio/.test(html) ? [`${scope} ${WRAPPER} .cat-ratio {\n  width: 16rem;\n  max-width: 100%;\n}`] : [];
  // The bordered demo box keeps a readable width inside the frame.
  const box = /class="[^"]*cat-border cat-p-m/.test(html) ? [`${scope} ${WRAPPER} > .cat-border {\n  max-width: 20rem;\n}`] : [];
  frameRules.push(...own, ...ratio, ...box);
  exampleRules.set(`${key}/${name}`, { scope, rules: [...own, ...ratio, ...box] });
  // Popups (calendar, listbox, menu) extend past the wrapper, and the frame clips them.
  // Align the example to the top and reserve room below it.
  // The top edge is the main axis for column layouts (justify-content), and the cross axis otherwise.
  const popupRule = popupStageRule(`${scope} ${WRAPPER}`, html, layout["flex-direction"] === "column", layout["justify-content"] === "center");
  if (popupRule) frameRules.push(popupRule);
  fs.writeFileSync(path.join(dir, `${name}.astro`), `${balanceTags(dropZeroheightScripts(html)).trim()}\n`);
  return name;
};

/**
 * Combines the examples named in merges.json into one preview each (or adds a
 * hand-written one when a group has no sources). The sources'
 * markup is joined into one wrapper, their own frame rules are re-keyed to the
 * merged example, and the sources' files are removed.
 */
const MERGES = JSON.parse(fs.readFileSync(path.join(DOCS, "scripts", "zeroheight", "merges.json"), "utf8"));
const mergeExamples = (dir, folder, entries) => {
  for (const group of MERGES[dir] ?? []) {
    const indices = group.sources.map((src) => entries.findIndex((e) => e.file === src));
    if (indices.some((i) => i < 0)) throw new Error(`merges.json: unknown example in ${dir}/${group.file}: ${group.sources.filter((_, k) => indices[k] < 0).join(", ")} (have: ${entries.map((e) => e.file).join(", ")})`);
    const key = `${dir}/${group.file}`;
    const markup = group.sources.map((src) => fs.readFileSync(path.join(folder, `${src}.astro`), "utf8").trim());
    // Rules of the sources, re-keyed to the merged example.
    const sourceKeys = group.sources.map((src) => `html[data-example="${dir}/${src}"]`);
    for (let i = frameRules.length - 1; i >= 0; i--) {
      if (sourceKeys.some((k) => frameRules[i].includes(k))) frameRules.splice(i, 1);
    }
    const seen = new Set();
    const rekeyed = [];
    for (const src of group.sources) {
      const { scope, rules } = exampleRules.get(`${dir}/${src}`);
      for (const rule of rules) {
        const next = rule.replaceAll(scope, `html[data-example="${key}"]`);
        if (!seen.has(next)) { seen.add(next); rekeyed.push(next); }
      }
    }
    // Rows of buttons or boxes stack; single components sit side by side and wrap.
    // `layout: "column"` in the spec stacks full-width blocks (text, grids) instead.
    const full = group.layout === "column";
    const stacked = full || markup.some((m) => /class="cat-flex /.test(m));
    const layout = [
      "display: flex",
      "flex-wrap: wrap",
      `align-items: ${full ? "stretch" : "center"}`,
      "justify-content: center",
      `flex-direction: ${stacked ? "column" : "row"}`,
      "gap: 1rem",
    ];
    frameRules.push(`html[data-example="${key}"] ${WRAPPER} {\n${layout.map((l) => `  ${l};`).join("\n")}\n}`, ...rekeyed);
    // Merged groups replace their sources' rules, popup room included, so set it again for the group.
    const popupMerged = popupStageRule(`html[data-example="${key}"] ${WRAPPER}`, group.markup ?? markup.join("\n"), stacked, true);
    if (popupMerged) frameRules.push(popupMerged);
    // `stage: "white"` paints the whole frame (stage and preview) white, for previews that are a white card.
    if (group.stage === "white") {
      frameRules.push(`html[data-example="${key}"] body,\nhtml[data-example="${key}"] ${WRAPPER} {\n  background: #ffffff;\n  padding: 1.5rem;\n  border-radius: 0.5rem;\n}`);
    }
    for (const src of group.sources) fs.rmSync(path.join(folder, `${src}.astro`));
    const merged = group.markup ?? markup.join("\n");
    fs.writeFileSync(path.join(folder, `${group.file}.astro`), `${(dir === "tabs" ? preselectTabs(merged) : merged).trim()}\n`);
    // A group without sources is a hand-written example: it is added after the generated ones.
    const first = indices.length ? Math.min(...indices) : entries.length;
    const kept = entries.filter((e) => !group.sources.includes(e.file));
    kept.splice(first, 0, { file: group.file, label: group.label, section: group.section });
    entries.splice(0, entries.length, ...kept);
  }
  return entries;
};

const only = process.argv[2];
const manifest = {};

for (const page of pages) {
  if (!page.content_node) continue;
  const name = page.name;
  const dir = slug(name);
  if (only && dir !== only) continue;
  if (!["Alert", "Avatar", "Badge", "Button", "Button Group", "Card", "Checkbox", "Datepicker (new)", "Datepicker (old)", "Dialog", "Divider", "Dropdown", "Form Group", "Icon", "Input", "Label", "Menu", "Navigation", "Notification", "Pagination", "Radio", "Radio Group", "Scrollable", "Segmented Control", "Select", "Skeleton", "Spinner", "Tags", "Tabs", "Textarea", "Timepicker", "Toggle", "Tooltip", "Color", "Size", "Font", "Time", "Opacity", "Aspect ratio", "Border", "Display", "Elevation", "Layout", "Media", "Spacing", "Typography", "Visibility", "Recipies", "Style Reset", "Typography ", "Icons"].includes(name)) continue;

  const doc = JSON.parse(page.content_node);
  const blocks = [];
  const collect = (nodes) => {
    let heading = "";
    for (const node of nodes ?? []) {
      if (!node) continue;
      if (node.type === "heading") {
        heading = (node.content ?? []).map((t) => t.text ?? "").join("").trim();
        continue;
      }
      if (node.type === "livecode") blocks.push({ node, heading });
      for (const child of node.content ?? []) collect([child]);
    }
  };
  if (doc.tabs) for (const tab of Object.values(doc.tabs).sort((a, b) => a.order - b.order)) collect(tab.contentNode?.content ?? []);
  else collect(doc.content ?? []);

  const previews = [];
  for (const block of blocks) {
    const files = block.node.content ?? [];
    const html = files.find((f) => f.attrs?.name === "/index.html");
    const css = files.find((f) => f.attrs?.name === "/styles.css");
    const read = (f) => (f?.content ?? []).map((t) => t.text ?? "").join("");
    const source = read(html).trim();
    if (!source) continue;
    for (const preview of splitIntoPreviews(source, block.heading)) {
      previews.push({ ...preview, css: read(css), section: block.heading });
    }
  }
  if (!previews.length) continue;

  const out = path.join(DOCS, "examples", dir);
  // A folder shared by two source pages (both "Typography" pages) is rewritten: drop the CSS of the
  // examples it held before, or their rules outlive the files.
  for (let i = frameRules.length - 1; i >= 0; i--) if (frameRules[i].includes(`html[data-example="${dir}/`)) frameRules.splice(i, 1);
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  manifest[dir] = previews.map((p, i) => ({
    file: writeExample(out, dir, i + 1, p.label, p.html, p.css),
    label: p.label,
    section: p.section,
  }));
  fs.writeFileSync(path.join(out, "manifest.json"), `${JSON.stringify(manifest[dir], null, 2)}\n`);
}

// Merge after all pages are written: two Zeroheight pages can share a folder (e.g. both
// "Typography" pages), and the last one wins.
for (const dir of Object.keys(manifest)) {
  if (!MERGES[dir]) continue;
  const folder = path.join(DOCS, "examples", dir);
  mergeExamples(dir, folder, manifest[dir]);
  fs.writeFileSync(path.join(folder, "manifest.json"), `${JSON.stringify(manifest[dir], null, 2)}\n`);
}

// Only publish the previews a page shows. The Zeroheight export holds many that no page uses
// (legacy datepicker, empty-state variants, ...); Blume would still build and index each one.
// Hand-written example folders are left alone: they have no source to regenerate them from.
const referencedExamples = () => {
  const referenced = new Set();
  const walk = (folder) => {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      const file = path.join(folder, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (/\.mdx?$/.test(entry.name)) {
        for (const match of fs.readFileSync(file, "utf8").matchAll(/\bpath="([^"]+)"/g)) referenced.add(match[1]);
      }
    }
  };
  walk(path.join(DOCS, "content"));
  return referenced;
};
if (!only) {
  const referenced = referencedExamples();
  for (const dir of Object.keys(manifest)) {
    const folder = path.join(DOCS, "examples", dir);
    const [kept, dropped] = [manifest[dir].filter((e) => referenced.has(`${dir}/${e.file}`)), manifest[dir].filter((e) => !referenced.has(`${dir}/${e.file}`))];
    for (const entry of dropped) {
      fs.rmSync(path.join(folder, `${entry.file}.astro`), { force: true });
      const key = `html[data-example="${dir}/${entry.file}"]`;
      for (let i = frameRules.length - 1; i >= 0; i--) if (frameRules[i].includes(key)) frameRules.splice(i, 1);
    }
    if (kept.length) {
      manifest[dir] = kept;
      fs.writeFileSync(path.join(folder, "manifest.json"), `${JSON.stringify(kept, null, 2)}\n`);
    } else {
      fs.rmSync(folder, { recursive: true, force: true });
      delete manifest[dir];
    }
  }
}

// Hand-written examples (colors, theming) are not in the Zeroheight pages above.
// Move their inline <style> into the frame stylesheet the same way.
if (!only) {
  const examplesRoot = path.join(DOCS, "examples");
  for (const dir of fs.readdirSync(examplesRoot).sort()) {
    if (manifest[dir]) continue;
    const folder = path.join(examplesRoot, dir);
    if (!fs.statSync(folder).isDirectory()) continue;
    for (const file of fs.readdirSync(folder).filter((f) => f.endsWith(".astro")).sort()) {
      const source = fs.readFileSync(path.join(folder, file), "utf8");
      const match = /^([\s\S]*?)<style>([\s\S]*?)<\/style>\s*$/.exec(source);
      if (!match) continue;
      const markup = match[1].trim().replace(/^<div class="preview">([\s\S]*)<\/div>$/, "$1").trim();
      const css = match[2].trim();
      const scope = `html[data-example="${dir}/${file.replace(/\.astro$/, "")}"]`;
      frameRules.push(`${scope} ${WRAPPER} {\n${Object.entries(frameLayout(css)).map(([p, v]) => `  ${p}: ${v};`).join("\n")}\n}`);
      frameRules.push(...scopeCss(stripFrameCss(css), scope));
      fs.writeFileSync(path.join(folder, file), `${balanceTags(markup)}\n`);
    }
  }
}

if (only) {
  console.log(`single component: frame CSS not rewritten (run without an argument to regenerate ${FRAME_CSS})`);
} else {
  fs.mkdirSync(path.dirname(FRAME_CSS), { recursive: true });
  fs.writeFileSync(FRAME_CSS, `/* Generated by scripts/split-examples.mjs. Do not edit. */\n\n${frameRules.join("\n\n")}\n`);
}
console.log(`wrote ${Object.keys(manifest).length} component(s), ${Object.values(manifest).flat().length} previews`);
if (only) for (const entry of manifest[only] ?? []) console.log(`  ${entry.file}  "${entry.label}"`);
