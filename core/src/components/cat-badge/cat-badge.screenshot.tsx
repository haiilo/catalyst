import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { h, render, waitForStable } from '@stencil/vitest';
import { page } from '@vitest/browser/context';
import { COLOR_MODES, resetColorMode, useColorMode } from '../../tests/color-modes';

const VARIANTS = ['filled', 'outlined'] as const;
const COLORS = ['primary', 'secondary', 'info', 'success', 'warning', 'danger'] as const;
const SIZES = ['xs', 's', 'm', 'l', 'xl'] as const;

let defaultViewport: { width: number; height: number } | undefined;
let shouldRestoreViewport = false;

describe('cat-badge', () => {
  beforeAll(() => {
    defaultViewport = { width: window.innerWidth, height: window.innerHeight };
  });

  afterEach(async () => {
    if (shouldRestoreViewport && defaultViewport) {
      await page.viewport(defaultViewport.width, defaultViewport.height);
      shouldRestoreViewport = false;
    }
  });

  it.each(VARIANTS)('%s colors and sizes', async variant => {
    const { root } = await render(
      <div
        style={{
          padding: '10px',
          display: 'inline-grid',
          gridTemplateColumns: `auto repeat(${SIZES.length}, auto)`,
          alignItems: 'center',
          justifyItems: 'start',
          gap: '8px'
        }}
      >
        <span></span>
        {SIZES.map(size => (
          <span key={size}>{size}</span>
        ))}
        {COLORS.flatMap(color => [
          <span key={color}>{color}</span>,
          ...SIZES.map(size => (
            <cat-badge key={`${color}-${size}`} variant={variant} color={color} size={size}>
              New
            </cat-badge>
          ))
        ])}
      </div>
    );

    await expect(root).toMatchScreenshot();
  });

  it('round, icons and truncated text', async () => {
    const { root } = await render(
      <div
        style={{
          padding: '10px',
          display: 'inline-grid',
          gridTemplateColumns: 'auto auto',
          alignItems: 'center',
          justifyItems: 'start',
          gap: '8px 16px'
        }}
      >
        <span>round</span>
        <span style={{ display: 'inline-flex', gap: '8px' }}>
          <cat-badge round>Round</cat-badge>
          <cat-badge round variant="outlined">
            Round
          </cat-badge>
        </span>
        <span>round sizes</span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
          {SIZES.map(size => (
            <cat-badge key={size} round size={size}>
              1
            </cat-badge>
          ))}
        </span>
        <span>icon</span>
        <cat-badge icon="star-filled">Icon</cat-badge>
        <span>icon sizes</span>
        <span style={{ display: 'inline-flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', width: '250px' }}>
          {SIZES.map(size => (
            <cat-badge key={size} icon="star-filled" size={size}>
              {size}
            </cat-badge>
          ))}
        </span>
        <span>iconRight</span>
        <cat-badge icon="star-filled" iconRight>
          Icon right
        </cat-badge>
        <span>iconOnly sizes</span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
          {SIZES.map(size => (
            <cat-badge key={size} icon="star-filled" iconOnly size={size}>
              Hidden
            </cat-badge>
          ))}
        </span>
        <span>iconOnly round</span>
        <cat-badge icon="star-filled" iconOnly round>
          Hidden
        </cat-badge>
        <span>truncated</span>
        <span style={{ display: 'inline-block', width: '120px' }}>
          <cat-badge>A very long badge label that does not fit</cat-badge>
        </span>
      </div>
    );

    await expect(root).toMatchScreenshot();
  });

  it('iconOnly below a breakpoint', async () => {
    // 600px lies above the xs breakpoint (540px) and below the s breakpoint (768px).
    shouldRestoreViewport = true;
    await page.viewport(600, 896);
    const { root } = await render(
      <div
        style={{
          padding: '10px',
          display: 'inline-grid',
          gridTemplateColumns: 'auto auto',
          alignItems: 'center',
          justifyItems: 'start',
          gap: '8px 16px'
        }}
      >
        <span>iconOnly="xs" at 600px</span>
        <cat-badge icon="star-filled" iconOnly="xs">
          Text shown
        </cat-badge>
        <span>iconOnly="s" at 600px</span>
        <cat-badge icon="star-filled" iconOnly="s">
          Text hidden
        </cat-badge>
      </div>
    );
    const badges = root.querySelectorAll('cat-badge');

    await waitForStable(badges[1]);
    expect(badges[0].dataset.iconBadge).toBeUndefined();
    expect(badges[1].dataset.iconBadge).toBe('m');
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
            gridTemplateColumns: `auto repeat(${VARIANTS.length + 1}, auto)`,
            alignItems: 'center',
            justifyItems: 'start',
            gap: '8px 16px'
          }}
        >
          <span></span>
          {VARIANTS.map(variant => (
            <span key={variant}>{variant}</span>
          ))}
          <span>icon</span>
          {COLORS.flatMap(color => [
            <span key={color}>{color}</span>,
            ...VARIANTS.map(variant => (
              <cat-badge key={`${color}-${variant}`} variant={variant} color={color}>
                New
              </cat-badge>
            )),
            <cat-badge key={`${color}-icon`} color={color} icon="star-filled">
              New
            </cat-badge>
          ])}
        </div>
      );

      await expect(root).toMatchScreenshot();
    });
  });
});
