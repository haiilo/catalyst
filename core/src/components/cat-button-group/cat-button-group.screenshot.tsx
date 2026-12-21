import { afterEach, describe, expect, it } from 'vitest';
import { h, render } from '@stencil/vitest';
import { page } from '@vitest/browser/context';

// Captions are styled apart from the button labels.
const CAPTION = { fontFamily: 'monospace', fontSize: '12px', color: 'rgb(110, 110, 110)' };

describe('cat-button-group', () => {
  afterEach(async () => {
    await page.elementLocator(document.body).hover();
  });

  it('joined buttons per variant', async () => {
    const { root } = await render(
      <div
        style={{
          padding: '10px',
          display: 'inline-grid',
          gridTemplateColumns: 'auto auto',
          alignItems: 'center',
          gap: '12px 16px'
        }}
      >
        <span style={CAPTION}>outlined</span>
        <cat-button-group a11yLabel="Outlined">
          <cat-button variant="outlined">First</cat-button>
          <cat-button variant="outlined">Middle</cat-button>
          <cat-button variant="outlined">Last</cat-button>
        </cat-button-group>
        <span style={CAPTION}>filled</span>
        <cat-button-group a11yLabel="Filled">
          <cat-button variant="filled" color="primary">
            First
          </cat-button>
          <cat-button variant="filled" color="primary">
            Middle
          </cat-button>
          <cat-button variant="filled" color="primary">
            Last
          </cat-button>
        </cat-button-group>
        <span style={CAPTION}>text</span>
        <cat-button-group a11yLabel="Text">
          <cat-button variant="text">First</cat-button>
          <cat-button variant="text">Middle</cat-button>
          <cat-button variant="text">Last</cat-button>
        </cat-button-group>
        <span style={CAPTION}>icon only</span>
        <cat-button-group a11yLabel="Icon only">
          <cat-button variant="outlined" icon="edit-mode-outlined" iconOnly a11yLabel="Edit" />
          <cat-button variant="outlined" icon="copy-outlined" iconOnly a11yLabel="Copy" />
          <cat-button variant="outlined" icon="trash-outlined" iconOnly a11yLabel="Delete" />
        </cat-button-group>
        <span style={CAPTION}>two buttons</span>
        <cat-button-group a11yLabel="Two buttons">
          <cat-button variant="outlined">First</cat-button>
          <cat-button variant="outlined">Last</cat-button>
        </cat-button-group>
        <span style={CAPTION}>active middle</span>
        <cat-button-group a11yLabel="Active middle">
          <cat-button variant="outlined">First</cat-button>
          <cat-button variant="outlined" color="primary" active>
            Middle
          </cat-button>
          <cat-button variant="outlined">Last</cat-button>
        </cat-button-group>
      </div>
    );

    // Each group assigns its buttons their position once its slot has been filled.
    for (const group of root.querySelectorAll('cat-button-group')) {
      const lastButton = group.lastElementChild as HTMLCatButtonElement;
      await expect.poll(() => lastButton.dataset.buttonGroup).toBe('last');
    }
    // The cursor may rest on a button after an earlier test. Park it on a caption, so that no button is hovered.
    await page.elementLocator(root.querySelector('span')!).hover();
    await expect(root).toMatchScreenshot();
  });
});
