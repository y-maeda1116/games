const { test, expect } = require('@playwright/test');

const lastWord = (page) => page.locator('.car .word').last().textContent();
const names = (page) => page.locator('.card').evaluateAll((cards) => cards.map((c) => c.getAttribute('aria-label')));
const tapCard = (page, name) => page.locator('#cards').getByRole('button', { name, exact: true }).tap();

/** 列車の さいごの文字を見て、しりとりに なる絵を えらぶ */
async function linkOne(page) {
  const cars = await page.locator('.car').count();
  const tail = (await lastWord(page)).at(-1);
  const name = (await names(page)).find((n) => n[0] === tail && !n.endsWith('ん'));
  await tapCard(page, name);
  await expect(page.locator('.car')).toHaveCount(cars + 1);
  return name;
}

test.describe('ことばつなぎ', () => {
  test.use({ viewport: { width: 390, height: 700 }, hasTouch: true });

  test.beforeEach(async ({ page }) => {
    await page.goto('/games/word_train/');
  });

  test('列車も絵も、スクロールしないで いちどに見える', async ({ page }) => {
    for (const level of ['やさしい', 'むずかしい']) {
      await page.getByRole('button', { name: level }).tap();
      await expect(page.locator('#scene')).toBeInViewport({ ratio: 1 });
      await expect(page.locator('.card').last()).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    }
  });

  test('5りょう つなぐと えきに つき、つぎは 6りょうになる。きろくも のこる', async ({ page }) => {
    for (let i = 0; i < 4; i++) await linkOne(page);
    await page.locator('#rails.running').waitFor();
    await page.locator('#scene').tap({ position: { x: 100, y: 60 } }); // 走るところを とばす
    await expect(page.locator('.celebrate')).toContainText('5りょう つながったね');
    await expect(page.locator('.celebrate')).toContainText('あたらしい うんてんしゅ');
    await page.locator('.celebrate button').tap();
    await expect(page.locator('#left')).toContainText('あと 5りょう');
    await page.reload();
    await expect(page.locator('#left')).toContainText('あと 5りょう');
    await page.locator('#bookButton').tap();
    await expect(page.locator('#record')).toContainText('5りょう');
    expect(await page.locator('.entry:not(.unknown)').count()).toBeGreaterThanOrEqual(5);
    await page.locator('#closeBook').tap();
    await expect(page.locator('#book')).toBeHidden();
  });

  test('まちがえると やさしく おしえてくれて、えらびなおせる', async ({ page }) => {
    const tail = (await lastWord(page)).at(-1);
    const wrong = (await names(page)).find((n) => n[0] !== tail);
    await tapCard(page, wrong);
    await expect(page.locator('#ask')).toContainText(`${tail}で はじまる えを さがそう`);
    await expect(page.locator('.card.rest')).toHaveCount(1);
    await expect(page.locator('.car')).toHaveCount(1);
    await linkOne(page);
    await expect(page.locator('.card.rest')).toHaveCount(0);
  });

  test('むずかしいコースは 絵だけで、えらぶと 名前がわかる', async ({ page }) => {
    await page.getByRole('button', { name: 'むずかしい' }).tap();
    await expect(page.locator('.card')).toHaveCount(6);
    await expect(page.locator('.card .word').first()).toBeHidden();
    const name = await linkOne(page);
    expect(await lastWord(page)).toBe(name);
  });

  test('とちゅうで とじても、つづきから 遊べる', async ({ page }) => {
    const name = await linkOne(page);
    await page.reload();
    await expect(page.locator('.car')).toHaveCount(2);
    expect(await lastWord(page)).toBe(name);
  });

  test('ホームにもどれる', async ({ page }) => {
    await page.locator('#homeButton').tap();
    await expect(page).toHaveURL(/index\.html$|\/$/);
  });
});
