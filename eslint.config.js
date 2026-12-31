// oxlint (.oxlintrc.json) owns the TypeScript rules, type-aware ones included. ESLint only does what oxlint cannot:
// Angular templates, the Angular rules on components, and the NgRx SignalStore rules. It needs no TypeScript program.
const { defineConfig } = require('eslint/config');
const angular = require('angular-eslint');
const ngrx = require('@ngrx/eslint-plugin');
const oxlint = require('eslint-plugin-oxlint');
const path = require('node:path');

module.exports = defineConfig([
  { ignores: ['dist/**', '.angular/**', 'node_modules/**', 'src/app/api/schema.d.ts'] },
  {
    files: ['src/**/*.ts'],
    extends: [angular.configs.tsRecommended, ngrx.configs.signals],
    processor: angular.processInlineTemplates,
    rules: {
      '@angular-eslint/directive-selector': ['error', { type: 'attribute', prefix: 'app', style: 'camelCase' }],
      '@angular-eslint/component-selector': ['error', { type: 'element', prefix: 'app', style: 'kebab-case' }],
    },
  },
  {
    files: ['src/**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
  },
  // Last, so nothing is checked twice: this switches off the ESLint rules oxlint already enforces.
  ...oxlint.buildFromOxlintConfigFile(path.join(__dirname, '.oxlintrc.json')),
]);
