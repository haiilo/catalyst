import { CatButton } from '@haiilo/catalyst-react';
import React, { useState } from 'react';
import styles from './ColorScheme.module.scss';

type Scheme = 'light' | 'dark';

const schemes: { label: string; value: Scheme | null }[] = [
  { label: 'System', value: null },
  { label: 'Light', value: 'light' },
  { label: 'Dark', value: 'dark' }
];

function currentScheme(): Scheme | null {
  const value = document.documentElement.dataset.catScheme;
  return value === 'light' || value === 'dark' ? value : null;
}

export function ColorSchemeDemo() {
  const [scheme, setScheme] = useState<Scheme | null>(currentScheme);

  const applyScheme = (next: Scheme | null) => {
    if (next) {
      document.documentElement.dataset.catScheme = next;
    } else {
      delete document.documentElement.dataset.catScheme;
    }
    setScheme(next);
  };

  return (
    <>
      <p>Overrides of Catalyst colors written with the scheme-colors mixin in a CSS Module.</p>
      <div className={styles.switch}>
        <span>Page scheme:</span>
        {schemes.map(({ label, value }) => (
          <CatButton
            key={label}
            size="s"
            variant={scheme === value ? 'filled' : 'outlined'}
            onCatClick={() => applyScheme(value)}
          >
            {label}
          </CatButton>
        ))}
      </div>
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
