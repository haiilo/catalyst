import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, render } from '@stencil/vitest';
import { page } from '@vitest/browser/context';
import { catI18nRegistry } from '../cat-i18n/cat-i18n-registry';

// "Today" is Thursday, 15 January 2026 in every test.
const TODAY = new Date(2026, 0, 15, 12);
const COLUMN = { padding: '10px', display: 'inline-flex', flexDirection: 'column', alignItems: 'start', gap: '4px' };
// Captions are styled apart from the calendar.
const CAPTION = { fontFamily: 'monospace', fontSize: '12px', color: 'rgb(110, 110, 110)' };
// Values carry no time zone, so that they show the same local date and time on every machine.
const DAY = '2026-01-20T00:00:00';

const calendar = (root: Element, index = 0) =>
  root.querySelectorAll('cat-datepicker-inline')[index].shadowRoot!.querySelector<HTMLElement>('.flatpickr-calendar');

// The calendar covers the centre of the page, where the cursor rests after each test. Move it onto the
// caption, so that no day or input is hovered.
const parkCursor = (root: Element) => page.elementLocator(root.querySelector('span')!).hover();

describe('cat-datepicker-inline', () => {
  beforeEach(() => {
    // Only the clock is faked. Timers keep running, so rendering is unaffected.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(TODAY);
    // The first day of the week and the time format follow the locale: en-GB uses Monday and 24 hours.
    catI18nRegistry.setLocale('en-GB');
  });

  afterEach(async () => {
    vi.useRealTimers();
    catI18nRegistry.setLocale(navigator.language);
    await page.elementLocator(document.body).hover();
  });

  it('date mode with a selected day', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        <span style={CAPTION}>mode date, value 20 January</span>
        <cat-datepicker-inline mode="date" value={DAY} />
      </div>
    );

    await expect.poll(() => calendar(root)?.querySelector('.flatpickr-day.selected')?.textContent).toBe('20');
    await parkCursor(root);
    await expect(root).toMatchScreenshot();
  });

  it('daterange mode with a selected range', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        <span style={CAPTION}>mode daterange, 20 to 28 January</span>
        <cat-datepicker-inline mode="daterange" value={`${DAY} - 2026-01-28T00:00:00`} />
      </div>
    );

    await expect.poll(() => calendar(root)?.querySelector('.flatpickr-day.endRange')?.textContent).toBe('28');
    await parkCursor(root);
    await expect(root).toMatchScreenshot();
  });

  it('week mode', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        <span style={CAPTION}>mode week, value week 4</span>
        <cat-datepicker-inline mode="week" value="4" />
      </div>
    );

    await expect.poll(() => calendar(root)?.querySelectorAll('.flatpickr-day.week.selected').length).toBe(7);
    await parkCursor(root);
    await expect(root).toMatchScreenshot();
  });

  it('time and datetime modes', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        <span style={CAPTION}>mode time, value 14:30</span>
        <cat-datepicker-inline mode="time" value="14:30" />
        <span style={CAPTION}>mode datetime, 20 January 14:30</span>
        <cat-datepicker-inline mode="datetime" value="2026-01-20T14:30:00" />
      </div>
    );

    await expect.poll(() => calendar(root, 0)?.querySelector<HTMLInputElement>('.flatpickr-hour')?.value).toBe('14');
    await expect.poll(() => calendar(root, 1)?.querySelector('.flatpickr-day.selected')?.textContent).toBe('20');
    await parkCursor(root);
    await expect(root).toMatchScreenshot();
  });

  it('days outside min and max are disabled', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        <span style={CAPTION}>min 12 January, max 23 January</span>
        <cat-datepicker-inline mode="date" min="2026-01-12T00:00:00" max="2026-01-23T00:00:00" />
      </div>
    );

    await expect
      .poll(() => calendar(root)?.querySelectorAll('.flatpickr-day.flatpickr-disabled').length)
      .toBeGreaterThan(0);
    await parkCursor(root);
    await expect(root).toMatchScreenshot();
  });

  // The disabled picker drops its value: no day is selected and the time falls back to 12:00. The screenshot
  // pins today's look, so that a fix shows up as a change.
  it('disabled and readonly', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        <span style={CAPTION}>disabled</span>
        <cat-datepicker-inline mode="datetime" value="2026-01-20T14:30:00" disabled />
        <span style={CAPTION}>readonly</span>
        <cat-datepicker-inline mode="datetime" value="2026-01-20T14:30:00" readonly />
      </div>
    );

    await expect.poll(() => calendar(root, 0)).not.toBeNull();
    await expect.poll(() => calendar(root, 1)?.querySelector('.flatpickr-day.selected')?.textContent).toBe('20');
    await parkCursor(root);
    await expect(root).toMatchScreenshot();
  });
});
