const { test, expect } = require('@playwright/test');

const DAY = new Date('2026-12-25T10:00:00');
const save = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('adventure')));
const seed = (page, patch) => page.evaluate((extra) => {
  const state = window.Adventure.load();
  window.Adventure.save({ ...state, ...extra });
}, patch);

test.describe('きょうの ぼうけん', () => {
  test.use({ viewport: { width: 390, height: 700 }, hasTouch: true, locale: 'ja-JP' });

  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: DAY });
    await page.goto('/');
    await expect(page.locator('.language-switcher')).toBeVisible(); // 翻訳が終わったしるし
  });

  /** しるしが出るまで、さわりながら あそぶ。かかった秒数を返す */
  async function playUntilToast(page) {
    for (let seconds = 0; seconds < 60; seconds++) {
      if (await page.locator('.play-toast').count()) return seconds;
      if (seconds % 10 === 0) await page.locator('h1').dispatchEvent('pointerdown');
      await page.clock.runFor(1000);
    }
    return Infinity;
  }

  test('3つを順に遊ぶと たからばこが あき、たからが ちずに のこる', async ({ page }) => {
    const chest = page.locator('#chest');
    await expect(page.locator('.adventure-card')).toHaveCount(3);
    await chest.tap(); // まだ あかない
    await expect(page.locator('.treasure-dialog')).toHaveCount(0);

    for (let i = 0; i < 3; i++) {
      await page.locator('.adventure-card').nth(i).tap();
      await page.waitForURL('**/games/**');
      const seconds = await playUntilToast(page);
      expect(Math.abs(seconds - 40)).toBeLessThan(5);
      await expect(page.locator('.play-toast')).toContainText(i < 2 ? `${i + 1} / 3` : 'たからばこ');
      await page.goto('/');
      await expect(page.locator('.adventure-card.played')).toHaveCount(i + 1);
    }

    await expect(page.locator('#adventure-message')).toHaveText('たからばこを タッチしてね！');
    await chest.dispatchEvent('click'); // はずんでいるので、止まるのを待たずに押す
    await expect(page.locator('.found h2')).toHaveText('かいがら');
    await page.locator('.found .treasure-button').tap();
    await expect(page.locator('.map-slot:enabled')).toHaveCount(1);
    await expect(page.locator('.map-note')).toContainText('かいがら');
    await page.locator('.map .treasure-button').tap();
    await expect(chest).toHaveClass(/open/);
    await page.reload();
    await chest.tap(); // 1日に1つだけ
    await expect(page.locator('.treasure-dialog')).toHaveCount(0);
    expect(await save(page)).toMatchObject({ treasures: 1, chests: 0 });
  });

  test('開いただけでは、しるしが つかない', async ({ page }) => {
    await page.locator('.adventure-card').first().tap();
    await page.waitForURL('**/games/**');
    await page.clock.runFor(120_000);
    await page.goto('/');
    await expect(page.locator('.played')).toHaveCount(0);
  });

  test('さいごまで やると、40秒より早くても しるしがつく', async ({ page }) => {
    await page.goto('/games/othello/');
    await page.evaluate(() => window.Kids.celebrate({ emoji: '🏆', title: 'あ', text: 'い', button: 'う', onNext() {} }));
    await expect(page.locator('.play-toast')).toBeVisible();
    await page.goto('/');
    await expect(page.locator('.game-card[href="games/othello/"]')).toHaveClass(/played/);
  });

  test('つぎの日は 新しい3つになり、あけていない たからばこは まっている', async ({ page }) => {
    await seed(page, { chests: 1, treasures: 5, done: [] });
    const hrefs = () => page.locator('.adventure-card').evaluateAll((cards) => cards.map((c) => c.getAttribute('href')));
    const before = await hrefs();
    await page.clock.setFixedTime(new Date('2026-12-28T10:00:00'));
    await page.reload();
    await expect(page.locator('#chest')).toHaveClass(/ready/);
    expect(await hrefs()).not.toEqual(before);
    await page.locator('#chest').dispatchEvent('click');
    await expect(page.locator('.found-place')).toContainText('うみ');
  });

  for (const [width, height] of [[320, 568], [390, 700], [820, 1180], [844, 390]]) {
    test(`${width}×${height}: ちずの たからが ぜんぶ見られ、とじるボタンが画面に入る`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await seed(page, { treasures: 29 });
      await page.reload();
      await expect(page.locator('.language-switcher')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      // 3つの なまえが カードから はみ出さない
      expect(await page.locator('.adventure-card').evaluateAll((cards) => cards.every((c) => c.scrollWidth <= c.clientWidth))).toBe(true);
      await page.locator('#map-button').tap();
      await page.locator('.map-slot:enabled').last().tap();
      await expect(page.locator('.map-note')).toContainText('どせい');
      await expect(page.locator('.map .treasure-button')).toBeInViewport({ ratio: 1 });
      expect(await page.locator('.map').innerText()).not.toMatch(/[一-龠A-Za-z]/);
    });
  }
});
