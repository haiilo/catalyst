import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

type Scheme = 'light' | 'dark';

// A consumer component with emulated style encapsulation that overrides
// Catalyst colors with the scheme-colors mixin.
@Component({
  selector: 'cat-scheme-colors-probe',
  template: `<div class="inner"></div>
    <div class="inner-default"></div>
    <div data-cat-scheme="light"><div class="inner local-light"></div></div>
    <div data-cat-scheme="dark"><div class="inner local-dark"></div></div>`,
  styleUrl: './scheme-colors.spec.scss'
})
class SchemeColorsProbeComponent {}

@Component({
  imports: [SchemeColorsProbeComponent],
  template: `<div [attr.data-cat-scheme]="area"><cat-scheme-colors-probe /></div>`
})
class SchemeColorsHostComponent {
  area: Scheme | null = null;
}

describe('scheme-colors mixin in an Angular component stylesheet', () => {
  let fixture: ComponentFixture<SchemeColorsHostComponent>;

  function render(page: Scheme | null, area: Scheme | null = null): void {
    if (page) {
      document.documentElement.dataset['catScheme'] = page;
    }
    fixture.componentInstance.area = area;
    fixture.detectChanges();
  }

  function variable(selector: string, name: string): string {
    const element = (fixture.nativeElement as HTMLElement).querySelector(selector);
    if (!element) {
      throw new Error(`${selector} did not render`);
    }
    return getComputedStyle(element).getPropertyValue(name).replace(/\s+/g, ' ').trim();
  }

  beforeEach(() => {
    // Without the attribute the mixin follows the operating system; pin the page to light by default.
    document.documentElement.dataset['catScheme'] = 'light';
    fixture = TestBed.createComponent(SchemeColorsHostComponent);
  });

  afterEach(() => {
    delete document.documentElement.dataset['catScheme'];
  });

  describe('on :host', () => {
    it('applies the light value on a light page', () => {
      render('light');
      expect(variable('cat-scheme-colors-probe', '--cat-bg')).toBe('1, 1, 1');
    });

    it('applies the dark value on a dark page', () => {
      render('dark');
      expect(variable('cat-scheme-colors-probe', '--cat-bg')).toBe('2, 2, 2');
    });

    it('applies the dark value in a dark area on a light page', () => {
      render('light', 'dark');
      expect(variable('cat-scheme-colors-probe', '--cat-bg')).toBe('2, 2, 2');
    });

    it('keeps the light value in a light area on a dark page', () => {
      render('dark', 'light');
      expect(variable('cat-scheme-colors-probe', '--cat-bg')).toBe('1, 1, 1');
    });
  });

  describe('on a selector inside the component with $host-context', () => {
    it('applies the light value on a light page', () => {
      render('light');
      expect(variable('.inner', '--cat-bg-surface')).toBe('3, 3, 3');
    });

    it('applies the dark value on a dark page', () => {
      render('dark');
      expect(variable('.inner', '--cat-bg-surface')).toBe('4, 4, 4');
    });

    it('applies the dark value in a dark area on a light page', () => {
      render('light', 'dark');
      expect(variable('.inner', '--cat-bg-surface')).toBe('4, 4, 4');
    });

    it('keeps the light value in a light area on a dark page', () => {
      render('dark', 'light');
      expect(variable('.inner', '--cat-bg-surface')).toBe('3, 3, 3');
    });
  });

  describe('on a selector inside the component with $host-context, in an area of the same template', () => {
    it('keeps the light value in a light area on a dark page', () => {
      render('dark');
      expect(variable('.local-light', '--cat-bg-surface')).toBe('3, 3, 3');
    });

    it('applies the dark value in a dark area on a light page', () => {
      render('light');
      expect(variable('.local-dark', '--cat-bg-surface')).toBe('4, 4, 4');
    });
  });

  describe('on a selector inside the component without $host-context', () => {
    it('stays at the light value on a dark page, because Angular scopes the scheme selector', () => {
      render('dark');
      expect(variable('.inner-default', '--cat-bg-muted')).toBe('5, 5, 5');
    });
  });
});
