import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
// Отключает правила ESLint, конфликтующие с Prettier: за форматирование отвечает Prettier
import prettier from 'eslint-config-prettier/flat';
import tseslint from 'typescript-eslint';

export default defineConfig(
  { ignores: ['dist/**', 'node_modules/**', 'packages/**', 'coverage/**'] },
  {
    files: ['**/*.ts'],
    extends: [js.configs.recommended, ...tseslint.configs.recommendedTypeChecked, tseslint.configs.stylistic],
    languageOptions: {
      ecmaVersion: 2023,
      globals: { ...globals.node },
      parserOptions: {
        // Проверка типов по основному tsconfig (src/**/*.ts)
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports' }],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' },
      ],
      // Промисы без обработки должны быть явными — через `void`
      '@typescript-eslint/no-floating-promises': ['error', { ignoreVoid: true }],
    },
  },

  {
    // В тестах моки и ответы supertest по определению «any-подобные»
    files: ['**/*.spec.ts'],
    rules: {
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/unbound-method': 'off',
    },
  },

  {
    // Сам конфиг ESLint — обычный JavaScript вне проверки типов
    files: ['**/*.js', '**/*.mjs'],
    extends: [js.configs.recommended],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: { ...globals.node },
    },
  },

  // Должен идти последним: отключает правила ESLint, конфликтующие с форматированием Prettier
  prettier,
);
