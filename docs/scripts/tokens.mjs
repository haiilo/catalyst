/**
 * Generates the color token tables (`content/_tokens/*.md`) that the color page
 * pulls in with `<include>`. The source of truth is `tokens/src`, so the tables
 * always match the tokens: every row shows a swatch next to the resolved value,
 * and the theme tables add the WCAG contrast of each `fill` and `text` color
 * against the color it is meant to be used on.
 *
 * It also writes two previews to `examples/color-tokens/`, built from the same
 * values, so they show every theme state and the UI colors exactly as defined.
 *
 * Run by `pnpm run dev` and `pnpm run build` before Blume starts.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DOCS = path.resolve(HERE, "..");
const SOURCE = path.resolve(DOCS, "../tokens/src");
const OUT = path.join(DOCS, "content/_tokens");
const EXAMPLES = path.join(DOCS, "examples/color-tokens");

const merge = (target, source) => {
  for (const [key, value] of Object.entries(source)) {
    // Token keys come from the repo, but never let a key reach the prototype chain.
    if (key === "__proto__" || key === "constructor" || key === "prototype") continue;
    if (value && typeof value === "object" && target[key] && typeof target[key] === "object") merge(target[key], value);
    else target[key] = value;
  }
  return target;
};

const tree = {};
const load = (folder) => {
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    const file = path.join(folder, entry.name);
    if (entry.isDirectory()) load(file);
    else if (entry.name.endsWith(".json")) merge(tree, JSON.parse(fs.readFileSync(file, "utf8")));
  }
};
load(SOURCE);

const node = (tokenPath) => tokenPath.split(".").reduce((current, key) => current?.[key], tree);

/** Follows `{alias.references}` until a plain value is left. */
const resolve = (raw, trail = []) =>
  String(raw).replace(/\{([^}]+)\}/g, (_, ref) => {
    if (trail.includes(ref)) throw new Error(`Circular token reference: ${[...trail, ref].join(" -> ")}`);
    const leaf = node(ref);
    if (leaf?.$value === undefined) throw new Error(`Unresolved token reference: ${ref}`);
    const inner = typeof leaf.$value === "object" ? leaf.$value.value : leaf.$value;
    return resolve(inner, [...trail, ref]);
  });

const valueOf = (tokenPath) => {
  const leaf = node(tokenPath);
  const raw = typeof leaf.$value === "object" ? leaf.$value.value : leaf.$value;
  return resolve(raw).toLowerCase();
};

/** Direct leaf tokens of a group, in source order. */
const leavesOf = (group, prefix) =>
  Object.entries(group)
    .filter(([key, value]) => !key.startsWith("$") && value && typeof value === "object" && "$value" in value)
    .map(([key]) => `${prefix}.${key}`);

const toRgb = (hex) => {
  const digits = hex.replace("#", "");
  const full = digits.length <= 4 ? [...digits].map((d) => d + d).join("") : digits;
  const [r, g, b, a = "ff"] = full.match(/../g).map((pair) => parseInt(pair, 16));
  return { r, g, b, a: a / 255 };
};

const luminance = ({ r, g, b }) => {
  const [lr, lg, lb] = [r, g, b].map((channel) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
};

/** WCAG contrast ratio and the level it reaches for normal text. */
const contrast = (foreground, background) => {
  const [fg, bg] = [toRgb(foreground), toRgb(background)];
  if (fg.a < 1 || bg.a < 1) return "—";
  const [light, dark] = [luminance(fg), luminance(bg)].sort((a, b) => b - a);
  const ratio = (light + 0.05) / (dark + 0.05);
  const level = ratio >= 7 ? "AAA" : ratio >= 4.5 ? "AA" : ratio >= 3 ? "AA large" : "Fail";
  return `${ratio.toFixed(2)}:1 ${level}`;
};

const CHECKERBOARD = "repeating-conic-gradient(#d7dbe0 0% 25%, #ffffff 0% 50%) 50% / 8px 8px";

const swatch = (hex) => {
  const background = toRgb(hex).a < 1 ? `linear-gradient(${hex}, ${hex}), ${CHECKERBOARD}` : hex;
  return `<span className="docs-swatch" style={{ background: "${background}" }} />`;
};

const label = (key) =>
  key
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .replace(/^./, (c) => c.toUpperCase());

const table = (head, rows) => {
  const line = (cols) => `| ${cols.join(" | ")} |`;
  return [line(head), line(head.map(() => "---")), ...rows.map(line)].join("\n");
};

const row = (tokenPath, extra = []) => {
  const value = valueOf(tokenPath);
  return [`\`${tokenPath}\``, swatch(value), `\`${value}\``, ...extra];
};

const section = (title, body) => `#### ${title}\n\n${body}`;

// Base palette: every palette plus the loose white and black.
const base = tree.color.base;
const palettes = Object.keys(base).filter((key) => !("$value" in base[key]));
const baseSections = [
  ...palettes.map((key) =>
    section(
      label(key),
      table(
        ["Token", "Color", "Value"],
        Object.keys(base[key])
          .filter((shade) => !shade.startsWith("$"))
          .map((shade) => row(`color.base.${key}.${shade}`)),
      ),
    ),
  ),
  section("Black and white", table(["Token", "Color", "Value"], leavesOf(base, "color.base").map((p) => row(p)))),
];

// UI colors: background, border and font.
const uiSections = Object.keys(tree.color.ui).map((key) =>
  section(
    label(key),
    table(
      ["Token", "Color", "Value"],
      leavesOf(tree.color.ui[key], `color.ui.${key}`).map((p) => row(p)),
    ),
  ),
);

// Themes: fill is read on top of bg, text on top of the page surface.
const surface = valueOf("color.ui.background.surface");
const surfaceInverted = valueOf("color.ui.background.surfaceInverted");
const themeSections = Object.keys(tree.color.theme).map((key) => {
  const inverted = key.endsWith("Inverted");
  const rows = leavesOf(tree.color.theme[key], `color.theme.${key}`).map((tokenPath) => {
    const name = tokenPath.split(".").pop();
    const state = name.replace(/^(bg|fill|text)/, "");
    let ratio = "—";
    if (name.startsWith("fill")) ratio = contrast(valueOf(tokenPath), valueOf(`color.theme.${key}.bg${state}`));
    if (name.startsWith("text")) ratio = contrast(valueOf(tokenPath), inverted ? surfaceInverted : surface);
    return row(tokenPath, [ratio]);
  });
  return section(label(key), table(["Token", "Color", "Value", "Contrast"], rows));
});

const notes = {
  theme:
    "Contrast is the WCAG ratio of each `fill` against the `bg` of the same state, and of each `text` against the page surface " +
    "(the inverted surface for inverted themes).\n\n",
};

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, "color-base.md"), `${baseSections.join("\n\n")}\n`);
fs.writeFileSync(path.join(OUT, "color-ui.md"), `${uiSections.join("\n\n")}\n`);
fs.writeFileSync(path.join(OUT, "color-theme.md"), `${notes.theme}${themeSections.join("\n\n")}\n`);
// Previews. Inline hex values keep them independent of which custom properties the library publishes.
const chip = (style, title, detail) =>
  `  <span class="cat-text-s" style="display: inline-flex; flex-direction: column; align-items: center; justify-content: center; min-width: 5.5rem; padding: 0.5rem 0.75rem; border-radius: 0.5rem; ${style}"><strong>${title}</strong>${detail}</span>`;

const themeNames = Object.keys(tree.color.theme).filter((key) => !key.endsWith("Inverted"));
const states = [
  ["", "Default"],
  ["Hover", "Hover"],
  ["Active", "Active"],
];
const themeStates = themeNames
  .map((key) => {
    const filled = states.map(([suffix, name]) =>
      chip(
        `background: ${valueOf(`color.theme.${key}.bg${suffix}`)}; color: ${valueOf(`color.theme.${key}.fill${suffix}`)};`,
        label(key),
        name,
      ),
    );
    const text = states.map(([suffix, name]) =>
      chip(
        `background: ${surface}; color: ${valueOf(`color.theme.${key}.text${suffix}`)}; border: 1px solid ${valueOf("color.ui.border.default")};`,
        label(key),
        name,
      ),
    );
    return `<div class="cat-flex cat-flex-wrap cat-items-center cat-gap-s">\n${[...filled, ...text].join("\n")}\n</div>`;
  })
  .join("\n");

const ui = (name) => valueOf(`color.ui.${name}`);
const uiColors = `<div style="padding: 1.5rem; border-radius: 0.5rem; background: ${ui("background.canvas")}; color: ${ui("font.base")};">
  <p class="cat-text-s" style="margin: 0 0 0.5rem; color: ${ui("font.muted")};">background.canvas</p>
  <div style="padding: 1rem; border: 1px solid ${ui("border.default")}; border-radius: 0.5rem; background: ${ui("background.surface")};">
    <p class="cat-text-s" style="margin: 0 0 0.5rem; color: ${ui("font.muted")};">background.surface, border.default</p>
    <p style="margin: 0 0 0.25rem; color: ${ui("font.base")};">font.base on a surface</p>
    <p class="cat-text-s" style="margin: 0 0 0.75rem; color: ${ui("font.muted")};">font.muted for secondary text</p>
    <div style="margin-bottom: 0.75rem; padding: 0.5rem 0.75rem; border: 1px solid ${ui("border.dark")}; border-radius: 0.25rem; background: ${ui("background.input")};">
      <span class="cat-text-s">background.input, border.dark</span>
    </div>
    <div style="padding: 0.5rem 0.75rem; border-radius: 0.25rem; background: ${ui("background.muted")};">
      <span class="cat-text-s">background.muted</span>
    </div>
  </div>
  <div style="margin-top: 1rem; padding: 1rem; border-radius: 0.5rem; background: ${ui("background.surfaceInverted")}; color: ${ui("font.baseInverted")};">
    <span class="cat-text-s">background.surfaceInverted with font.baseInverted</span>
  </div>
</div>
`;
fs.mkdirSync(EXAMPLES, { recursive: true });
fs.writeFileSync(path.join(EXAMPLES, "theme-states.astro"), `${themeStates}\n`);
fs.writeFileSync(path.join(EXAMPLES, "ui-colors.astro"), uiColors);

console.log(`[docs] Color token tables generated from ${path.relative(process.cwd(), SOURCE)}`);
