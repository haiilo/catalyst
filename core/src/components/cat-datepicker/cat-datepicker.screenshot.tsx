import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, render } from '@stencil/vitest';
import { page, userEvent } from '@vitest/browser/context';
import { catI18nRegistry } from '../cat-i18n/cat-i18n-registry';

// "Today" is Thursday, 15 January 2026 in every test.
const TODAY = new Date(2026, 0, 15, 12);
const COLUMN = { padding: '10px', display: 'inline-flex', flexDirection: 'column', gap: '16px', width: '340px' };
// Leaves room below the field for the open picker.
const OPEN = { padding: '10px', display: 'inline-block', width: '340px', minHeight: '480px' };
// Captions are styled apart from the component's label. The cursor rests here while a picker is open.
const CAPTION = { fontFamily: 'monospace', fontSize: '12px', color: 'rgb(110, 110, 110)' };
// Values carry no time zone, so that they show the same local date and time on every machine.
const DAY = '2026-01-20T00:00:00';

const openCalendarElement = () => document.querySelector<HTMLElement>('.flatpickr-calendar.open');

describe('cat-datepicker', () => {
  beforeEach(() => {
    // Only the clock is faked. Timers keep running, so rendering is unaffected.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(TODAY);
    // The formats and the first day of the week follow the locale: en-GB uses DD/MM/YYYY, 24 hours and Monday.
    catI18nRegistry.setLocale('en-GB');
  });

  afterEach(async () => {
    // Restore the clock and the locale first, so that a failed cleanup below does not leak them into later tests.
    vi.useRealTimers();
    catI18nRegistry.setLocale(navigator.language);
    if (openCalendarElement()) {
      // A click outside the picker closes it.
      await userEvent.click(document.body, { position: { x: 1, y: 1 } });
      await expect.poll(() => openCalendarElement()).toBeNull();
    }
    await page.elementLocator(document.body).hover();
  });

  it('formatted values per mode, disabled and readonly', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        <cat-datepicker label="Date" mode="date" value={DAY} />
        <cat-datepicker label="Date and time" mode="datetime" value="2026-01-20T14:30:00" />
        <cat-datepicker label="Time" mode="time" value="14:30" />
        <cat-datepicker label="Date range" mode="daterange" value={`${DAY} - 2026-01-28T00:00:00`} />
        <cat-datepicker label="Placeholder" mode="date" placeholder="Choose a date" />
        <cat-datepicker label="Disabled" mode="date" value={DAY} disabled />
        <cat-datepicker label="Readonly" mode="date" value={DAY} readonly />
      </div>
    );

    await expect.poll(() => visibleInput(root, 0).value).toBe('20/01/2026');
    await expect.poll(() => visibleInput(root, 3).value).toBe('20/01/2026 - 28/01/2026');
    await expect(root).toMatchScreenshot();
  });

  it('open date picker with a selected day', async () => {
    const { root } = await render(
      <div style={OPEN}>
        <span style={CAPTION}>mode date, value 20 January</span>
        <cat-datepicker label="Date" mode="date" value={DAY} />
      </div>
    );

    const calendar = await openPicker(root);
    expect(calendar.querySelector('.flatpickr-day.selected')?.textContent).toBe('20');
    await expect(root).toMatchScreenshot();
  });

  it('open datetime picker with time inputs', async () => {
    const { root } = await render(
      <div style={{ ...OPEN, minHeight: '540px' }}>
        <span style={CAPTION}>mode datetime, 20 January 14:30</span>
        <cat-datepicker label="Date and time" mode="datetime" value="2026-01-20T14:30:00" />
      </div>
    );

    const calendar = await openPicker(root);
    expect(calendar.querySelector<HTMLInputElement>('.flatpickr-hour')?.value).toBe('14');
    await expect(root).toMatchScreenshot();
  });

  it('open time picker', async () => {
    const { root } = await render(
      <div style={{ ...OPEN, minHeight: '160px' }}>
        <span style={CAPTION}>mode time, value 14:30</span>
        <cat-datepicker label="Time" mode="time" value="14:30" />
      </div>
    );

    const calendar = await openPicker(root);
    expect(calendar.querySelector<HTMLInputElement>('.flatpickr-hour')?.value).toBe('14');
    await expect(root).toMatchScreenshot();
  });
});

function visibleInput(root: Element, index = 0): HTMLInputElement {
  const input = root.querySelectorAll('cat-datepicker')[index].shadowRoot!.querySelector('cat-input')!;
  return [...input.shadowRoot!.querySelectorAll('input')].find(element => element.type !== 'hidden')!;
}

async function openPicker(root: HTMLElement): Promise<HTMLElement> {
  await expect.poll(() => visibleInput(root).value).not.toBe('');
  await userEvent.click(visibleInput(root));
  await expect.poll(() => openCalendarElement()).not.toBeNull();
  // Park the cursor outside the picker, so that no day is hovered.
  await page.elementLocator(root.querySelector('span')!).hover();
  return openCalendarElement()!;
}
