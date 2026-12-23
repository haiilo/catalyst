// Requests pages of a deployed docs site and fails on anything but HTTP 200.
//
//   node scripts/smoke-check.mjs <site-url> [<built-site-directory>]
//
// Always checks the entry points for people and agents. With the directory of
// the built site (`dist`) it also checks every page in it, as HTML and as
// Markdown, so the check does not depend on what changed since the last deploy.
import { readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { setTimeout } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const PARALLEL_REQUESTS = 16;
// Attempts per path when the request fails without a response.
const ATTEMPTS = 3;
// How often and how long to wait for paths that did not return 200.
const RETRY_ROUNDS = 9;
const RETRY_DELAY_SECONDS = 10;

export const ALWAYS_CHECKED = ["/", "/skill.md", "/llms.txt"];

/**
 * Maps a file of the built site to the path it is served at. Returns null for
 * files that are not pages, and for the error page, which is served with 404.
 */
export function sitePath(file) {
  const segments = file.split("/");
  const name = segments.pop();
  if (name === "404.html" || name === "404.md") {
    return null;
  }
  if (name.endsWith(".md")) {
    return `/${file}`;
  }
  if (!name.endsWith(".html")) {
    return null;
  }
  // The site is served with clean URLs: a page has no `.html`, and the index
  // of a folder is the folder itself.
  if (name !== "index.html") {
    segments.push(name.slice(0, -".html".length));
  }
  return `/${segments.join("/")}`;
}

export function pathsToCheck(files) {
  const pages = files.map(sitePath).filter((path) => path !== null);
  return [...new Set([...ALWAYS_CHECKED, ...pages.sort()])];
}

/** Lists the files of a directory, relative to it and with forward slashes. */
export function builtFiles(directory) {
  return readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      relative(directory, join(entry.parentPath, entry.name))
        .split(sep)
        .join("/"),
    );
}

/** Returns the HTTP status, or the error message if no response arrived. */
async function requestStatus(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      // A redirect counts as a failure: the page must be served at this path.
      const response = await fetch(url, { redirect: "manual" });
      await response.body?.cancel();
      return response.status;
    } catch (error) {
      if (attempt === ATTEMPTS) {
        return error.cause?.code ?? error.message;
      }
    }
  }
}

async function requestAll(origin, paths) {
  const results = [];
  const queue = [...paths];
  const worker = async () => {
    for (let path = queue.shift(); path !== undefined; path = queue.shift()) {
      results.push({ path, status: await requestStatus(origin + path) });
    }
  };
  await Promise.all(Array.from({ length: PARALLEL_REQUESTS }, worker));
  return results;
}

async function failedPaths(origin, paths) {
  const results = await requestAll(origin, paths);
  return results.filter(({ status }) => status !== 200);
}

async function main([siteUrl, directory]) {
  if (!siteUrl) {
    console.error(
      "Usage: node scripts/smoke-check.mjs <site-url> [<built-site-directory>]",
    );
    return 2;
  }
  const origin = siteUrl.replace(/\/+$/, "");
  const paths = pathsToCheck(directory ? builtFiles(directory) : []);
  // A fresh deploy takes a moment to reach every server: right after it, some
  // paths still answer 404. Paths that fail are requested again for a while.
  let failed = await failedPaths(origin, paths);
  for (let round = 1; failed.length > 0 && round <= RETRY_ROUNDS; round++) {
    console.log(
      `${failed.length} of ${paths.length} paths did not return 200, trying them again in ${RETRY_DELAY_SECONDS} s (${round}/${RETRY_ROUNDS})`,
    );
    await setTimeout(RETRY_DELAY_SECONDS * 1000);
    failed = await failedPaths(
      origin,
      failed.map(({ path }) => path),
    );
  }
  for (const { path, status } of failed) {
    console.error(`FAIL ${status} ${path}`);
  }
  if (failed.length > 0) {
    console.error(
      `${failed.length} of ${paths.length} paths did not return 200 on ${origin}`,
    );
    return 1;
  }
  console.log(`All ${paths.length} paths returned 200 on ${origin}`);
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}
