# Screenshot Tests

How to structure `cat-<name>.screenshot.tsx`. Which behaviour belongs in spec,
e2e, or screenshot tests is defined under "Three test files" in
[CONTRACT.md](CONTRACT.md).

A screenshot captures a **visual state**: something the user sees differently.
Every reference image is reviewed by a person and stored in git for good, so
each image shows a visual state no other image shows.

---

## Choosing visual states

- Screenshot a prop or state when it changes rendering. Read the component's
  SCSS and render output first. Props that only change behaviour or ARIA (for
  example `cat-menu`'s `arrowNavigation`) belong in spec and e2e tests.
- Combine two props in one cell where their styles **interact**: a selector
  naming both (`cat-badge`'s `[data-icon-badge='xs']`), or one prop changing the
  space the other draws in (badge `size` shrinking the padding inside a `round`
  edge). Props styled by independent rules each appear once.
- Name each test after the visual state it shows, and assert that state before
  `toMatchScreenshot()`: focus via `activeElement`, hover via `:hover`,
  placement via `dataset.placement`, an open dropdown via `isOpen`.

## Static states share a grid

Static states render without interaction: sizes, colors, variants, label
markers, disabled and readonly, value types. Render them side by side in one
test, each labelled by its own text (the component's label, or a caption
`<span>` beside it), and take one screenshot.

- For a large matrix, use one grid per variant, so a regression fails only that
  variant's image. `cat-button` shows the pattern: colors as rows, states as
  columns.
- When merging existing tests into a grid, keep every case with its exact
  props. Only captions change.

## Interactive states get their own test

Hover, focus, open dropdowns and menus, tooltips, keyboard navigation,
scrolling, and viewport-dependent layouts each get one test. Only one element
can be hovered or focused at a time, and opening a menu or dropdown closes any
other open one.

## Environment

- `core/vitest-setup-browser.ts` registers every `@haiilo/catalyst-icons` icon
  and the default English messages on the built bundle's registries, and resets
  messages after each test. Use any icon by name; override a message with
  `catI18nRegistry.set()` inside the test. Registries imported from source reach
  the bundle only through window events, which the bundle misses before it has
  loaded, so registering in a test's `beforeAll` renders blank icons and raw
  message keys.
- Each test keeps its viewport. Vitest scales the test frame by
  `min(1, 1280 / width, 720 / height)`, so the default 414×896 renders at 0.8
  and viewports up to 1280×720 render at 1.0. Moving a test's viewport across
  those limits changes its reference dimensions. Width changes reflow
  block-level roots, so wrap content-sized screenshots in `inline-*` elements,
  and lay out grids in default-viewport suites to fit 414px.
- When a test opens an overlay, park the cursor on a spot outside it before the
  screenshot, as the `.cursor-reset-area` in `cat-menu.screenshot.tsx` does. The `afterEach`
  reset hovers the centre of `<body>`, which lands on any panel covering it.
- Reset in `afterEach` whatever a test changed: mouse position
  (`page.elementLocator(document.body).hover()`), open overlays, viewport.
- Freeze anything animated or random before the screenshot, as the skeleton
  test in `cat-select.screenshot.tsx` does.

## Reference images

Generate macOS references with `pnpm run test:screenshot:update` (see
`AGENTS.md`). Linux references come from the "Update Screenshots" GitHub
workflow, run on the pushed branch.

- Updating also rewrites references of unchanged tests with byte-level noise.
  Restore those with `git checkout` so the diff holds only intended images.
- Vitest never deletes references. When a test is removed or renamed, delete its
  `-darwin` and `-linux` images.

**Completion criterion:** every new or changed reference image has been opened
and shows its intended visual state: complete, not cut off, captions matching
what is rendered, real text in place of message keys such as
`(input.optional)`. Every reference belongs to a test, and the suite passes
twice in a row without `-u`.
