import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { h, render, waitForStable } from '@stencil/vitest';
import { page } from '@vitest/browser/context';
import { catI18nRegistry } from '../cat-i18n/cat-i18n-registry';

const COLUMN = { padding: '10px', display: 'inline-flex', flexDirection: 'column', gap: '16px', width: '300px' };
// Leaves room below the field for the open time list.
const OPEN = { padding: '10px', display: 'inline-block', width: '300px', minHeight: '420px' };
// Captions are styled apart from the component's label. The cursor rests here while a list is open.
const CAPTION = { fontFamily: 'monospace', fontSize: '12px', color: 'rgb(110, 110, 110)' };

const openedMenus: HTMLCatMenuElement[] = [];

describe('cat-time', () => {
  beforeEach(() => {
    // The time format follows the locale: en-GB uses the 24-hour clock.
    catI18nRegistry.setLocale('en-GB');
  });

  afterEach(async () => {
    // Restore the locale first, so that a failed cleanup below does not leak it into later tests.
    catI18nRegistry.setLocale(navigator.language);
    for (const menu of openedMenus.splice(0)) {
      await menu.close();
    }
    await page.elementLocator(document.body).hover();
  });

  it('placeholder, value, disabled, readonly, hint and clearable', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        <cat-time label="Placeholder" placeholder="HH:mm" />
        <cat-time label="Value" value="14:30" />
        <cat-time label="Disabled" value="14:30" disabled />
        <cat-time label="Readonly" value="14:30" readonly />
        <cat-time label="Hint" value="14:30" hint="This is a hint." />
        <cat-time label="Clearable" value="14:30" clearable />
      </div>
    );

    await expect(root).toMatchScreenshot();
  });

  it('invalid with an error message', async () => {
    catI18nRegistry.set({ 'error.required': 'Enter a time before continuing.' });
    const { root } = await render(
      <div style={COLUMN}>
        <cat-time label="Invalid" required />
      </div>
    );
    const time = root.querySelector('cat-time')!;
    const input = time.shadowRoot!.querySelector('cat-input')!;

    // Errors are shown when they change while the input is not focused.
    time.errors = ['required'];
    await expect.poll(() => input.shadowRoot!.querySelector('.input-invalid')).not.toBeNull();
    await expect(root).toMatchScreenshot();
  });

  it('12-hour locale with AM and PM toggle', async () => {
    catI18nRegistry.setLocale('en-US');
    const { root } = await render(
      <div style={COLUMN}>
        <cat-time label="Morning" value="09:15" />
        <cat-time label="Afternoon" value="14:30" />
        <cat-time label="Disabled" value="14:30" disabled />
      </div>
    );

    expect(root.querySelector('cat-time')!.shadowRoot!.querySelector('.cat-time-format')).not.toBeNull();
    await expect(root).toMatchScreenshot();
  });

  it('open time list focuses 08:00 without a value', async () => {
    const { root } = await render(
      <div style={OPEN}>
        <span style={CAPTION}>no value</span>
        <cat-time label="Time" />
      </div>
    );

    await openList(root);
    await expectFocusedTime(root, '08:00');
    await expect(root).toMatchScreenshot();
  });

  it('open time list centres the selected time', async () => {
    const { root } = await render(
      <div style={OPEN}>
        <span style={CAPTION}>value 14:30</span>
        <cat-time label="Time" value="14:30" />
      </div>
    );

    await openList(root);
    await expectFocusedTime(root, '14:30');
    await expect(root).toMatchScreenshot();
  });

  it('open time list with step, min and max', async () => {
    const { root } = await render(
      <div style={OPEN}>
        <span style={CAPTION}>step 15, min 09:00, max 10:00</span>
        <cat-time label="Time" step={15} min="09:00" max="10:00" />
      </div>
    );

    await openList(root);
    await expectFocusedTime(root, '09:00');
    await expect(root).toMatchScreenshot();
  });
});

async function openList(root: HTMLElement): Promise<void> {
  const time = root.querySelector('cat-time')!;
  const menu = time.shadowRoot!.querySelector<HTMLCatMenuElement>('cat-menu')!;
  openedMenus.push(menu);
  await menu.open();
  await waitForStable(time);
  // Park the cursor outside the list, so that no item is hovered.
  await page.elementLocator(root.querySelector('span')!).hover();
}

async function expectFocusedTime(root: HTMLElement, isoTime: string): Promise<void> {
  const shadowRoot = root.querySelector('cat-time')!.shadowRoot!;
  await expect.poll(() => shadowRoot.activeElement?.getAttribute('data-time')).toBe(isoTime);
}
