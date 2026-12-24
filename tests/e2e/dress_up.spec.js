const { test, expect } = require('@playwright/test');

/** 「おねがい」の文を読んで、そのとおりの タブ・いろ・ふく を指でえらぶ */
async function followWish(page) {
  const wishes = await page.locator('#wish b').allTextContents();
  for (const wish of wishes) {
    const [color, ...name] = wish.split(' ');
    const item = page.locator('#items').getByRole('button', { name: name.join(' '), exact: true });
    for (let i = 0; i < 7 && !(await item.count()); i++) await page.locator('#tabs button').nth(i).tap();
    await page.locator('#colors').getByRole('button', { name: color, exact: true }).tap();
    if (await page.locator('.celebrate').count()) return;
    if (await item.getAttribute('aria-pressed') === 'false') await item.tap();
  }
}

test.describe('きせかえ', () => {
  test.use({ viewport: { width: 390, height: 700 }, hasTouch: true });

  test.beforeEach(async ({ page }) => {
    await page.goto('/games/dress_up/');
  });

  test('ともだちと 服が、スクロールしないで いちどに見える', async ({ page }) => {
    await expect(page.locator('#friend svg')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('#colors')).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });

  test('指でタッチすると 服を着て、もういちどで ぬぐ', async ({ page }) => {
    // おねがいが ぐうぜん かなって お祝いが出ないように、キャップ以外の おねがいに しておく
    await page.evaluate(() => localStorage.setItem('dressUpSave', JSON.stringify({
      friend: 'kuma', place: 0, stars: 0, gifts: [], outfit: [], wish: [{ slot: 'shoes', item: 'shoes', color: 'red' }],
    })));
    await page.reload();
    const bare = await page.locator('#friend').innerHTML();
    const cap = page.locator('#items').getByRole('button', { name: 'キャップ' });
    await page.locator('#colors button').nth(7).tap();
    await cap.tap();
    await expect(cap).toHaveAttribute('aria-pressed', 'true');
    expect(await page.locator('#friend').innerHTML()).not.toBe(bare);
    await cap.tap();
    expect(await page.locator('#friend').innerHTML()).toBe(bare);
  });

  test('おねがいを4回かなえると、毎回 服をもらえて、つぎは2つたのまれる。記録ものこる', async ({ page }) => {
    for (let i = 0; i < 4; i++) {
      await followWish(page);
      await expect(page.locator('.celebrate')).toContainText('もらったよ');
      await page.locator('.celebrate button').tap();
      await expect(page.locator('#stars')).toHaveText(`⭐${i + 1}`);
    }
    await expect(page.locator('#wish b')).toHaveCount(2);
    const before = await page.locator('#friend').innerHTML();
    await page.reload();
    await expect(page.locator('#stars')).toHaveText('⭐4');
    expect(await page.locator('#friend').innerHTML()).toBe(before);
  });

  test('ともだちと ばしょを かえられる', async ({ page }) => {
    await expect(page.locator('#friend svg')).toHaveAttribute('aria-label', 'くま');
    await page.locator('#friendButton').tap();
    await expect(page.locator('#friend svg')).toHaveAttribute('aria-label', 'うさぎ');
    const scenery = await page.locator('#scenery').textContent();
    await page.locator('#placeButton').tap();
    expect(await page.locator('#scenery').textContent()).not.toBe(scenery);
  });

  test('ホームにもどれる', async ({ page }) => {
    await page.locator('#homeButton').tap();
    await expect(page).toHaveURL(/index\.html$|\/$/);
  });
});
