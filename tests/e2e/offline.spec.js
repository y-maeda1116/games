const fs = require('node:fs');
const path = require('node:path');
const { test, expect } = require('@playwright/test');

// games/ のフォルダ すべて。ゲームを足しても、このテストは書きかえなくてよい
const GAMES = fs.readdirSync(path.resolve(__dirname, '../../games'));

test.describe('Offline (Service Worker)', () => {
  test.use({ baseURL: 'http://localhost:3001' }); // 公開するときと同じ形のサイト

  // Service Worker は Playwright のコンテキスト単位で独立させる
  test('すべてのゲームが機内モード（オフライン）で起動できる', async ({ page, context }) => {
    await page.goto('/');

    // Service Worker の事前キャッシュ完了（install 完了）と制御開始を待つ
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);

    await context.setOffline(true);

    // トップページもオフラインで開ける
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();

    for (const game of GAMES) {
      const errors = [];
      const scriptResponses = [];
      const failedRequests = [];
      const onPageError = (e) => errors.push(e.message);
      const onResponse = (res) => {
        if (new URL(res.url()).pathname === `/games/${game}/script.js`) scriptResponses.push(res.status());
      };
      // Google Fonts など他オリジンはオフラインで失敗して当然なので、同一オリジンだけ見る
      const onRequestFailed = (req) => {
        if (new URL(req.url()).origin === new URL(page.url()).origin) failedRequests.push(req.url());
      };
      page.on('pageerror', onPageError);
      page.on('response', onResponse);
      page.on('requestfailed', onRequestFailed);

      try {
        await page.goto(`/games/${game}/`);
        await expect(page.locator('h1'), `${game}: h1`).toBeVisible();

        // script.js のタグがあるだけでなく、実際に 200 で読み込めていること
        // （オフラインで 503 や取得失敗なら、ゲームの JS が動かないのでここで落ちる）
        const scripts = await page.evaluate(() =>
          Array.from(document.scripts).map((s) => s.src).filter(Boolean)
        );
        expect(scripts.some((src) => new URL(src).pathname.endsWith('/script.js')), `${game}: script.js`).toBe(true);
        scripts.forEach((src) => expect(src, `${game}: ビルドID`).toMatch(/\?v=[0-9a-f]{12}$/));
        expect(scriptResponses, `${game}: script.js response`).toEqual([200]);
        expect(failedRequests, `${game}: failed same-origin requests`).toEqual([]);

        // 共通 CSS が適用されていること
        const hasStyles = await page.evaluate(() =>
          Array.from(document.styleSheets).every((sheet) => {
            try { return sheet.cssRules.length > 0; } catch { return true; }
          })
        );
        expect(hasStyles, `${game}: stylesheets`).toBe(true);

        expect(errors, `${game}: page errors`).toEqual([]);
      } finally {
        page.off('pageerror', onPageError);
        page.off('response', onResponse);
        page.off('requestfailed', onRequestFailed);
      }
    }
  });

  test('おうちのひとページも オフラインで見られる', async ({ page, context }) => {
    await page.goto('/');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await context.setOffline(true);
    await page.goto('/parents/');
    await expect(page.locator('#week li')).toHaveCount(7);
  });

  test('i18n を使うゲームは翻訳 JSON もオフラインで読み込める', async ({ page, context }) => {
    await page.goto('/');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await context.setOffline(true);

    await page.goto('/games/puzzle/');
    const loaded = await page.evaluate(async () => {
      const res = await fetch('../../assets/lang/ja.json');
      return res.ok;
    });
    expect(loaded).toBe(true);
  });
});
