import { afterEach, describe, expect, it } from 'vitest';
import { h, render } from '@stencil/vitest';
import { page } from '@vitest/browser/context';

const SIZES = ['s', 'm', 'l'] as const;
const SHAPES = ['square', 'round'] as const;
const SIZES_SHAPES = SIZES.flatMap(size => SHAPES.map(shape => [size, shape] as const));
const PLACEMENTS = ['right', 'bottom', 'left'] as const;

// Leaves room around the trigger for a tooltip on any side.
const STAGE = { padding: '64px 0', display: 'inline-flex', justifyContent: 'center', width: '390px' };

async function showTooltip(root: Element) {
  const trigger = root.querySelector('cat-button')!;
  const tooltip = root.querySelector('cat-tooltip')!.shadowRoot!.querySelector<HTMLElement>('.tooltip')!;

  await page.elementLocator(trigger).hover();
  await expect.poll(() => tooltip.classList.contains('tooltip-show') && tooltip.style.left !== '').toBe(true);
  await expect.poll(() => getComputedStyle(tooltip).opacity).toBe('1');
  return { trigger: trigger.getBoundingClientRect(), tooltip: tooltip.getBoundingClientRect() };
}

describe('cat-tooltip', () => {
  afterEach(async () => {
    await page.elementLocator(document.body).hover();
  });

  it.each(SIZES_SHAPES)('size %s %s', async (size, shape) => {
    const { root } = await render(
      <div style={STAGE}>
        <cat-tooltip content={`Size ${size} ${shape}`} size={size} round={shape === 'round'} showDelay={0}>
          <cat-button>Trigger</cat-button>
        </cat-tooltip>
      </div>
    );

    const rects = await showTooltip(root);
    expect(rects.tooltip.bottom).toBeLessThanOrEqual(rects.trigger.top);
    await expect(root).toMatchScreenshot();
  });

  it.each(PLACEMENTS)('placement %s', async placement => {
    const { root } = await render(
      <div style={STAGE}>
        <cat-tooltip content={placement} placement={placement} showDelay={0}>
          <cat-button>Trigger</cat-button>
        </cat-tooltip>
      </div>
    );

    const rects = await showTooltip(root);
    if (placement === 'right') {
      expect(rects.tooltip.left).toBeGreaterThanOrEqual(rects.trigger.right);
    } else if (placement === 'left') {
      expect(rects.tooltip.right).toBeLessThanOrEqual(rects.trigger.left);
    } else {
      expect(rects.tooltip.top).toBeGreaterThanOrEqual(rects.trigger.bottom);
    }
    await expect(root).toMatchScreenshot();
  });

  it('long content wraps at the maximum width', async () => {
    const { root } = await render(
      <div style={{ ...STAGE, padding: '96px 0 16px' }}>
        <cat-tooltip
          content="A long tooltip text that does not fit on one line and wraps once it reaches the maximum width."
          showDelay={0}
        >
          <cat-button>Trigger</cat-button>
        </cat-tooltip>
      </div>
    );

    const rects = await showTooltip(root);
    expect(rects.tooltip.width).toBe(320);
    await expect(root).toMatchScreenshot();
  });

  it('slotted content', async () => {
    const { root } = await render(
      <div style={STAGE}>
        <cat-tooltip showDelay={0}>
          <cat-button>Trigger</cat-button>
          <span slot="content">
            Slotted <em>content</em>
          </span>
        </cat-tooltip>
      </div>
    );

    await showTooltip(root);
    await expect(root).toMatchScreenshot();
  });
});
