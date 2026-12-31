import { afterEach, describe, it, expect } from 'vitest';
import { render, h } from '@stencil/vitest';
import darkColorsCss from '@haiilo/catalyst-tokens/dist/css/color-dark.css?raw';
import highContrastCss from '@haiilo/catalyst-tokens/dist/css/color-high-contrast.css?raw';
import schemeColorsCss from './cat-button.e2e.fixture.scss?inline';

const BRAND_DEFAULT = 'rgb(0, 129, 148)';
const BRAND_HIGH_CONTRAST = 'rgb(23, 91, 99)';
const BRAND_HIGH_CONTRAST_DARK = 'rgb(45, 179, 195)';
const SURFACE_LIGHT = 'rgb(255, 255, 255)';
const SURFACE_DARK = 'rgb(45, 49, 55)';
const CUSTOMER_BRAND = 'rgb(91, 94, 219)';
const TEAM_OVERRIDE = 'rgb(200, 60, 90)';
const CUSTOMER_BRAND_DARK = 'rgb(160, 162, 240)';
const TEAM_OVERRIDE_DARK = 'rgb(90, 30, 45)';
const WRAPPER_OVERRIDE = 'rgb(10, 120, 60)';
const WRAPPER_OVERRIDE_DARK = 'rgb(5, 60, 30)';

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

function loadHighContrast(): void {
  addStyle(highContrastCss);
}

// Overrides written with the scheme-colors mixin: page-wide and on .scheme-wrapper.
function loadSchemeColorOverrides(): void {
  addStyle(schemeColorsCss);
}

function overrideLegacyBrand(selector = ':root'): void {
  addStyle(`${selector} { --cat-primary-bg: 91, 94, 219; }`);
}

function overrideLegacyOutlinedBg(selector = ':root'): void {
  addStyle(`${selector} { --cat-primary-bg-outlined: 200, 60, 90; }`);
}

function useHighContrast(value = 'more'): void {
  document.documentElement.dataset.catContrast = value;
}

function useDarkScheme(): void {
  document.documentElement.dataset.catScheme = 'dark';
}

type Scheme = 'light' | 'dark';

async function primaryButton(
  wrapperClass?: string,
  variant: 'filled' | 'outlined' = 'filled',
  wrapperScheme?: Scheme
): Promise<Element> {
  const button = (
    <cat-button color="primary" variant={variant}>
      Save
    </cat-button>
  );
  const { root } = await render(
    wrapperClass ? (
      <div class={wrapperClass} data-cat-scheme={wrapperScheme}>
        {button}
      </div>
    ) : (
      button
    )
  );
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

// The outlined background has a dark value; the brand (filled background) has none.
async function outlinedButtonBg(wrapperClass?: string, wrapperScheme?: Scheme): Promise<string> {
  return getComputedStyle(await primaryButton(wrapperClass, 'outlined', wrapperScheme)).backgroundColor;
}

// An outlined button in a wrapper that sits inside an area with its own color scheme.
async function outlinedButtonBgInArea(areaScheme: Scheme, wrapperClass: string): Promise<string> {
  const { root } = await render(
    <div data-cat-scheme={areaScheme}>
      <div class={wrapperClass}>
        <cat-button color="primary" variant="outlined">
          Save
        </cat-button>
      </div>
    </div>
  );
  const inner = root.querySelector('cat-button')?.shadowRoot?.querySelector('.cat-button-primary');
  if (!inner) {
    throw new Error('cat-button did not render its inner button');
  }
  return getComputedStyle(inner).backgroundColor;
}

// A consumer element that reads a Catalyst color in its own CSS, as consumers do today.
async function consumerSurfaceBg(scheme?: Scheme): Promise<string> {
  const { root } = await render(
    <div data-cat-scheme={scheme}>
      <div class="consumer-panel" style={{ background: 'rgb(var(--cat-bg-surface, 255, 255, 255))' }}></div>
    </div>
  );
  const panel = root.querySelector('.consumer-panel');
  if (!panel) {
    throw new Error('consumer panel did not render');
  }
  return getComputedStyle(panel).backgroundColor;
}

describe('cat-button', () => {
  afterEach(() => {
    injected.splice(0).forEach(element => element.remove());
    delete document.documentElement.dataset.catScheme;
    delete document.documentElement.dataset.catContrast;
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

    it('switches to the dark value with data-cat-scheme="dark"', async () => {
      loadDarkColors();
      useDarkScheme();
      expect(await outlinedButtonBg()).toBe(SURFACE_DARK);
    });

    it('switches a subtree to the dark value on a light page', async () => {
      loadDarkColors();
      expect(await outlinedButtonBg('area', 'dark')).toBe(SURFACE_DARK);
    });

    it('lets a legacy override replace the dark value in dark mode', async () => {
      loadDarkColors();
      overrideLegacyOutlinedBg();
      useDarkScheme();
      expect(await outlinedButtonBg()).toBe(TEAM_OVERRIDE);
    });

    it('keeps the brand in dark mode while it has no dark value', async () => {
      loadDarkColors();
      useDarkScheme();
      expect(await primaryButtonBg()).toBe(BRAND_DEFAULT);
    });

    it('keeps a legacy brand override in dark mode while the brand has no dark value', async () => {
      loadDarkColors();
      overrideLegacyBrand();
      useDarkScheme();
      expect(await primaryButtonBg()).toBe(CUSTOMER_BRAND);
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

    it('lets a legacy override on a wrapper replace the dark value in dark mode', async () => {
      loadDarkColors();
      useDarkScheme();
      overrideLegacyOutlinedBg('.btn-color-override');
      expect(await outlinedButtonBg('btn-color-override')).toBe(TEAM_OVERRIDE);
    });

    it('keeps a legacy brand override on a wrapper in dark mode while the brand has no dark value', async () => {
      loadDarkColors();
      useDarkScheme();
      addStyle('.btn-color-override { --cat-primary-bg: 200, 60, 90; }');
      expect(await primaryButtonBg('btn-color-override')).toBe(TEAM_OVERRIDE);
    });

    it('keeps a subtree light with data-cat-scheme="light" while the page is dark', async () => {
      loadDarkColors();
      useDarkScheme();
      expect(await outlinedButtonBg('area', 'light')).toBe(SURFACE_LIGHT);
    });

    it('drops a legacy override set on :root inside a light subtree', async () => {
      loadDarkColors();
      useDarkScheme();
      overrideLegacyOutlinedBg();
      expect(await outlinedButtonBg('area', 'light')).toBe(SURFACE_LIGHT);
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

  describe('overrides written with the scheme-colors mixin', () => {
    it('applies the light value in light mode', async () => {
      loadDarkColors();
      loadSchemeColorOverrides();
      expect(await outlinedButtonBg()).toBe(TEAM_OVERRIDE);
    });

    it('applies the dark value in dark mode', async () => {
      loadDarkColors();
      useDarkScheme();
      loadSchemeColorOverrides();
      expect(await outlinedButtonBg()).toBe(TEAM_OVERRIDE_DARK);
    });

    it('applies the dark value in a dark subtree on a light page', async () => {
      loadDarkColors();
      loadSchemeColorOverrides();
      expect(await outlinedButtonBg('area', 'dark')).toBe(TEAM_OVERRIDE_DARK);
    });

    it('keeps the light value inside a light subtree on a dark page', async () => {
      loadDarkColors();
      useDarkScheme();
      loadSchemeColorOverrides();
      expect(await outlinedButtonBg('area', 'light')).toBe(TEAM_OVERRIDE);
    });

    it('applies regardless of stylesheet order', async () => {
      loadSchemeColorOverrides();
      loadDarkColors();
      useDarkScheme();
      expect(await outlinedButtonBg()).toBe(TEAM_OVERRIDE_DARK);
    });

    it('applies a wrapper override in light mode', async () => {
      loadDarkColors();
      loadSchemeColorOverrides();
      expect(await outlinedButtonBg('scheme-wrapper')).toBe(WRAPPER_OVERRIDE);
    });

    it('applies the dark value of a wrapper override in dark mode', async () => {
      loadDarkColors();
      useDarkScheme();
      loadSchemeColorOverrides();
      expect(await outlinedButtonBg('scheme-wrapper')).toBe(WRAPPER_OVERRIDE_DARK);
    });

    it('applies the dark value of a wrapper override inside a dark subtree', async () => {
      loadDarkColors();
      loadSchemeColorOverrides();
      expect(await outlinedButtonBgInArea('dark', 'scheme-wrapper')).toBe(WRAPPER_OVERRIDE_DARK);
    });

    it('keeps the light value of a wrapper override inside a light subtree on a dark page', async () => {
      loadDarkColors();
      useDarkScheme();
      loadSchemeColorOverrides();
      expect(await outlinedButtonBgInArea('light', 'scheme-wrapper')).toBe(WRAPPER_OVERRIDE);
    });
  });

  describe('colors read by consumers in their own CSS', () => {
    it('reads the light value in light mode', async () => {
      loadDarkColors();
      expect(await consumerSurfaceBg()).toBe(SURFACE_LIGHT);
    });

    it('follows dark mode without changes on the consumer side', async () => {
      loadDarkColors();
      useDarkScheme();
      expect(await consumerSurfaceBg()).toBe(SURFACE_DARK);
    });

    it('follows a dark subtree on a light page', async () => {
      loadDarkColors();
      expect(await consumerSurfaceBg('dark')).toBe(SURFACE_DARK);
    });

    it('follows a light subtree on a dark page', async () => {
      loadDarkColors();
      useDarkScheme();
      expect(await consumerSurfaceBg('light')).toBe(SURFACE_LIGHT);
    });
  });

  describe('high contrast', () => {
    it('changes nothing while high contrast is not requested', async () => {
      loadDarkColors();
      loadHighContrast();
      useHighContrast('no-preference');
      expect(await primaryButtonBg()).toBe(BRAND_DEFAULT);
    });

    it('applies the high-contrast value with data-cat-contrast="more"', async () => {
      loadDarkColors();
      loadHighContrast();
      useHighContrast();
      expect(await primaryButtonBg()).toBe(BRAND_HIGH_CONTRAST);
    });

    it('applies the dark high-contrast value in dark mode', async () => {
      loadDarkColors();
      loadHighContrast();
      useHighContrast();
      useDarkScheme();
      expect(await primaryButtonBg()).toBe(BRAND_HIGH_CONTRAST_DARK);
    });

    it('wins over the theme and mode layers regardless of stylesheet order', async () => {
      loadHighContrast();
      loadDarkColors();
      addStyle('@layer catalyst.theme { :root:root:root { --cat-primary-bg: 1, 2, 3; } }');
      useHighContrast();
      expect(await primaryButtonBg()).toBe(BRAND_HIGH_CONTRAST);
    });

    it('lets a legacy consumer override win over high contrast', async () => {
      loadDarkColors();
      loadHighContrast();
      overrideLegacyBrand();
      useHighContrast();
      expect(await primaryButtonBg()).toBe(CUSTOMER_BRAND);
    });

    it('lets a full color consumer override win over high contrast in dark mode', async () => {
      loadDarkColors();
      loadHighContrast();
      addStyle('.area { --cat-color-primary-bg: light-dark(#5b5edb, #a0a2f0); }');
      useHighContrast();
      useDarkScheme();
      expect(await primaryButtonBg('area')).toBe(CUSTOMER_BRAND_DARK);
    });
  });
});
