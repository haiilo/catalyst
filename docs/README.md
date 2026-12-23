# Catalyst documentation

The Catalyst docs site, built with [Blume](https://useblume.dev) from the
content that used to live on `design.haiilo.com` (Zeroheight).

## Running it

The previews render the **workspace build** of the components, so build them
first (from the repository root):

```bash
pnpm run build:tokens
pnpm run build:core
pnpm --filter @haiilo/catalyst-docs run dev
```

`pnpm run dev:docs` only starts the site, so the two builds above must have run
first. `pnpm run build:docs` runs both itself (plus the Angular prettier step, since
`build:core` rewrites the Angular proxies). The `Docs` workflow runs it, followed
by the link check, on every pull request that touches `docs/`, `core/` or
`tokens/`.

`scripts/assets.mjs` copies `core/dist/catalyst` plus the icon set into
`public/catalyst` before every dev run and build, and writes the bootstrap
module the preview frames load. Both are generated, so `public/catalyst` is
gitignored — re-run the build rather than editing it.

`scripts/preview/select-preview.js` is the hand-written counterpart: it is copied
into `public/catalyst` alongside the bundle and connects every `cat-select`
preview to local country data. Static example markup has no connector, so
without it the dropdown never opens. Edit the source file, not the copy.

## Examples and agents

`blume.config.ts` registers a Markdown serializer for `<Component>`: the `.md`
pages, `llms-full.txt` and the MCP server get each example's markup as an HTML
code block instead of an empty tag. `agents.llmsTxt.details` tells agents what
Catalyst is and how to install it.

The MCP server needs a server runtime. The site is currently deployed as static
files (Firebase Hosting), so the MCP endpoint is not available there; agents use
the skill, `llms.txt` and the `.md` pages instead.

## Layout

| Path | What it is |
| --- | --- |
| `content/` | Pages, one `.mdx` per page, grouped by `meta.ts` files |
| `examples/` | One `.astro` per component example, used by `<Component path>` |
| `integrations/` | Loads the Catalyst bundle inside Blume's example frames only |
| `public/uploads/` | Images migrated from the old site |
| `scripts/` | Build steps that run before every dev run and build (`assets`, `api`, `tokens`, `icons`) |
| `styles/example-frame.css` | Layout and per-example CSS for the preview frames |
| `content/_api/` | API snippets generated from the Stencil `docs-json` output by `scripts/api.mjs` (gitignored) |
| `content/_tokens/` | Color token tables generated from `tokens/src` by `scripts/tokens.mjs` (gitignored) |
| `content/_icons/` | Icon name list generated from `@haiilo/catalyst-icons` by `scripts/icons.mjs` (gitignored) |

## Examples

Component previews use Blume's built-in `<Component path="..." />`: it renders
the example in an isolated frame next to its highlighted source, in tabs.

An example is plain markup: the component and nothing else, so the code tab
shows exactly what a reader copies. `integrations/catalyst-previews.mjs` loads
the Catalyst bundle into `/blume-examples/*` routes only, and sets
`data-example` on the frame's `<html>`. Layout and per-example CSS live in
`styles/example-frame.css`, keyed by that attribute, so one example's rules
cannot leak into another frame.

```astro examples/button/01-button.astro
<cat-button>Button</cat-button>
```

Tailwind's preflight resets `padding` and `margin` on every element, which
overrides the `:host` spacing of Catalyst components. The integration narrows
that reset to standard HTML elements so custom elements keep their own spacing.

`examples/` and `styles/example-frame.css` are hand-maintained: edit them
directly. To show several variants in one preview (colors, sizes), put them in
one example file.

## Editing content

`content/` is hand-authored. Edit the `.mdx` files directly; nothing regenerates
them.

The pages were imported once from the old Zeroheight site. The import scripts
were removed after the migration; the last version that contains them is commit
`efddfbb6` in [haiilo/catalyst#1055](https://github.com/haiilo/catalyst/pull/1055).

The changelog is not in `content/`: `blume.config.ts` loads it from the GitHub
releases of `haiilo/catalyst` (`githubReleases()`, one entry per package and
release) and shows it under the "Changelog" header tab. Set `GITHUB_TOKEN` in CI
to avoid the unauthenticated API rate limit. A build without network access
falls back to the cached copy under `.blume/cache`.

Locally, pass the token of the GitHub CLI instead of writing it to a file:

```bash
GITHUB_TOKEN=$(gh auth token) pnpm run build:docs
```

If you do use `docs/.env.local`, it is gitignored.

`content/_api/` is generated on every `pnpm run dev` and `pnpm run build` by
`scripts/api.mjs`, which reads `core/.stencil/docs.json` (written by
`pnpm run build:core`). Properties render as a `TypeTable`, everything else as
markdown tables. To change an API row, change the JSDoc in the component source
(`@slot`, `@part`, `@prop --css-var`), never the generated file.

The color tables and the theme/UI previews on the color page are generated the same
way by `scripts/tokens.mjs`, straight from `tokens/src` (no build needed), including
the WCAG contrast of each theme's `fill` and `text` colors. To change a color, change
the token, never the generated files.

## Checks

```bash
pnpm --filter @haiilo/catalyst-docs run doctor     # config + content diagnostics
pnpm --filter @haiilo/catalyst-docs run validate   # links and anchors
```

## Deploying

The site is hosted on Firebase Hosting, in the project named in `.firebaserc`,
and served at <https://catalyst-docs.web.app>.

Every push to `main` that touches the docs, `core/` or `tokens/` deploys it.
The `deploy` job of `.github/workflows/docs.yml`:

1. uploads the built site to the Hosting preview channel `main`,
2. runs `scripts/smoke-check.mjs` against that channel: it requests `/`,
   `/skill.md`, `/llms.txt` and every page of the built site, as HTML and as
   Markdown, and fails on anything but HTTP 200,
3. copies the checked version to live, and checks live the same way.

A failed check stops the job before step 3, so the live site keeps its previous
version. Only the newest run for `main` deploys: a run that a later push has
overtaken, or an old run started again, skips the deploy. Pull requests only build the site and check its links; they do not
deploy.

The job logs in to Google Cloud without a stored key (Workload Identity
Federation). It runs in the GitHub environment `docs-production`, which is
limited to `main` and holds the two variables the login needs:
`GCP_WORKLOAD_IDENTITY_PROVIDER` and `GCP_SERVICE_ACCOUNT`. Google Cloud only
accepts logins from jobs in that environment.

To undo a deploy, roll back to an earlier release in the Firebase console
(Hosting, release history), then revert the change on `main`.

To check a deployed site by hand, against the pages of a local build:

```bash
node docs/scripts/smoke-check.mjs https://catalyst-docs.web.app docs/dist
```

The Firebase CLI is a dev dependency of this package, so its version comes from
the lockfile: `pnpm --filter @haiilo/catalyst-docs exec firebase <command>`.

Response headers are set in `firebase.json` under `hosting.headers`. Firebase
Hosting ignores the `dist/_headers` file that Blume writes, so a header rule
that Blume adds there has to be copied over.
