const { test, expect } = require('@playwright/test');

test.describe('めいれいロボット', () => {
  test.use({ viewport: { width: 390, height: 700 }, hasTouch: true });

  test.beforeEach(async ({ page }) => {
    await page.clock.install(); // ロボットの動きを 待たずに進めるため
    await page.goto('/games/robot/');
  });

  const put = async (page, ...cards) => {
    for (const card of cards) await page.locator(`#palette [data-card="${card}"]`).tap();
  };
  const run = async (page) => {
    await page.locator('#goButton').tap();
    await page.clock.runFor(12_000);
  };
  const openStage = (page, id) => page.locator(`[data-stage="${id}"]`).tap();

  test('札をならべて おうちに着くと、つぎの面へ進み、記録がのこる', async ({ page }) => {
    await page.locator('#continueButton').tap();
    await expect(page.locator('#goButton')).toBeDisabled();
    await put(page, 'go', 'go');
    await run(page);
    await expect(page.locator('.celebrate')).toContainText('おうちに ついた！');
    await expect(page.locator('.celebrate')).toContainText('いちばん すくない');
    await page.locator('.celebrate .kids-button').tap();
    await expect(page.locator('#title')).toContainText('まっすぐ 2');
    await page.reload();
    await expect(page.locator('[data-stage="go-1"]')).toContainText('👑');
    await expect(page.locator('[data-stage="go-2"]')).toHaveClass(/next/);
  });

  test('ぶつかると 止まった札が分かり、ならべた札を残したまま なおせる', async ({ page }) => {
    await openStage(page, 'turn-3'); // こたえ: まえ まえ みぎ まえ まえ
    await put(page, 'go', 'go', 'left', 'go', 'go');
    await run(page);
    await expect(page.locator('#message')).toContainText('なおそう');
    await expect(page.locator('#slots .card')).toHaveCount(5);
    await expect(page.locator('#slots .card').nth(3)).toHaveClass(/stuck/);
    await expect(page.locator('.robot')).toHaveAttribute('data-at', '2,0');

    await page.locator('#slots .card').nth(2).tap(); // まちがえた札を えらんで
    await expect(page.locator('.robot')).toHaveAttribute('data-at', '0,0');
    await page.locator('#eraseButton').tap();
    await put(page, 'right'); // 同じ場所に入る
    expect(await page.locator('#slots .card').evaluateAll((all) => all.map((c) => c.dataset.card)))
      .toEqual(['go', 'go', 'right', 'go', 'go']);
    await run(page);
    await expect(page.locator('.celebrate')).toBeVisible();
  });

  test('2かい うまくいかないと ヒントが出て、そのとおりにすると着ける', async ({ page }) => {
    await openStage(page, 'turn-1');
    await put(page, 'left');
    await run(page);
    await expect(page.locator('#hintButton')).toBeHidden();
    await run(page);
    for (let i = 0; i < 20; i++) {
      await page.locator('#hintButton').tap();
      const glow = page.locator('.glow');
      const id = await glow.getAttribute('id');
      if (id === 'goButton') break;
      await glow.tap();
    }
    await run(page);
    await expect(page.locator('.celebrate')).toBeVisible();
  });

  test('すくない枚数に もういちど ちょうせんできる', async ({ page }) => {
    await openStage(page, 'turn-1');
    await put(page, 'right', 'right', 'left', 'go', 'go');
    await run(page);
    await expect(page.locator('.celebrate')).toContainText('3まいでも いけるかな？');
    await page.locator('.celebrate .again').tap();
    await expect(page.locator('#slots .card')).toHaveCount(5);
    await expect(page.locator('.robot')).toHaveAttribute('data-at', '0,1');
  });

  test('くりかえしと、とちゅうで とめる', async ({ page }) => {
    await openStage(page, 'repeat-1');
    await expect(page.locator('#times')).toContainText('4かい');
    await put(page, 'go');
    await page.locator('#goButton').tap();
    await page.clock.runFor(900);
    await page.locator('#goButton').tap();
    await expect(page.locator('.robot')).toHaveAttribute('data-at', '0,0');
    await run(page);
    await expect(page.locator('.celebrate')).toBeVisible();
  });

  test('おうちに着くたびに なかまがふえ、えらんだ なかまが動く', async ({ page }) => {
    await expect(page.locator('.look').nth(1)).toBeDisabled();
    await page.evaluate(() => localStorage.setItem('robotGame', JSON.stringify({ cleared: { 'go-1': 2 }, random: 0, look: 0 })));
    await page.reload();
    await openStage(page, 'go-2');
    await put(page, 'go', 'go', 'go');
    await run(page);
    await expect(page.locator('.celebrate')).toContainText('はなロボ');
    await page.locator('.celebrate .kids-button').tap();
    await page.locator('#backButton').tap();
    await page.locator('.look').nth(1).tap();
    await page.locator('#randomButton').tap();
    await expect(page.locator('.robot')).toContainText('🌸');
  });

  test('記録が こわれていても はじめから遊べる', async ({ page }) => {
    await page.evaluate(() => localStorage.setItem('robotGame', '{"cleared":5,"look":99,"random":"x"}'));
    await page.reload();
    await expect(page.locator('#continueButton')).toHaveText('スタート ▶');
  });

  for (const [name, width, height] of [['スマホ', 390, 700], ['小さいスマホ', 360, 640], ['スマホ横', 740, 360], ['タブレット', 768, 1024], ['タブレット横', 1024, 768]]) {
    test(`${name}: どの面も 地図と札とボタンが 重ならず 1画面に入り、漢字がない`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      expect(await page.locator('body').innerText()).not.toMatch(/[一-龠]/);
      const problems = await page.evaluate(() => {
        const found = [];
        const box = (selector) => document.querySelector(selector).getBoundingClientRect();
        const ids = [...document.querySelectorAll('.stage')].map((b) => b.dataset.stage);
        for (const id of ids) {
          document.querySelector(`[data-stage="${id}"]`).click();
          document.getElementById('hintButton').hidden = false;
          document.getElementById('actions').classList.add('with-hint');
          const [board, controls, button, cell] = ['#board', '#controls', '#goButton', '.cell'].map(box);
          if (document.documentElement.scrollWidth > window.innerWidth) found.push(`${id} 横にはみ出す`);
          if (button.bottom > window.innerHeight + 1) found.push(`${id} ボタンが見えない ${button.bottom}`);
          if (board.bottom > window.innerHeight + 1) found.push(`${id} 地図が見えない ${board.bottom}`);
          if (board.bottom > controls.top && board.right > controls.left) found.push(`${id} 重なる`);
          if (cell.width < 34) found.push(`${id} マスが小さい ${cell.width}`);
          if (/[一-龠]/.test(document.getElementById('play').innerText)) found.push(`${id} 漢字がある`);
          document.getElementById('backButton').click();
        }
        return { count: ids.length, found };
      });
      expect(problems).toEqual({ count: 30, found: [] });
    });
  }
});
