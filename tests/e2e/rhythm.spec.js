const { test, expect } = require('@playwright/test');

test.describe('リズムで えんそう', () => {
  test.use({ viewport: { width: 390, height: 700 }, hasTouch: true });

  test.beforeEach(async ({ page }) => {
    await page.clock.install(); // 1きょくを 待たずに最後まで進めるため
    await page.goto('/games/rhythm/');
  });

  test('きょくと むずかしさを えらべる', async ({ page }) => {
    await expect(page.locator('.song')).toHaveCount(5);
    await page.locator('[data-level="hard"]').tap();
    await page.locator('.song').first().tap();
    await expect(page.locator('.lane')).toHaveCount(4);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });

  test('指でタッチして1きょく ひくと、ほし3つになり、記録がのこる', async ({ page }) => {
    await page.locator('.song').nth(1).tap();
    // 見えている音符が どうぶつに重なったら、そのレーンにさわる
    await page.evaluate(() => {
      const middle = (e) => {
        const box = e.getBoundingClientRect();
        return box.top + box.height / 2;
      };
      const watch = () => {
        document.querySelectorAll('.lane').forEach((lane) => {
          const line = middle(lane.querySelector('.pad'));
          const ready = [...lane.querySelectorAll('.note:not([hidden]):not(.hit)')].some((n) => Math.abs(middle(n) - line) < 12);
          if (ready) lane.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true }));
        });
        requestAnimationFrame(watch);
      };
      requestAnimationFrame(watch);
    });
    await page.clock.runFor(40_000);
    await expect(page.locator('.celebrate')).toContainText('⭐⭐⭐');
    await page.locator('.celebrate button').tap();
    await expect(page.locator('.song-stars').nth(1)).toHaveText('⭐⭐⭐');
    await page.reload();
    await expect(page.locator('.song-stars').nth(1)).toHaveText('⭐⭐⭐');
  });

  test('何もしなくても、さいごに はげましの画面が出る', async ({ page }) => {
    await page.locator('.song').nth(1).tap();
    await page.clock.runFor(40_000);
    await expect(page.locator('.celebrate')).toContainText('さいごまで できた！');
  });

  test('とちゅうで やめられる', async ({ page }) => {
    await page.locator('.song').first().tap();
    await expect(page.locator('#stage')).toBeVisible();
    await page.locator('#stopButton').tap();
    await expect(page.locator('#menu')).toBeVisible();
  });

  test('ホームにもどれる', async ({ page }) => {
    await page.locator('#homeButton').tap();
    await expect(page).toHaveURL(/index\.html$|\/$/);
  });
});
