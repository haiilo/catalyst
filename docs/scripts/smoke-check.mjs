// Requests pages of a deployed docs site and fails on anything but HTTP 200.
//
//   node scripts/smoke-check.mjs <site-url> [<base-commit> <head-commit>]
//
// Always checks the entry points for people and agents. With two commits it
// also checks every page whose source changed between them, as HTML and as
// Markdown.
import { execFileSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const CONTENT_DIR = "docs/content/";
const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

export const ALWAYS_CHECKED = ["/", "/skill.md", "/llms.txt"];

/**
 * Maps a changed source file to the paths it is served at. Returns an empty
 * list for files that are not pages: other file types, and the generated
 * folders, whose names start with an underscore.
 */
export function pagePaths(file) {
  if (!file.startsWith(CONTENT_DIR) || !file.endsWith(".mdx")) {
    return [];
  }
  const segments = file.slice(CONTENT_DIR.length, -".mdx".length).split("/");
  if (segments.some((segment) => segment.startsWith("_"))) {
    return [];
  }
  if (segments.at(-1) === "index") {
    segments.pop();
  }
  const route = segments.join("/");
  return route ? [`/${route}`, `/${route}.md`] : ["/", "/index.md"];
}

export function pathsToCheck(changedFiles) {
  return [...new Set([...ALWAYS_CHECKED, ...changedFiles.flatMap(pagePaths)])];
}

function changedFiles(base, head) {
  // Deleted pages are left out: they are expected to be gone.
  const output = execFileSync(
    "git",
    ["diff", "--name-only", "--diff-filter=d", base, head, "--", CONTENT_DIR],
    {
      cwd: REPO_ROOT,
      encoding: "utf8",
    },
  );
  return output.split("\n").filter(Boolean);
}

async function main([siteUrl, base, head]) {
  if (!siteUrl) {
    console.error(
      "Usage: node scripts/smoke-check.mjs <site-url> [<base-commit> <head-commit>]",
    );
    return 2;
  }
  const origin = siteUrl.replace(/\/+$/, "");
  const paths = pathsToCheck(base && head ? changedFiles(base, head) : []);
  const results = await Promise.all(
    paths.map(async (path) => {
      // A redirect counts as a failure: the page must be served at this path.
      const response = await fetch(origin + path, { redirect: "manual" });
      return { path, status: response.status };
    }),
  );
  for (const { path, status } of results) {
    console.log(`${status === 200 ? "ok  " : "FAIL"} ${status} ${path}`);
  }
  const failed = results.filter(({ status }) => status !== 200);
  if (failed.length > 0) {
    console.error(
      `${failed.length} of ${results.length} paths did not return 200 on ${origin}`,
    );
    return 1;
  }
  console.log(`All ${results.length} paths returned 200 on ${origin}`);
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}
