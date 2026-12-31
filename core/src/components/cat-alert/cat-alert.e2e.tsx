import { afterEach, describe, it, expect } from 'vitest';
import { render, h } from '@stencil/vitest';

const DANGER_FILL = 'rgb(255, 255, 255)';

async function linkInDangerAlert(): Promise<Element> {
  const { root } = await render(
    <cat-alert color="danger">
      <a href="#">Details</a>
    </cat-alert>
  );
  const link = root.querySelector('a');
  if (!link) {
    throw new Error('the link was not rendered');
  }
  return link;
}

describe('cat-alert', () => {
  afterEach(() => {
    ['--cat-primary-text', '--cat-color-primary-text'].forEach(property =>
      document.documentElement.style.removeProperty(property)
    );
  });

  it('renders', async () => {
    const { root } = await render(<cat-alert />);
    await expect.element(root).toHaveClass('hydrated');
  });

  it('colors nested links with its fill color', async () => {
    const link = await linkInDangerAlert();
    expect(getComputedStyle(link).color).toBe(DANGER_FILL);
  });

  it('keeps the color of nested links when the page overrides the legacy link color', async () => {
    document.documentElement.style.setProperty('--cat-primary-text', '102, 51, 153');
    const link = await linkInDangerAlert();
    expect(getComputedStyle(link).color).toBe(DANGER_FILL);
  });

  it('keeps the color of nested links when the page overrides the full link color', async () => {
    document.documentElement.style.setProperty('--cat-color-primary-text', '#663399');
    const link = await linkInDangerAlert();
    expect(getComputedStyle(link).color).toBe(DANGER_FILL);
  });
});
