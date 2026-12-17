import { describe, expect, it } from 'vitest';
import { h, render } from '@stencil/vitest';

const SIZES = ['xs', 's', 'm', 'l', 'xl'] as const;
const LINE_WIDTHS = ['100%', '75%', '50%'];
// Skeletons sit on a white surface, as they do inside a card. On the grey page background the screenshot
// comparison cannot tell the skeleton grey from the background, so a missing skeleton would pass.
const SURFACE = 'rgb(255, 255, 255)';
const GRID = {
  padding: '10px',
  display: 'inline-grid',
  alignItems: 'center',
  gap: '12px 16px',
  background: SURFACE
};

// Text lines get a random width on every render. Pin them for repeatable snapshots.
function pinLineWidths(root: Element) {
  root
    .querySelectorAll('cat-skeleton')
    .forEach(skeleton =>
      skeleton
        .shadowRoot!.querySelectorAll<HTMLElement>('.skeleton')
        .forEach((line, index) => line.style.setProperty('--line-width', LINE_WIDTHS[index % LINE_WIDTHS.length]))
    );
}

// Templates write the variant as an HTML attribute, and the host styles select on that attribute. JSX sets
// the property only, so mirror it to render what a template renders.
function setVariantAttributes(root: Element) {
  root.querySelectorAll('cat-skeleton').forEach(skeleton => skeleton.setAttribute('variant', skeleton.variant));
}

describe('cat-skeleton', () => {
  it('rectangle, square and circle sizes', async () => {
    const { root } = await render(
      <div style={{ ...GRID, gridTemplateColumns: 'auto 140px auto auto' }}>
        <span></span>
        <span>rectangle</span>
        <span>square</span>
        <span>circle</span>
        {SIZES.flatMap(size => [
          <span key={size}>{size}</span>,
          <cat-skeleton key={`${size}-rectangle`} variant="rectangle" size={size} effect="plain" />,
          <cat-skeleton key={`${size}-square`} variant="square" size={size} effect="plain" />,
          <cat-skeleton key={`${size}-circle`} variant="circle" size={size} effect="plain" />
        ])}
      </div>
    );

    setVariantAttributes(root);
    await expect(root).toMatchScreenshot();
  });

  it('head and body sizes', async () => {
    const { root } = await render(
      <div style={{ ...GRID, gridTemplateColumns: 'auto 150px 150px' }}>
        <span></span>
        <span>head, 2 lines</span>
        <span>body</span>
        {SIZES.flatMap(size => [
          <span key={size}>{size}</span>,
          <div key={`${size}-head`}>
            <cat-skeleton variant="head" size={size} lines={2} effect="plain" />
          </div>,
          <div key={`${size}-body`}>
            <cat-skeleton variant="body" size={size} effect="plain" />
          </div>
        ])}
      </div>
    );

    setVariantAttributes(root);
    pinLineWidths(root);
    await expect(root).toMatchScreenshot();
  });

  it('stacked head and body keep a gap below each block', async () => {
    const { root } = await render(
      <div style={{ padding: '10px', display: 'inline-block', width: '240px', background: SURFACE }}>
        <cat-skeleton variant="head" effect="plain" />
        <cat-skeleton variant="body" effect="plain" />
        <cat-skeleton variant="body" effect="plain" />
      </div>
    );

    setVariantAttributes(root);
    pinLineWidths(root);
    const margins = Array.from(root.querySelectorAll('cat-skeleton')).map(el => getComputedStyle(el).marginBottom);
    expect(margins).toEqual(['16px', '32px', '0px']);
    await expect(root).toMatchScreenshot();
  });

  it('custom width, height and colors', async () => {
    const { root } = await render(
      <div style={{ ...GRID, gridTemplateColumns: 'auto 160px' }}>
        <span>--width, --height</span>
        <cat-skeleton effect="plain" style={{ '--width': '120px', '--height': '24px' }} />
        <span>--background</span>
        <cat-skeleton effect="plain" style={{ '--background': 'rgb(200, 220, 255)' }} />
      </div>
    );

    await expect(root).toMatchScreenshot();
  });

  it('sheen highlight', async () => {
    const { root } = await render(
      <div style={{ padding: '10px', display: 'inline-block', width: '240px', background: SURFACE }}>
        <cat-skeleton effect="sheen" />
      </div>
    );
    const skeleton = root.querySelector('cat-skeleton')!.shadowRoot!.querySelector<HTMLElement>('.skeleton')!;

    // Freeze the sheen animation with the highlight in the middle for a repeatable snapshot.
    skeleton.style.animation = 'none';
    skeleton.style.backgroundPosition = '50% 50%';
    await expect(root).toMatchScreenshot();
  });
});
