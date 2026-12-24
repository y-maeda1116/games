const { test, expect } = require('@playwright/test');

test.describe('もぐらたたき', () => {
  test.use({ viewport: { width: 390, height: 700 }, hasTouch: true });

  test.beforeEach(async ({ page }) => {
    await page.clock.install(); // 45秒を 待たずに進めるため
    await page.goto('/games/whack_a_mole/');
  });

  /** もんだいを読んで、合う もぐらを さがす。いなければ すこし進める */
  async function hitOne(page) {
    for (let i = 0; i < 60; i++) {
      // さがすのと タッチを同時にする（間があくと、もぐらが ひっこむことがある）
      const found = await page.evaluate(() => {
        const text = document.getElementById('message').textContent;
        const [, letter] = text.match(/「(.)」は どれ/) || [];
        const [, a, b] = text.match(/(\d+) ＋ (\d+) は/) || [];
        const want = letter || (a && String(Number(a) + Number(b))) || '';
        const mole = [...document.querySelectorAll('.mole')].find((m) => m.classList.contains('up') && m.textContent.trim() === want);
        if (mole) mole.parentElement.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true }));
        return Boolean(mole);
      });
      await page.clock.runFor(100); // 画面を かきかえる
      if (found) return;
    }
    throw new Error('合う もぐらが 出てこない');
  }

  for (const mode of ['moles', 'letters', 'sums']) {
    test(`${mode}: 合う もぐらを タッチすると 点が入り、時間がきたら 記録がのこる`, async ({ page }) => {
      await page.locator(`[data-mode="${mode}"]`).tap();
      await page.locator('#start-button').tap();
      for (let i = 0; i < 3; i++) await hitOne(page);
      const score = Number(await page.locator('#score').textContent());
      expect(score).toBeGreaterThanOrEqual(3);
      await page.clock.runFor(46_000);
      await expect(page.locator('.celebrate')).toContainText(`${score}てん とったよ！`);
      await page.locator('.celebrate button').tap();
      await expect(page.locator('#best')).toHaveText(String(score));
    });
  }

  test('あなと スタートボタンが スクロールしないで見える', async ({ page }) => {
    await expect(page.locator('.hole')).toHaveCount(9);
    await expect(page.locator('#start-button')).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await page.locator('#start-button').tap();
    await expect(page.locator('.hole').last()).toBeInViewport({ ratio: 1 });
  });

  test('ホームにもどれる', async ({ page }) => {
    await page.locator('#homeButton').tap();
    await expect(page).toHaveURL(/index\.html$|\/$/);
  });
});
