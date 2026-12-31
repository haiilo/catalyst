import { afterEach, describe, it, expect } from 'vitest';
import { render, h } from '@stencil/vitest';
import { userEvent } from '@vitest/browser/context';
import { COLOR_MODES, resetColorMode, useColorMode } from '../../tests/color-modes';

const COLORS = ['primary', 'secondary', 'info', 'success', 'warning', 'danger', 'none'] as const;
const COLUMN = { padding: '10px', display: 'inline-flex', flexDirection: 'column', gap: '12px', width: '380px' };

describe('cat-alert screenshot', () => {
  it('colors with their default icon and a nested link', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        {COLORS.map(color => (
          <cat-alert key={color} color={color}>
            Color {color} with <a href="#">a link</a>.
          </cat-alert>
        ))}
      </div>
    );
    const icons = Array.from(root.querySelectorAll('cat-alert')).map(
      alert => alert.shadowRoot!.querySelector('cat-icon')?.icon
    );

    expect(icons).toEqual([
      '$cat:alert-primary',
      '$cat:alert-secondary',
      '$cat:alert-info',
      '$cat:alert-success',
      '$cat:alert-warning',
      '$cat:alert-danger',
      undefined
    ]);
    await expect(root).toMatchScreenshot();
  });

  it('custom icon, no icon and content of several paragraphs', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        <cat-alert icon="star-filled">Custom icon</cat-alert>
        <cat-alert noIcon>No icon</cat-alert>
        <cat-alert color="warning">
          <p style={{ marginBottom: '16px' }}>
            The icon stays at the top when the content spans several lines and paragraphs.
          </p>
          <p style={{ marginBottom: '16px' }}>The last paragraph loses its bottom margin.</p>
        </cat-alert>
      </div>
    );
    const margins = Array.from(root.querySelectorAll('p')).map(p => getComputedStyle(p).marginBottom);

    expect(margins).toEqual(['16px', '0px']);
    await expect(root).toMatchScreenshot();
  });

  it('focused', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        <cat-alert>Focused</cat-alert>
      </div>
    );

    await userEvent.keyboard('{Tab}');
    expect(document.activeElement).toBe(root.querySelector('cat-alert'));
    await expect(root).toMatchScreenshot();
  });

  describe('color modes', () => {
    afterEach(() => resetColorMode());

    it.each(COLOR_MODES)('%s', async mode => {
      await useColorMode(mode);
      const { root } = await render(
        <div style={COLUMN}>
          {COLORS.map(color => (
            <cat-alert key={color} color={color}>
              Color {color} with <a href="#">a link</a>.
            </cat-alert>
          ))}
        </div>
      );

      await expect(root).toMatchScreenshot();
    });
  });
});
