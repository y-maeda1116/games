const { test, expect } = require('@playwright/test');

const dump = (page) => page.evaluate(() => ({ ...localStorage }));
const history = (page, key = 'playHistory') => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
const HISTORY = {
  v: 1, since: '2026-12-22',
  days: { '2026-12-22': { shop: 600 }, '2026-12-24': { shop: 300, story: 1200 }, '2026-12-25': { learning_quiz: 45 } },
  games: { shop: [900, '2026-12-24'], story: [1200, '2026-12-24'], learning_quiz: [45, '2026-12-25'] },
  skills: { 'shop.exact': '1111111111', 'shop.change': '0100100010', 'train.link': '111' },
};
const SHOP = '{"v":1,"level":5,"sales":12,"stage":2,"decorations":[],"gifts":[]}';
const QUIZ = JSON.stringify({
  v: 1, start: 'medium', friends: [{ id: 1, food: 0 }], played: { day: '2026-12-25', rounds: 1, total: 4 },
  skills: { kotoba: { level: 3, up: 0 }, kazu: { level: 4, up: 0 }, tokei: { level: 2, up: 0 } }, review: [{ area: 'kazu', level: 3, seed: 5 }],
});
const PLAYERS = JSON.stringify({
  v: 1, current: 'p1', at: Date.parse('2026-12-25T10:00:00'),
  list: [{ id: 'p1', animal: 'rabbit', name: 'みみ', resting: false }, { id: 'p2', animal: 'penguin', name: '', resting: false }],
});

test.describe('おうちのひとページ', () => {
  test.use({ viewport: { width: 390, height: 700 }, hasTouch: true, locale: 'ja-JP' });

  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-25T10:00:00') });
    await page.goto('/');
    await expect(page.locator('.language-switcher')).toBeVisible(); // 翻訳が終わったしるし
  });
  const store = (page, data) => page.evaluate((rows) => Object.entries(rows).forEach(([k, v]) => localStorage.setItem(k, v)), data);

  test('トップページから、計算に答えて入る。もどると いつもの画面', async ({ page }) => {
    await page.locator('#parents-button').tap();
    await page.locator('.gate input').fill('1');
    await page.locator('.gate .treasure-button').tap();
    await expect(page.locator('.gate [role=status]')).not.toBeEmpty();
    const [a, b] = (await page.locator('.gate-question').innerText()).match(/\d+/g).map(Number);
    await page.locator('.gate input').fill(String(a * b));
    await page.locator('.gate .treasure-button').tap();
    await page.waitForURL('**/parents/');
    await expect(page.locator('#week-total')).toHaveText('まだ時間の記録がありません');
    await expect(page.locator('#skills')).toContainText('まだ判断できるだけの記録がありません');
    await expect(page.locator('#children')).toBeHidden();
    await page.goBack();
    await expect(page.locator('#adventure-title')).toBeVisible();
    await expect(page.locator('dialog')).toHaveCount(0);
  });

  test('子供ごとに見られ、見るだけでは どの記録も変わらない', async ({ page }) => {
    await store(page, {
      players: PLAYERS, playHistory: JSON.stringify(HISTORY), shopSave: SHOP, eggQuizSave: QUIZ, storySave: '{こわれた', snakeBest: '42',
      'player:p2:snakeBest': '7',
    });
    await page.goto('/parents/');
    const before = await dump(page);
    await expect(page.locator('#week-total')).toHaveText('合計 36分');
    await expect(page.locator('#week .value')).toHaveText(['－', '－', '－', '10分', '0分', '25分', '1分未満']);
    await expect(page.locator('.good')).toContainText('お金をちょうど払う');
    await expect(page.locator('.hard')).toContainText('おつり10問中 3問を1回で');
    await expect(page.locator('#skills')).toContainText('しりとり（3問）');
    await expect(page.locator('#reviews li')).toHaveCount(1);
    await expect(page.locator('#games')).toContainText('最高記録 42');

    await page.getByRole('button', { name: 'ペンギン' }).tap();
    await expect(page.locator('#games')).toContainText('最高記録 7');
    await expect(page.locator('#games li')).toHaveCount(1);
    await expect(page.locator('.good')).toHaveCount(0);
    await page.goto('/parents/');
    const { players, ...rest } = await dump(page);
    const { players: old, ...oldRest } = before;
    expect(rest).toEqual(oldRest);
    expect({ ...JSON.parse(players), at: 0 }).toEqual({ ...JSON.parse(old), at: 0 });

    // すすめたゲームは、見ている子の記録で遊ぶ
    await page.getByRole('button', { name: 'ペンギン' }).tap();
    await page.locator('.play').first().tap();
    await page.waitForURL('**/games/**');
    await expect(page.locator('.play-toast')).toContainText('ペンギン');
  });

  test('遊んだ時間が残る。開いただけでは残らず、いままでの記録も変わらない', async ({ page }) => {
    await store(page, { shopSave: SHOP, snakeBest: '42' });
    await page.goto('/games/othello/');
    await page.clock.runFor(60_000);
    expect(await history(page)).toBeNull();
    for (let i = 0; i < 6; i++) {
      await page.locator('h1').dispatchEvent('pointerdown');
      await page.clock.runFor(10_000);
    }
    await page.goto('/parents/');
    const saved = await history(page);
    expect(Math.abs(saved.games.othello[0] - 60)).toBeLessThan(5);
    expect(await dump(page)).toMatchObject({ shopSave: SHOP, snakeBest: '42' });
    await expect(page.locator('#games')).toContainText('オセロ1分');
  });

  test('ことばつなぎと にほんちずの答えが、1回でできたかどうかで残る', async ({ page }) => {
    await page.goto('/games/word_train/');
    const last = async () => (await page.locator('#train .word').last().textContent()).trim().at(-1);
    const tapCard = async (right) => {
      const tail = await last();
      const names = await page.locator('.card:enabled').evaluateAll((all) => all.map((c) => c.getAttribute('aria-label')));
      await page.locator('.card:enabled').nth(names.findIndex((n) => n.startsWith(tail) === right)).tap();
    };
    await tapCard(true);
    await tapCard(false);
    await tapCard(true);
    await tapCard(true);
    expect((await history(page)).skills['train.link']).toBe('101');

    await store(page, { japanMapFound: '[36,37,38,39]' });
    await page.goto('/games/japan_map/');
    await page.locator('#quizButton').tap();
    for (let i = 0; i < 4; i++) {
      while (await page.locator('.answer').count()) await page.locator('.answer:enabled').first().tap();
      await page.locator('#tray .kids-button').tap();
    }
    const { skills } = await history(page);
    expect(skills['map.famous']).toMatch(/^[01]{2}$/);
    expect(skills['map.place']).toMatch(/^[01]{2}$/);
  });

  for (const [width, height] of [[320, 568], [390, 700], [820, 1180]]) {
    test(`${width}×${height}: 横に はみ出さない`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await store(page, { players: PLAYERS, playHistory: JSON.stringify(HISTORY), shopSave: SHOP, eggQuizSave: QUIZ });
      await page.goto('/parents/');
      await expect(page.locator('#week li')).toHaveCount(7);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    });
  }
});
