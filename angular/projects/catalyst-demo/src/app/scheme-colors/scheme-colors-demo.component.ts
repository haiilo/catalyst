import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DOCUMENT,
  inject,
  input,
  signal
} from '@angular/core';

type ModeAttribute = 'catScheme' | 'catContrast' | 'catTheme';

interface ModeSwitch {
  label: string;
  attribute: ModeAttribute;
  options: { label: string; value: string | null }[];
}

/**
 * Switches the color scheme, the contrast and the theme of the page, and shows
 * overrides of Catalyst colors written with the scheme-colors mixin in a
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

  /** Each switch sets one attribute on the root element. Without the attribute, scheme and contrast follow the system. */
  readonly switches: ModeSwitch[] = [
    {
      label: 'Scheme',
      attribute: 'catScheme',
      options: [
        { label: 'System', value: null },
        { label: 'Light', value: 'light' },
        { label: 'Dark', value: 'dark' }
      ]
    },
    {
      label: 'Contrast',
      attribute: 'catContrast',
      options: [
        { label: 'System', value: null },
        { label: 'More', value: 'more' },
        { label: 'Off', value: 'no-preference' }
      ]
    },
    {
      label: 'Theme',
      attribute: 'catTheme',
      options: [
        { label: 'Default', value: null },
        { label: 'Next', value: 'next' }
      ]
    }
  ];

  readonly values = signal<Record<ModeAttribute, string | null>>({
    catScheme: this.root.dataset['catScheme'] ?? null,
    catContrast: this.root.dataset['catContrast'] ?? null,
    catTheme: this.root.dataset['catTheme'] ?? null
  });

  setMode(attribute: ModeAttribute, value: string | null): void {
    if (value) {
      this.root.dataset[attribute] = value;
    } else {
      delete this.root.dataset[attribute];
    }
    this.values.update(values => ({ ...values, [attribute]: value }));
  }
}
