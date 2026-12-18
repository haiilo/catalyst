import { describe, expect, it } from 'vitest';
import { h, render } from '@stencil/vitest';

// Captions sit beside the spinners and are styled apart from the surrounding text.
const CAPTION = { fontFamily: 'monospace', fontSize: '12px', color: 'rgb(110, 110, 110)' };

// Screenshots cancel the infinite spin, so every spinner shows its arc at the start position.
describe('cat-spinner', () => {
  it('sizes', async () => {
    const { root } = await render(
      <div style={{ padding: '10px', display: 'inline-flex', gap: '24px', alignItems: 'flex-end' }}>
        {(['xs', 's', 'm', 'l', 'xl'] as const).map(size => (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
            <cat-spinner size={size} />
            <span style={CAPTION}>{size}</span>
          </div>
        ))}
      </div>
    );

    await expect(root).toMatchScreenshot();
  });

  it('inline follows font size and color', async () => {
    const { root } = await render(
      <div style={{ padding: '10px', display: 'inline-flex', flexDirection: 'column', gap: '12px' }}>
        <span style={{ fontSize: '12px' }}>
          <cat-spinner size="inline" /> Loading at 12px
        </span>
        <span style={{ fontSize: '16px' }}>
          <cat-spinner size="inline" /> Loading at 16px
        </span>
        <span style={{ fontSize: '24px' }}>
          <cat-spinner size="inline" /> Loading at 24px
        </span>
        <span style={{ fontSize: '16px', color: 'rgb(200, 30, 30)' }}>
          <cat-spinner size="inline" /> Loading in red text
        </span>
      </div>
    );

    const svgs = Array.from(root.querySelectorAll('cat-spinner')).map(
      spinner => spinner.shadowRoot!.querySelector('svg')!
    );
    expect(svgs.map(svg => getComputedStyle(svg).fontSize)).toEqual(['12px', '16px', '24px', '16px']);
    await expect(root).toMatchScreenshot();
  });
});
