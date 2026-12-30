import { expect } from 'vitest';

const PROBE_VALUE = '123px';

/**
 * Asserts the contract of a documented shadow part: the part sits on the
 * expected element inside the shadow root of the host, and a `::part()` rule
 * from outside the component styles that element.
 *
 * @param host The component that exposes the part.
 * @param part The name of the part.
 * @param selector A selector that every element carrying the part must match.
 */
export function expectStyleablePart(host: Element, part: string, selector: string): void {
  const elements = Array.from(host.shadowRoot?.querySelectorAll(`[part~="${part}"]`) ?? []);
  expect(elements.length, `${host.localName} renders no element with part "${part}"`).toBeGreaterThan(0);

  const style = document.createElement('style');
  // scroll-margin-top is a property no component sets, so the probe value can only come from this rule
  style.textContent = `${host.localName}::part(${part}) { scroll-margin-top: ${PROBE_VALUE}; }`;
  // The rule is added before any computed style is read: Chromium does not apply a ::part() rule added afterwards to
  // a part that is slotted into a nested component, such as the option of cat-select
  document.head.appendChild(style);
  try {
    for (const element of elements) {
      expect(element.matches(selector), `part "${part}" sits on <${element.localName}>, expected ${selector}`).toBe(
        true
      );
      expect(getComputedStyle(element).scrollMarginTop, `::part(${part}) does not style the element`).toBe(PROBE_VALUE);
    }
  } finally {
    style.remove();
  }
}
