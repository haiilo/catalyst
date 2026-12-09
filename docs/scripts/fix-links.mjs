/**
 * Rewrites links that pointed at the old Zeroheight-derived routes to the new
 * information architecture. Run once after a restructure.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DOCS = path.resolve(HERE, "..");

const MAP = {
  "/start": "/",
  "/start/index": "/",
  "/start/before-you-start": "/foundations/shadow-dom-styling",
  "/start/shadow-dom": "/foundations/shadow-dom-styling",
  "/start/framework-setups": "/frameworks/react",
  "/start/basics/style-reset": "/foundations/style-reset",
  "/start/basics/layout": "/utilities/layout",
  "/start/basics/icons": "/foundations/icons",
  "/start/basics/colors": "/foundations/color",
  "/start/basics/typography": "/foundations/typography",
  "/start/basics/theming": "/foundations/theming",
  "/start/basics/debugging": "/foundations/debugging",
  "/start/basics/internationalization": "/foundations/internationalization",
  "/tokens": "/foundations/color",
  "/tokens/what-are-tokens": "/foundations/theming",
  "/tokens/development": "/foundations/theming",
  "/tokens/color": "/foundations/color",
  "/tokens/size": "/foundations/spacing-sizing",
  "/tokens/font": "/foundations/typography",
  "/tokens/opacity": "/foundations/spacing-sizing",
  "/tokens/time": "/foundations/motion",
  "/recipies": "/components/divider",
  "/recipies/project": "/contributing/project",
  "/recipies/code-style": "/contributing/code-style",
  "/recipies/code-guidelines": "/contributing/code-guidelines",
  "/changelog/workflows": "/contributing/project",
  "/components/datepicker-new": "/components/datepicker",
  "/components/datepicker-old": "/components/datepicker",
  "/utilities/index": "/utilities/spacing",
};

const files = [];
const walk = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.mdx?$/.test(entry.name)) files.push(full);
  }
};
walk(path.join(DOCS, "content"));

let changed = 0;
for (const file of files) {
  let text = fs.readFileSync(file, "utf8");
  const before = text;
  text = text.replace(/\]\((\/[^)\s#]*)/g, (match, route) => {
    const clean = route.replace(/\/$/, "");
    const target = MAP[clean];
    return target ? `](${target}` : match;
  });
  text = text.replace(/href="(\/[^"\s#]*)"/g, (match, route) => {
    const target = MAP[route.replace(/\/$/, "")];
    return target ? `href="${target}"` : match;
  });
  if (text !== before) {
    fs.writeFileSync(file, text);
    changed++;
  }
}
console.log(`rewrote links in ${changed} file(s)`);
