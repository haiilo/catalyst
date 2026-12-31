import { afterEach, describe, expect, it } from 'vitest';
import { h, render } from '@stencil/vitest';
import { page } from '@vitest/browser/context';
import { COLOR_MODES, resetColorMode, useColorMode } from '../color-modes';

const PAGE = { padding: '16px', display: 'inline-flex', flexDirection: 'column', gap: '16px', width: '380px' };
const ROW = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' };
// An area with its own scheme restates the inherited page colors, read the way consumers do: the legacy triplets.
const AREA = {
  background: 'rgb(var(--cat-bg, 242, 244, 247))',
  color: 'rgb(var(--cat-font-color-base, 27, 31, 38))',
  display: 'flex',
  flexDirection: 'column',
  gap: '16px',
  padding: '16px'
};

// A small page as a consuming app builds it: global styles, utility classes and components together.
const content = (title: string) => [
  <h2>{title}</h2>,
  <p>
    Body text on the page background with <a href="#">a link</a>.
  </p>,
  <p class="cat-text-muted">Muted text on the page background.</p>,
  <cat-card>
    <h3>Card title</h3>
    <p class="cat-text-muted">Muted text on the surface.</p>
    <cat-input label="Name" value="Jane Doe" hint="This is a hint." style={{ marginBottom: '16px' }} />
    <cat-checkbox label="Checked" checked style={{ marginBottom: '16px' }} />
    <cat-alert color="info" style={{ marginBottom: '16px' }}>
      An alert with <a href="#">a link</a>.
    </cat-alert>
    <div style={ROW}>
      <cat-badge color="success">Active</cat-badge>
      <cat-badge color="danger" variant="outlined">
        Blocked
      </cat-badge>
    </div>
  </cat-card>,
  <div style={ROW}>
    <cat-button variant="filled" color="primary">
      Save
    </cat-button>
    <cat-button>Cancel</cat-button>
    <cat-button variant="text" color="danger">
      Delete
    </cat-button>
  </div>
];

describe('color modes', () => {
  afterEach(async () => {
    resetColorMode();
    await page.elementLocator(document.body).hover();
  });

  it.each(COLOR_MODES)('page in %s', async mode => {
    await useColorMode(mode);
    const { root } = await render(<div style={PAGE}>{content('Page title')}</div>);

    expect(document.documentElement.dataset.catScheme).toBe(mode.endsWith('dark') ? 'dark' : 'light');
    await expect(root).toMatchScreenshot();
  });

  it('light area on a dark page', async () => {
    await useColorMode('dark');
    const { root } = await render(
      <div style={PAGE}>
        <p>Dark page around a light area.</p>
        <div data-cat-scheme="light" style={AREA}>
          {content('Light area')}
        </div>
      </div>
    );

    await expect(root).toMatchScreenshot();
  });
});
