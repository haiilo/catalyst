import { describe, expect, it } from 'vitest';
import { h, render, waitForStable } from '@stencil/vitest';
import { page } from '@vitest/browser/context';

// Captions sit above each group and are styled apart from the fields' labels.
const CAPTION = { fontFamily: 'monospace', fontSize: '12px', color: 'rgb(110, 110, 110)' };
const COLUMN = { padding: '10px', display: 'inline-flex', flexDirection: 'column', gap: '16px', width: '360px' };
const CASE = { display: 'flex', flexDirection: 'column', gap: '4px' };

// The group draws nothing itself: it passes requiredMarker, horizontal and labelSize to its fields.
async function renderGroups(content: unknown) {
  const { root } = await render(<div style={COLUMN}>{content}</div>);
  for (const field of Array.from(root.querySelectorAll('cat-input, cat-textarea, cat-select'))) {
    await waitForStable(field);
  }
  // The pointer stays where an earlier test left it, which can be over a field in these tall layouts.
  // Park it on the first caption, which has no hover style.
  await page.elementLocator(root.querySelector('span')!).hover();
  expect(root.querySelector('cat-input:hover, cat-textarea:hover, cat-select:hover')).toBeNull();
  return root;
}

function markers(group: Element) {
  return Array.from(group.querySelectorAll<HTMLCatInputElement>('cat-input')).map(input => input.requiredMarker);
}

describe('cat-form-group', () => {
  it('requiredMarker none, required and optional', async () => {
    const root = await renderGroups(
      (['none', 'required', 'optional'] as const).map(marker => (
        <div style={CASE}>
          <span style={CAPTION}>requiredMarker="{marker}"</span>
          <cat-form-group requiredMarker={marker}>
            <cat-input label="Required field" required />
            <cat-input label="Optional field" />
          </cat-form-group>
        </div>
      ))
    );

    const groups = Array.from(root.querySelectorAll('cat-form-group'));
    expect(groups.map(markers)).toEqual([
      ['none', 'none'],
      ['required', 'required'],
      ['optional', 'optional']
    ]);
    await expect(root).toMatchScreenshot();
  });

  it('auto marker follows the required and optional counts', async () => {
    const root = await renderGroups([
      <div style={CASE}>
        <span style={CAPTION}>auto, mostly required: optional fields marked</span>
        <cat-form-group>
          <cat-input label="Required field" required />
          <cat-input label="Another required field" required />
          <cat-input label="Optional field" />
        </cat-form-group>
      </div>,
      <div style={CASE}>
        <span style={CAPTION}>auto, mostly optional: required fields marked</span>
        <cat-form-group>
          <cat-input label="Required field" required />
          <cat-input label="Optional field" />
          <cat-input label="Another optional field" />
        </cat-form-group>
      </div>,
      <div style={CASE}>
        <span style={CAPTION}>auto, equal counts: optional fields marked</span>
        <cat-form-group>
          <cat-input label="Required field" required />
          <cat-input label="Optional field" />
        </cat-form-group>
      </div>
    ]);

    const groups = Array.from(root.querySelectorAll('cat-form-group'));
    expect(groups.map(markers)).toEqual([
      ['optional', 'optional', 'optional'],
      ['required', 'required', 'required'],
      ['optional', 'optional']
    ]);
    await expect(root).toMatchScreenshot();
  });

  it('field markers ending in "!" beat the group marker', async () => {
    const root = await renderGroups(
      <div style={CASE}>
        <span style={CAPTION}>group requiredMarker="none"</span>
        <cat-form-group requiredMarker="none">
          <cat-input label="Optional field" />
          <cat-input label="Optional field with override" requiredMarker="optional!" />
          <cat-input label="Required field with override" required requiredMarker="required!" />
        </cat-form-group>
      </div>
    );

    expect(markers(root.querySelector('cat-form-group')!)).toEqual(['none', 'optional!', 'required!']);
    await expect(root).toMatchScreenshot();
  });

  // Known bug: without labelSize the group sets --label-size to "undefined", which voids the fields' 33.33%
  // fallback, so each label is only as wide as its text. The screenshot pins today's look; the fix will show
  // up here as aligned labels.
  it('horizontal with default and custom labelSize', async () => {
    const root = await renderGroups([
      <div style={CASE}>
        <span style={CAPTION}>horizontal, default labelSize</span>
        <cat-form-group horizontal>
          <cat-input label="Input" />
          <cat-textarea label="Textarea" rows={2} />
          <cat-select label="Select" />
        </cat-form-group>
      </div>,
      <div style={CASE}>
        <span style={CAPTION}>horizontal, labelSize="120px"</span>
        <cat-form-group horizontal labelSize="120px">
          <cat-input label="Input" />
          <cat-textarea label="Textarea" rows={2} />
          <cat-select label="Select" />
        </cat-form-group>
      </div>
    ]);

    const fieldElements = Array.from(
      root.querySelectorAll<HTMLCatInputElement | HTMLCatTextareaElement | HTMLCatSelectElement>(
        'cat-input, cat-textarea, cat-select'
      )
    );
    expect(fieldElements.map(field => field.fallbackHorizontal)).toEqual(Array(6).fill(true));
    const [, custom] = Array.from(root.querySelectorAll('cat-form-group'));
    expect(getComputedStyle(custom).getPropertyValue('--label-size')).toBe('120px');
    await expect(root).toMatchScreenshot();
  });
});
