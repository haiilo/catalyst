import { afterEach, describe, expect, it } from 'vitest';
import { h, render } from '@stencil/vitest';
import { page, userEvent } from '@vitest/browser/context';

const SIZES = ['xs', 's', 'm', 'l', 'xl'] as const;
// Captions are styled apart from the avatar's own initials.
const CAPTION = { fontFamily: 'monospace', fontSize: '12px', color: 'rgb(110, 110, 110)' };
// Avatars sit on a white surface. On the grey page background the screenshot comparison cannot tell the
// avatar's light grey from the background, so a missing avatar or a lost round edge would pass.
const SURFACE = 'rgb(255, 255, 255)';
// A two-coloured image, so that cropping and rounding are visible.
const IMAGE =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80">' +
      '<rect width="80" height="80" fill="#0f5fd6"/><circle cx="40" cy="40" r="24" fill="#ffd34d"/></svg>'
  );

const avatarElement = (root: Element, index = 0) =>
  root.querySelectorAll('cat-avatar')[index].shadowRoot!.querySelector<HTMLElement>('.avatar')!;

describe('cat-avatar', () => {
  afterEach(async () => {
    await page.elementLocator(document.body).hover();
  });

  it('sizes with square and round edges', async () => {
    const { root } = await render(
      <div
        style={{
          padding: '10px',
          background: SURFACE,
          display: 'inline-grid',
          gridTemplateColumns: 'auto repeat(5, auto)',
          alignItems: 'center',
          justifyItems: 'center',
          gap: '12px 16px'
        }}
      >
        <span />
        {SIZES.map(size => (
          <span style={CAPTION}>{size}</span>
        ))}
        <span style={CAPTION}>square</span>
        {SIZES.map(size => (
          <cat-avatar label="Jane Doe" size={size} />
        ))}
        <span style={CAPTION}>round</span>
        {SIZES.map(size => (
          <cat-avatar label="Jane Doe" size={size} round />
        ))}
      </div>
    );

    await expect(root).toMatchScreenshot();
  });

  it('initials, icon, image and empty content', async () => {
    const { root } = await render(
      <div
        style={{
          padding: '10px',
          background: SURFACE,
          display: 'inline-grid',
          gridTemplateColumns: 'auto auto auto',
          alignItems: 'center',
          gap: '12px 16px'
        }}
      >
        <span style={CAPTION}>initials from label</span>
        <cat-avatar label="Jane Doe" />
        <cat-avatar label="Jane Doe" round />
        <span style={CAPTION}>custom initials</span>
        <cat-avatar label="Jane Doe" initials="X" />
        <cat-avatar label="Jane Doe" initials="X" round />
        <span style={CAPTION}>icon</span>
        <cat-avatar label="Jane Doe" icon="user-outlined" />
        <cat-avatar label="Jane Doe" icon="user-outlined" round />
        <span style={CAPTION}>image</span>
        <cat-avatar label="Jane Doe" src={IMAGE} />
        <cat-avatar label="Jane Doe" src={IMAGE} round />
        <span style={CAPTION}>no label</span>
        <cat-avatar />
        <cat-avatar round />
      </div>
    );

    // The image replaces the initials once it has loaded.
    await expect.poll(() => avatarElement(root, 6).style.backgroundImage).toContain('data:image');
    await expect.poll(() => avatarElement(root, 7).style.backgroundImage).toContain('data:image');
    await expect(root).toMatchScreenshot();
  });

  it('focused link', async () => {
    const { root } = await render(
      <div style={{ padding: '10px', display: 'inline-block', background: SURFACE }}>
        <cat-avatar label="Jane Doe" url="#" />
      </div>
    );
    const avatar = root.querySelector('cat-avatar')!;

    await userEvent.keyboard('{Tab}');
    expect(avatar.shadowRoot!.activeElement).toBe(avatar.shadowRoot!.querySelector('a'));
    await expect(root).toMatchScreenshot();
  });
});
