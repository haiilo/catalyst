import { describe, expect, it } from 'vitest';
import { h, render } from '@stencil/vitest';

// Captions are styled apart from the radio labels.
const CAPTION = { fontFamily: 'monospace', fontSize: '12px', color: 'rgb(110, 110, 110)' };

function radios(group: Element) {
  return Array.from(group.querySelectorAll('cat-radio'));
}

describe('cat-radio-group', () => {
  it('group value, disabled and labelLeft apply to its radios', async () => {
    const { root } = await render(
      <div
        style={{
          padding: '10px',
          display: 'inline-grid',
          gridTemplateColumns: 'auto 160px',
          alignItems: 'start',
          gap: '16px'
        }}
      >
        <span style={CAPTION}>value="b"</span>
        <cat-radio-group name="value" value="b">
          <cat-radio label="Option A" value="a" />
          <cat-radio label="Option B" value="b" />
          <cat-radio label="Option C" value="c" />
        </cat-radio-group>
        <span style={CAPTION}>disabled</span>
        <cat-radio-group name="disabled" value="a" disabled>
          <cat-radio label="Option A" value="a" />
          <cat-radio label="Option B" value="b" />
        </cat-radio-group>
        <span style={CAPTION}>one radio disabled</span>
        <cat-radio-group name="one-disabled" value="a">
          <cat-radio label="Option A" value="a" />
          <cat-radio label="Option B" value="b" disabled />
        </cat-radio-group>
        <span style={CAPTION}>labelLeft</span>
        <cat-radio-group name="label-left" value="a" labelLeft>
          <cat-radio label="Option A" value="a" />
          <cat-radio label="Option B" value="b" />
        </cat-radio-group>
      </div>
    );
    const [byValue, disabled, oneDisabled, labelLeft] = Array.from(root.querySelectorAll('cat-radio-group'));

    await expect.poll(() => radios(byValue).map(radio => radio.checked)).toEqual([false, true, false]);
    await expect.poll(() => radios(disabled).every(radio => radio.disabled)).toBe(true);
    await expect.poll(() => radios(oneDisabled).map(radio => radio.disabled)).toEqual([false, true]);
    await expect.poll(() => radios(labelLeft).every(radio => radio.labelLeft)).toBe(true);
    await expect(root).toMatchScreenshot();
  });
});
