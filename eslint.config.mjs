import lightwing from '@lightwing/eslint-config';
import pluginPrettier from 'eslint-plugin-prettier';

export default lightwing({
  ignores: [
    'dist',
    'node_modules',
    'public/vendor/foliate-js/**',
    '*.svelte',
    '*.snap',
    '*.d.ts',
    'coverage',
    'js_test',
    'local-data',
  ],
  extends: [
    'prettier', // 必须放在最后，用于禁用与 prettier 冲突的规则
  ],
  plugins: {
    prettier: pluginPrettier,
  },
  rules: {
    'no-console': ['error', { allow: ['warn', 'error', 'log'] }],
    'prettier/prettier': 'error',
    'style/semi': 'off',
    'style/member-delimiter-style': 'off',
    'style/comma-dangle': 'off',
    'style/brace-style': 'off',
    'style/indent': 'off',
    'style/arrow-parens': 'off',
    'style/quotes': 'off',
    'style/operator-linebreak': 'off',
    'style/no-trailing-spaces': 'off',
    'ts/no-require-imports': 'warn',
    'antfu/if-newline': 'off',
    'antfu/no-top-level-await': 'off',
    'unicorn/prefer-number-properties': 'off',
    'vue/singleline-html-element-content-newline': 'off',
    'vue/html-self-closing': 'off',
  },
});
