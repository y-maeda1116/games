// security-base の共通設定（configs/eslint.config.base.mjs）に、このリポジトリの実行環境を足したもの。
import securityBase from './configs/eslint.config.base.mjs';
import globals from 'globals';

export default [
  ...securityBase,
  {
    ignores: ['test-results/', 'playwright-report/', '_site/'],
  },
  {
    // ゲーム本体は <script> で読み込む素の JS（ビルドなし）。
    // 関数・定数は HTML のインラインハンドラや別ファイルから使われるため、
    // トップレベルの未使用は対象外（vars: 'local'）にし、関数内の未使用は引き続き検査する。
    files: ['games/**/*.js', 'assets/**/*.js', 'parents/**/*.js'],
    languageOptions: {
      sourceType: 'script',
      globals: { ...globals.browser, module: 'readonly' },
    },
    rules: {
      'no-unused-vars': ['error', { vars: 'local' }],
    },
  },
  {
    files: ['sw.js'],
    languageOptions: {
      sourceType: 'script',
      globals: { ...globals.serviceworker },
    },
  },
  {
    files: ['tests/unit/**/*.js', 'scripts/**/*.js', '*.config.js'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: { ...globals.node, ...globals.browser, ...globals.jest },
    },
  },
  {
    files: ['tests/e2e/**/*.js'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: { ...globals.node, ...globals.browser },
    },
  },
];
