import { afterEach, describe, expect, it } from 'vitest';
import { h, render } from '@stencil/vitest';
import { page, userEvent } from '@vitest/browser/context';

// Captions are styled apart from the tab labels.
const CAPTION = { fontFamily: 'monospace', fontSize: '12px', color: 'rgb(110, 110, 110)' };
// Extra space above each later case, so a caption sits visibly closer to its own tabs than to the previous ones.
const NEXT_CAPTION = { ...CAPTION, marginTop: '46px' };
const COLUMN = { padding: '10px 16px', display: 'inline-flex', flexDirection: 'column', gap: '8px', width: '390px' };
const ADAPTIVE_LABELS = ['Overview', 'Members', 'Documents', 'Settings', 'Activity', 'Archive'];

function tabButtons(root: Element) {
  return Array.from(root.querySelector('cat-tabs')!.shadowRoot!.querySelectorAll<HTMLCatButtonElement>('.cat-tab'));
}

function moreButton(root: Element) {
  return root.querySelector('cat-tabs')!.shadowRoot!.querySelector<HTMLCatButtonElement>('.cat-tab-more-button')!;
}

function visibleLabels(root: Element) {
  return tabButtons(root)
    .filter(button => button.style.display !== 'none')
    .map(button => button.textContent);
}

// Adaptive tabs measure themselves after the first frame. Wait until some tabs moved behind "More".
async function waitForAdaptiveLayout(root: Element) {
  await expect.poll(() => tabButtons(root).some(button => button.style.display === 'none')).toBe(true);
}

function activeLabel(tabs: Element) {
  return tabs.shadowRoot!.querySelector('.cat-tab-active')?.textContent;
}

describe('cat-tabs', () => {
  afterEach(async () => {
    await page.elementLocator(document.body).hover();
  });

  it('active, deactivated, error and icon tabs', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        <span style={CAPTION}>first tab active</span>
        <cat-tabs activeTab="state-active">
          <cat-tab id="state-active" label="Active" />
          <cat-tab label="Inactive" />
          <cat-tab label="Deactivated" deactivated />
          <cat-tab label="Error" error />
        </cat-tabs>
        <span style={NEXT_CAPTION}>error tab active</span>
        <cat-tabs activeTab="active-error">
          <cat-tab label="Inactive" />
          <cat-tab id="active-error" label="Active error" error />
        </cat-tabs>
        <span style={NEXT_CAPTION}>icon, iconRight, icon with error</span>
        <cat-tabs activeTab="icon-left">
          <cat-tab id="icon-left" label="Left" icon="star-filled" />
          <cat-tab label="Right" icon="star-filled" iconRight />
          <cat-tab label="Error" icon="star-filled" error />
        </cat-tabs>
      </div>
    );

    const activeLabels = Array.from(root.querySelectorAll('cat-tabs')).map(activeLabel);
    expect(activeLabels).toEqual(['Active', 'Active error', 'Left']);
    await expect(root).toMatchScreenshot();
  });

  it('first tab that can be activated is active by default', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        <span style={CAPTION}>deactivated, noActive, url, default active</span>
        {/* Explicit ids: cat-tabs picks its default before generated ids exist when the tabs load late. */}
        <cat-tabs>
          <cat-tab id="default-deactivated" label="Deactivated" deactivated />
          <cat-tab id="default-no-active" label="No active" noActive />
          <cat-tab id="default-link" label="Link" url="#" />
          <cat-tab id="default-active" label="Default" />
        </cat-tabs>
      </div>
    );
    const tabs = root.querySelector('cat-tabs')!;

    await expect.poll(() => activeLabel(tabs)).toBe('Default');
    expect(tabButtons(root)[2].shadowRoot!.querySelector('a')).not.toBeNull();
    await expect(root).toMatchScreenshot();
  });

  it('tabs alignment', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        <span style={CAPTION}>left</span>
        <cat-tabs tabsAlign="left" activeTab="left-first">
          <cat-tab id="left-first" label="First" />
          <cat-tab label="Second" />
          <cat-tab label="Third" />
        </cat-tabs>
        <span style={NEXT_CAPTION}>center</span>
        <cat-tabs tabsAlign="center" activeTab="center-first">
          <cat-tab id="center-first" label="First" />
          <cat-tab label="Second" />
          <cat-tab label="Third" />
        </cat-tabs>
        <span style={NEXT_CAPTION}>right</span>
        <cat-tabs tabsAlign="right" activeTab="right-first">
          <cat-tab id="right-first" label="First" />
          <cat-tab label="Second" />
          <cat-tab label="Third" />
        </cat-tabs>
        <span style={NEXT_CAPTION}>justify</span>
        <cat-tabs tabsAlign="justify" activeTab="justify-first">
          <cat-tab id="justify-first" label="First" />
          <cat-tab label="Second" />
          <cat-tab label="Third" />
        </cat-tabs>
      </div>
    );

    const lists = Array.from(root.querySelectorAll('cat-tabs')).map(
      tabs => getComputedStyle(tabs.shadowRoot!.querySelector('.cat-tab-list')!).justifyContent
    );
    expect(lists).toEqual(['normal', 'center', 'end', 'normal']);
    await expect(root).toMatchScreenshot();
  });

  it('hovered tab', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        <cat-tabs activeTab="hover-active">
          <cat-tab id="hover-active" label="Active" />
          <cat-tab label="Hovered" />
          <cat-tab label="Inactive" />
        </cat-tabs>
      </div>
    );
    const hovered = tabButtons(root)[1];

    await page.elementLocator(hovered).hover();
    expect(hovered.matches(':hover')).toBe(true);
    await expect(root).toMatchScreenshot();
  });

  it('focused tab', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        <cat-tabs activeTab="focus-active">
          <cat-tab id="focus-active" label="Focused" />
          <cat-tab label="Inactive" />
        </cat-tabs>
      </div>
    );

    await userEvent.keyboard('{Tab}');
    expect(root.querySelector('cat-tabs')!.shadowRoot!.activeElement).toBe(tabButtons(root)[0]);
    await expect(root).toMatchScreenshot();
  });

  it('adaptive moves tabs that do not fit behind the more button', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        <cat-tabs adaptive activeTab="tab-overview">
          {ADAPTIVE_LABELS.map(label => (
            <cat-tab key={label} id={`tab-${label.toLowerCase()}`} label={label} />
          ))}
        </cat-tabs>
      </div>
    );

    await waitForAdaptiveLayout(root);
    expect(moreButton(root).style.display).toBe('inline-flex');
    await expect(root).toMatchScreenshot();
  });

  it('adaptive keeps the sticky tab visible', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        <cat-tabs adaptive activeTab="tab-overview">
          {ADAPTIVE_LABELS.map((label, index) => (
            <cat-tab
              key={label}
              id={`tab-${label.toLowerCase()}`}
              label={label}
              sticky={index === ADAPTIVE_LABELS.length - 1}
            />
          ))}
        </cat-tabs>
      </div>
    );

    await waitForAdaptiveLayout(root);
    expect(visibleLabels(root)).toContain('Archive');
    await expect(root).toMatchScreenshot();
  });

  it('adaptive more dropdown open with a hidden tab active', async () => {
    const { root } = await render(
      <div style={{ ...COLUMN, position: 'relative', paddingBottom: '150px' }}>
        <cat-tabs adaptive activeTab="tab-archive">
          {ADAPTIVE_LABELS.map(label => (
            <cat-tab key={label} id={`tab-${label.toLowerCase()}`} label={label} />
          ))}
        </cat-tabs>
        <span
          class="cursor-reset-area"
          style={{ position: 'absolute', bottom: '8px', left: '8px', width: '8px', height: '8px' }}
        ></span>
      </div>
    );
    const more = moreButton(root);
    const dropdown = root.querySelector('cat-tabs')!.shadowRoot!.querySelector('cat-dropdown')!;

    await waitForAdaptiveLayout(root);
    expect(visibleLabels(root)).not.toContain('Archive');
    await page.elementLocator(more).click();
    await expect.poll(() => dropdown.isOpen).toBe(true);
    expect(more.classList.contains('cat-tab-active')).toBe(true);
    await page.elementLocator(root.querySelector('.cursor-reset-area')!).hover();
    await expect(root).toMatchScreenshot();
  });

  it('adaptive activeTabAlwaysVisible keeps a hidden active tab in view', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        <cat-tabs adaptive activeTabAlwaysVisible activeTab="tab-archive">
          {ADAPTIVE_LABELS.map(label => (
            <cat-tab key={label} id={`tab-${label.toLowerCase()}`} label={label} />
          ))}
        </cat-tabs>
      </div>
    );

    await waitForAdaptiveLayout(root);
    expect(visibleLabels(root)).toContain('Archive');
    expect(moreButton(root).classList.contains('cat-tab-active')).toBe(false);
    await expect(root).toMatchScreenshot();
  });

  it('adaptive sticky tab wins over activeTabAlwaysVisible when only one fits', async () => {
    const { root } = await render(
      <div style={{ ...COLUMN, width: '260px' }}>
        <cat-tabs adaptive activeTabAlwaysVisible activeTab="tab-archived">
          <cat-tab id="tab-overview" label="Overview" sticky />
          <cat-tab id="tab-members" label="Members" />
          <cat-tab id="tab-archived" label="Archived documents" />
        </cat-tabs>
      </div>
    );

    await waitForAdaptiveLayout(root);
    expect(visibleLabels(root)).toContain('Overview');
    expect(visibleLabels(root)).not.toContain('Archived documents');
    expect(moreButton(root).classList.contains('cat-tab-active')).toBe(true);
    await expect(root).toMatchScreenshot();
  });

  it('adaptive hides the more button when all tabs fit', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        <cat-tabs adaptive activeTab="tab-overview">
          {ADAPTIVE_LABELS.slice(0, 3).map(label => (
            <cat-tab key={label} id={`tab-${label.toLowerCase()}`} label={label} />
          ))}
        </cat-tabs>
      </div>
    );

    await expect.poll(() => moreButton(root).style.display).toBe('none');
    expect(visibleLabels(root)).toEqual(['Overview', 'Members', 'Documents']);
    await expect(root).toMatchScreenshot();
  });

  // justify stretches the visible tabs and the "More" button (its dropdown is display: contents) to fill the row.
  it('adaptive with justify alignment', async () => {
    const { root } = await render(
      <div style={COLUMN}>
        <cat-tabs adaptive tabsAlign="justify" activeTab="tab-overview">
          {ADAPTIVE_LABELS.map(label => (
            <cat-tab key={label} id={`tab-${label.toLowerCase()}`} label={label} />
          ))}
        </cat-tabs>
      </div>
    );

    await waitForAdaptiveLayout(root);
    expect(moreButton(root).style.display).toBe('inline-flex');
    const row = root.querySelector('cat-tabs')!.getBoundingClientRect();
    expect(Math.abs(moreButton(root).getBoundingClientRect().right - row.right)).toBeLessThan(1);
    await expect(root).toMatchScreenshot();
  });
});
