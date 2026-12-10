import { describe, expect, it } from 'vitest';
import { h, render } from '@stencil/vitest';

const SIZES = ['xs', 's', 'm', 'l', 'xl'] as const;

// A plus sign: one vertical and one horizontal bar.
const CUSTOM_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">' +
  '<rect x="10" y="3" width="4" height="18"/><rect x="3" y="10" width="18" height="4"/></svg>';
// Two dots side by side on a canvas twice as wide as high.
const WIDE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 24">' +
  '<circle cx="12" cy="12" r="9"/><circle cx="36" cy="12" r="9"/></svg>';

describe('cat-icon', () => {
  it('sizes', async () => {
    const { root } = await render(
      <div
        style={{
          padding: '10px',
          display: 'inline-grid',
          gridTemplateColumns: `repeat(${SIZES.length}, auto)`,
          justifyItems: 'center',
          alignItems: 'center',
          gap: '8px 16px'
        }}
      >
        {SIZES.map(size => (
          <cat-icon key={size} icon="star-filled" size={size} />
        ))}
        {SIZES.map(size => (
          <span key={size}>{size}</span>
        ))}
      </div>
    );

    await expect(root).toMatchScreenshot();
  });

  it('inline size, inherited color, custom source and ratio', async () => {
    const { root } = await render(
      <div
        style={{
          padding: '10px',
          display: 'inline-grid',
          gridTemplateColumns: 'auto auto',
          alignItems: 'center',
          gap: '8px 16px'
        }}
      >
        <span>inline in 24px text</span>
        <span style={{ fontSize: '24px' }}>
          Text <cat-icon icon="star-filled" size="inline" /> text
        </span>
        <span>inherits text color</span>
        <span style={{ color: 'rgb(200, 30, 30)' }}>
          <cat-icon icon="bell-outlined" />
        </span>
        <span>iconSrc</span>
        <cat-icon iconSrc={CUSTOM_SVG} />
        <span>iconSrc over icon</span>
        <cat-icon icon="star-filled" iconSrc={CUSTOM_SVG} />
        <span>wide source, default ratio</span>
        <cat-icon iconSrc={WIDE_SVG} size="xl" />
        <span>wide source, --cat-icon-ratio: 2</span>
        <cat-icon iconSrc={WIDE_SVG} size="xl" style={{ '--cat-icon-ratio': '2' }} />
      </div>
    );

    await expect(root).toMatchScreenshot();
  });
});
