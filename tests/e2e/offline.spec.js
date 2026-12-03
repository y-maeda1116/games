const { test, expect } = require('@playwright/test');

const GAMES = [
  'drawing',
  'puzzle',
  'matching',
  'dress_up',
  'othello',
  'shogi',
  'spot_the_difference',
  'rhythm',
  'whack_a_mole',
  'learning_quiz',
];

test.describe('Offline (Service Worker)', () => {
  // Service Worker は Playwright のコンテキスト単位で独立させる
  test('全 10 ゲームが機内モード（オフライン）で起動できる', async ({ page, context }) => {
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
      const onPageError = (e) => errors.push(e.message);
      page.on('pageerror', onPageError);

      await page.goto(`/games/${game}/`);
      await expect(page.locator('h1'), `${game}: h1`).toBeVisible();

      // script.js が読み込まれていること（JS で組み立てる UI があるゲームも含め、
      // 読み込み失敗なら ReferenceError などの pageerror が出る）
      const scripts = await page.evaluate(() =>
        Array.from(document.scripts).map((s) => s.src).filter(Boolean)
      );
      expect(scripts.some((src) => src.endsWith('/script.js')), `${game}: script.js`).toBe(true);

      // 共通 CSS が適用されていること
      const hasStyles = await page.evaluate(() =>
        Array.from(document.styleSheets).every((sheet) => {
          try { return sheet.cssRules.length > 0; } catch { return true; }
        })
      );
      expect(hasStyles, `${game}: stylesheets`).toBe(true);

      page.off('pageerror', onPageError);
      expect(errors, `${game}: page errors`).toEqual([]);
    }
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
