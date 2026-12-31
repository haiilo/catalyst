#!/usr/bin/env node
/**
 * Copies the locally built Catalyst bundle into public/catalyst so the preview
 * frames render the workspace build instead of a published version.
 * Runs before `blume dev` and `blume build`.
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DOCS = path.resolve(HERE, "..");
const REPO = path.resolve(DOCS, "..");
const OUT = path.join(DOCS, "public/catalyst");

const dist = path.join(REPO, "core/dist/catalyst");
if (!fs.existsSync(path.join(dist, "catalyst.esm.js"))) {
  console.error(
    "[docs] Catalyst is not built yet. Run `pnpm run build:tokens && pnpm run build:core` from the repository root first.",
  );
  process.exit(1);
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

// Everything the preview frames need: the ESM entry, its chunks, the global
// stylesheet and its fonts. Sourcemaps, typings and SCSS stay in core/dist.
fs.cpSync(dist, OUT, {
  recursive: true,
  filter: (src) => {
    const rel = path.relative(dist, src);
    if (!rel) return true;
    // The stylesheet lists woff2 first; the .ttf/.woff twins are fallbacks for
    // browsers that no longer exist in practice.
    if (rel.startsWith("assets/fonts/")) return rel.endsWith(".woff2");
    if (rel.startsWith("assets")) return true;
    if (rel.startsWith("scss")) return false;
    if (rel.endsWith(".map") || rel.endsWith(".d.ts")) return false;
    return rel.endsWith(".js") || rel.endsWith(".css");
  },
});

// Optional mode stylesheets (experimental), so the previews follow the site's
// light and dark mode. Contrast follows the system setting.
const tokensCss = path.join(REPO, "tokens/dist/css");
fs.mkdirSync(path.join(OUT, "tokens"));
for (const file of ["color-dark.css", "color-high-contrast.css"]) {
  fs.copyFileSync(path.join(tokensCss, file), path.join(OUT, "tokens", file));
}

const require = createRequire(path.join(REPO, "core/package.json"));
const iconsPackage = require.resolve("@haiilo/catalyst-icons/package.json");
const iconsDir = path.join(path.dirname(iconsPackage), "dist/js");
for (const file of fs.readdirSync(iconsDir)) {
  if (!file.endsWith(".js")) continue;
  fs.copyFileSync(path.join(iconsDir, file), path.join(OUT, file));
}

// Hand-written preview helpers that live next to this script and ship with the
// bundle, e.g. the local data connectors for the cat-select previews.
fs.copyFileSync(
  path.join(HERE, "preview/select-preview.js"),
  path.join(OUT, "select-preview.js"),
);

// Stands in for core/src/index.cdn.js, but resolves the local bundle.
fs.writeFileSync(
  path.join(OUT, "preview.js"),
  `import "/catalyst/catalyst.esm.js";
import { catI18nRegistry, catIconRegistry, catNotificationService } from "/catalyst/index.esm.js";
import { ci } from "/catalyst/icons.object.js";
import { connectSelectPreviews } from "/catalyst/select-preview.js";

catIconRegistry.addIcons(ci);
catI18nRegistry.set({
  "datepicker.prevYear": "Previous year",
  "datepicker.nextYear": "Next year",
  "datepicker.prevMonth": "Previous month",
  "datepicker.nextMonth": "Next month",
  "datepicker.arrowKeys": "Use arrow keys to navigate",
  "datepicker.today": "Today",
  "datepicker.change": "Change date",
  "datepicker.choose": "Choose date",
  "datepicker.clear": "Clear date",
  "datepicker.year": "Year",
  "datepicker.month": "Month",
  "datepicker.hour": "Hour",
  "datepicker.minute": "Minute",
  "datepicker.scroll": "Scroll to increment",
  "datepicker.toggle": "Click to toggle",
  "dialog.close": "Close",
  "input.clear": "Clear",
  "input.optional": "Optional",
  "input.required": "Required",
  "input.showPassword": "Show password",
  "input.hidePassword": "Hide password",
  "notification.dismiss": "Dismiss",
  "pagination.ariaLabel": "Pagination",
  "pagination.prev": "Previous",
  "pagination.page": "Go to page {{page}}",
  "pagination.next": "Next",
  "tabs.more": "More",
  "timepicker.change": "Change time",
  "timepicker.choose": "Choose time",
  "select.close": "Close",
  "select.deselect": "Deselect",
  "select.empty": "No items",
  "select.open": "Open"
});
connectSelectPreviews();

// Any "Show Notifications" trigger in an example shows a toast. Placement and mode come from data attributes.
document.addEventListener("click", (event) => {
  const trigger = event.target.closest?.("#notification-trigger");
  if (!trigger) return;
  catNotificationService.show("Lorem ipsum dolor sit amet, consetetur sadipscing elitr.", {
    icon: "sparkle-filled",
    closeButton: true,
    placement: trigger.dataset.placement || "bottom-left",
    mode: trigger.dataset.mode || "dark",
  });
});
`,
);

console.log(`[docs] Catalyst assets copied from ${path.relative(REPO, dist)}`);
