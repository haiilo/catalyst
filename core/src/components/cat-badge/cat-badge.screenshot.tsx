import { describe, expect, it } from 'vitest';
import { h, render } from '@stencil/vitest';

const VARIANTS = ['filled', 'outlined'] as const;
const COLORS = ['primary', 'secondary', 'info', 'success', 'warning', 'danger'] as const;
const SIZES = ['xs', 's', 'm', 'l', 'xl'] as const;

describe('cat-badge', () => {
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
});
