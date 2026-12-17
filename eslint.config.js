import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';
import { readFileSync } from 'node:fs';

// Files copied from the production repo are production's code, not ours (see src/prototype/productionFiles.json)
const productionFiles = JSON.parse(readFileSync(new URL('./src/prototype/productionFiles.json', import.meta.url), 'utf8')).files;

export default tseslint.config(
  { ignores: ['dist', ...productionFiles] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
    },
  }
);
