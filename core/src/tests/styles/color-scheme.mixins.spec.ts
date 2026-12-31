// @vitest-environment node
import * as sass from 'sass';
import { describe, expect, it } from 'vitest';

const COLORS = `$light: ('--cat-bg': (1, 1, 1)), $dark: ('--cat-bg': (2, 2, 2))`;
const LIGHT = '{--cat-bg:1, 1, 1}';
const DARK = '{--cat-bg:2, 2, 2}';

const compile = (source: string): string =>
  sass.compileString(`@use 'mixins' as *;\n${source}`, {
    loadPaths: ['src/styles', 'node_modules'],
    style: 'compressed'
  }).css;

describe('scheme-colors', () => {
  it('overrides page-wide at the top level', () => {
    expect(compile(`@include scheme-colors(${COLORS});`)).toBe(
      `:root${LIGHT}` +
        `:root[data-cat-scheme=dark],:root [data-cat-scheme=dark]${DARK}` +
        `@media(prefers-color-scheme: dark){:root:not([data-cat-scheme])${DARK}}` +
        `:root [data-cat-scheme=light]${LIGHT}`
    );
  });

  it('overrides on a selector', () => {
    expect(compile(`.wrapper { @include scheme-colors(${COLORS}); }`)).toBe(
      `.wrapper${LIGHT}` +
        `:root[data-cat-scheme=dark] .wrapper,:root [data-cat-scheme=dark] .wrapper${DARK}` +
        `@media(prefers-color-scheme: dark){:root:not([data-cat-scheme]) .wrapper${DARK}}` +
        `:root [data-cat-scheme=light] .wrapper${LIGHT}`
    );
  });

  it('matches the scheme with :host-context() on request', () => {
    expect(compile(`.inner { @include scheme-colors(${COLORS}, $host-context: true); }`)).toBe(
      `.inner${LIGHT}` +
        `:host-context([data-cat-scheme=dark]) .inner,[data-cat-scheme=dark] .inner${DARK}` +
        `@media(prefers-color-scheme: dark){:host-context(:root:not([data-cat-scheme])) .inner${DARK}}` +
        `:host-context([data-cat-scheme=light]:not(:root)) .inner,[data-cat-scheme=light] .inner${LIGHT}`
    );
  });

  it('rejects $host-context at the top level', () => {
    expect(() => compile(`@include scheme-colors(${COLORS}, $host-context: true);`)).toThrow(
      '$host-context needs a selector'
    );
  });

  it('writes nothing for a scheme without values', () => {
    expect(compile(`@include scheme-colors($dark: ('--cat-bg': (2, 2, 2)));`)).not.toContain('--cat-bg:1');
  });
});
