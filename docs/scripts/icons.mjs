/**
 * Generates the icon name list (`content/_icons/names.md`) that the Icons page
 * (`content/foundations/icons.mdx`) pulls in with `<include>`. The source of
 * truth is `@haiilo/catalyst-icons`, so the list always matches the installed
 * icon set. The icon browser (`/icons`)
 * is a custom page without a Markdown version, so this list is how agents and
 * `llms.txt` get the names.
 *
 * Run by `pnpm run dev` and `pnpm run build` before Blume starts.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ci } from "@haiilo/catalyst-icons/dist/js/icons.object.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, "..", "content/_icons");

const collator = new Intl.Collator("en", { numeric: true });
const names = Object.keys(ci).sort(collator.compare);

/** Every icon lands in the first group whose test matches. */
const groups = [
  { title: "Outlined (24 px)", test: (name) => /^[^0-9].*-outlined$/.test(name) },
  { title: "Filled (24 px)", test: (name) => /^[^0-9].*-filled$/.test(name) },
  { title: "Small (16 px)", test: (name) => name.startsWith("16-") },
  { title: "Reactions (32 px)", test: (name) => name.startsWith("32-") },
  { title: "Flags", test: (name) => name.startsWith("flag-") },
  { title: "Other (brands, file types and icons without a style variant)", test: () => true },
];

const buckets = groups.map(() => []);
for (const name of names) buckets[groups.findIndex((group) => group.test(name))].push(name);

const sections = groups.map(
  (group, i) => `### ${group.title}\n\n${buckets[i].length} icons.\n\n${buckets[i].map((name) => `\`${name}\``).join(", ")}`,
);

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, "names.md"), `${sections.join("\n\n")}\n`);
