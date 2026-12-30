import { describe, it, expect } from 'vitest';
import { render, h } from '@stencil/vitest';
import { expectStyleablePart } from '../../utils/testing/shadow-part';

describe('cat-tabs', () => {
  it('renders', async () => {
    const { root } = await render(<cat-tabs />);
    await expect.element(root).toHaveClass('hydrated');
  });

  describe('shadow parts', () => {
    it('exposes tab and more', async () => {
      const { root } = await render(
        <cat-tabs adaptive>
          <cat-tab label="First"></cat-tab>
          <cat-tab label="Second"></cat-tab>
        </cat-tabs>
      );
      expectStyleablePart(root, 'tab', 'cat-button.cat-tab');
      expectStyleablePart(root, 'more', 'cat-button.cat-tab-more-button');
    });
  });
});
