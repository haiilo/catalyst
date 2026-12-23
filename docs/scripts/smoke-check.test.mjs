import assert from "node:assert/strict";
import { test } from "node:test";
import { ALWAYS_CHECKED, pagePaths, pathsToCheck } from "./smoke-check.mjs";

test("maps a page to its HTML and Markdown path", () => {
  assert.deepEqual(pagePaths("docs/content/components/alert.mdx"), [
    "/components/alert",
    "/components/alert.md",
  ]);
});

test("maps a section index to the section path", () => {
  assert.deepEqual(pagePaths("docs/content/components/index.mdx"), [
    "/components",
    "/components.md",
  ]);
});

test("maps the home page to the root", () => {
  assert.deepEqual(pagePaths("docs/content/index.mdx"), ["/", "/index.md"]);
});

test("ignores files that are not pages", () => {
  assert.deepEqual(pagePaths("docs/content/components/meta.ts"), []);
  assert.deepEqual(pagePaths("docs/content/_api/cat-alert.mdx"), []);
  assert.deepEqual(pagePaths("docs/examples/alert/01-example.astro"), []);
  assert.deepEqual(pagePaths("core/src/components/cat-alert/readme.mdx"), []);
});

test("always checks the entry points, without duplicates", () => {
  assert.deepEqual(pathsToCheck([]), ALWAYS_CHECKED);
  assert.deepEqual(
    pathsToCheck(["docs/content/index.mdx", "docs/content/agents.mdx"]),
    [...ALWAYS_CHECKED, "/index.md", "/agents", "/agents.md"],
  );
});
