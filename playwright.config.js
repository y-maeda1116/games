const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  retries: 1,
  use: {
    baseURL: 'http://localhost:3000',
    headless: true,
    screenshot: 'only-on-failure',
    trace: 'on-first-retry',
  },
  webServer: [
    {
      command: 'npx http-server . -p 3000 -c-1 --silent',
      port: 3000,
      reuseExistingServer: true,
    },
    {
      // 公開するときと同じ形（?v= 付き）のサイト。offline.spec.js が使う
      command: 'npm run site:build && npx http-server _site -p 3001 -c-1 --silent',
      port: 3001,
      reuseExistingServer: false,
    },
  ],
});
