import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "blume";
import type { ComponentMarkdown } from "blume";
import { filesystem, githubReleases } from "blume/sources";
import catalystPreviews from "./integrations/catalyst-previews.mjs";
import sectionTabs from "./integrations/section-tabs.mjs";

const EXAMPLES = path.join(path.dirname(fileURLToPath(import.meta.url)), "examples");

/**
 * Agents read pages as Markdown, where a `<Component path>` preview would be an
 * empty tag. Replace it with the example's markup so the code survives.
 */
const example: ComponentMarkdown = ({ props }) => {
  const file = path.join(EXAMPLES, `${String(props.path)}.astro`);
  if (!fs.existsSync(file)) return null;
  return `\`\`\`html\n${fs.readFileSync(file, "utf8").trim()}\n\`\`\``;
};

export default defineConfig({
  title: "Catalyst",
  description: "Catalyst is Haiilo's design system: framework-agnostic cat-* web components with Angular and React bindings, design tokens, utility classes and icons. Use it when building UI with Catalyst components, tokens or icons.",
  logo: {
    image: "/logo.png",
    text: "Catalyst",
  },
  content: {
    sources: [
      filesystem({ root: "content" }),
      // Release notes come straight from the GitHub releases (one per package), so there is
      // nothing to copy or keep in sync. Set GITHUB_TOKEN in CI to avoid the API rate limit.
      githubReleases({ prefix: "changelog", owner: "haiilo", repo: "catalyst", limit: 50 }),
    ],
  },
  examples: {
    source: "examples",
    css: "styles/example-frame.css",
  },
  // Three header tabs, but the docs sidebar stays on every page. A tab scopes the sidebar to the
  // routes under its path, so Icons and Changelog use a section path no route lives under and link
  // to their real pages with `href`.
  navigation: {
    tabs: [
      { label: "Docs", path: "/" },
      { label: "Icons", path: "/tab-icons", href: "/icons" },
      { label: "Changelog", path: "/tab-changelog", href: "/changelog" },
    ],
  },
  integrations: [catalystPreviews(), sectionTabs()],
  footer: {
    copyright: "© Haiilo · Made with love in Hamburg, Germany",
    links: [
      { href: "https://github.com/haiilo/catalyst", label: "GitHub" },
      { href: "https://www.npmjs.com/org/haiilo", label: "npm" },
    ],
  },
  theme: {
    accent: "teal",
    radius: "md",
    mode: "system",
  },
  markdown: {
    imageZoom: true,
    code: {
      icons: true
    },
  },
  agents: {
    llmsTxt: {
      details:
        "Catalyst is Haiilo's design system: `cat-*` web components (framework-agnostic, with Angular and React bindings), design tokens and utility classes. Install with `npm install @haiilo/catalyst @haiilo/catalyst-icons`. Every component page lists its attributes, events, methods and slots under API, and each example's markup is included as an HTML code block.",
    },
    catalog: true,
    markdownComponents: {
      Component: example,
    },
  },
  deployment: {
    site: "https://design.haiilo.com",
  },
});
