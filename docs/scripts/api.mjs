/**
 * Generates the API snippets (`content/_api/<tag>.md`) that the component pages
 * pull in with `<include>`. The source of truth is the Stencil `docs-json` output
 * of `core`, so the docs always match the JSDoc in the component source.
 *
 * Run `pnpm run build:core` first; `pnpm run dev` and `pnpm run build` call this
 * script before Blume starts.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DOCS = path.resolve(HERE, "..");
const SOURCE = path.resolve(DOCS, "../core/.stencil/docs.json");
const OUT = path.join(DOCS, "content/_api");

if (!fs.existsSync(SOURCE)) {
  console.error(
    `[docs] ${path.relative(process.cwd(), SOURCE)} not found. Build the core package first: pnpm run build:core`,
  );
  process.exit(1);
}

const { components } = JSON.parse(fs.readFileSync(SOURCE, "utf8"));

/**
 * Snippets sit under the page's "API" heading (h2), so their sections start at
 * h3. A page that documents several components gives each one its own h3
 * ("### cat-date"); those snippets move one level further down so no level is skipped.
 */
const COMPONENT_PAGES = path.join(DOCS, "content/components");
const nested = new Set(
  fs
    .readdirSync(COMPONENT_PAGES)
    .filter((file) => /\.mdx?$/.test(file))
    .flatMap((file) =>
      [...fs.readFileSync(path.join(COMPONENT_PAGES, file), "utf8").matchAll(/^###\s+(cat-[\w-]+)\s*$/gm)].map(
        (match) => match[1],
      ),
    ),
);

/** Returns a function that renders a heading of the given level below the page's "API" heading. */
const headingFor = (tag) => {
  const offset = nested.has(tag) ? 1 : 0;
  return (level) => "#".repeat(Math.min(level + offset, 6));
};

/** Braces are JSX expressions in MDX, so the ones in prose are escaped. Code spans are left alone. */
const prose = (text) =>
  text
    .split(/(`+[^`]*`+)/g)
    .map((chunk, i) => (i % 2 === 1 ? chunk : chunk.replace(/\{/g, "&#123;").replace(/\}/g, "&#125;")))
    .join("");

/** A single line for table cells and list items. */
const oneLine = (text) => prose(text.replace(/\s*\n\s*/g, " ").trim());

/** Escape backslashes first, then pipes, so input cannot break out of a table cell. */
const escapePipes = (text) => text.replace(/\\/g, "\\\\").replace(/\|/g, "\\|");

const cell = (text) => escapePipes(oneLine(text));

/** Inline code that survives pipes in unions and sits in a table cell. */
const code = (text) => `\`${escapePipes(text)}\``;

const table = (head, rows) => {
  const widths = head.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i].length)));
  const line = (cols) => `| ${cols.map((c, i) => c.padEnd(widths[i])).join(" | ")} |`;
  return [line(head), line(widths.map((w) => "-".repeat(w))), ...rows.map(line)].join("\n");
};

const AUTO_MARKER = "<!-- Auto Generated Below -->";

/**
 * Some readmes carry hand-written sections above Stencil's generated block (for
 * example "Per-day variants" in cat-date). They are kept, with their headings
 * demoted below the page's own "API" heading and braces escaped outside of code.
 */
function handwritten(readme, h) {
  const [head] = readme.split(AUTO_MARKER);
  let fenced = false;
  return head
    .split("\n")
    .filter((line) => !/^\s*#\s+cat-/.test(line))
    .map((line) => {
      if (/^\s*(```|~~~)/.test(line)) {
        fenced = !fenced;
        return line;
      }
      if (fenced) return line;
      const heading = /^(#{1,6})\s+(.*)$/.exec(line.trimStart());
      if (heading) return `${h(heading[1].length + 1)} ${heading[2]}`;
      return prose(line);
    })
    .join("\n")
    .trim();
}

const deprecation = (text) => `**Deprecated:** ${oneLine(text)}`;

/** `TypeTable` takes plain JS data, so the property docs are serialised as JSON. */
function properties(props) {
  const rows = {};
  for (const prop of props) {
    // The table marks optional properties with a question mark, so `| undefined` is noise.
    const type = prop.type.replace(/\s*\|\s*undefined$/, "").replace(/^undefined\s*\|\s*/, "");
    const description = [
      prop.deprecation ? deprecation(prop.deprecation) : "",
      prop.docs.trim(),
      prop.attr && prop.attr !== prop.name ? `Attribute: \`${prop.attr}\`` : prop.attr ? "" : "Property only, no attribute.",
    ]
      .filter(Boolean)
      .join("\n\n");
    rows[prop.name] = {
      type,
      ...(description && { description }),
      ...(prop.default !== undefined && prop.default !== "undefined" && { default: prop.default }),
      ...(prop.required && { required: true }),
    };
  }
  return `<TypeTable\n  type={${JSON.stringify(rows, null, 2).replace(/\n/g, "\n  ")}}\n/>`;
}

function events(list) {
  const rows = list.map((e) => [code(e.event), cell(e.docs), code(`CustomEvent<${e.detail}>`)]);
  return table(["Event", "Description", "Type"], rows);
}

function methods(list, h) {
  return list
    .map((m) => {
      const out = [`${h(4)} \`${m.signature}\``, "", oneLine(m.docs)];
      if (m.parameters.length) {
        out.push(
          "",
          `${h(5)} Parameters`,
          "",
          table(
            ["Name", "Type", "Description"],
            m.parameters.map((p) => [code(p.name), code(p.type), cell(p.docs)]),
          ),
        );
      }
      out.push("", `${h(5)} Returns`, "", `Type: \`${m.returns.type}\``);
      if (m.returns.docs) out.push("", oneLine(m.returns.docs));
      return out.join("\n");
    })
    .join("\n\n");
}

const named = (head, list) =>
  table(
    [head, "Description"],
    list.map((s) => [s.name ? code(s.name) : "(default)", cell(s.docs)]),
  );

function snippet(component) {
  const sections = [];
  const h = headingFor(component.tag);
  const add = (title, body) => sections.push(`${h(3)} ${title}\n\n${body}`);

  const custom = handwritten(component.readme ?? "", h);
  if (custom) sections.push(custom);

  const overview = [
    component.deprecation ? deprecation(component.deprecation) : "",
    prose(component.docs.trim()),
  ].filter(Boolean);
  if (overview.length) add("Overview", overview.join("\n\n"));
  if (component.props.length) add("Properties", properties(component.props));
  if (component.events.length) add("Events", events(component.events));
  if (component.methods.length) add("Methods", methods(component.methods, h));
  if (component.slots.length) add("Slots", named("Slot", component.slots));
  if (component.parts.length) add("Shadow Parts", named("Part", component.parts));
  if (component.styles.length) add("CSS Custom Properties", named("Name", component.styles));
  if (component.customStates?.length) add("Custom States", named("State", component.customStates));
  return `${sections.join("\n\n")}\n`;
}

fs.mkdirSync(OUT, { recursive: true });
let count = 0;
for (const component of components) {
  fs.writeFileSync(path.join(OUT, `${component.tag}.md`), snippet(component));
  count++;
}
console.log(`[docs] API snippets generated for ${count} component(s) from the Stencil docs-json output`);
