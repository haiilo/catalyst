import { afterEach, describe, expect, it } from 'vitest';
import { h, render } from '@stencil/vitest';
import { COLOR_MODES, resetColorMode, useColorMode } from '../../tests/color-modes';

const PULL_CLASSES = [
  'cat-card-pull-h',
  'cat-card-pull-t',
  'cat-card-pull-b',
  'cat-card-pull-l',
  'cat-card-pull-r'
] as const;

const FILL = { background: 'rgb(200, 220, 255)', padding: '8px' };

describe('cat-card', () => {
  it('surface with content', async () => {
    const { root } = await render(
      <div style={{ padding: '16px', display: 'inline-block', width: '360px' }}>
        <cat-card>
          <h3>Card title</h3>
          <p>The last slotted element loses its bottom margin, so the padding is even on all sides.</p>
        </cat-card>
      </div>
    );

    await expect(root).toMatchScreenshot();
  });

  it('pull helper classes', async () => {
    const { root } = await render(
      <div style={{ padding: '16px', display: 'inline-flex', flexDirection: 'column', gap: '16px', width: '360px' }}>
        {PULL_CLASSES.map(pullClass => (
          <cat-card key={pullClass}>
            <div class={pullClass} style={FILL}>
              {pullClass}
            </div>
          </cat-card>
        ))}
        <cat-card style={{ height: '80px' }}>
          <div class="cat-card-pull-v" style={FILL}>
            cat-card-pull-v
          </div>
        </cat-card>
        <cat-card style={{ height: '80px' }}>
          <div class="cat-card-pull" style={FILL}>
            cat-card-pull
          </div>
        </cat-card>
      </div>
    );

    await expect(root).toMatchScreenshot();
  });

  it('slotted navigation', async () => {
    const { root } = await render(
      <div style={{ padding: '16px', display: 'inline-block', width: '360px' }}>
        <cat-card>
          <nav style={FILL}>nav fills the card up to a 4px inset</nav>
        </cat-card>
      </div>
    );

    await expect(root).toMatchScreenshot();
  });

  describe('color modes', () => {
    afterEach(() => resetColorMode());

    it.each(COLOR_MODES)('%s', async mode => {
      await useColorMode(mode);
      const { root } = await render(
        <div style={{ padding: '16px', display: 'inline-block', width: '360px' }}>
          <cat-card>
            <h3>Card title</h3>
            <p>
              The card is a surface on the page background, with text and <a href="#">a link</a>.
            </p>
            <p class="cat-text-muted">Muted text on the surface.</p>
          </cat-card>
        </div>
      );

      await expect(root).toMatchScreenshot();
    });
  });
});
