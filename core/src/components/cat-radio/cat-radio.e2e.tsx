import { describe, it, expect } from 'vitest';
import { render, h } from '@stencil/vitest';
import { expectStyleablePart } from '../../utils/testing/shadow-part';

describe('cat-radio', () => {
  it('renders', async () => {
    const { root } = await render(<cat-radio label="Label" />);
    await expect.element(root).toHaveClass('hydrated');
  });

  describe('shadow parts', () => {
    it('exposes label and input', async () => {
      const { root } = await render(<cat-radio label="Label" />);
      expectStyleablePart(root, 'label', 'span.label');
      expectStyleablePart(root, 'input', 'input[type="radio"]');
    });
  });
});
