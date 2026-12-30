import { describe, it, expect } from 'vitest';
import { render, h } from '@stencil/vitest';
import { expectStyleablePart } from '../../utils/testing/shadow-part';

describe('cat-badge', () => {
  it('renders', async () => {
    const { root } = await render(<cat-badge />);
    await expect.element(root).toHaveClass('hydrated');
  });

  describe('shadow parts', () => {
    it('exposes prefix on the icon', async () => {
      const { root } = await render(<cat-badge icon="star-circle-filled">Label</cat-badge>);
      expectStyleablePart(root, 'prefix', 'cat-icon');
    });

    it('exposes prefix on the icon when it is on the right', async () => {
      const { root } = await render(
        <cat-badge icon="star-circle-filled" iconRight>
          Label
        </cat-badge>
      );
      expectStyleablePart(root, 'prefix', 'cat-icon');
    });
  });
});
