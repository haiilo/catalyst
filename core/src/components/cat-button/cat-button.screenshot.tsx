import { describe, it, expect, afterEach } from 'vitest';
import { render, h } from '@stencil/vitest';
import { page } from '@vitest/browser/context';
import { COLOR_MODES, resetColorMode, useColorMode } from '../../tests/color-modes';

const COLORS = ['secondary', 'primary', 'danger', 'info', 'success', 'warning'] as const;
const VARIANTS = ['outlined', 'filled', 'text', 'link'] as const;
type Color = (typeof COLORS)[number];
type Variant = (typeof VARIANTS)[number];
const STATES = ['default', 'active', 'disabled'] as const;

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
    afterEach(() => resetColorMode());

    it.each(COLOR_MODES)('%s', async mode => {
      await useColorMode(mode);
      const { root } = await render(
        <div
          style={{
            padding: '10px',
            display: 'inline-grid',
            gridTemplateColumns: `auto repeat(${VARIANTS.length}, auto)`,
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <span></span>
          {VARIANTS.map(variant => (
            <span key={variant}>{variant}</span>
          ))}
          {COLORS.flatMap(color => [
            <span key={color}>{color}</span>,
            ...VARIANTS.map(variant => (
              <cat-button key={`${color}-${variant}`} variant={variant} color={color}>
                Save
              </cat-button>
            ))
          ])}
          <span>disabled</span>
          {VARIANTS.map(variant => (
            <cat-button key={variant} variant={variant} disabled>
              Save
            </cat-button>
          ))}
        </div>
      );
      await expect(root).toMatchScreenshot();
    });
  });
});
