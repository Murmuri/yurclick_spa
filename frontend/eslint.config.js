import js from '@eslint/js';
// defineConfig — рекомендация самого typescript-eslint: tseslint.config() устарел,
// а этот хелпер даёт те же `extends`/`files` и «бесконечную» вложенность конфигов.
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
// Отключает правила ESLint, конфликтующие с Prettier: за форматирование отвечает Prettier
import prettier from 'eslint-config-prettier/flat';
import tseslint from 'typescript-eslint';

/**
 * eslint-plugin-react-hooks 7 типизирует свои `configs` под новый flat API, из-за чего
 * объект плагина перестаёт совпадать с `Plugin` из ESLint 10. Его `configs` нам не нужны
 * (правила включаются вручную ниже), поэтому тип приводим явно — иначе конфиг не проходит
 * проверку типов в редакторе.
 */
const reactHooksPlugin = /** @type {import('eslint').ESLint.Plugin} */ (/** @type {unknown} */ (reactHooks));

export default defineConfig(
  // Сборка, зависимости и опубликованный пакет типов не проверяем
  { ignores: ['dist/**', 'node_modules/**', 'vendor/**', 'coverage/**'] },

  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommendedTypeChecked, reactRefresh.configs.vite],
    plugins: { 'react-hooks': reactHooksPlugin },
    languageOptions: {
      ecmaVersion: 2022,
      globals: { ...globals.browser, ...globals.node },
      parserOptions: {
        // Проверка типов без отдельного tsconfig.eslint.json
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      // Типы импортируются явно: так бандлер выкидывает лишние импорты
      '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports' }],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' },
      ],
      // Запросы без обработки результата должны быть явными — через `void`
      '@typescript-eslint/no-floating-promises': ['error', { ignoreVoid: true }],
    },
  },

  {
    // Тесты работают с моками и DOM-узлами: строгие правила про any только мешают
    files: ['**/*.test.{ts,tsx}', 'src/test/**/*.ts'],
    rules: {
      '@typescript-eslint/consistent-type-imports': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      // act(async () => …) и моки Response.json() — обычная практика в тестах
      '@typescript-eslint/require-await': 'off',
      '@typescript-eslint/unbound-method': 'off',
    },
  },

  {
    // Конфиги Vite/ESLint и e2e-скрипты — обычный JavaScript вне проверки типов
    files: ['**/*.{js,mjs}'],
    extends: [js.configs.recommended],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: { ...globals.node },
    },
  },

  {
    // Колбэки page.evaluate() в e2e выполняются в браузере, поэтому им нужны DOM-глобали
    files: ['e2e/**/*.mjs'],
    languageOptions: {
      globals: { ...globals.node, ...globals.browser },
    },
  },

  // Должен идти последним: отключает правила ESLint, конфликтующие с форматированием Prettier
  prettier,
);
