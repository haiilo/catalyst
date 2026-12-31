import { readFileSync } from 'node:fs';
import { StyleDictionary } from 'style-dictionary-utils';
import { fileHeader, resolveReferences } from 'style-dictionary/utils';
import tinycolor from 'tinycolor2';
import { assertDarkCoverage } from './build/dark-coverage.js';

const readJson = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf-8'));
const darkModeFile = readJson('./modes/dark.json');
const highContrast = readJson('./modes/high-contrast.json');
const themes = { next: readJson('./themes/next.json') };

// Mode and theme files map token paths to values. Keys starting with `$` are
// metadata; a value is either a string or an object with `$value` and a
// `$description` that says where the value comes from.
const modeEntries = source =>
  Object.entries(source ?? {})
    .filter(([key]) => !key.startsWith('$'))
    .map(([key, value]) => [key, typeof value === 'string' ? value : value.$value]);
const darkMode = Object.fromEntries(modeEntries(darkModeFile));
const statusComment = source => (source.$description ? `/* ${source.$description} */\n\n` : '');

// Catalyst defaults live in cascade layers, so unlayered consumer overrides
// always win regardless of selector specificity or stylesheet order.
// High contrast comes last, so it wins over mode and theme values.
const LAYER_ORDER = '@layer catalyst.mode, catalyst.theme, catalyst.contrast;';

const isModernColor = token => token.$type === 'color' && !!token.cssProp;

const legacyColor = token => {
  const { r, g, b, a } = tinycolor(token.$value).toRgb();
  const parts = a === 1 ? `${r}, ${g}, ${b}` : `${r}, ${g}, ${b}, ${a}`;
  return `rgb(var(--cat-${token.cssProp}, ${parts}))`;
};

// Components read one variable per color: the legacy RGB triplet. Modes and
// themes overwrite that variable, so a consumer that reads it in its own CSS
// follows the mode without changes. `--cat-color-*` stays as the full-color
// override for consumers.
const modernColorChain = token => `var(--cat-color-${token.cssProp}, ${legacyColor(token)})`;

const themeValue = (token, value, dictionary) => {
  const resolved = resolveReferences(value, dictionary.tokens, { usesDtcg: true });
  if (token.$type === 'color') {
    const { r, g, b } = tinycolor(resolved).toRgb();
    return `${r}, ${g}, ${b}`;
  }
  if (token.$type === 'fontFamily') {
    return `'${resolved}'`;
  }
  return resolved;
};

const tokenLookup = (label, dictionary) => {
  const byPath = new Map(dictionary.allTokens.filter(token => token.cssProp).map(token => [token.path.join('.'), token]));
  return key => {
    const token = byPath.get(key);
    if (!token) {
      throw new Error(`${label} references unknown or non-themeable token: ${key}`);
    }
    return token;
  };
};

const pad = depth => '  '.repeat(depth);
const rule = (selectors, lines, media) => {
  const depth = media ? 2 : 1;
  const body = `${pad(depth)}${selectors.join(`,\n${pad(depth)}`)} {\n${lines.map(line => `${pad(depth + 1)}${line}`).join('\n')}\n${pad(depth)}}`;
  return media ? `  @media ${media} {\n${body}\n  }` : body;
};

// A triplet is not a color, so light-dark() cannot choose it. The scheme is
// switched with selectors instead: data-cat-scheme='dark' on the root or on
// any subtree forces dark, and without the attribute on the root Catalyst
// follows the operating system.
const darkRules = (base, lines, media) => [
  rule([`${base}[data-cat-scheme='dark']`, `${base} [data-cat-scheme='dark']`], lines, media),
  rule([`${base}:not([data-cat-scheme])`], lines, [media, '(prefers-color-scheme: dark)'].filter(Boolean).join(' and '))
];

// data-cat-scheme='light' on a subtree keeps it light while the page is dark.
// Every stylesheet has to restate its light values there.
const lightSubtreeRule = (base, lines, media) => rule([`${base} [data-cat-scheme='light']`], lines, media);

// Light and dark declarations of a theme or of high contrast. Both write the
// same variable, so the dark set must also restate the dark mode value of
// every color that only has a light value here: otherwise that light value
// would show on a dark page. The build fails if no dark value exists.
const overrideSets = (label, source, dictionary) => {
  const tokenFor = tokenLookup(label, dictionary);
  const declaration = (key, value) => {
    const token = tokenFor(key);
    return `--cat-${token.cssProp}: ${themeValue(token, value, dictionary)};`;
  };
  const lightEntries = modeEntries(source.light);
  const darkValues = Object.fromEntries(modeEntries(source.dark));
  const lightColorKeys = lightEntries.map(([key]) => key).filter(key => tokenFor(key).$type === 'color');
  Object.keys(darkValues).forEach(key => {
    if (tokenFor(key).$type !== 'color') {
      throw new Error(`${label} dark values must be colors: ${key}`);
    }
  });
  assertDarkCoverage(label, lightColorKeys, darkValues, darkMode);
  const darkKeys = [...new Set([...lightColorKeys, ...Object.keys(darkValues)])];
  return {
    light: lightEntries.map(([key, value]) => declaration(key, value)),
    // A light subtree on a dark page restates the light colors and drops the
    // colors that only the dark set changes.
    lightSubtree: [
      ...lightEntries.filter(([key]) => lightColorKeys.includes(key)).map(([key, value]) => declaration(key, value)),
      ...Object.keys(darkValues)
        .filter(key => !lightColorKeys.includes(key))
        .map(key => `--cat-${tokenFor(key).cssProp}: initial;`)
    ],
    dark: darkKeys
      .map(key => [key, darkValues[key] ?? darkMode[key]])
      .map(([key, value]) => declaration(key, value))
  };
};

const overrideRules = (base, sets, media) => [
  rule([base], sets.light, media),
  ...(sets.dark.length ? darkRules(base, sets.dark, media) : []),
  ...(sets.lightSubtree.length ? [lightSubtreeRule(base, sets.lightSubtree, media)] : [])
];

StyleDictionary.registerFormat({
  name: 'css/darkColors',
  format: async function({ dictionary, file }) {
    const tokenFor = tokenLookup('modes/dark.json', dictionary);
    const entries = Object.entries(darkMode).map(([key, value]) => [tokenFor(key), value]);
    entries.forEach(([token]) => {
      if (token.$type !== 'color') {
        throw new Error(`modes/dark.json values must be colors: ${token.path.join('.')}`);
      }
    });
    const dark = ['color-scheme: dark;', ...entries.map(([token, value]) => `--cat-${token.cssProp}: ${themeValue(token, value, dictionary)};`)];
    const light = ['color-scheme: light;', ...entries.map(([token]) => `--cat-${token.cssProp}: initial;`)];
    const rules = [...darkRules(':root', dark), lightSubtreeRule(':root', light)];
    const header = await fileHeader({ file });
    return `${header}${statusComment(darkModeFile)}${LAYER_ORDER}\n\n@layer catalyst.mode {\n${rules.join('\n\n')}\n}\n`;
  }
});

StyleDictionary.registerFormat({
  name: 'css/theme',
  format: async function({ dictionary, file, options }) {
    const { name } = options;
    const sets = overrideSets(`themes/${name}.json`, themes[name], dictionary);
    const rules = overrideRules(`:root[data-cat-theme='${name}']`, sets);
    const header = await fileHeader({ file });
    return `${header}${statusComment(themes[name])}${LAYER_ORDER}\n\n@layer catalyst.theme {\n${rules.join('\n\n')}\n}\n`;
  }
});

// High contrast is on when the consuming app sets data-cat-contrast='more'.
// Without the attribute it follows the operating system setting; any other
// attribute value (e.g. 'no-preference') switches it off.
StyleDictionary.registerFormat({
  name: 'css/highContrast',
  format: async function({ dictionary, file }) {
    const sets = overrideSets('modes/high-contrast.json', highContrast, dictionary);
    const rules = [
      ...overrideRules(`:root[data-cat-contrast='more']`, sets),
      ...overrideRules(':root:not([data-cat-contrast])', sets, '(prefers-contrast: more)')
    ];
    const header = await fileHeader({ file });
    return `${header}${statusComment(highContrast)}${LAYER_ORDER}\n\n@layer catalyst.contrast {\n${rules.join('\n\n')}\n}\n`;
  }
});

StyleDictionary.registerFormat({
  name: 'scss/modernColors',
  format: async function({ dictionary, file }) {
    const header = await fileHeader({ file, commentStyle: 'short' });
    const entries = dictionary.allTokens
      .filter(isModernColor)
      .map(token => `  '${token.path.join('.')}': string.unquote('${modernColorChain(token)}')`);
    return `${header}@use 'sass:string';\n\n$cat-colors-modern: (\n${entries.join(',\n')}\n);\n`;
  }
});

StyleDictionary.registerFileHeader({
  name: 'cat/header',
  fileHeader: () => ['Auto-generated file. Do not edit directly.']
});

StyleDictionary.registerFormat({
  name: 'json/designTokens',
  format: async function({ dictionary }) {
    const set = (obj, path, token) => {
      const [key, ...restPath] = path;
      obj[key] = restPath.length ? set(obj[key] || {}, restPath, token) : {
        $type: token.$type,
        $value: token.$value
      };
      return obj;
    }
    const tokens = dictionary.allTokens.reduce((acc, token) =>
      set(acc, token.path, token)
    , {});
    return JSON.stringify(tokens, null, 2);
  }
});

StyleDictionary.registerFormat({
  name: 'json/cssProp',
  format: async function({ dictionary }) {
    const tokens = dictionary.allTokens.reduce((acc, token) => {
      acc[token.cssProp] = {
        $type: token.$type,
        $value: token.$value
      };
      return acc;
    }, {});
    return JSON.stringify(tokens, null, 2);
  }
});

StyleDictionary.registerTransform({
  type: 'value',
  name: 'cat/rgbParts',
  filter: token => token.$type === 'color',
  transform: token => {
    var rgb = tinycolor(token.$value).toRgb();
    return rgb.a === 1 ? `${rgb.r}, ${rgb.g}, ${rgb.b}` : `${rgb.r}, ${rgb.g}, ${rgb.b}, ${rgb.a}`;
  }
});

StyleDictionary.registerTransform({
  type: 'value',
  name: 'cat/cssProp',
  transitive: true,
  filter: token => !!token.cssProp,
  transform: token => `var(--cat-${token.cssProp}, ${token.$value.value ? token.$value.value : token.$value})`
});

StyleDictionary.registerTransform({
  type: 'value',
  name: 'cat/valueObjects',
  transitive: true,
  filter: token => !!token.cssProp,
  transform: token => token.$value.value ? token.$value.value : token.$value
});

StyleDictionary.registerTransform({
  type: 'value',
  name: 'cat/jsNumber',
  transitive: true,
  filter: token => token.$type === 'dimension' || token.$type === 'duration',
  transform: token => parseFloat(token.$value)
});

StyleDictionary.registerTransform({
  type: 'value',
  name: 'cat/asset',
  filter: token => token.$type === 'asset',
  transform: token => {
    return `"${token.$value}"`;
  }
});

StyleDictionary.registerTransform({
  type: 'value',
  name: 'cat/remToPx',
  filter: token => token.$type === 'dimension' && typeof token.$value === 'string' && token.$value.includes('rem'),
  transform: token => {
    const parsedVal = parseFloat(token.$value);
    return (parsedVal * 16).toFixed(0) + 'px';
  }
});

export default {
  source: ['src/**/*.json'],
  platforms: {
    js: {
      transforms: ['cat/valueObjects', 'attribute/cti', 'name/camel', 'color/hex', 'cat/jsNumber'],
      buildPath: 'dist/js/',
      files: [{
        destination: 'variables.js',
        format: "javascript/es6",
        options: {
          fileHeader: 'cat/header'
        }
      }, {
        destination: 'variables.d.ts',
        format: 'typescript/es6-declarations',
        options: {
          fileHeader: 'cat/header'
        }
      }]
    },
    css: {
      transforms: ['cat/valueObjects', 'attribute/cti', 'name/kebab', 'html/icon', 'color/css', 'cat/rgbParts'],
      prefix: 'cat',
      buildPath: 'dist/css/',
      files: [{
        destination: 'variables.css',
        format: 'css/variables',
        options: {
          fileHeader: 'cat/header',
          outputReferences: false
        }
      }]
    },
    cssHex: {
      transforms: ['cat/valueObjects', 'attribute/cti', 'name/kebab', 'html/icon', 'color/css'],
      prefix: 'cat',
      buildPath: 'dist/css/',
      files: [{
        destination: 'variables-hex.css',
        format: 'css/variables',
        options: {
          fileHeader: 'cat/header',
          outputReferences: false
        }
      }]
    },
    scss: {
      transforms: ['attribute/cti', 'name/kebab', 'html/icon', 'color/css', 'cat/rgbParts', 'cat/cssProp', 'cat/asset'],
      prefix: 'cat',
      buildPath: 'dist/scss/',
      files: [{
        destination: '_variables.scss',
        format: 'scss/map-deep',
        options: {
          fileHeader: 'cat/header',
          outputReferences: true,
          themeable: true,
          usesDtcg: true
        }
      }]
    },
    cssDark: {
      transforms: ['cat/valueObjects', 'attribute/cti', 'name/kebab', 'color/css'],
      buildPath: 'dist/css/',
      files: [{
        destination: 'color-dark.css',
        format: 'css/darkColors',
        options: {
          fileHeader: 'cat/header'
        }
      }]
    },
    cssHighContrast: {
      transforms: ['cat/valueObjects', 'attribute/cti', 'name/kebab', 'color/css'],
      buildPath: 'dist/css/',
      files: [{
        destination: 'color-high-contrast.css',
        format: 'css/highContrast',
        options: {
          fileHeader: 'cat/header'
        }
      }]
    },
    cssThemeNext: {
      transforms: ['cat/valueObjects', 'attribute/cti', 'name/kebab', 'color/css'],
      buildPath: 'dist/css/',
      files: [{
        destination: 'theme-next.css',
        format: 'css/theme',
        options: {
          fileHeader: 'cat/header',
          name: 'next'
        }
      }]
    },
    scssModern: {
      transforms: ['cat/valueObjects', 'attribute/cti', 'name/kebab', 'color/css'],
      buildPath: 'dist/scss/',
      files: [{
        destination: '_colors-modern.scss',
        format: 'scss/modernColors',
        options: {
          fileHeader: 'cat/header'
        }
      }]
    },
    json: {
      transforms: ['cat/valueObjects', 'name/kebab'],
      buildPath: 'dist/json/',
      files: [{
        destination: 'variables.json',
        format: 'json/nested'
      }]
    },
    zeroheight: {
      transforms: ['cat/valueObjects', 'name/kebab'],
      buildPath: 'dist/export/',
      files: [{
        destination: 'zeroheight.json',
        format: 'json/designTokens'
      }]
    },
    figma: {
      transforms: ['cat/valueObjects', 'name/kebab', 'cat/remToPx'],
      buildPath: 'dist/export/',
      files: [{
        destination: 'figma.json',
        format: 'json/designTokens',
        filter: (token) => token.$type !== 'asset'
      }]
    },
    theme: {
      transforms: ['cat/valueObjects', 'name/kebab'],
      buildPath: 'dist/export/',
      files: [{
        destination: 'theme.json',
        format: 'json/cssProp',
        filter: (token) => token.hasOwnProperty('cssProp')
      }]
    }
  }
};
