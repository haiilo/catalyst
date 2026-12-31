import { afterEach, beforeEach, describe, it, expect } from 'vitest';
import { render, h } from '@stencil/vitest';
import darkColorsCss from '@haiilo/catalyst-tokens/dist/css/color-dark.css?raw';
import overridesCss from './color-scheme.mixins.e2e.fixture.scss?inline';

type Scheme = 'light' | 'dark';

const PAGE_LIGHT = '1, 1, 1';
const PAGE_DARK = '2, 2, 2';
const WRAPPER_LIGHT = '3, 3, 3';
const WRAPPER_DARK = '4, 4, 4';

const injected: HTMLElement[] = [];

function addStyle(css: string): void {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);
  injected.push(style);
}

// Renders a probe inside an optional area with its own scheme, on a page with the given scheme.
async function background(page: Scheme, area?: Scheme, wrapper = false): Promise<string> {
  document.documentElement.dataset.catScheme = page;
  const { root } = await render(
    <div data-cat-scheme={area}>
      <div class={wrapper ? 'scheme-wrapper' : undefined}>
        <span class="probe">Probe</span>
      </div>
    </div>
  );
  const probe = root.querySelector('.probe');
  if (!probe) {
    throw new Error('the probe was not rendered');
  }
  return getComputedStyle(probe).getPropertyValue('--cat-bg').trim();
}

describe('scheme-colors', () => {
  beforeEach(() => {
    // The dark stylesheet is layered and loaded last: the overrides still win.
    addStyle(overridesCss);
    addStyle(darkColorsCss);
  });

  afterEach(() => {
    injected.splice(0).forEach(style => style.remove());
    delete document.documentElement.dataset.catScheme;
  });

  describe('at the top level', () => {
    it('applies the light value on a light page', async () => {
      expect(await background('light')).toBe(PAGE_LIGHT);
    });

    it('applies the dark value on a dark page', async () => {
      expect(await background('dark')).toBe(PAGE_DARK);
    });

    it('applies the dark value in a dark area on a light page', async () => {
      expect(await background('light', 'dark')).toBe(PAGE_DARK);
    });

    it('keeps the light value in a light area on a dark page', async () => {
      expect(await background('dark', 'light')).toBe(PAGE_LIGHT);
    });
  });

  describe('on a selector', () => {
    it('applies the light value on a light page', async () => {
      expect(await background('light', undefined, true)).toBe(WRAPPER_LIGHT);
    });

    it('applies the dark value on a dark page', async () => {
      expect(await background('dark', undefined, true)).toBe(WRAPPER_DARK);
    });

    it('applies the dark value in a dark area on a light page', async () => {
      expect(await background('light', 'dark', true)).toBe(WRAPPER_DARK);
    });

    it('keeps the light value in a light area on a dark page', async () => {
      expect(await background('dark', 'light', true)).toBe(WRAPPER_LIGHT);
    });
  });
});
