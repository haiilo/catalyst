import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

// Checks the files written by `pnpm run build`; the build runs this suite.
const read = path => readFileSync(new URL(`../dist/${path}`, import.meta.url), 'utf-8');
const LAYER_ORDER = '@layer catalyst.mode, catalyst.theme, catalyst.contrast;';
const stylesheets = {
  'css/color-dark.css': 'catalyst.mode',
  'css/theme-next.css': 'catalyst.theme',
  'css/color-high-contrast.css': 'catalyst.contrast'
};

for (const [path, layer] of Object.entries(stylesheets)) {
  test(`${path} declares the layer order and writes into ${layer}`, () => {
    const css = read(path);
    assert.ok(css.includes(`${LAYER_ORDER}\n\n@layer ${layer} {`));
    assert.equal(css.match(/@layer/g).length, 2);
  });

  test(`${path} repeats the note that its values are interim`, () => {
    assert.match(read(path), /\/\* Interim [^*]*to be finalized by UX[^*]*\*\//);
  });

  test(`${path} only writes legacy variables as triplets or plain values`, () => {
    const declarations = read(path).match(/--[\w-]+: [^;]+;/g);
    assert.ok(declarations.length > 0);
    declarations.forEach(declaration => {
      assert.match(declaration, /^--cat-(?!color-)/);
      assert.doesNotMatch(declaration, /#|rgb\(|var\(/);
    });
  });
}

test('dark mode applies by attribute, by system setting and resets in a light subtree', () => {
  const css = read('css/color-dark.css');
  assert.ok(css.includes(`  :root[data-cat-scheme='dark'],\n  :root [data-cat-scheme='dark'] {\n    color-scheme: dark;`));
  assert.ok(css.includes(`  @media (prefers-color-scheme: dark) {\n    :root:not([data-cat-scheme]) {\n      color-scheme: dark;`));
  assert.ok(css.includes(`  :root [data-cat-scheme='light'] {\n    color-scheme: light;\n    --cat-font-color-muted: initial;`));
  assert.ok(css.includes('--cat-bg-surface: 45, 49, 55;'));
});

test('high contrast applies by attribute and by system setting', () => {
  const css = read('css/color-high-contrast.css');
  assert.ok(css.includes(`  :root[data-cat-contrast='more'] {\n`));
  assert.ok(css.includes(`  @media (prefers-contrast: more) {\n    :root:not([data-cat-contrast]) {\n`));
  assert.ok(css.includes(`  @media (prefers-contrast: more) and (prefers-color-scheme: dark) {\n    :root:not([data-cat-contrast]):not([data-cat-scheme]) {\n`));
});

test('a light subtree drops the colors that only the dark set changes', () => {
  const css = read('css/color-high-contrast.css');
  const lightSubtree = css.split(`  :root[data-cat-contrast='more'] [data-cat-scheme='light'] {\n`)[1].split('}')[0];
  assert.ok(lightSubtree.includes('--cat-font-color-muted: 27, 31, 38;'));
  assert.ok(lightSubtree.includes('--cat-primary-fill: initial;'));
});

test('the theme applies by attribute on the root and has dark values', () => {
  const css = read('css/theme-next.css');
  assert.ok(css.includes(`  :root[data-cat-theme='next'] {\n`));
  assert.ok(css.includes(`  :root[data-cat-theme='next'][data-cat-scheme='dark'],\n  :root[data-cat-theme='next'] [data-cat-scheme='dark'] {\n    --cat-bg: 20, 23, 28;`));
  assert.ok(css.includes(`    :root[data-cat-theme='next']:not([data-cat-scheme]) {\n      --cat-bg: 20, 23, 28;`));
});

test('the modern color map chains the full-color variable to the legacy triplet', () => {
  const scss = read('scss/_colors-modern.scss');
  assert.ok(
    scss.includes(
      `'color.theme.primary.bg': string.unquote('var(--cat-color-primary-bg, rgb(var(--cat-primary-bg, 0, 129, 148)))')`
    )
  );
});

test('the modern color map keeps the alpha value of a token', () => {
  assert.ok(read('scss/_colors-modern.scss').includes('rgb(var(--cat-border-color-card, 0, 0, 0, 0))'));
});
