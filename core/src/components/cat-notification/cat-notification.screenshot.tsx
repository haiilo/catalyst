import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { h, render } from '@stencil/vitest';
import { page } from '@vitest/browser/context';
import { catI18nRegistry } from '../cat-i18n/cat-i18n-registry';
import { catNotificationService as notifications } from './cat-notification';

const SIDES = ['left', 'center', 'right'] as const;
// Toasts are attached to the body and float above the page. The frame marks the area they are captured in.
// The default viewport is narrower than the `xs` breakpoint, so tests using this frame show the narrow layout:
// toasts fill the width and the top toast touches the viewport edge. The references pin that look as it is today.
const FRAME = { width: '100%', height: '400px' };

let defaultViewport: { width: number; height: number };

const toasts = () => [...document.querySelectorAll<HTMLElement>('.cat-toastify')];

describe('cat-notification', () => {
  beforeAll(() => {
    // The service is imported from source and reads the close button's label from the source registry.
    catI18nRegistry.set({ 'notification.dismiss': 'Dismiss' }, true);
    defaultViewport = { width: window.innerWidth, height: window.innerHeight };
  });

  afterEach(async () => {
    toasts().forEach(toast => toast.remove());
    await page.viewport(defaultViewport.width, defaultViewport.height);
    await page.elementLocator(document.body).hover();
  });

  it('dark and light modes', async () => {
    const { root } = await render(<div style={FRAME} />);

    // Later toasts are stacked above earlier ones.
    notifications.show('Light notification', { mode: 'light', placement: 'top-left', autoClose: false });
    notifications.show('Dark notification', { placement: 'top-left', autoClose: false });

    await expectToasts(2);
    await expect(root).toMatchScreenshot();
  });

  it('icon, action, close button and long content', async () => {
    const { root } = await render(<div style={{ ...FRAME, height: '560px' }} />);

    notifications.show(
      'A long notification text that wraps onto several lines next to its icon and its close button.',
      {
        placement: 'top-left',
        autoClose: false,
        icon: 'check-circle-outlined',
        closeButton: true
      }
    );
    notifications.show('Light with action', {
      mode: 'light',
      placement: 'top-left',
      autoClose: false,
      action: 'Undo',
      closeButton: true
    });
    notifications.show('Icon, action and close button', {
      placement: 'top-left',
      autoClose: false,
      icon: 'check-circle-outlined',
      action: 'Undo',
      closeButton: true
    });
    notifications.show('Close button', { placement: 'top-left', autoClose: false, closeButton: true });
    notifications.show('Action', { placement: 'top-left', autoClose: false, action: 'Undo' });
    notifications.show('Icon', { placement: 'top-left', autoClose: false, icon: 'check-circle-outlined' });

    await expectToasts(6);
    await expect(root).toMatchScreenshot();
  });

  it('markup is escaped unless escapeMarkup is disabled', async () => {
    const { root } = await render(<div style={FRAME} />);

    notifications.show('Escaped <em>markup</em>', { placement: 'top-left', autoClose: false });
    notifications.show('Rendered <em>markup</em>', { placement: 'top-left', autoClose: false, escapeMarkup: false });

    await expectToasts(2);
    expect(document.querySelectorAll('.cat-toastify-inner em').length).toBe(1);
    await expect(root).toMatchScreenshot();
  });

  // Toasts on the same side are stacked, and centred toasts stack with the right side. Each test therefore
  // shows one side only, so that every toast sits where a single toast would.
  SIDES.forEach(side => {
    it(`${side} placements on a wide viewport`, async () => {
      await page.viewport(1000, 300);
      const { root } = await render(<div style={{ position: 'fixed', inset: '0' }} />);

      notifications.show(`top-${side}`, { placement: `top-${side}`, autoClose: false });
      notifications.show(`bottom-${side}`, { placement: `bottom-${side}`, autoClose: false });

      await expectToasts(2);
      await expect(root).toMatchScreenshot();
    });
  });
});

// Toasts slide in. Wait until all of them are attached and laid out.
async function expectToasts(count: number): Promise<void> {
  await expect.poll(() => toasts().filter(toast => toast.classList.contains('on')).length).toBe(count);
  // A toast has the `on` class from the start. It then fades in, and earlier toasts slide to make room for it.
  // These transitions start with the next frame.
  await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
  await Promise.allSettled(toasts().flatMap(toast => toast.getAnimations().map(animation => animation.finished)));
  expect(toasts().flatMap(toast => toast.getAnimations())).toHaveLength(0);
}
