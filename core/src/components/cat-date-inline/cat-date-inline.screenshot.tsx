import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, render, waitForStable } from '@stencil/vitest';
import { page, userEvent } from '@vitest/browser/context';
import { catI18nRegistry } from '../cat-i18n/cat-i18n-registry';

// "Today" is Thursday, 15 January 2026 in every test.
const TODAY = new Date(2026, 0, 15, 12);
const SINGLE = { padding: '10px', display: 'inline-block', width: '320px' };
// Captions are styled apart from the component's label.
const CAPTION = { fontFamily: 'monospace', fontSize: '12px', color: 'rgb(110, 110, 110)' };

const dayButton = (picker: Element, date: string) =>
  picker.shadowRoot!.querySelector<HTMLCatButtonElement>(`[data-date="${date}"]`)!;

describe('cat-date-inline', () => {
  beforeEach(() => {
    // Only the clock is faked. Timers keep running, so rendering is unaffected.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(TODAY);
    // The first day of the week and the weekend follow the locale: en-GB starts on Monday.
    catI18nRegistry.setLocale('en-GB');
  });

  afterEach(async () => {
    vi.useRealTimers();
    catI18nRegistry.setLocale(navigator.language);
    await page.elementLocator(document.body).hover();
  });

  it('current month with today outlined', async () => {
    const { root } = await render(
      <div style={SINGLE}>
        <cat-date-inline label="Date" />
      </div>
    );
    const picker = root.querySelector('cat-date-inline')!;

    expect(dayButton(picker, '2026-01-15').classList.contains('date-today')).toBe(true);
    await expect(root).toMatchScreenshot();
  });

  it('selected day', async () => {
    const { root } = await render(
      <div style={SINGLE}>
        <cat-date-inline label="Date" value="2026-01-20" />
      </div>
    );
    const picker = root.querySelector('cat-date-inline')!;

    expect(dayButton(picker, '2026-01-20').classList.contains('date-selected')).toBe(true);
    await expect(root).toMatchScreenshot();
  });

  it('selected range', async () => {
    const { root } = await render(
      <div style={SINGLE}>
        <cat-date-inline label="Date range" range value='["2026-01-20","2026-01-28"]' />
      </div>
    );
    const picker = root.querySelector('cat-date-inline')!;

    expect(dayButton(picker, '2026-01-20').classList.contains('date-start')).toBe(true);
    expect(dayButton(picker, '2026-01-24').classList.contains('date-range')).toBe(true);
    expect(dayButton(picker, '2026-01-28').classList.contains('date-end')).toBe(true);
    await expect(root).toMatchScreenshot();
  });

  it('week numbers and keyboard hint', async () => {
    const { root } = await render(
      <div style={SINGLE}>
        <cat-date-inline label="Date" weeks hint />
      </div>
    );
    const picker = root.querySelector('cat-date-inline')!;

    expect(picker.shadowRoot!.querySelector('.picker-grid-weeks')).not.toBeNull();
    await expect(root).toMatchScreenshot();
  });

  it('footer without today and clear buttons, and hidden label', async () => {
    const { root } = await render(
      <div style={SINGLE}>
        <span style={CAPTION}>noToday, noClear, hint, labelHidden</span>
        <cat-date-inline label="Date" labelHidden noToday noClear hint />
      </div>
    );
    const picker = root.querySelector('cat-date-inline')!;

    expect(picker.shadowRoot!.querySelectorAll('.picker-foot cat-button').length).toBe(0);
    await expect(root).toMatchScreenshot();
  });

  it('days outside min and max are disabled', async () => {
    const { root } = await render(
      <div style={SINGLE}>
        <span style={CAPTION}>min 2026-01-12, max 2026-01-23</span>
        <cat-date-inline label="Date" min="2026-01-12" max="2026-01-23" />
      </div>
    );
    const picker = root.querySelector('cat-date-inline')!;

    expect(dayButton(picker, '2026-01-11').classList.contains('date-disabled')).toBe(true);
    expect(dayButton(picker, '2026-01-24').classList.contains('date-disabled')).toBe(true);
    // Both limits lie in the shown month, so all four navigation buttons are disabled.
    const navigation = [...picker.shadowRoot!.querySelectorAll<HTMLCatButtonElement>('.picker-head cat-button')];
    expect(navigation.map(button => button.disabled)).toEqual([true, true, true, true]);
    await expect(root).toMatchScreenshot();
  });

  it('day variants', async () => {
    const { root } = await render(
      <div style={SINGLE}>
        <span style={CAPTION}>5-10: variants, 15 today and 20 selected keep their look</span>
        <cat-date-inline
          label="Date"
          value="2026-01-20"
          dayVariants={{
            '2026-01-05': 'primary',
            '2026-01-06': 'secondary',
            '2026-01-07': 'info',
            '2026-01-08': 'success',
            '2026-01-09': 'warning',
            '2026-01-10': 'danger',
            '2026-01-15': 'danger',
            '2026-01-20': 'success'
          }}
        />
      </div>
    );
    const picker = root.querySelector('cat-date-inline')!;

    expect(dayButton(picker, '2026-01-10').classList.contains('date-variant-danger')).toBe(true);
    await expect(root).toMatchScreenshot();
  });

  it('focused day', async () => {
    const { root } = await render(
      <div style={SINGLE}>
        <cat-date-inline label="Date" />
      </div>
    );
    const picker = root.querySelector('cat-date-inline')!;

    // Focus starts on today. The arrow key moves it one day ahead.
    await picker.doFocus();
    await userEvent.keyboard('{ArrowRight}');
    await waitForStable(picker);
    await expect.poll(() => picker.shadowRoot!.activeElement).toBe(dayButton(picker, '2026-01-16'));
    await expect(root).toMatchScreenshot();
  });
});
