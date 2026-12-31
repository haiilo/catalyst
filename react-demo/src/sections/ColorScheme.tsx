import { CatButton } from '@haiilo/catalyst-react';
import React, { useState } from 'react';
import styles from './ColorScheme.module.scss';

type ModeAttribute = 'catScheme' | 'catContrast' | 'catTheme';

interface ModeSwitch {
  label: string;
  attribute: ModeAttribute;
  options: { label: string; value: string | null }[];
}

// Each switch sets one attribute on the root element. Without the attribute, scheme and contrast follow the system.
const switches: ModeSwitch[] = [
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

function currentModes(): Record<ModeAttribute, string | null> {
  const { catScheme, catContrast, catTheme } = document.documentElement.dataset;
  return { catScheme: catScheme ?? null, catContrast: catContrast ?? null, catTheme: catTheme ?? null };
}

export function ColorSchemeDemo() {
  const [modes, setModes] = useState(currentModes);

  const applyMode = (attribute: ModeAttribute, value: string | null) => {
    if (value) {
      document.documentElement.dataset[attribute] = value;
    } else {
      delete document.documentElement.dataset[attribute];
    }
    setModes(currentModes());
  };

  return (
    <>
      <p>
        The switches set <code>data-cat-scheme</code>, <code>data-cat-contrast</code> and <code>data-cat-theme</code> on
        the page. The cases below show overrides of Catalyst colors written with the scheme-colors mixin in a CSS
        Module.
      </p>
      {switches.map(({ label, attribute, options }) => (
        <div key={attribute} className={styles.switch}>
          <span>{label}:</span>
          {options.map(option => (
            <CatButton
              key={option.label}
              size="s"
              variant={modes[attribute] === option.value ? 'filled' : 'outlined'}
              onCatClick={() => applyMode(attribute, option.value)}
            >
              {option.label}
            </CatButton>
          ))}
        </div>
      ))}
      <div className={styles.cases}>
        <div className={styles.case}>
          <p>
            <strong>No override.</strong> Catalyst's own light and dark values.
          </p>
          <CatButton variant="outlined" color="primary">
            Button
          </CatButton>
        </div>
        <div className={`${styles.case} ${styles.override}`}>
          <p>
            <strong>Mixin override.</strong> Pink in light, wine red in dark.
          </p>
          <CatButton variant="outlined" color="primary">
            Button
          </CatButton>
        </div>
        <div className={styles.case} data-cat-scheme="light">
          <div className={styles.override}>
            <p>
              <strong>Same, in a light area.</strong> Always pink.
            </p>
            <CatButton variant="outlined" color="primary">
              Button
            </CatButton>
          </div>
        </div>
        <div className={styles.case} data-cat-scheme="dark">
          <div className={styles.override}>
            <p>
              <strong>Same, in a dark area.</strong> Always wine red.
            </p>
            <CatButton variant="outlined" color="primary">
              Button
            </CatButton>
          </div>
        </div>
      </div>
    </>
  );
}
