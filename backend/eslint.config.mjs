import js from '@eslint/js';

export default [
  js.configs.recommended,
  {
    files: ['src/**/*.js', 'test/**/*.js'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: {
        console: 'readonly', process: 'readonly', __dirname: 'readonly',
        Buffer: 'readonly', URL: 'readonly', fetch: 'readonly', AbortSignal: 'readonly',
      },
    },
    rules: {
      'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }],
      'no-console': ['warn', { allow: ['error', 'warn'] }],
    },
  },
];
