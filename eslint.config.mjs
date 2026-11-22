import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';
import noNewComments from './eslint-rules/no-new-comments.mjs';

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  {
    plugins: {
      repository: {
        rules: { 'no-new-comments': noNewComments },
      },
    },
    rules: {
      eqeqeq: ['error', 'always'],
      'no-var': 'error',
      'prefer-const': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      'repository/no-new-comments': 'error',
    },
  },
  globalIgnores(['.next/**', 'node_modules/**', 'next-env.d.ts']),
]);
