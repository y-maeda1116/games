const { test, expect } = require('@playwright/test');

test.describe('Hungry Hole', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install();
    await page.goto('/games/hole/');
  });

  test('shows the menu with easy selected', async ({ page }) => {
    await expect(page.locator('h1')).toContainText('Hungry Hole');
    await expect(page.locator('.difficulty-btn')).toHaveCount(3);
    await expect(page.locator('.difficulty-btn.active')).toHaveAttribute('data-level', 'easy');
    await expect(page.locator('#result')).toBeHidden();
  });

  test('plays to the end, shows the result and keeps the best score', async ({ page }) => {
    // 90 秒ぶんの描画は重いので、制限時間を短くして終わりまで遊ぶ
    await page.evaluate(() => { window.HoleLogic.LEVELS.easy.seconds = 12; });
    await page.locator('#start-button').click();
    await expect(page.locator('.menu')).toBeHidden();
    await expect(page.locator('#ranking li')).toHaveCount(4); // 自分 + ライバル 3

    // 四角く動き回って、道ばたの物をのみこむ
    for (const key of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) {
      await page.keyboard.down(key);
      await page.clock.runFor(2000);
      await page.keyboard.up(key);
    }
    expect(Number(await page.locator('#score').textContent())).toBeGreaterThan(0);
    expect(Number(await page.locator('#time-left').textContent())).toBeLessThan(6);

    await page.clock.runFor(6000);
    await expect(page.locator('.menu')).toBeVisible();
    await expect(page.locator('#result-title')).not.toBeEmpty();
    const best = await page.locator('#best').textContent();
    expect(Number(best)).toBeGreaterThan(0);

    await page.reload();
    await expect(page.locator('#best')).toHaveText(best);
  });

  test('switches to Japanese', async ({ page }) => {
    await page.locator('.lang-btn[data-lang="ja"]').click();
    await expect(page.locator('h1')).toContainText('もぐもぐ');
    await expect(page.locator('#start-button')).toHaveText('スタート');
  });

  test('navigates home on home button click', async ({ page }) => {
    await page.locator('#homeButton').click();
    await expect(page).toHaveURL(/\/index\.html$/);
  });
});
