import { afterEach, describe, it, expect } from 'vitest';
import { render, h } from '@stencil/vitest';
import modernColorsCss from '@haiilo/catalyst-tokens/dist/css/color-modern.css?raw';

const BRAND_DEFAULT = 'rgb(0, 129, 148)';
const BRAND_DARK = 'rgb(45, 179, 195)';
const CUSTOMER_BRAND = 'rgb(91, 94, 219)';

const injected: HTMLElement[] = [];

function addStyle(css: string): void {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);
  injected.push(style);
}

function loadModernColors(): void {
  addStyle(modernColorsCss);
}

function overrideLegacyBrand(selector = ':root'): void {
  addStyle(`${selector} { --cat-primary-bg: 91, 94, 219; }`);
}

function useDarkScheme(): void {
  document.documentElement.style.colorScheme = 'dark';
}

async function primaryButtonBg(wrapperClass?: string): Promise<string> {
  const button = (
    <cat-button color="primary" variant="filled">
      Save
    </cat-button>
  );
  const { root } = await render(wrapperClass ? <div class={wrapperClass}>{button}</div> : button);
  const host = wrapperClass ? root.querySelector('cat-button') : root;
  const inner = host?.shadowRoot?.querySelector('.cat-button-primary');
  if (!inner) {
    throw new Error('cat-button did not render its inner button');
  }
  return getComputedStyle(inner).backgroundColor;
}

describe('cat-button', () => {
  afterEach(() => {
    injected.splice(0).forEach(element => element.remove());
    document.documentElement.style.colorScheme = '';
  });

  it('renders', async () => {
    const { root } = await render(<cat-button />);
    await expect.element(root).toHaveClass('hydrated');
  });

  describe('modern color tokens', () => {
    it('keeps the legacy color without the modern stylesheet', async () => {
      expect(await primaryButtonBg()).toBe(BRAND_DEFAULT);
    });

    it('applies legacy triplet overrides without the modern stylesheet', async () => {
      overrideLegacyBrand();
      expect(await primaryButtonBg()).toBe(CUSTOMER_BRAND);
    });

    it('stays visually identical in light mode with the modern stylesheet', async () => {
      loadModernColors();
      expect(await primaryButtonBg()).toBe(BRAND_DEFAULT);
    });

    it('bridges legacy triplet overrides into the modern colors', async () => {
      loadModernColors();
      overrideLegacyBrand();
      expect(await primaryButtonBg()).toBe(CUSTOMER_BRAND);
    });

    it('switches to the dark value with color-scheme: dark', async () => {
      loadModernColors();
      useDarkScheme();
      expect(await primaryButtonBg()).toBe(BRAND_DARK);
    });

    it('ignores a legacy brand override in dark mode', async () => {
      loadModernColors();
      overrideLegacyBrand();
      useDarkScheme();
      expect(await primaryButtonBg()).toBe(BRAND_DARK);
    });

    it('applies scoped legacy overrides without the modern stylesheet', async () => {
      overrideLegacyBrand('.tenant');
      expect(await primaryButtonBg('tenant')).toBe(CUSTOMER_BRAND);
    });

    it('does not apply scoped legacy overrides once the modern stylesheet is loaded', async () => {
      loadModernColors();
      overrideLegacyBrand('.tenant');
      expect(await primaryButtonBg('tenant')).toBe(BRAND_DEFAULT);
    });
  });
});
