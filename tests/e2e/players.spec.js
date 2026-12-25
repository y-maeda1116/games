const fs = require('node:fs');
const path = require('node:path');
const { test, expect } = require('@playwright/test');

const GAMES = fs.readdirSync(path.resolve(__dirname, '../../games'));
// 子供を分ける前から端末にある記録
const OLD = {
  playedGames: '["games/shop/","games/snake/","games/robot/"]',
  adventure: '{"v":1,"day":"2026-12-01","games":["shop","robot","snake"],"done":["shop"],"chests":1,"treasures":7}',
  snakeBest: '42',
  holeBest: '31',
  puzzleCount: '4',
  spotPictures: '5',
  'matchingTurns-animals-easy': '9',
  japanMapFound: '[37,38,39]',
  japanMapCleared: '["shikoku:easy"]',
  robotGame: '{"cleared":{"go-1":2},"random":0,"look":0}',
  shapePuzzleCleared: '["present:easy","eraser:easy"]',
};
const dump = (page) => page.evaluate(() => ({ ...localStorage }));

test.describe('だれが あそぶ？', () => {
  test.use({ viewport: { width: 390, height: 700 }, hasTouch: true, locale: 'ja-JP' });

  async function home(page) {
    await page.goto('/');
    await expect(page.locator('.language-switcher')).toBeVisible(); // 翻訳が終わったしるし
  }
  test.beforeEach(async ({ page }) => {
    await home(page);
    await page.evaluate((old) => Object.entries(old).forEach(([key, value]) => localStorage.setItem(key, value)), OLD);
    await home(page);
  });

  async function openManage(page) {
    await page.locator('#players-setup').tap();
    const [a, b] = (await page.locator('.gate-question').innerText()).match(/\d+/g).map(Number);
    await page.locator('.gate input').fill(String(a * b));
    await page.locator('.gate .treasure-button').tap();
  }
  async function addTwo(page) {
    await openManage(page);
    await page.locator('.edit input').fill('みみ');
    await page.locator('.edit .treasure-button').tap();
    await expect(page.locator('.edit h2')).toHaveText('あたらしく あそぶ こ');
    await expect(page.getByRole('button', { name: 'うさぎ' })).toBeDisabled();
    await page.getByRole('button', { name: 'ペンギン' }).tap();
    await page.locator('.edit .treasure-button').tap();
    await expect(page.locator('.manage-row')).toHaveCount(2);
    await page.locator('.manage .treasure-button').tap();
  }

  test('1人のときは えらぶ画面が出ず、いままでの記録で遊べる', async ({ page }) => {
    await expect(page.locator('dialog')).toHaveCount(0);
    await expect(page.locator('#player-button')).toBeHidden();
    await expect(page.locator('#stamp-count')).toHaveText(`3 / ${GAMES.length}`);
    await page.goto('/games/snake/');
    await expect(page.locator('.play-toast')).toHaveCount(0);
    expect((await dump(page)).players).toBeUndefined();
  });

  test('とちゅうで やめると、何も変わらない', async ({ page }) => {
    const before = await dump(page);
    await page.locator('#players-setup').tap();
    await page.locator('.gate input').fill('1');
    await page.locator('.gate .treasure-button').tap();
    await expect(page.locator('.gate [role=status]')).not.toBeEmpty();
    await page.locator('.gate .player-back').tap();
    await openManage(page);
    await page.locator('.edit .treasure-button').tap();
    await expect(page.locator('.edit h2')).toHaveText('あたらしく あそぶ こ');
    await page.reload();
    expect(await dump(page)).toEqual(before);
  });

  test('2人めを足すと、記録は さいしょの子に のこり、どのゲームでも まざらない', async ({ page }) => {
    test.setTimeout(90_000);
    await addTwo(page);
    expect(await dump(page)).toMatchObject(OLD);
    await expect(page.locator('.player-card')).toHaveText([/みみ/, /ペンギン/]);
    expect(await page.locator('dialog').innerText()).not.toMatch(/[一-龠A-Za-z]/);

    await page.locator('.player-card').nth(1).tap();
    await expect(page.locator('#player-name')).toHaveText('🐧 ペンギン');
    await expect(page.locator('#stamp-count')).toHaveText(`0 / ${GAMES.length}`);
    for (const game of GAMES) {
      await page.goto(`/games/${game}/`);
      await expect(page.locator('.play-toast')).toContainText('ペンギン');
      await page.evaluate(() => window.PlayLog.finish());
    }
    const after = await dump(page);
    expect(after).toMatchObject(OLD);
    const added = Object.keys(after).filter((key) => !(key in OLD));
    expect(added.filter((key) => !key.startsWith('player:p2:') && !['players', 'arenaSound', 'gameLanguage'].includes(key))).toEqual([]);

    await home(page);
    await expect(page.locator('dialog')).toHaveCount(0); // さっき えらんだので きかない
    await expect(page.locator('#stamp-count')).toHaveText(`${GAMES.length} / ${GAMES.length}`);
    await page.locator('#player-button').tap();
    await page.locator('.player-card').nth(0).tap();
    await expect(page.locator('#stamp-count')).toHaveText(`3 / ${GAMES.length}`);
    await page.goto('/games/snake/');
    await expect(page.locator('body')).toContainText('42');
  });

  test('時間が たってから開くと、だれが遊ぶか きく', async ({ page, context }) => {
    await addTwo(page);
    await page.locator('.player-card').nth(1).tap();
    await page.close();
    const later = await context.newPage();
    await later.clock.setFixedTime(Date.now() + 3 * 3600 * 1000);
    await home(later);
    await expect(later.locator('.player-card')).toHaveCount(2);
    await later.locator('.player-card').nth(0).tap();
    await home(later);
    await expect(later.locator('dialog')).toHaveCount(0);
  });

  test('おやすみにしても、もどすと 記録が のこっている', async ({ page }) => {
    await addTwo(page);
    await page.locator('.player-card').nth(0).tap();
    await openManage(page);
    await page.getByRole('button', { name: 'みみ おやすみ' }).tap();
    await expect(page.getByRole('button', { name: 'ペンギン おやすみ' })).toBeDisabled();
    await page.locator('.manage .treasure-button').tap();
    await expect(page.locator('#player-button')).toBeHidden();
    await expect(page.locator('#stamp-count')).toHaveText(`0 / ${GAMES.length}`);
    await openManage(page);
    await page.getByRole('button', { name: 'みみ もどす' }).tap();
    await page.locator('.manage .treasure-button').tap();
    await page.locator('.player-card').nth(0).tap();
    await expect(page.locator('#stamp-count')).toHaveText(`3 / ${GAMES.length}`);
    expect(await dump(page)).toMatchObject(OLD);
  });
});
