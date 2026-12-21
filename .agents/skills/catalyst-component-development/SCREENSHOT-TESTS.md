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
- When adding cells or tests beyond a component's main grid, combine two props
  only where their styles **interact**: a selector naming both (`cat-badge`'s
  `[data-icon-badge='xs']`), or one prop changing the space the other draws in
  (badge `size` shrinking the padding inside a `round` edge). Props styled by
  independent rules each appear once. A complete small matrix that fits one
  image, such as the badge's colors by sizes, is fine.
- Name each test after the visual state it shows, and assert that state before
  `toMatchScreenshot()`: focus via `activeElement`, hover via `:hover`,
  placement via `dataset.placement`, an open dropdown via `isOpen`, spacing via
  computed style.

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
- Keep each screenshot within the viewport (414×896 by default). A taller root
  scrolls the page to be captured, and the scroll stays: later test files render
  shifted and fail, not the test that grew. Split a test that outgrows it, as
  the two marker tests in `cat-form-group.screenshot.tsx` do.
- Freeze anything animated or random before the screenshot, as the skeleton
  test in `cat-select.screenshot.tsx` does. Screenshots run with animations
  disabled: an infinite CSS animation is cancelled, so the element shows its
  static style, and a finite one is skipped to its end state. Show a
  mid-animation look by setting it statically, as the sheen test in
  `cat-skeleton.screenshot.tsx` does. A look that exists only in motion (the
  `cat-badge` pulse ring) stays without a screenshot.
- Set props in JSX as properties, the way Angular `[prop]` bindings do. A host
  style such as `:host([variant='head'])` matches only a reflected prop, so a
  look that appears only when written as an HTML attribute is a component bug:
  add `reflect: true` to the prop instead of working around it in the test.
- Give every fixture a contrast the comparison can see. Differences below the
  `threshold` in `core/vitest.config.mts` pass: the page grey against white, the
  skeleton grey against the page grey. Place a faint element on a surface it
  clearly differs from, as `SURFACE` in `cat-skeleton.screenshot.tsx` does, and
  mark fixture content with shape (italic, an icon) over weight or tint.

## Reference images

Generate macOS references with `pnpm run test:screenshot:update` (see
`AGENTS.md`). Linux references come from the "Update Screenshots" GitHub
workflow, run on the pushed branch.

- Updating rewrites a reference only when its comparison fails. After a change
  that stays within the threshold, delete the image first.
- A test that renders differently for reasons outside your change, such as
  text antialiasing, fails too and gets rewritten. Restore those references with
  `git checkout` so the diff holds only intended images.
- Vitest never deletes references. When a test is removed or renamed, delete its
  `-darwin` and `-linux` images.

**Completion criterion:** every new or changed reference image has been opened
and everything its test name claims is visible in the picture itself: complete,
not cut off, captions matching what is rendered, real text in place of message
keys such as `(input.optional)`. Every reference belongs to a test, and the
full screenshot suite (`pnpm --filter @haiilo/catalyst run test:screenshot`, no
path) passes twice in a row without `-u`.
