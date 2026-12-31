import { afterEach, describe, expect, it } from 'vitest';
import { h, render, waitForStable } from '@stencil/vitest';
import { page, userEvent } from '@vitest/browser/context';
import { catI18nRegistry } from '../cat-i18n/cat-i18n-registry';
import { COLOR_MODES, resetColorMode, useColorMode } from '../../tests/color-modes';

const COLUMN = { padding: '10px', display: 'inline-flex', flexDirection: 'column', gap: '16px', width: '340px' };
const SINGLE = { padding: '10px', display: 'inline-block', width: '340px' };
// Captions are styled apart from the component's own label.
const CAPTION = { fontFamily: 'monospace', fontSize: '12px', color: 'rgb(110, 110, 110)' };

const nativeInput = (root: Element, index = 0) =>
  root.querySelectorAll('cat-input')[index].shadowRoot!.querySelector('input')!;

describe('cat-input', () => {
  afterEach(async () => {
    await page.elementLocator(document.body).hover();
  });

  it('placeholder, value, disabled, readonly and round', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        <cat-input label="Placeholder" placeholder="Enter your name" />
        <cat-input label="Value" value="Jane Doe" />
        <cat-input label="Disabled" value="Jane Doe" disabled />
        <cat-input label="Readonly" value="Jane Doe" readonly />
        <cat-input label="Round" value="Jane Doe" round />
        <cat-input label="Truncated value" value="A very long value that does not fit into the available width" />
      </div>
    );

    await expect(root).toMatchScreenshot();
  });

  it('label markers and character count', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        <cat-input label="Optional marker" requiredMarker="optional" />
        <cat-input label="Required marker" required requiredMarker="required" />
        <cat-input label="No marker" required requiredMarker="none" />
        <cat-input label="Character count" value="Jane Doe" maxLength={20} />
      </div>
    );

    await expect(root).toMatchScreenshot();
  });

  it('hints, horizontal label, slots and hidden label', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        <cat-input label="Single hint" hint="This is a hint." />
        <cat-input label="Multiple hints" hint={['This is the first hint.', 'This is the second hint.']} />
        <cat-input label="Horizontal" hint="This is a hint." horizontal />
        <cat-input>
          <span slot="label">
            Slotted <strong>label</strong>
          </span>
          <span slot="hint">
            Slotted <em>hint</em>
          </span>
          <span slot="counter">Slotted counter</span>
        </cat-input>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span style={CAPTION}>labelHidden</span>
          <cat-input label="Label" labelHidden />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span style={CAPTION}>horizontal + labelHidden keeps the label column</span>
          <cat-input label="Label" labelHidden horizontal />
        </div>
      </div>
    );

    await expect(root).toMatchScreenshot();
  });

  it('icons, text affixes, loading and action buttons', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        <cat-input label="Icon" icon="user-outlined" />
        <cat-input label="Icon right" icon="user-outlined" iconRight />
        <cat-input label="Text prefix" textPrefix="https://" />
        <cat-input label="Text suffix" textSuffix="kg" />
        <cat-input label="Prefix, suffix and icon" textPrefix="$" textSuffix="USD" icon="user-outlined" value="100" />
        <cat-input label="Loading" loading />
        <cat-input label="Clearable" value="Jane Doe" clearable />
        <cat-input label="Toggle password" type="password" value="secret" togglePassword />
        <cat-input label="Clearable and toggle password" type="password" value="secret" clearable togglePassword />
      </div>
    );

    await expect(root).toMatchScreenshot();
  });

  it('password, color and file types', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        <cat-input label="Password" type="password" value="secret" />
        <cat-input label="Color" type="color" value="#0a7f8f" />
        <cat-input label="Color without value" type="color" />
        <cat-input label="File" type="file" />
      </div>
    );

    await expect(root).toMatchScreenshot();
  });

  it('invalid with and without an error message', async () => {
    catI18nRegistry.set({
      'error.required': 'Enter a name before continuing.',
      'error.minLength': 'Use at least 3 characters.'
    });
    const { root } = await render(
      <div style={COLUMN}>
        <cat-input label="Invalid without message" errors={true} errorUpdate={true} />
        <cat-input
          label="Invalid with message"
          required
          hint="This hint is replaced by the error."
          errors={['required']}
          errorUpdate={true}
        />
        <cat-input
          label="Invalid replaces right icon"
          icon="user-outlined"
          iconRight
          errors={true}
          errorUpdate={true}
        />
        <cat-input label="Several messages" required errors={['required', 'minLength']} errorUpdate={true} />
      </div>
    );

    // Errors are shown once the input loses focus.
    for (const index of [0, 1, 2, 3]) {
      const input = nativeInput(root, index);
      await userEvent.click(input);
      input.blur();
      await waitForStable(root.querySelectorAll('cat-input')[index]);
    }
    await page.elementLocator(document.body).hover();
    await expect(root).toMatchScreenshot();
  });

  it('hovered', async () => {
    const { root } = await render(
      <div style={SINGLE}>
        <cat-input label="Hovered" placeholder="Enter your name" />
      </div>
    );
    const wrapper = root.querySelector('cat-input')!.shadowRoot!.querySelector('.input-wrapper')!;

    await page.elementLocator(wrapper).hover();
    expect(wrapper.matches(':hover')).toBe(true);
    await expect(root).toMatchScreenshot();
  });

  it('focused', async () => {
    const { root } = await render(
      <div style={SINGLE}>
        <cat-input label="Focused" placeholder="Enter your name" />
      </div>
    );
    const input = nativeInput(root);

    await userEvent.click(input);
    await page.elementLocator(document.body).hover();
    expect(root.querySelector('cat-input')!.shadowRoot!.activeElement).toBe(input);
    await expect(root).toMatchScreenshot();
  });

  it('focused while invalid', async () => {
    catI18nRegistry.set({ 'error.required': 'Enter a name before continuing.' });
    const { root } = await render(
      <div style={SINGLE}>
        <cat-input label="Focused while invalid" required errors={['required']} errorUpdate={true} />
      </div>
    );
    const input = nativeInput(root);

    await userEvent.click(input);
    input.blur();
    await userEvent.click(input);
    await page.elementLocator(document.body).hover();
    expect(root.querySelector('cat-input')!.shadowRoot!.activeElement).toBe(input);
    await expect(root).toMatchScreenshot();
  });

  it('hovered while invalid', async () => {
    const { root } = await render(
      <div style={SINGLE}>
        <cat-input label="Hovered while invalid" errors={true} errorUpdate={true} />
      </div>
    );
    const input = nativeInput(root);
    const wrapper = root.querySelector('cat-input')!.shadowRoot!.querySelector('.input-wrapper')!;

    await userEvent.click(input);
    input.blur();
    await waitForStable(root.querySelector('cat-input')!);
    await page.elementLocator(wrapper).hover();
    expect(wrapper.matches('.input-invalid:hover')).toBe(true);
    await expect(root).toMatchScreenshot();
  });

  it('clear button focused', async () => {
    const { root } = await render(
      <div style={SINGLE}>
        <cat-input label="Clear button focused" value="Jane Doe" clearable />
      </div>
    );
    const shadowRoot = root.querySelector('cat-input')!.shadowRoot!;

    await userEvent.click(nativeInput(root));
    await userEvent.keyboard('{Tab}');
    await page.elementLocator(document.body).hover();
    expect(shadowRoot.activeElement).toBe(shadowRoot.querySelector('.clearable'));
    await expect(root).toMatchScreenshot();
  });

  it('password shown after toggle', async () => {
    const { root } = await render(
      <div style={SINGLE}>
        <cat-input label="Password shown" type="password" value="secret" togglePassword />
      </div>
    );
    const catInput = root.querySelector('cat-input')!;
    const toggle = catInput.shadowRoot!.querySelector('.toggle-password')!;

    await userEvent.click(toggle);
    await waitForStable(catInput);
    // A click inside the input wrapper also focuses the input. Blur it so the image shows only the toggled state.
    nativeInput(root).blur();
    await page.elementLocator(document.body).hover();
    expect(nativeInput(root).type).toBe('text');
    expect(catInput.shadowRoot!.activeElement).toBeNull();
    await expect(root).toMatchScreenshot();
  });

  describe('color modes', () => {
    afterEach(() => resetColorMode());

    it.each(COLOR_MODES)('%s', async mode => {
      catI18nRegistry.set({ 'error.required': 'Enter a name before continuing.' });
      await useColorMode(mode);
      const { root } = await render(
        <div style={COLUMN}>
          <cat-input label="Placeholder" placeholder="Enter your name" hint="This is a hint." />
          <cat-input label="Value" value="Jane Doe" requiredMarker="optional" maxLength={20} />
          <cat-input label="Disabled" value="Jane Doe" disabled />
          <cat-input label="Readonly" value="Jane Doe" readonly />
          <cat-input label="Affixes and icon" textPrefix="$" textSuffix="USD" icon="user-outlined" value="100" />
          <cat-input label="Clearable" value="Jane Doe" clearable />
          <cat-input label="Invalid" required errors={['required']} errorUpdate={true} />
        </div>
      );

      // Errors are shown once the input loses focus.
      const input = nativeInput(root, 6);
      await userEvent.click(input);
      input.blur();
      await waitForStable(root.querySelectorAll('cat-input')[6]);
      await page.elementLocator(document.body).hover();
      await expect(root).toMatchScreenshot();
    });
  });
});
