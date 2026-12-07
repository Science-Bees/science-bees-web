import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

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
    files: ['src/shared/**/*.{js,jsx}'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{
          group: ['**/app/**', '**/pages/**', '**/widgets/**', '**/features/**', '**/entities/**', '@app/**', '@pages/**', '@widgets/**', '@features/**', '@entities/**'],
          message: 'The shared layer cannot depend on higher FSD layers.',
        }],
      }],
    },
  },
  {
    files: ['src/entities/**/*.{js,jsx}'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{
          group: ['**/app/**', '**/pages/**', '**/widgets/**', '**/features/**', '@app/**', '@pages/**', '@widgets/**', '@features/**'],
          message: 'The entities layer may depend only on entities and shared.',
        }, {
          group: [
            '**/audit-log/**', '**/company-profile/**', '**/course-offering/**',
            '**/finance/**', '**/meet-link/**', '**/notification/**',
            '**/operations/**', '**/pricing/**', '**/registration/**',
            '**/session-log/**', '**/staff-member/**', '**/tutor/**',
            '@entities/audit-log/**', '@entities/company-profile/**', '@entities/course-offering/**',
            '@entities/finance/**', '@entities/meet-link/**', '@entities/notification/**',
            '@entities/operations/**', '@entities/pricing/**', '@entities/registration/**',
            '@entities/session-log/**', '@entities/staff-member/**', '@entities/tutor/**',
          ],
          message: 'Entity slices cannot import one another; share domain behavior at a higher layer.',
        }],
      }],
    },
  },
  {
    files: ['src/features/**/*.{js,jsx}'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{
          group: ['**/app/**', '**/pages/**', '**/widgets/**', '@app/**', '@pages/**', '@widgets/**'],
          message: 'The features layer cannot depend on higher FSD layers.',
        }, {
          group: [
            '../auth/**', '../student-enrollment/**', '../tutor-onboarding/**',
            '../tutor-operations/**', '../director-catalog/**', '../director-meet-pool/**',
            '../director-finance/**', '../director-governance/**',
            '@features/auth/**', '@features/student-enrollment/**', '@features/tutor-onboarding/**',
            '@features/tutor-operations/**', '@features/director-catalog/**', '@features/director-meet-pool/**',
            '@features/director-finance/**', '@features/director-governance/**',
          ],
          message: 'Feature slices cannot import one another; move shared logic to entities or shared.',
        }],
      }],
    },
  },
  {
    files: ['src/widgets/**/*.{js,jsx}'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{
          group: ['**/app/**', '**/pages/**', '@app/**', '@pages/**'],
          message: 'The widgets layer may depend only on widgets and lower FSD layers.',
        }],
      }],
    },
  },
  {
    files: ['src/pages/**/*.{js,jsx}'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{
          group: ['**/app/**', '@app/**'],
          message: 'The pages layer cannot depend on the app layer.',
        }],
      }],
    },
  },
])
