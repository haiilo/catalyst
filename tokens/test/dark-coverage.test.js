import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertDarkCoverage, missingDarkValues } from '../build/dark-coverage.js';

const darkMode = { 'color.ui.font.base': '#ffffff' };

test('a light color is covered by its own dark value', () => {
  assert.deepEqual(missingDarkValues(['color.theme.primary.bg'], { 'color.theme.primary.bg': '#2db3c3' }, darkMode), []);
});

test('a light color is covered by the dark mode value', () => {
  assert.deepEqual(missingDarkValues(['color.ui.font.base'], {}, darkMode), []);
});

test('a light color without any dark value is reported', () => {
  assert.deepEqual(missingDarkValues(['color.ui.font.base', 'color.theme.primary.bg'], {}, darkMode), [
    'color.theme.primary.bg'
  ]);
});

test('the build error names the file and every color', () => {
  assert.throws(
    () => assertDarkCoverage('themes/next.json', ['color.theme.primary.bg', 'color.theme.primary.text'], {}, darkMode),
    error => {
      assert.match(error.message, /^themes\/next\.json changes colors in light without a dark value:/);
      assert.match(error.message, /- color\.theme\.primary\.bg\n/);
      assert.match(error.message, /- color\.theme\.primary\.text\n/);
      return true;
    }
  );
});

test('covered files do not throw', () => {
  assert.doesNotThrow(() => assertDarkCoverage('themes/next.json', ['color.ui.font.base'], {}, darkMode));
});
