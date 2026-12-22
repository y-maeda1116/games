const { test, expect } = require('@playwright/test');

test.describe('Hungry Snake', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install();
    await page.goto('/games/snake/');
  });

  test('shows the menu with easy selected', async ({ page }) => {
    await expect(page.locator('h1')).toContainText('Hungry Snake');
    await expect(page.locator('.difficulty-btn')).toHaveCount(3);
    await expect(page.locator('.difficulty-btn.active')).toHaveAttribute('data-level', 'easy');
    await expect(page.locator('#result')).toBeHidden();
  });

  test('starts with 3 hearts and grows by eating', async ({ page }) => {
    await page.locator('#start-button').click();
    await expect(page.locator('.menu')).toBeHidden();
    await expect(page.locator('#lives')).toHaveText('❤️❤️❤️');
    for (const key of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'ArrowRight']) {
      await page.keyboard.down(key);
      await page.clock.runFor(2500);
      await page.keyboard.up(key);
    }
    expect(Number(await page.locator('#score').textContent())).toBeGreaterThan(10);
  });

  test('hard has 1 heart, and the game ends when it is lost', async ({ page }) => {
    await page.locator('.difficulty-btn[data-level="hard"]').click();
    await page.locator('#start-button').click();
    await expect(page.locator('#lives')).toHaveText('❤️');
    // ぶつかる判定は単体テストで見ているので、ここでは最後のハートがなくなったあとの画面だけを確かめる
    await page.evaluate(() => {
      const { step } = window.SnakeLogic;
      window.SnakeLogic.step = (state, ...rest) => Object.assign(step(state, ...rest), { lives: 0, over: true });
    });
    await page.clock.runFor(500);
    await expect(page.locator('.menu')).toBeVisible();
    await expect(page.locator('#result-title')).toHaveText('Game over!');
    expect(Number(await page.locator('#best').textContent())).toBeGreaterThanOrEqual(10);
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
