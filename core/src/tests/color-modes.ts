import darkColorsCss from '@haiilo/catalyst-tokens/dist/css/color-dark.css?raw';
import highContrastCss from '@haiilo/catalyst-tokens/dist/css/color-high-contrast.css?raw';
import themeNextCss from '@haiilo/catalyst-tokens/dist/css/theme-next.css?raw';

interface ColorModeSettings {
  scheme: 'light' | 'dark';
  contrast: 'more' | 'no-preference';
  theme?: 'next';
}

// The modes and the theme a consuming app can switch on, beyond the default light look.
const SETTINGS = {
  dark: { scheme: 'dark', contrast: 'no-preference' },
  'high contrast light': { scheme: 'light', contrast: 'more' },
  'high contrast dark': { scheme: 'dark', contrast: 'more' },
  'next light': { scheme: 'light', contrast: 'no-preference', theme: 'next' },
  'next dark': { scheme: 'dark', contrast: 'no-preference', theme: 'next' }
} as const satisfies Record<string, ColorModeSettings>;

export type ColorMode = keyof typeof SETTINGS;

export const COLOR_MODES = Object.keys(SETTINGS) as ColorMode[];

const NEXT_FONT = "1em 'Source Sans 3'";

const injected: HTMLStyleElement[] = [];

/**
 * Loads the generated mode and theme stylesheets and switches the page to the
 * given mode, the way a consuming app does: with attributes on the root.
 *
 * Scheme and contrast are always set, so the operating system setting of the
 * machine that runs the test never decides how a reference image looks.
 */
export async function useColorMode(mode: ColorMode): Promise<void> {
  const settings: ColorModeSettings = SETTINGS[mode];
  [darkColorsCss, themeNextCss, highContrastCss].forEach(css => {
    const style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);
    injected.push(style);
  });
  const { dataset } = document.documentElement;
  dataset.catScheme = settings.scheme;
  dataset.catContrast = settings.contrast;
  if (settings.theme) {
    dataset.catTheme = settings.theme;
    // The theme switches the font: wait for it, or the screenshot shows the fallback font.
    await document.fonts.load(NEXT_FONT);
    if (!document.fonts.check(NEXT_FONT)) {
      throw new Error('the font of the next theme was not loaded');
    }
  }
}

/** Removes what `useColorMode` added. Call it in `afterEach`. */
export function resetColorMode(): void {
  injected.splice(0).forEach(style => style.remove());
  const { dataset } = document.documentElement;
  delete dataset.catScheme;
  delete dataset.catContrast;
  delete dataset.catTheme;
}
