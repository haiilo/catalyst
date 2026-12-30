import { afterEach, describe, it, expect } from 'vitest';
import { render, h } from '@stencil/vitest';
import darkColorsCss from '@haiilo/catalyst-tokens/dist/css/color-dark.css?raw';

const BRAND_DEFAULT = 'rgb(0, 129, 148)';
const BRAND_DARK = 'rgb(45, 179, 195)';
const CUSTOMER_BRAND = 'rgb(91, 94, 219)';
const TEAM_OVERRIDE = 'rgb(200, 60, 90)';
const CUSTOMER_BRAND_DARK = 'rgb(160, 162, 240)';

const injected: HTMLElement[] = [];

function addStyle(css: string): void {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);
  injected.push(style);
}

function loadDarkColors(): void {
  addStyle(darkColorsCss);
}

function overrideLegacyBrand(selector = ':root'): void {
  addStyle(`${selector} { --cat-primary-bg: 91, 94, 219; }`);
}

function useDarkScheme(): void {
  document.documentElement.style.colorScheme = 'dark';
}

async function primaryButton(wrapperClass?: string): Promise<Element> {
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
  return inner;
}

async function primaryButtonBg(wrapperClass?: string): Promise<string> {
  return getComputedStyle(await primaryButton(wrapperClass)).backgroundColor;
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
    it('keeps the legacy color without the dark stylesheet', async () => {
      expect(await primaryButtonBg()).toBe(BRAND_DEFAULT);
    });

    it('applies legacy triplet overrides without the dark stylesheet', async () => {
      overrideLegacyBrand();
      expect(await primaryButtonBg()).toBe(CUSTOMER_BRAND);
    });

    it('stays visually identical in light mode with the dark stylesheet', async () => {
      loadDarkColors();
      expect(await primaryButtonBg()).toBe(BRAND_DEFAULT);
    });

    it('bridges legacy triplet overrides into the modern colors', async () => {
      loadDarkColors();
      overrideLegacyBrand();
      expect(await primaryButtonBg()).toBe(CUSTOMER_BRAND);
    });

    it('switches to the dark value with color-scheme: dark', async () => {
      loadDarkColors();
      useDarkScheme();
      expect(await primaryButtonBg()).toBe(BRAND_DARK);
    });

    it('ignores a legacy brand override in dark mode', async () => {
      loadDarkColors();
      overrideLegacyBrand();
      useDarkScheme();
      expect(await primaryButtonBg()).toBe(BRAND_DARK);
    });

    it('applies scoped legacy overrides without the dark stylesheet', async () => {
      overrideLegacyBrand('.tenant');
      expect(await primaryButtonBg('tenant')).toBe(CUSTOMER_BRAND);
    });

    it('applies scoped legacy overrides with the dark stylesheet', async () => {
      loadDarkColors();
      overrideLegacyBrand('.tenant');
      expect(await primaryButtonBg('tenant')).toBe(CUSTOMER_BRAND);
    });
  });

  describe('override patterns used by consumers', () => {
    it('applies the customer brand mapped from app theme variables', async () => {
      loadDarkColors();
      addStyle(':root { --btn-primary-bg-rgb: 91, 94, 219; --cat-primary-bg: var(--btn-primary-bg-rgb); }');
      expect(await primaryButtonBg()).toBe(CUSTOMER_BRAND);
    });

    it('applies a legacy triplet override on a wrapper element', async () => {
      loadDarkColors();
      overrideLegacyBrand(':root');
      addStyle('.btn-color-override { --cat-primary-bg: 200, 60, 90; }');
      expect(await primaryButtonBg('btn-color-override')).toBe(TEAM_OVERRIDE);
    });

    it('applies a legacy triplet override on the cat-button element', async () => {
      loadDarkColors();
      addStyle('cat-button { --cat-primary-bg: 200, 60, 90; }');
      expect(await primaryButtonBg()).toBe(TEAM_OVERRIDE);
    });

    it('applies a full color override on :root', async () => {
      loadDarkColors();
      addStyle(':root { --cat-color-primary-bg: #5b5edb; }');
      expect(await primaryButtonBg()).toBe(CUSTOMER_BRAND);
    });

    it('applies a full color override on a wrapper element in light mode', async () => {
      loadDarkColors();
      addStyle('.area { --cat-color-primary-bg: light-dark(#5b5edb, #a0a2f0); }');
      expect(await primaryButtonBg('area')).toBe(CUSTOMER_BRAND);
    });

    it('applies a full color override on a wrapper element in dark mode', async () => {
      loadDarkColors();
      useDarkScheme();
      addStyle('.area { --cat-color-primary-bg: light-dark(#5b5edb, #a0a2f0); }');
      expect(await primaryButtonBg('area')).toBe(CUSTOMER_BRAND_DARK);
    });

    it('uses the dark value for a legacy triplet override on a wrapper in dark mode', async () => {
      loadDarkColors();
      useDarkScheme();
      addStyle('.btn-color-override { --cat-primary-bg: 200, 60, 90; }');
      expect(await primaryButtonBg('btn-color-override')).toBe(BRAND_DARK);
    });

    it('keeps a subtree light with color-scheme: light while the page is dark', async () => {
      loadDarkColors();
      useDarkScheme();
      addStyle('.color-scheme-light { color-scheme: light; }');
      expect(await primaryButtonBg('color-scheme-light')).toBe(BRAND_DEFAULT);
    });

    it('restores the light default in a light subtree that resets a legacy override', async () => {
      loadDarkColors();
      useDarkScheme();
      overrideLegacyBrand();
      addStyle('.color-scheme-light { color-scheme: light; --cat-primary-bg: initial; }');
      expect(await primaryButtonBg('color-scheme-light')).toBe(BRAND_DEFAULT);
    });

    it('applies ::part(button) styles from outside', async () => {
      loadDarkColors();
      addStyle(
        'cat-button::part(button) { background-color: rgb(1, 2, 3); border-radius: 999px; padding-left: 20px; }'
      );
      const style = getComputedStyle(await primaryButton());
      expect(style.backgroundColor).toBe('rgb(1, 2, 3)');
      expect(style.borderTopLeftRadius).toBe('999px');
      expect(style.paddingLeft).toBe('20px');
    });
  });
});
