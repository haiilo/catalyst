import assert from "node:assert/strict";
import { test } from "node:test";
import { ALWAYS_CHECKED, pathsToCheck, sitePath } from "./smoke-check.mjs";

test("maps the index of a folder to the folder", () => {
  assert.equal(sitePath("components/alert/index.html"), "/components/alert");
  assert.equal(sitePath("index.html"), "/");
});

test("maps a page without a folder to its clean URL", () => {
  assert.equal(sitePath("icons.html"), "/icons");
});

test("maps a Markdown file to itself", () => {
  assert.equal(sitePath("components/alert.md"), "/components/alert.md");
  assert.equal(sitePath("index.md"), "/index.md");
});

test("ignores the error page and files that are not pages", () => {
  assert.equal(sitePath("404.html"), null);
  assert.equal(sitePath("404.md"), null);
  assert.equal(sitePath("components/alert.mdx"), null);
  assert.equal(sitePath("_astro/app.js"), null);
  assert.equal(sitePath("llms.txt"), null);
});

test("always checks the entry points, without duplicates", () => {
  assert.deepEqual(pathsToCheck([]), ALWAYS_CHECKED);
  assert.deepEqual(
    pathsToCheck(["skill.md", "index.html", "agents/index.html", "logo.svg"]),
    [...ALWAYS_CHECKED, "/agents"],
  );
});
