import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

const publicApiImportPatterns = [
  {
    group: [
      '@shared/*/*',
      '@entities/*/*',
      '@features/*/*',
      '@widgets/*/*',
      '@pages/*/*',
    ],
    message:
      'Import from the slice public index.js (e.g. @shared/api or @entities/finance) instead of internal files.',
  },
]

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  },
  {
    files: ['src/**/*.{js,jsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: publicApiImportPatterns },
      ],
    },
  },
  {
    files: ['src/shared/**/*.{js,jsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            ...publicApiImportPatterns,
            {
              group: ['@entities/*', '@features/*', '@widgets/*', '@pages/*', '@app/*'],
              message: 'shared cannot import from higher FSD layers.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/entities/**/*.{js,jsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            ...publicApiImportPatterns,
            {
              group: ['@features/*', '@widgets/*', '@pages/*', '@app/*'],
              message: 'entities cannot import from features, widgets, pages, or app.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/features/**/*.{js,jsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            ...publicApiImportPatterns,
            {
              group: ['@features/*', '@widgets/*', '@pages/*', '@app/*'],
              message: 'features cannot import other feature slices or higher FSD layers.',
            },
          ],
        },
      ],
    },
  },
])
