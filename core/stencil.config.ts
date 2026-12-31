import { angularOutputTarget, ValueAccessorConfig } from '@stencil/angular-output-target';
import { Config } from '@stencil/core';
import { reactOutputTarget } from '@stencil/react-output-target';
import { sass } from '@stencil/sass';
import { existsSync } from 'fs';
import { inlineSvg } from 'stencil-inline-svg';

function getAssetsTokensPath() {
  const assetsTokensPath = './node_modules/@haiilo/catalyst-tokens/dist/assets';
  return existsSync(assetsTokensPath) ? '.' + assetsTokensPath : '../.' + assetsTokensPath;
}

function getStylesTokensPath() {
  const stylesTokensPath = './node_modules/@haiilo/catalyst-tokens/dist/css';
  return existsSync(stylesTokensPath) ? '.' + stylesTokensPath : '../.' + stylesTokensPath;
}

function getAssetsIconsPath() {
  const assetsTokensPath = './node_modules/@haiilo/catalyst-icons/dist';
  return existsSync(assetsTokensPath) ? '.' + assetsTokensPath : '../.' + assetsTokensPath;
}

const angularValueAccessorBindings: ValueAccessorConfig[] = [
  {
    elementSelectors: ['cat-input', 'cat-textarea', 'cat-datepicker', 'cat-datepicker-inline'],
    event: 'catChange',
    targetAttr: 'value',
    type: 'text'
  },
  {
    elementSelectors: ['cat-checkbox', 'cat-toggle'],
    event: 'catChange',
    targetAttr: 'resolvedValue',
    type: 'boolean'
  },
  {
    elementSelectors: ['cat-radio', 'cat-radio-group'],
    event: 'catChange',
    targetAttr: 'value',
    type: 'radio'
  },
  {
    elementSelectors: ['cat-select', 'cat-tag'],
    event: 'catChange',
    targetAttr: 'value',
    type: 'select'
  }
];

export const config: Config = {
  namespace: 'catalyst',
  plugins: [
    inlineSvg(),
    sass({
      includePaths: ['src/styles', 'node_modules', '../node_modules']
    })
  ],
  sourceMap: true,
  globalStyle: 'src/styles/index.scss',
  extras: {
    enableImportInjection: true,
    tagNameTransform: true,
    addGlobalStyleToComponents: false
  },
  outputTargets: [
    {
      type: 'dist',
      esmLoaderPath: '../loader',
      copy: [
        {
          src: './styles',
          dest: './scss'
        },
        {
          src: getAssetsTokensPath(),
          dest: 'assets'
        },
        {
          src: './index.cdn.js',
          warn: true
        }
      ]
    },
    {
      type: 'dist-custom-elements'
    },
    {
      type: 'docs-readme',
      footer: 'Made with love in Hamburg, Germany',
      strict: true
    },
    {
      // structured component docs, consumed by the documentation site (docs/scripts/api.mjs)
      type: 'docs-json',
      file: './.stencil/docs.json'
    },
    {
      type: 'www',
      serviceWorker: null, // disable service workers
      copy: [
        {
          src: getAssetsTokensPath(),
          dest: 'build/assets'
        },
        {
          src: getAssetsIconsPath(),
          dest: 'build/assets/icons'
        },
        {
          // optional mode and theme stylesheets, loaded by the demo page
          src: getStylesTokensPath(),
          dest: 'build/tokens'
        },
        { src: '**/*.html' },
        { src: '**/*.css' }
      ]
    },
    angularOutputTarget({
      componentCorePackage: '@haiilo/catalyst',
      outputType: 'component',
      directivesProxyFile: '../angular/projects/catalyst/src/lib/directives/proxies.ts',
      valueAccessorConfigs: angularValueAccessorBindings
    }),
    reactOutputTarget({
      componentCorePackage: '@haiilo/catalyst',
      proxiesFile: '../react/src/components/stencil-generated/index.ts'
    })
  ]
};
