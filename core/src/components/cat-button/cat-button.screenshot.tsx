import { describe, it, expect, afterEach, beforeEach } from 'vitest';
import { render, h } from '@stencil/vitest';
import { page } from '@vitest/browser/context';
import darkColorsCss from '@haiilo/catalyst-tokens/dist/css/color-dark.css?raw';
import highContrastCss from '@haiilo/catalyst-tokens/dist/css/color-high-contrast.css?raw';
import themeNextCss from '@haiilo/catalyst-tokens/dist/css/theme-next.css?raw';

const COLORS = ['secondary', 'primary', 'danger', 'info', 'success', 'warning'] as const;
const VARIANTS = ['outlined', 'filled', 'text', 'link'] as const;
type Color = (typeof COLORS)[number];
type Variant = (typeof VARIANTS)[number];
const STATES = ['default', 'active', 'disabled'] as const;

const SCHEMES = ['light', 'dark'] as const;
type Scheme = (typeof SCHEMES)[number];

const SCHEME_SURFACE = (scheme: Scheme) => ({
  colorScheme: scheme,
  background: 'light-dark(#ffffff, var(--cat-dark-bg-surface))',
  color: 'light-dark(#1b1f26, var(--cat-dark-font-color-base))'
});

// Canvas color resolved like cat-color('color.ui.background.canvas'), so theme and mode values show.
const CANVAS =
  'var(--cat-color-bg, light-dark(rgb(var(--cat-bg, 242, 244, 247)), var(--cat-dark-bg, rgb(var(--cat-bg, 242, 244, 247)))))';

const THEME_CELL = (scheme: Scheme) => ({
  colorScheme: scheme,
  background: CANVAS,
  color: 'light-dark(#1b1f26, var(--cat-dark-font-color-base))',
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  padding: '8px'
});

const COLORS_VARIANTS_MATRIX: [Variant, Color][] = VARIANTS.flatMap(v => COLORS.map(c => [v, c] as [Variant, Color]));

describe('cat-button', () => {
  afterEach(async () => {
    // Reset mouse position after each test to prevent hover state leaking into the next test.
    await page.elementLocator(document.body).hover();
  });

  it.each(COLORS_VARIANTS_MATRIX)('%s %s hover', async (variant, color) => {
    const { root } = await render(
      <div style={{ padding: '10px', display: 'inline-block' }}>
        <cat-button variant={variant} color={color}>
          {variant} {color} hover
        </cat-button>
      </div>
    );
    await page.elementLocator(root.querySelector('cat-button')!).hover();
    await expect(root).toMatchScreenshot();
  });

  it.each(VARIANTS)('%s colors and states', async variant => {
    const { root } = await render(
      <div
        style={{
          padding: '10px',
          display: 'inline-grid',
          gridTemplateColumns: `auto repeat(${STATES.length}, auto)`,
          alignItems: 'center',
          gap: '8px'
        }}
      >
        <span></span>
        {STATES.map(state => (
          <span key={state}>{state}</span>
        ))}
        {COLORS.flatMap(color => [
          <span key={color}>{color}</span>,
          ...STATES.map(state => (
            <cat-button
              key={`${color}-${state}`}
              variant={variant}
              color={color}
              active={state === 'active'}
              disabled={state === 'disabled'}
            >
              Button
            </cat-button>
          ))
        ])}
      </div>
    );
    await expect(root).toMatchScreenshot();
  });

  it('outlined primary custom', async () => {
    const { root } = await render(
      <div style={{ padding: '10px', display: 'inline-block' }}>
        <cat-button variant="outlined" color="primary">
          Outlined Primary Custom
        </cat-button>
      </div>
    );
    (root as HTMLElement).style.setProperty('--cat-primary-text', '91, 94, 219');
    (root as HTMLElement).style.setProperty('--cat-primary-text-hover', '78, 81, 191');
    (root as HTMLElement).style.setProperty('--cat-primary-text-active', '65, 67, 159');
    (root as HTMLElement).style.setProperty('--cat-primary-bg-outlined', '253, 212, 212');
    await expect(root).toMatchScreenshot();
  });

  it('sizes', async () => {
    const { root } = await render(
      <div style={{ padding: '10px', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
        {(['xs', 's', 'm', 'l', 'xl'] as const).map(size => (
          <cat-button key={size} size={size}>
            {size}
          </cat-button>
        ))}
      </div>
    );
    await expect(root).toMatchScreenshot();
  });

  it('content and shape', async () => {
    const { root } = await render(
      <div
        style={{
          padding: '10px',
          display: 'inline-flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '8px',
          width: '360px'
        }}
      >
        <cat-button loading>Loading</cat-button>
        <cat-button icon="$cat:select-open">With Icon</cat-button>
        <cat-button icon="$cat:select-open" iconRight>
          Icon Right
        </cat-button>
        <cat-button icon="$cat:select-open" iconOnly />
        <cat-button round>Round</cat-button>
        <cat-button url="https://example.com">Link Button</cat-button>
      </div>
    );
    await expect(root).toMatchScreenshot();
  });
  describe('color modes', () => {
    const injected: HTMLStyleElement[] = [];

    function addStyle(css: string): void {
      const style = document.createElement('style');
      style.textContent = css;
      document.head.appendChild(style);
      injected.push(style);
    }

    beforeEach(() => {
      addStyle(darkColorsCss);
    });

    afterEach(() => {
      injected.splice(0).forEach(style => style.remove());
    });

    it.each(VARIANTS)('%s colors and states dark', async variant => {
      const { root } = await render(
        <div
          style={{
            ...SCHEME_SURFACE('dark'),
            padding: '10px',
            display: 'inline-grid',
            gridTemplateColumns: `auto repeat(${STATES.length}, auto)`,
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <span></span>
          {STATES.map(state => (
            <span key={state}>{state}</span>
          ))}
          {COLORS.flatMap(color => [
            <span key={color}>{color}</span>,
            ...STATES.map(state => (
              <cat-button
                key={`${color}-${state}`}
                variant={variant}
                color={color}
                active={state === 'active'}
                disabled={state === 'disabled'}
              >
                Button
              </cat-button>
            ))
          ])}
        </div>
      );
      await expect(root).toMatchScreenshot();
    });

    it('override patterns light and dark', async () => {
      addStyle(`
        .legacy-wrapper { --cat-primary-bg: 200, 60, 90; }
        .legacy-element cat-button { --cat-secondary-bg: 30, 120, 60; }
        .full-color-wrapper { --cat-color-primary-bg: light-dark(#5b5edb, #a0a2f0); }
        .part-styling cat-button::part(button) { border-radius: 999px; padding-left: 20px; padding-right: 20px; }
      `);
      const patterns = [
        { name: 'default', className: '', color: 'primary' },
        { name: 'legacy override on wrapper', className: 'legacy-wrapper', color: 'primary' },
        { name: 'legacy override on cat-button', className: 'legacy-element', color: 'secondary' },
        { name: 'full color override on wrapper', className: 'full-color-wrapper', color: 'primary' },
        { name: '::part(button) styling', className: 'part-styling', color: 'primary' }
      ] as const;
      const { root } = await render(
        <div style={{ padding: '10px', display: 'inline-grid', gridTemplateColumns: 'auto auto', gap: '4px 8px' }}>
          {patterns.flatMap(pattern => [
            <span key={pattern.name} style={{ gridColumn: '1 / -1' }}>
              {pattern.name}
            </span>,
            ...SCHEMES.map(scheme => (
              <div
                key={`${pattern.name}-${scheme}`}
                class={pattern.className}
                style={{ ...SCHEME_SURFACE(scheme), display: 'flex', gap: '8px', padding: '8px' }}
              >
                <cat-button variant="filled" color={pattern.color}>
                  {scheme}
                </cat-button>
                <cat-button variant="outlined" color={pattern.color}>
                  {scheme}
                </cat-button>
              </div>
            ))
          ])}
        </div>
      );
      await expect(root).toMatchScreenshot();
    });

    it('customer brand on root light and dark', async () => {
      addStyle(
        ':root { --btn-primary-bg-rgb: 91, 94, 219; --cat-primary-bg: var(--btn-primary-bg-rgb); --cat-primary-text: var(--btn-primary-bg-rgb); }'
      );
      const { root } = await render(
        <div style={{ padding: '10px', display: 'inline-flex', flexDirection: 'column', gap: '8px' }}>
          {SCHEMES.map(scheme => (
            <div key={scheme} style={{ ...SCHEME_SURFACE(scheme), display: 'flex', gap: '8px', padding: '8px' }}>
              <cat-button variant="filled" color="primary">
                {scheme}
              </cat-button>
              <cat-button variant="outlined" color="primary">
                {scheme}
              </cat-button>
              <cat-button variant="text" color="primary">
                {scheme}
              </cat-button>
            </div>
          ))}
        </div>
      );
      await expect(root).toMatchScreenshot();
    });
  });
  describe('high contrast', () => {
    const CONTRASTS = ['default', 'more'] as const;
    const injected: HTMLStyleElement[] = [];

    beforeEach(() => {
      [darkColorsCss, highContrastCss].forEach(css => {
        const style = document.createElement('style');
        style.textContent = css;
        document.head.appendChild(style);
        injected.push(style);
      });
    });

    afterEach(() => {
      injected.splice(0).forEach(style => style.remove());
      delete document.documentElement.dataset.catContrast;
    });

    it.each(CONTRASTS)('%s contrast light and dark', async contrast => {
      document.documentElement.dataset.catContrast = contrast === 'more' ? 'more' : 'no-preference';
      const { root } = await render(
        <div style={{ padding: '10px', display: 'inline-flex', flexDirection: 'column', gap: '8px' }}>
          {SCHEMES.map(scheme => (
            <div key={scheme} style={{ ...SCHEME_SURFACE(scheme), display: 'flex', gap: '8px', padding: '8px' }}>
              <cat-button variant="filled" color="primary">
                Filled
              </cat-button>
              <cat-button variant="outlined" color="primary">
                Outlined
              </cat-button>
              <cat-button variant="text" color="primary">
                Text
              </cat-button>
              <cat-button variant="outlined" color="secondary">
                Outlined
              </cat-button>
              <cat-button variant="outlined" color="secondary" disabled>
                Disabled
              </cat-button>
            </div>
          ))}
        </div>
      );
      await expect(root).toMatchScreenshot();
    });
  });

  describe('themes', () => {
    const THEMES = ['legacy', 'next'] as const;
    const injected: HTMLStyleElement[] = [];

    function addStyle(css: string): void {
      const style = document.createElement('style');
      style.textContent = css;
      document.head.appendChild(style);
      injected.push(style);
    }

    async function useTheme(theme: (typeof THEMES)[number]): Promise<void> {
      if (theme !== 'legacy') {
        document.documentElement.dataset.catTheme = theme;
      }
      await document.fonts.load("1em 'Source Sans 3'");
      await document.fonts.ready;
    }

    beforeEach(() => {
      addStyle(darkColorsCss);
      addStyle(themeNextCss);
    });

    afterEach(() => {
      injected.splice(0).forEach(style => style.remove());
      delete document.documentElement.dataset.catTheme;
    });

    it.each(THEMES)('%s theme light and dark', async theme => {
      await useTheme(theme);
      const { root } = await render(
        <div style={{ padding: '10px', display: 'inline-flex', flexDirection: 'column', gap: '8px' }}>
          {SCHEMES.map(scheme => (
            <div key={scheme} style={THEME_CELL(scheme)}>
              <span>{scheme}</span>
              <cat-button variant="filled" color="primary">
                Filled
              </cat-button>
              <cat-button variant="outlined" color="secondary">
                Outlined
              </cat-button>
              <cat-button variant="text" color="primary">
                Text
              </cat-button>
            </div>
          ))}
        </div>
      );
      await expect(root).toMatchScreenshot();
    });

    it('next theme keeps consumer overrides', async () => {
      addStyle(':root { --cat-primary-bg: 91, 94, 219; --cat-bg: 230, 240, 255; }');
      addStyle('.team-override { --cat-primary-bg: 200, 60, 90; --cat-bg: 255, 236, 240; }');
      await useTheme('next');
      const rows = [
        { name: 'customer brand and canvas on :root', className: '' },
        { name: 'team override on wrapper', className: 'team-override' }
      ];
      const { root } = await render(
        <div style={{ padding: '10px', display: 'inline-grid', gridTemplateColumns: 'auto auto', gap: '4px 8px' }}>
          {rows.flatMap(row => [
            <span key={row.name} style={{ gridColumn: '1 / -1' }}>
              {row.name}
            </span>,
            ...SCHEMES.map(scheme => (
              <div key={`${row.name}-${scheme}`} class={row.className} style={THEME_CELL(scheme)}>
                <cat-button variant="filled" color="primary">
                  {scheme}
                </cat-button>
                <cat-button variant="outlined" color="primary">
                  {scheme}
                </cat-button>
              </div>
            ))
          ])}
        </div>
      );
      await expect(root).toMatchScreenshot();
    });
  });
});
