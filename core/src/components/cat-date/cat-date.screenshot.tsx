import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, render, waitForStable } from '@stencil/vitest';
import { page } from '@vitest/browser/context';
import { catI18nRegistry } from '../cat-i18n/cat-i18n-registry';

// "Today" is Thursday, 15 January 2026 in every test.
const TODAY = new Date(2026, 0, 15, 12);
const COLUMN = { padding: '10px', display: 'inline-flex', flexDirection: 'column', gap: '16px', width: '300px' };
// Leaves room below the field for the open calendar, which is wider than the field.
const OPEN = { padding: '10px', display: 'inline-block', width: '380px', minHeight: '520px' };
// Captions are styled apart from the component's label. The cursor rests here while a calendar is open.
const CAPTION = { fontFamily: 'monospace', fontSize: '12px', color: 'rgb(110, 110, 110)' };

const openedDropdowns: HTMLCatDropdownElement[] = [];

describe('cat-date', () => {
  beforeEach(() => {
    // Only the clock is faked. Timers keep running, so rendering is unaffected.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(TODAY);
    // The date format and the first day of the week follow the locale: en-GB uses DD/MM/YYYY and Monday.
    catI18nRegistry.setLocale('en-GB');
  });

  afterEach(async () => {
    // Restore the clock and the locale first, so that a failed cleanup below does not leak them into later tests.
    vi.useRealTimers();
    catI18nRegistry.setLocale(navigator.language);
    for (const dropdown of openedDropdowns.splice(0)) {
      await dropdown.close();
    }
    await page.elementLocator(document.body).hover();
  });

  it('placeholder, value, disabled, readonly, hint and clearable', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        <cat-date label="Placeholder" placeholder="DD/MM/YYYY" />
        <cat-date label="Value" value="2026-01-20" />
        <cat-date label="Disabled" value="2026-01-20" disabled />
        <cat-date label="Readonly" value="2026-01-20" readonly />
        <cat-date label="Hint" value="2026-01-20" hint="This is a hint." />
        <cat-date label="Clearable" value="2026-01-20" clearable />
      </div>
    );

    await expect(root).toMatchScreenshot();
  });

  it('invalid with an error message', async () => {
    catI18nRegistry.set({ 'error.required': 'Enter a date before continuing.' });
    const { root } = await render(
      <div style={COLUMN}>
        <cat-date label="Invalid" required />
      </div>
    );
    const date = root.querySelector('cat-date')!;
    const input = date.shadowRoot!.querySelector('cat-input')!;

    // Errors are shown when they change while the input is not focused.
    date.errors = ['required'];
    await expect.poll(() => input.shadowRoot!.querySelector('.input-invalid')).not.toBeNull();
    await expect(root).toMatchScreenshot();
  });

  it('open calendar shows the current month without a value', async () => {
    const { root } = await render(
      <div style={OPEN}>
        <span style={CAPTION}>no value</span>
        <cat-date label="Date" />
      </div>
    );

    const calendar = await openCalendar(root);
    expect(calendar.shadowRoot!.querySelector('[data-date="2026-01-15"]')!.classList.contains('date-today')).toBe(true);
    await expect(root).toMatchScreenshot();
  });

  it('open calendar shows the month of the selected value', async () => {
    const { root } = await render(
      <div style={OPEN}>
        <span style={CAPTION}>value 2026-03-09</span>
        <cat-date label="Date" value="2026-03-09" />
      </div>
    );

    const calendar = await openCalendar(root);
    await expect
      .poll(() => calendar.shadowRoot!.querySelector('[data-date="2026-03-09"]')?.classList.contains('date-selected'))
      .toBe(true);
    await expect(root).toMatchScreenshot();
  });
});

async function openCalendar(root: HTMLElement): Promise<HTMLCatDateInlineElement> {
  const date = root.querySelector('cat-date')!;
  const dropdown = date.shadowRoot!.querySelector<HTMLCatDropdownElement>('cat-dropdown')!;
  openedDropdowns.push(dropdown);
  await dropdown.open();
  await expect.poll(() => dropdown.isOpen).toBe(true);
  await waitForStable(date);
  // Park the cursor outside the calendar, so that no day is hovered.
  await page.elementLocator(root.querySelector('span')!).hover();
  return date.shadowRoot!.querySelector('cat-date-inline')!;
}
