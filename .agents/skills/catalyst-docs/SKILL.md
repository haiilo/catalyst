---
name: catalyst-docs
description: >
  Use when a cat-* component is added, removed, or changes its public API
  (props, events, methods, slots, parts, CSS properties), or when editing the
  docs site in docs/: component pages, examples, foundations pages.
---

# Catalyst Docs

Keeps the docs site in `docs/` in step with the components. Docs **drift**
silently: no check fails when a page still shows a removed prop or misses a new
slot. This skill closes the drift for every component a change touches.
`docs/README.md` explains how the site is built.

A **tag** (`cat-date`) and its **page** (`datepicker`) are named separately: one
page can document several tags (`cat-date` and `cat-date-inline` on
`datepicker`, `cat-tab` on `tabs`), and its name need not match any of them.
Below, `<tag>` is a tag without the `cat-` prefix and `<page>` is a page's file
name.

## Sources of truth

| What readers see | Where it comes from | Edit |
| --- | --- | --- |
| API section (props, events, methods, slots, parts, CSS properties) | Component JSDoc, via `core/.stencil/docs.json` and `docs/scripts/api.mjs` into `docs/content/_api/` | The JSDoc in `core/src/components/cat-<tag>/cat-<tag>.tsx` |
| Prose: usage, examples text, accessibility | `docs/content/components/<page>.mdx` | The `.mdx` |
| Live previews and their code tab | `docs/examples/<page>/<nn>-<label>.astro` | The `.astro` |
| Preview layout | `docs/styles/example-frame.css`, keyed by `html[data-example="<page>/<nn>-<label>"]` | The CSS rule for that example |
| Color tables, icon names | `docs/scripts/tokens.mjs`, `docs/scripts/icons.mjs` | The tokens or the icon package |

Everything under `docs/content/_api/`, `_tokens/`, `_icons/` and
`docs/public/catalyst/` is generated and gitignored.

## Steps

### 1. List the affected components

From the diff, list every `cat-*` tag whose public API, markup or behaviour
changed, plus any added or removed tag. Find each tag's page by its API include:

```bash
grep -rl "_api/cat-<tag>.md" docs/content
```

**Done when** every listed tag has its page, or is marked as new or removed. A
tag with no include anywhere is either internal (like `cat-select-demo`) or a
gap: a public child tag belongs on its parent's page.

### 2. Fix the JSDoc

For each tag, compare the render output with the JSDoc:

- every `<slot>` has an `@slot` tag; the default slot is `@slot - <description>`.
  Stencil documents declared slots only, never the markup;
- every `part="…"` has an `@part` tag;
- every public prop, event and method has a description;
- removed members have no leftover tags.

**Done when** the JSDoc of every listed tag accounts for each slot, part
and public member in its source.

### 3. Update the page and examples

For each affected page:

- the prose names only attributes, values and slots that exist now, in
  kebab-case for attributes (`icon-right`, not `iconRight`);
- every new attribute value, slot or variant that changes what users see has an
  example; removed ones lose theirs;
- an example is plain markup of the component and nothing else, so the code tab
  shows exactly what a reader copies. Layout goes in `example-frame.css`;
- every tag on the page has its API include under `## API`; with several tags,
  each gets a `### cat-<tag>` heading above its include;
- the accessibility section matches the component's real labelling and keyboard
  behaviour, including any required `a11y-label`.

For an **added** component: a public child tag goes on its parent's page. A new
standalone component gets a page shaped `## Usage`, `## Examples`, `## API`,
`## Accessibility` and a `docs/examples/<page>/` folder; add the page to
`docs/content/components/meta.ts` and a row to the table in
`docs/content/components/index.mdx`. For a **removed** component: delete its
include, or its page with its examples, their `example-frame.css` rules, the
`meta.ts` entry and the overview row.

**Done when** every listed tag's page, examples, `meta.ts` entry and overview row
match the component as it is now.

### 4. Build and check

From the repository root:

```bash
pnpm run build:docs
pnpm --filter @haiilo/catalyst-docs run validate
pnpm --filter @haiilo/catalyst-docs run doctor
```

Then read `docs/dist/components/<page>.md` for each listed tag: the API
tables show the new members, and each example's markup appears as a code block.
Stencil warnings like `Part "…" of "cat-…" is not documented` point at JSDoc
that step 2 missed.

**Done when** the build exits 0, `validate` reports no broken links, `doctor`
reports nothing new apart from the missing `GITHUB_TOKEN`, and the generated
`.md` page of every listed tag shows its current API.
