import { describe, expect, it } from 'vitest';
import { h, render } from '@stencil/vitest';

// Captions are styled apart from the scrolled content.
const CAPTION = { fontFamily: 'monospace', fontSize: '12px', color: 'rgb(110, 110, 110)' };
const FRAME = { padding: '10px', display: 'inline-block' };
// A white box without a border, so that the scroll shadows along its edges stay visible.
const BOX = { width: '260px', height: '160px', background: 'rgb(255, 255, 255)' };

// Content that overflows the box on both axes.
const Content = () => (
  <div style={{ width: '520px', padding: '8px' }}>
    {Array.from(Array(12), (_, i) => (
      <p style={{ margin: '0 0 8px', whiteSpace: 'nowrap' }}>
        Row {i + 1} of 12 with a long line of text that is wider than the box around it
      </p>
    ))}
  </div>
);

const scrollElement = (scrollable: Element) =>
  scrollable.shadowRoot!.querySelector<HTMLElement>('.scrollable-content')!;
const shadowClasses = (scrollable: Element) =>
  [...scrollable.shadowRoot!.querySelector('.scrollable-wrapper')!.classList]
    .filter(name => name.startsWith('cat-scrollable-'))
    .map(name => name.replace('cat-scrollable-', ''))
    .sort()
    .join(' ');

describe('cat-scrollable', () => {
  it('shadows at the bottom and right at the scroll start', async () => {
    const { root } = await render(
      <div style={FRAME}>
        <cat-scrollable style={BOX}>
          <Content />
        </cat-scrollable>
      </div>
    );
    const scrollable = root.querySelector('cat-scrollable')!;

    await expect.poll(() => shadowClasses(scrollable)).toBe('bottom right');
    await expect(root).toMatchScreenshot();
  });

  it('shadows on all sides in the middle', async () => {
    const { root } = await render(
      <div style={FRAME}>
        <cat-scrollable style={BOX}>
          <Content />
        </cat-scrollable>
      </div>
    );
    const scrollable = root.querySelector('cat-scrollable')!;

    scrollElement(scrollable).scrollTo(100, 80);
    await expect.poll(() => shadowClasses(scrollable)).toBe('bottom left right top');
    await expect(root).toMatchScreenshot();
  });

  it('shadows at the top and left at the scroll end', async () => {
    const { root } = await render(
      <div style={FRAME}>
        <cat-scrollable style={BOX}>
          <Content />
        </cat-scrollable>
      </div>
    );
    const scrollable = root.querySelector('cat-scrollable')!;

    scrollElement(scrollable).scrollTo(10000, 10000);
    await expect.poll(() => shadowClasses(scrollable)).toBe('left top');
    await expect(root).toMatchScreenshot();
  });

  it('disabled shadows and disabled overflow', async () => {
    const { root } = await render(
      <div style={{ padding: '10px', display: 'inline-flex', flexDirection: 'column', gap: '4px' }}>
        <span style={CAPTION}>noShadowX</span>
        <cat-scrollable style={BOX} noShadowX>
          <Content />
        </cat-scrollable>
        <span style={CAPTION}>noShadowY</span>
        <cat-scrollable style={BOX} noShadowY>
          <Content />
        </cat-scrollable>
        <span style={CAPTION}>noOverflowX and noOverflowY</span>
        <cat-scrollable style={BOX} noOverflowX noOverflowY>
          <Content />
        </cat-scrollable>
      </div>
    );
    const [noShadowX, noShadowY, noOverflow] = [...root.querySelectorAll('cat-scrollable')];

    scrollElement(noShadowX).scrollTo(100, 80);
    scrollElement(noShadowY).scrollTo(100, 80);
    await expect.poll(() => shadowClasses(noShadowX)).toBe('bottom left right top');
    await expect.poll(() => shadowClasses(noShadowY)).toBe('bottom left right top');
    expect(getComputedStyle(scrollElement(noOverflow)).overflow).toBe('hidden');
    await expect(root).toMatchScreenshot();
  });
});
