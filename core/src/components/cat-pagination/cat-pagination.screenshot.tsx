import { afterEach, describe, expect, it } from 'vitest';
import { h, render } from '@stencil/vitest';
import { page, userEvent } from '@vitest/browser/context';

const SIZES = ['xs', 's', 'm', 'l', 'xl'] as const;
const VARIANTS = ['text', 'outlined', 'filled'] as const;
// Captions are styled apart from the page numbers.
const CAPTION = { fontFamily: 'monospace', fontSize: '12px', color: 'rgb(110, 110, 110)' };
const GRID = {
  padding: '10px',
  display: 'inline-grid',
  gridTemplateColumns: 'auto auto',
  alignItems: 'center',
  gap: '12px 16px'
};
const COLUMN = { padding: '10px', display: 'inline-flex', flexDirection: 'column', gap: '4px' };

describe('cat-pagination', () => {
  afterEach(async () => {
    await page.elementLocator(document.body).hover();
  });

  VARIANTS.forEach(variant => {
    it(`${variant} variant sizes and round edges`, async () => {
      const { root } = await render(
        <div style={GRID}>
          {SIZES.map(size => [
            <span style={CAPTION}>{size}</span>,
            <cat-pagination variant={variant} size={size} page={1} pageCount={3} />
          ])}
          <span style={CAPTION}>round</span>
          <cat-pagination variant={variant} page={1} pageCount={3} round />
        </div>
      );

      await expect(root).toMatchScreenshot();
    });
  });

  it('ellipsis positions, paddings and compact mode', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        <span style={CAPTION}>first page</span>
        <cat-pagination size="s" page={0} pageCount={20} />
        <span style={CAPTION}>middle page</span>
        <cat-pagination size="s" page={10} pageCount={20} />
        <span style={CAPTION}>last page</span>
        <cat-pagination size="s" page={19} pageCount={20} />
        <span style={CAPTION}>activePadding 2</span>
        <cat-pagination size="s" page={10} pageCount={20} activePadding={2} />
        <span style={CAPTION}>sidePadding 2</span>
        <cat-pagination size="s" page={10} pageCount={20} sidePadding={2} />
        <span style={CAPTION}>no paddings</span>
        <cat-pagination size="s" page={10} pageCount={20} activePadding={0} sidePadding={0} />
        <span style={CAPTION}>compact</span>
        <cat-pagination size="s" page={10} pageCount={20} compact />
        <span style={CAPTION}>single page</span>
        <cat-pagination size="s" page={0} pageCount={1} />
      </div>
    );

    await expect(root).toMatchScreenshot();
  });

  it('focused page button', async () => {
    const { root } = await render(
      <div style={{ padding: '10px', display: 'inline-block' }}>
        <cat-pagination page={1} pageCount={3} />
      </div>
    );
    const pagination = root.querySelector('cat-pagination')!;

    // The first tab stop is the "previous" button, the second is page 1.
    await userEvent.keyboard('{Tab}{Tab}');
    expect(pagination.shadowRoot!.activeElement).toBe(pagination.shadowRoot!.querySelectorAll('cat-button')[1]);
    await expect(root).toMatchScreenshot();
  });
});
