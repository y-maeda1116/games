const { test, expect } = require('@playwright/test');

/** 画面に見えている2まいの絵をくらべて、ちがうマスの番号を返す */
const visibleDifferences = (page) => page.evaluate(() => {
  const look = (id) => [...document.querySelectorAll(`#${id} .thing`)].map((t) => t.className + t.textContent);
  const b = look('pictureB');
  return look('pictureA').flatMap((thing, i) => (thing === b.at(i) ? [] : [i]));
});

test.describe('まちがいさがし', () => {
  test.use({ viewport: { width: 390, height: 700 }, hasTouch: true });

  test.beforeEach(async ({ page }) => {
    await page.goto('/games/spot_the_difference/');
  });

  test('2まいの絵が、スクロールしないで いちどに見える', async ({ page }) => {
    await expect(page.locator('#pictureA')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('#pictureB')).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });

  test('ちがうところを ぜんぶタッチすると お祝いが出て、つぎの絵にすすむ', async ({ page }) => {
    const wrong = await visibleDifferences(page);
    expect(wrong).toHaveLength(3);
    for (const [n, index] of wrong.entries()) {
      // 左右どちらの絵でもよい
      await page.locator(n % 2 ? '#pictureA .cell' : '#pictureB .cell').nth(index).tap();
      await expect(page.locator('#message')).toContainText('みつけた！');
    }
    await expect(page.locator('.celebrate')).toContainText('1まい');
    await page.locator('.celebrate button').tap();
    await expect(page.locator('.cell.found')).toHaveCount(0);
    await expect(page.locator('#found')).toHaveAttribute('aria-label', 'あと 3こ');
  });

  test('おなじところをタッチしても、せめずに つづけられる', async ({ page }) => {
    const wrong = await visibleDifferences(page);
    const same = [...Array(12).keys()].find((i) => !wrong.includes(i));
    await page.locator('#pictureA .cell').nth(same).tap();
    await expect(page.locator('#message')).toContainText('おなじだね');
    await expect(page.locator('.cell.found')).toHaveCount(0);
  });

  test('ヒントは ちがうところを光らせる', async ({ page }) => {
    const wrong = await visibleDifferences(page);
    await page.locator('#hintButton').tap();
    await expect(page.locator('#pictureB .cell').nth(wrong[0])).toHaveClass(/hint/);
  });

  test('むずかしさをえらぶと、まちがいの数がかわる', async ({ page }) => {
    await page.locator('[data-level="hard"]').tap();
    expect(await visibleDifferences(page)).toHaveLength(7);
  });

  test('ホームにもどれる', async ({ page }) => {
    await page.locator('#homeButton').tap();
    await expect(page).toHaveURL(/index\.html$|\/$/);
  });
});
