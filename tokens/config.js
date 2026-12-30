import { readFileSync } from 'node:fs';
import { StyleDictionary } from 'style-dictionary-utils';
import { fileHeader, resolveReferences } from 'style-dictionary/utils';
import tinycolor from 'tinycolor2';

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
  const { r, g, b } = tinycolor(token.$value).toRgb();
  return `rgb(var(--cat-${token.cssProp}, ${r}, ${g}, ${b}))`;
};

const modernColorChain = token => {
  const legacy = legacyColor(token);
  return `var(--cat-color-${token.cssProp}, light-dark(${legacy}, var(--cat-dark-${token.cssProp}, ${legacy})))`;
};

const assertDarkModeKeys = dictionary => {
  const known = new Set(dictionary.allTokens.filter(isModernColor).map(token => token.path.join('.')));
  const unknown = Object.keys(darkMode).filter(key => !known.has(key));
  if (unknown.length) {
    throw new Error(`modes/dark.json references unknown or non-themeable color tokens: ${unknown.join(', ')}`);
  }
};

StyleDictionary.registerFormat({
  name: 'css/darkColors',
  format: async function({ dictionary, file }) {
    assertDarkModeKeys(dictionary);
    const header = await fileHeader({ file });
    const lines = dictionary.allTokens
      .filter(token => isModernColor(token) && darkMode[token.path.join('.')])
      .map(token => {
        const dark = resolveReferences(darkMode[token.path.join('.')], dictionary.tokens, { usesDtcg: true });
        return `  --cat-dark-${token.cssProp}: ${dark};`;
      });
    return `${header}${statusComment(darkModeFile)}${LAYER_ORDER}\n\n@layer catalyst.mode {\n  :root {\n${lines.map(line => `  ${line}`).join('\n')}\n  }\n}\n`;
  }
});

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

// Light values are written as legacy RGB triplets to `--cat-*`, dark values
// as full colors to `--cat-dark-*`. Used by themes and by high contrast.
const overrideLines = (label, source, dictionary) => {
  const byPath = new Map(dictionary.allTokens.filter(token => token.cssProp).map(token => [token.path.join('.'), token]));
  const tokenFor = key => {
    const token = byPath.get(key);
    if (!token) {
      throw new Error(`${label} references unknown or non-themeable token: ${key}`);
    }
    return token;
  };
  const light = modeEntries(source.light).map(([key, value]) => {
    const token = tokenFor(key);
    return `--cat-${token.cssProp}: ${themeValue(token, value, dictionary)};`;
  });
  const dark = modeEntries(source.dark).map(([key, value]) => {
    const token = tokenFor(key);
    if (token.$type !== 'color') {
      throw new Error(`${label} dark values must be colors: ${key}`);
    }
    return `--cat-dark-${token.cssProp}: ${resolveReferences(value, dictionary.tokens, { usesDtcg: true })};`;
  });
  return [...light, ...dark];
};

const indent = (lines, depth) => lines.map(line => `${'  '.repeat(depth)}${line}`).join('\n');

StyleDictionary.registerFormat({
  name: 'css/theme',
  format: async function({ dictionary, file, options }) {
    const { name } = options;
    const lines = overrideLines(`themes/${name}.json`, themes[name], dictionary);
    const header = await fileHeader({ file });
    return `${header}${LAYER_ORDER}\n\n@layer catalyst.theme {\n  :root[data-cat-theme='${name}'] {\n${indent(lines, 2)}\n  }\n}\n`;
  }
});

// High contrast is on when the consuming app sets data-cat-contrast='more'.
// Without the attribute it follows the operating system setting; any other
// attribute value (e.g. 'no-preference') switches it off.
StyleDictionary.registerFormat({
  name: 'css/highContrast',
  format: async function({ dictionary, file }) {
    const lines = overrideLines('modes/high-contrast.json', highContrast, dictionary);
    const header = await fileHeader({ file });
    const forced = `  :root[data-cat-contrast='more'] {\n${indent(lines, 2)}\n  }`;
    const system = `  @media (prefers-contrast: more) {\n    :root:not([data-cat-contrast]) {\n${indent(lines, 3)}\n    }\n  }`;
    return `${header}${statusComment(highContrast)}${LAYER_ORDER}\n\n@layer catalyst.contrast {\n${forced}\n\n${system}\n}\n`;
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
