const fs = require('node:fs');
const path = require('node:path');
const { test, expect } = require('@playwright/test');

// games/ のフォルダの数。ゲームを足しても、このテストは書きかえなくてよい
const GAMES = fs.readdirSync(path.resolve(__dirname, '../../games')).length;

test.describe('トップページ', () => {
  test.use({ viewport: { width: 390, height: 700 }, hasTouch: true, locale: 'ja-JP' });

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('すべてのゲームが、漢字も英語もない文でならぶ', async ({ page }) => {
    await expect(page.locator('.game-card')).toHaveCount(GAMES);
    await expect(page.locator('.language-switcher')).toBeVisible(); // 翻訳が終わったしるし
    const text = await page.locator('main').innerText();
    expect(text).not.toMatch(/[一-龠A-Za-z]/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });

  test('ゲームのリンクは すべて開ける', async ({ page, request }) => {
    const links = await page.locator('.game-card').evaluateAll((cards) => cards.map((c) => c.href));
    for (const link of links) expect((await request.get(link)).status()).toBe(200);
  });

  test('あそんだゲームに スタンプがつく', async ({ page }) => {
    await expect(page.locator('#stamp-count')).toHaveText(`0 / ${GAMES}`);
    const card = page.locator('.game-card').nth(1);
    await card.tap();
    await page.waitForURL('**/games/**');
    await page.evaluate(() => window.PlayLog.finish()); // さいごまで遊んだときに呼ばれる
    await page.goBack();
    await expect(page.locator('#stamp-count')).toHaveText(`1 / ${GAMES}`);
    await expect(card).toHaveClass(/played/);
    await expect(page.locator('#all-stamps')).toBeHidden();
  });

  test('ぜんぶ あそぶと ほめてもらえる', async ({ page }) => {
    await page.evaluate(() => localStorage.setItem('playedGames',
      JSON.stringify([...document.querySelectorAll('.game-card')].map((c) => c.getAttribute('href')))));
    await page.reload();
    await expect(page.locator('#all-stamps')).toBeVisible();
  });

  test('英語にも きりかえられる', async ({ page }) => {
    await page.locator('.lang-btn[data-lang="en"]').tap();
    await expect(page.locator('h1')).toHaveText('What shall we play?');
  });
});
