import js from '@eslint/js';
import globals from 'globals';

const unused = { args: 'after-used', caughtErrors: 'none', ignoreRestSiblings: true };

export default [
  { ignores: ['node_modules/', 'web-src/node_modules/', 'public/'] },
  js.configs.recommended,
  {
    files: ['**/*.js', '**/*.mjs'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: globals.node },
    rules: {
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-unused-vars': ['error', unused],
    },
  },
  {
    // the page's parts are joined into one script with the design kit's, so each uses names from the others
    files: ['web-src/src/*.js'],
    languageOptions: { sourceType: 'script', globals: globals.browser },
    rules: { 'no-undef': 'off', 'no-unused-vars': ['error', { ...unused, vars: 'local' }] },
  },
];
