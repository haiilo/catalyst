import { afterEach, describe, it, expect } from 'vitest';
import { render, h } from '@stencil/vitest';

const BRAND_DEFAULT = 'rgb(0, 129, 148)';
const OVERRIDE = 'rgb(102, 51, 153)';

async function primaryButton(variant: 'filled' | 'outlined' | 'text'): Promise<Element> {
  const { root } = await render(
    <cat-button color="primary" variant={variant}>
      Save
    </cat-button>
  );
  const button = root.shadowRoot?.querySelector('button');
  if (!button) {
    throw new Error('cat-button did not render a button');
  }
  return button;
}

describe('cat-button', () => {
  afterEach(() => {
    ['--cat-primary-bg', '--cat-color-primary-bg', '--cat-color-primary-text'].forEach(property =>
      document.documentElement.style.removeProperty(property)
    );
  });

  it('renders', async () => {
    const { root } = await render(<cat-button />);
    await expect.element(root).toHaveClass('hydrated');
  });

  it('uses the token color by default', async () => {
    const button = await primaryButton('filled');
    expect(getComputedStyle(button).backgroundColor).toBe(BRAND_DEFAULT);
  });

  it('follows an override of the legacy RGB variable', async () => {
    document.documentElement.style.setProperty('--cat-primary-bg', '102, 51, 153');
    const button = await primaryButton('filled');
    expect(getComputedStyle(button).backgroundColor).toBe(OVERRIDE);
  });

  it('follows an override of the full-color variable', async () => {
    document.documentElement.style.setProperty('--cat-color-primary-bg', '#663399');
    const button = await primaryButton('filled');
    expect(getComputedStyle(button).backgroundColor).toBe(OVERRIDE);
  });

  it('prefers the full-color variable over the legacy RGB variable', async () => {
    document.documentElement.style.setProperty('--cat-primary-bg', '1, 2, 3');
    document.documentElement.style.setProperty('--cat-color-primary-bg', '#663399');
    const button = await primaryButton('filled');
    expect(getComputedStyle(button).backgroundColor).toBe(OVERRIDE);
  });

  it('follows an override of the full-color variable for text', async () => {
    document.documentElement.style.setProperty('--cat-color-primary-text', '#663399');
    const button = await primaryButton('text');
    expect(getComputedStyle(button).color).toBe(OVERRIDE);
  });
});
