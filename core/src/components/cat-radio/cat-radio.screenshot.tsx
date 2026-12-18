import { afterEach, describe, expect, it } from 'vitest';
import { h, render } from '@stencil/vitest';
import { page, userEvent } from '@vitest/browser/context';

// Captions sit in their own column and are styled apart from the component's label.
const CAPTION = { fontFamily: 'monospace', fontSize: '12px', color: 'rgb(110, 110, 110)' };
const COLUMN = { padding: '10px', display: 'inline-flex', flexDirection: 'column', gap: '12px' };

describe('cat-radio', () => {
  afterEach(async () => {
    await page.elementLocator(document.body).hover();
  });

  it('checked and disabled', async () => {
    const { root } = await render(
      <div style={{ padding: '10px', display: 'inline-grid', gridTemplateColumns: 'auto auto', gap: '12px 24px' }}>
        <cat-radio label="Unchecked" />
        <cat-radio label="Disabled" disabled />
        <cat-radio label="Checked" checked />
        <cat-radio label="Disabled checked" checked disabled />
      </div>
    );

    await expect(root).toMatchScreenshot();
  });

  it('error', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        <cat-radio class="cat-error" label="Error unchecked" />
        <cat-radio class="cat-error" label="Error checked" checked />
        <cat-radio class="cat-error" label="Error disabled" disabled />
        <cat-radio class="cat-error" label="Error disabled checked" checked disabled />
      </div>
    );

    await expect(root).toMatchScreenshot();
  });

  it('label position, alignment and hidden label', async () => {
    const longLabel = 'A long label that wraps onto several lines to show how the radio aligns';
    const { root } = await render(
      <div
        style={{
          padding: '10px',
          display: 'inline-grid',
          gridTemplateColumns: 'auto 220px',
          alignItems: 'start',
          gap: '12px 16px'
        }}
      >
        <span style={CAPTION}>labelLeft</span>
        <cat-radio label="Label" labelLeft />
        <span style={CAPTION}>alignment top</span>
        <cat-radio label={longLabel} alignment="top" />
        <span style={CAPTION}>alignment center</span>
        <cat-radio label={longLabel} alignment="center" />
        <span style={CAPTION}>alignment bottom</span>
        <cat-radio label={longLabel} alignment="bottom" />
        <span style={CAPTION}>labelHidden</span>
        <cat-radio label="Label" labelHidden />
      </div>
    );

    await expect(root).toMatchScreenshot();
  });

  it('hints and slotted label', async () => {
    const { root } = await render(
      <div style={{ ...COLUMN, width: '320px' }}>
        <cat-radio label="Single hint" hint="This is a hint." />
        <cat-radio label="Multiple hints" hint={['This is the first hint.', 'This is the second hint.']} />
        <cat-radio label="Hint with label left" hint="This is a hint." labelLeft />
        <cat-radio>
          <span slot="label">
            Slotted <em>label</em>
          </span>
          <span slot="hint">
            Slotted <em>hint</em>
          </span>
        </cat-radio>
      </div>
    );

    await expect(root).toMatchScreenshot();
  });

  // No hover style exists yet. The screenshot pins today's look so a new hover style shows up as a change.
  it('hovered', async () => {
    const { root } = await render(
      <div style={{ padding: '10px', display: 'inline-block' }}>
        <cat-radio label="Hovered" />
      </div>
    );
    const radio = root.querySelector('cat-radio')!;

    await page.elementLocator(radio).hover();
    expect(radio.matches(':hover')).toBe(true);
    await expect(root).toMatchScreenshot();
  });

  it('focused', async () => {
    const { root } = await render(
      <div style={{ padding: '10px', display: 'inline-block' }}>
        <cat-radio label="Focused" />
      </div>
    );
    const radio = root.querySelector('cat-radio')!;

    await userEvent.keyboard('{Tab}');
    expect(radio.shadowRoot!.activeElement).toBe(radio.shadowRoot!.querySelector('input'));
    await expect(root).toMatchScreenshot();
  });
});
