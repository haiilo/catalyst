// @vitest-environment node
import * as sass from 'sass';
import { describe, expect, it } from 'vitest';

const compile = (declaration: string): string =>
  sass.compileString(`@use 'variables' as *;\n.test { ${declaration} }`, {
    loadPaths: ['src/styles', 'node_modules'],
    style: 'compressed'
  }).css;

describe('cat-token', () => {
  it('returns the full-color variable with the legacy triplet as fallback', () => {
    expect(compile(`color: cat-token('color.theme.primary.bg');`)).toBe(
      '.test{color:var(--cat-color-primary-bg, rgb(var(--cat-primary-bg, 0, 129, 148)))}'
    );
  });

  it('applies an alpha value with color-mix()', () => {
    expect(compile(`color: cat-token('color.theme.primary.bg', 0.2);`)).toBe(
      '.test{color:color-mix(in srgb, var(--cat-color-primary-bg, rgb(var(--cat-primary-bg, 0, 129, 148))) 20%, transparent)}'
    );
  });

  it('applies an alpha value given as a CSS variable', () => {
    expect(compile(`color: cat-token('color.theme.primary.bg', var(--alpha));`)).toBe(
      '.test{color:color-mix(in srgb, var(--cat-color-primary-bg, rgb(var(--cat-primary-bg, 0, 129, 148))) calc(var(--alpha) * 100%), transparent)}'
    );
  });

  it('keeps the alpha value of a token', () => {
    expect(compile(`color: cat-token('color.ui.border.card');`)).toBe(
      '.test{color:var(--cat-color-border-color-card, rgb(var(--cat-border-color-card, 0, 0, 0, 0)))}'
    );
  });

  it('keeps the legacy triplet without wrapping', () => {
    expect(compile(`--bg: #{cat-token('color.theme.primary.bg', $wrap: false)};`)).toBe(
      '.test{--bg: var(--cat-primary-bg, 0, 129, 148)}'
    );
  });

  it('keeps colors without a CSS variable as plain colors', () => {
    expect(compile(`color: cat-token('color.base.brand.400');`)).toBe('.test{color:#008194}');
    expect(compile(`color: cat-token('color.base.brand.400', 0.5);`)).toBe('.test{color:rgba(0,129,148,.5)}');
  });

  it('keeps non-color tokens unchanged', () => {
    expect(compile(`transition-duration: cat-token('time.transition.s');`)).toBe('.test{transition-duration:125ms}');
  });

  it('rejects unknown tokens', () => {
    expect(() => compile(`color: cat-token('color.theme.unknown.bg');`)).toThrow('Unknown token');
  });
});
