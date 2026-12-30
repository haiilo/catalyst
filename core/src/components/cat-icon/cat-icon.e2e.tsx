import { describe, it, expect } from 'vitest';
import { render, h } from '@stencil/vitest';
import { expectStyleablePart } from '../../utils/testing/shadow-part';

describe('cat-icon', () => {
  it('renders', async () => {
    const { root } = await render(<cat-icon icon="icon" />);
    await expect.element(root).toHaveClass('hydrated');
  });

  describe('shadow parts', () => {
    it('exposes icon', async () => {
      const { root } = await render(<cat-icon icon="star-circle-filled" />);
      expectStyleablePart(root, 'icon', 'span.icon');
    });
  });
});
