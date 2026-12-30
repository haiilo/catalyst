import { describe, it, expect } from 'vitest';
import { render, h } from '@stencil/vitest';
import { expectStyleablePart } from '../../utils/testing/shadow-part';

describe('cat-menu-item', () => {
  it('renders', async () => {
    const { root } = await render(<cat-menu-item>Item</cat-menu-item>);
    await expect.element(root).toHaveClass('hydrated');
  });

  describe('shadow parts', () => {
    it('exposes menu-item', async () => {
      const { root } = await render(<cat-menu-item>Item</cat-menu-item>);
      expectStyleablePart(root, 'menu-item', 'cat-button.cat-nav-item');
    });
  });
});
