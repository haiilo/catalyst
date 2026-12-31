import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DOCUMENT,
  inject,
  input,
  signal
} from '@angular/core';

type Scheme = 'light' | 'dark';

/**
 * Shows overrides of Catalyst colors written with the scheme-colors mixin in a
 * component stylesheet with emulated style encapsulation.
 */
@Component({
  selector: 'app-scheme-colors-demo',
  templateUrl: './scheme-colors-demo.component.html',
  styleUrl: './scheme-colors-demo.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  schemas: [CUSTOM_ELEMENTS_SCHEMA]
})
export class SchemeColorsDemoComponent {
  private readonly root = inject(DOCUMENT).documentElement;

  /** Set when the component is rendered inside an area that is kept light; adapts the descriptions. */
  readonly inLightArea = input(false);

  readonly schemes: { label: string; value: Scheme | null }[] = [
    { label: 'System', value: null },
    { label: 'Light', value: 'light' },
    { label: 'Dark', value: 'dark' }
  ];

  readonly scheme = signal<Scheme | null>(this.currentScheme());

  setScheme(scheme: Scheme | null): void {
    if (scheme) {
      this.root.dataset['catScheme'] = scheme;
    } else {
      delete this.root.dataset['catScheme'];
    }
    this.scheme.set(scheme);
  }

  private currentScheme(): Scheme | null {
    const value = this.root.dataset['catScheme'];
    return value === 'light' || value === 'dark' ? value : null;
  }
}
