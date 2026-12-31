import { afterEach, describe, it, expect } from 'vitest';
import { render, h } from '@stencil/vitest';
import darkColorsCss from '@haiilo/catalyst-tokens/dist/css/color-dark.css?raw';

const SURFACE_LIGHT = 'rgb(255, 255, 255)';
const SURFACE_DARK = 'rgb(45, 49, 55)';
const LEGACY_OVERRIDE = 'rgb(200, 60, 90)';
const MODERN_OVERRIDE = 'rgb(10, 120, 60)';

const injected: HTMLElement[] = [];

function addStyle(css: string): void {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);
  injected.push(style);
}

function overrideLegacySurface(selector = ':root'): void {
  addStyle(`${selector} { --cat-bg-surface: 200, 60, 90; }`);
}

function overrideModernSurface(selector = ':root'): void {
  addStyle(`${selector} { --cat-color-bg-surface: rgb(10 120 60); }`);
}

// The card reads its background with cat-token(), the helper consumers use as well.
async function cardBg(wrapperClass?: string): Promise<string> {
  const { root } = await render(
    <div class={wrapperClass}>
      <cat-card>Content</cat-card>
    </div>
  );
  const card = root.querySelector('cat-card');
  if (!card) {
    throw new Error('cat-card did not render');
  }
  return getComputedStyle(card).backgroundColor;
}

describe('cat-card', () => {
  afterEach(() => {
    injected.splice(0).forEach(element => element.remove());
    delete document.documentElement.dataset.catScheme;
  });

  it('renders', async () => {
    const { root } = await render(<cat-card />);
    await expect.element(root).toHaveClass('hydrated');
  });

  describe('colors read with cat-token()', () => {
    it('keeps the default without overrides', async () => {
      expect(await cardBg()).toBe(SURFACE_LIGHT);
    });

    it('keeps honoring an override of the legacy variable', async () => {
      overrideLegacySurface();
      expect(await cardBg()).toBe(LEGACY_OVERRIDE);
    });

    it('picks up an override written in the new color format', async () => {
      overrideModernSurface();
      expect(await cardBg()).toBe(MODERN_OVERRIDE);
    });

    it('picks up a new-format override set on a wrapper', async () => {
      overrideModernSurface('.team-area');
      expect(await cardBg('team-area')).toBe(MODERN_OVERRIDE);
      expect(await cardBg()).toBe(SURFACE_LIGHT);
    });

    it('prefers the new format over a legacy override', async () => {
      overrideLegacySurface();
      overrideModernSurface();
      expect(await cardBg()).toBe(MODERN_OVERRIDE);
    });

    it('keeps the transparency of a token that has an alpha value', async () => {
      const { root } = await render(<cat-card>Content</cat-card>);
      expect(getComputedStyle(root).boxShadow).toContain('rgba(0, 0, 0, 0)');
    });

    it('follows dark mode', async () => {
      addStyle(darkColorsCss);
      document.documentElement.dataset.catScheme = 'dark';
      expect(await cardBg()).toBe(SURFACE_DARK);
    });
  });
});
