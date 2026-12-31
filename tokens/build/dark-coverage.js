// A theme or high-contrast file and the dark mode write the same variable.
// A color that such a file changes in light therefore needs a dark value as
// well, or its light value would show on a dark page. The dark value comes
// from the file's own `dark` set or from `modes/dark.json`.

export const missingDarkValues = (lightColorKeys, ownDarkValues, darkModeValues) =>
  lightColorKeys.filter(key => !(ownDarkValues[key] ?? darkModeValues[key]));

export const assertDarkCoverage = (label, lightColorKeys, ownDarkValues, darkModeValues) => {
  const missing = missingDarkValues(lightColorKeys, ownDarkValues, darkModeValues);
  if (missing.length) {
    throw new Error(
      `${label} changes ${missing.length === 1 ? 'a color' : 'colors'} in light without a dark value:\n` +
        missing.map(key => `  - ${key}`).join('\n') +
        `\nAdd each one to the "dark" set of ${label} or to modes/dark.json.`
    );
  }
};
