import { describe, it, expect } from 'vitest';
import { render, h } from '@stencil/vitest';
import { expectStyleablePart } from '../../utils/testing/shadow-part';

describe('cat-textarea', () => {
  it('renders', async () => {
    const { root } = await render(<cat-textarea label="Label" />);
    await expect.element(root).toHaveClass('hydrated');
  });

  describe('shadow parts', () => {
    it('exposes label and textarea', async () => {
      const { root } = await render(<cat-textarea label="Label" />);
      expectStyleablePart(root, 'label', 'label');
      expectStyleablePart(root, 'textarea', 'textarea');
    });
  });
});
