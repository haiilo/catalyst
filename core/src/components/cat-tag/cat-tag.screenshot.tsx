import { afterEach, describe, expect, it } from 'vitest';
import { h, render, waitForStable } from '@stencil/vitest';
import { page, userEvent } from '@vitest/browser/context';
import { catI18nRegistry } from '../cat-i18n/cat-i18n-registry';

const COLUMN = { padding: '10px', display: 'inline-flex', flexDirection: 'column', gap: '16px', width: '380px' };
const SINGLE = { padding: '10px', display: 'inline-block', width: '380px' };
const TAGS = ['design', 'frontend'];

const inputWrapper = (root: Element, index = 0) =>
  root.querySelectorAll('cat-tag')[index].shadowRoot!.querySelector<HTMLElement>('.input-wrapper')!;

describe('cat-tag', () => {
  afterEach(async () => {
    await page.elementLocator(document.body).hover();
  });

  it('placeholder, tags, disabled and clearable', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        <cat-tag label="Empty" />
        <cat-tag label="Placeholder" placeholder="Add a tag" />
        <cat-tag label="Tags" value={TAGS} />
        <cat-tag label="Disabled" value={TAGS} disabled />
        <cat-tag label="Disabled placeholder" placeholder="Add a tag" disabled />
        <cat-tag label="Clearable" value={TAGS} clearable />
      </div>
    );

    await expect(root).toMatchScreenshot();
  });

  it('label markers, hints and hidden label', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        <cat-tag label="Optional marker" />
        <cat-tag label="Required marker" required requiredMarker="required" />
        <cat-tag label="No marker" requiredMarker="none" />
        <cat-tag label="Single hint" requiredMarker="none" hint="This is a hint." />
        <cat-tag
          label="Multiple hints"
          requiredMarker="none"
          hint={['This is the first hint.', 'This is the second hint.']}
        />
        <cat-tag requiredMarker="none">
          <span slot="label">
            Slotted <em>label</em>
          </span>
          <span slot="hint">
            Slotted <em>hint</em>
          </span>
        </cat-tag>
        <cat-tag label="Hidden label" labelHidden placeholder="Hidden label" />
      </div>
    );

    await expect(root).toMatchScreenshot();
  });

  it('invalid with and without an error message', async () => {
    catI18nRegistry.set({ 'error.required': 'Add at least one tag.' });
    const { root } = await render(
      <div style={COLUMN}>
        <cat-tag label="Invalid without message" />
        <cat-tag label="Invalid with message" required hint="This hint is replaced by the error." />
        <cat-tag label="Invalid with tags" value={TAGS} />
      </div>
    );
    const [withoutMessage, withMessage, withTags] = [...root.querySelectorAll('cat-tag')];

    // Errors are shown when they change while the input is not focused.
    withoutMessage.errors = true;
    withMessage.errors = ['required'];
    withTags.errors = true;
    for (const index of [0, 1, 2]) {
      await expect.poll(() => inputWrapper(root, index).classList.contains('input-invalid')).toBe(true);
    }
    await expect(root).toMatchScreenshot();
  });

  it('many tags wrap onto several lines', async () => {
    const { root } = await render(
      <div style={SINGLE}>
        <cat-tag
          label="Wrapping"
          value={['design', 'frontend', 'backend', 'accessibility', 'performance', 'a-very-long-tag-that-is-truncated']}
          clearable
        />
      </div>
    );

    await expect(root).toMatchScreenshot();
  });

  it('hovered', async () => {
    const { root } = await render(
      <div style={SINGLE}>
        <cat-tag label="Hovered" value={TAGS} />
      </div>
    );
    const wrapper = inputWrapper(root);

    await page.elementLocator(wrapper.querySelector('input')!).hover();
    expect(wrapper.matches(':hover')).toBe(true);
    await expect(root).toMatchScreenshot();
  });

  it('focused', async () => {
    const { root } = await render(
      <div style={SINGLE}>
        <cat-tag label="Focused" value={TAGS} />
      </div>
    );
    const tag = root.querySelector('cat-tag')!;
    const input = tag.shadowRoot!.querySelector('input')!;

    await userEvent.click(input);
    await page.elementLocator(document.body).hover();
    await waitForStable(tag);
    expect(tag.shadowRoot!.activeElement).toBe(input);
    await expect(root).toMatchScreenshot();
  });
});
