import { describe, it, expect } from 'vitest';
import { render, h } from '@stencil/vitest';
import { expectStyleablePart } from '../../utils/testing/shadow-part';

describe('cat-tag', () => {
  it('renders', async () => {
    const { root } = await render(<cat-tag label="Label" />);
    await expect.element(root).toHaveClass('hydrated');
  });

  describe('shadow parts', () => {
    it('exposes label and input', async () => {
      const { root } = await render(<cat-tag label="Label" />);
      expectStyleablePart(root, 'label', 'label');
      expectStyleablePart(root, 'input', 'input.tags-input');
    });
  });
});
