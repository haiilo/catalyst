import { describe, it, expect } from 'vitest';
import { render, h } from '@stencil/vitest';
import { expectStyleablePart } from '../../utils/testing/shadow-part';

describe('cat-menu', () => {
  it('renders', async () => {
    const { root } = await render(<cat-menu />);
    await expect.element(root).toHaveClass('hydrated');
  });

  describe('shadow parts', () => {
    it('exposes trigger', async () => {
      const { root } = await render(<cat-menu triggerLabel="Menu" />);
      expectStyleablePart(root, 'trigger', 'cat-button[slot="trigger"]');
    });
  });
});
