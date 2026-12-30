import { describe, it, expect } from 'vitest';
import { render, h } from '@stencil/vitest';
import { expectStyleablePart } from '../../utils/testing/shadow-part';

describe('cat-button', () => {
  it('renders', async () => {
    const { root } = await render(<cat-button />);
    await expect.element(root).toHaveClass('hydrated');
  });

  describe('shadow parts', () => {
    it('exposes button, content and prefix', async () => {
      const { root } = await render(<cat-button icon="star-circle-filled">Label</cat-button>);
      expectStyleablePart(root, 'button', 'button.cat-button');
      expectStyleablePart(root, 'content', 'span.cat-button-content');
      expectStyleablePart(root, 'prefix', 'cat-icon');
    });

    it('exposes suffix when the icon is on the right', async () => {
      const { root } = await render(
        <cat-button icon="star-circle-filled" iconRight>
          Label
        </cat-button>
      );
      expectStyleablePart(root, 'suffix', 'cat-icon');
    });

    it('exposes button on the anchor when a url is set', async () => {
      const { root } = await render(<cat-button url="#">Label</cat-button>);
      expectStyleablePart(root, 'button', 'a.cat-button');
    });
  });
});
