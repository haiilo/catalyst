import { afterEach, describe, expect, it } from 'vitest';
import { h, render } from '@stencil/vitest';
import { page, userEvent } from '@vitest/browser/context';
import type { JSX } from '../../components';

type CheckboxProps = JSX.CatCheckbox;

// Each entry is one cell of the "checked, indeterminate and disabled" grid.
// The label doubles as the caption, so it names the state the cell shows.
// Enabled states fill the left column, their disabled counterparts the right.
const BOX_STATES: CheckboxProps[] = [
  { label: 'Unchecked' },
  { label: 'Disabled', disabled: true },
  { label: 'Checked', checked: true },
  { label: 'Disabled checked', checked: true, disabled: true },
  { label: 'Indeterminate', indeterminate: true },
  { label: 'Disabled indeterminate', indeterminate: true, disabled: true }
];

// Captions sit in their own column and are styled apart from the component's label.
const CAPTION = { fontFamily: 'monospace', fontSize: '12px', color: 'rgb(110, 110, 110)' };

describe('cat-checkbox', () => {
  afterEach(async () => {
    await page.elementLocator(document.body).hover();
  });

  it('checked, indeterminate and disabled', async () => {
    const { root } = await render(
      <div
        style={{
          padding: '10px',
          display: 'inline-grid',
          gridTemplateColumns: 'auto auto',
          gap: '12px 24px'
        }}
      >
        {BOX_STATES.map(props => (
          <cat-checkbox key={props.label} {...props} />
        ))}
      </div>
    );

    await expect(root).toMatchScreenshot();
  });

  it('error', async () => {
    const { root } = await render(
      <div style={{ padding: '10px', display: 'inline-flex', flexDirection: 'column', gap: '12px' }}>
        <cat-checkbox class="cat-error" label="Error unchecked" />
        <cat-checkbox class="cat-error" label="Error checked" checked />
        <cat-checkbox class="cat-error" label="Error indeterminate" indeterminate />
        <cat-checkbox class="cat-error" label="Error disabled" disabled />
        <cat-checkbox class="cat-error" label="Error disabled checked" checked disabled />
      </div>
    );

    await expect(root).toMatchScreenshot();
  });

  it('label position, alignment and hidden label', async () => {
    const longLabel = 'A long label that wraps onto several lines to show how the box aligns';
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
        <cat-checkbox label="Label" labelLeft />
        <span style={CAPTION}>alignment top</span>
        <cat-checkbox label={longLabel} alignment="top" />
        <span style={CAPTION}>alignment center</span>
        <cat-checkbox label={longLabel} alignment="center" />
        <span style={CAPTION}>alignment bottom</span>
        <cat-checkbox label={longLabel} alignment="bottom" />
        <span style={CAPTION}>labelHidden</span>
        <cat-checkbox label="Label" labelHidden />
      </div>
    );

    await expect(root).toMatchScreenshot();
  });

  it('label markers', async () => {
    const { root } = await render(
      <div style={{ padding: '10px', display: 'inline-flex', flexDirection: 'column', gap: '12px' }}>
        <cat-checkbox label="Optional marker" requiredMarker="optional" />
        <cat-checkbox label="Required marker" required requiredMarker="required" />
        <cat-checkbox label="No marker" required requiredMarker="none" />
      </div>
    );

    await expect(root).toMatchScreenshot();
  });

  it('hints and slotted label', async () => {
    const { root } = await render(
      <div style={{ padding: '10px', display: 'inline-flex', flexDirection: 'column', gap: '12px', width: '320px' }}>
        <cat-checkbox label="Single hint" hint="This is a hint." />
        <cat-checkbox label="Multiple hints" hint={['This is the first hint.', 'This is the second hint.']} />
        <cat-checkbox label="Hint with label left" hint="This is a hint." labelLeft />
        <cat-checkbox>
          <span slot="label">
            Slotted <strong>label</strong>
          </span>
          <span slot="hint">
            Slotted <em>hint</em>
          </span>
        </cat-checkbox>
      </div>
    );

    await expect(root).toMatchScreenshot();
  });

  // No hover style exists yet. The screenshot pins today's look so a new hover style shows up as a change.
  it('hovered', async () => {
    const { root } = await render(
      <div style={{ padding: '10px', display: 'inline-block' }}>
        <cat-checkbox label="Hovered" />
      </div>
    );
    const checkbox = root.querySelector('cat-checkbox')!;

    await page.elementLocator(checkbox).hover();
    expect(checkbox.matches(':hover')).toBe(true);
    await expect(root).toMatchScreenshot();
  });

  it('focused', async () => {
    const { root } = await render(
      <div style={{ padding: '10px', display: 'inline-block' }}>
        <cat-checkbox label="Focused" />
      </div>
    );
    const checkbox = root.querySelector('cat-checkbox')!;

    await userEvent.keyboard('{Tab}');
    expect(checkbox.shadowRoot!.activeElement).toBe(checkbox.shadowRoot!.querySelector('input'));
    await expect(root).toMatchScreenshot();
  });
});
