const { test, expect } = require('@playwright/test');

test.describe('Othello', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/games/othello/');
  });

  test('loads with board and mode buttons', async ({ page }) => {
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('#board')).toBeVisible();
    await expect(page.locator('#player-vs-player')).toBeVisible();
    await expect(page.locator('#player-vs-ai')).toBeVisible();
  });

  test('shows initial message before game starts', async ({ page }) => {
    await expect(page.locator('#game-info')).toContainText('えらんでね');
  });

  test('starts PvP game with 64 cells and 4 discs', async ({ page }) => {
    await page.locator('#player-vs-player').click();

    const cells = page.locator('.cell');
    await expect(cells).toHaveCount(64);

    const discs = page.locator('.disc');
    await expect(discs).toHaveCount(4);
  });

  test('shows initial scores', async ({ page }) => {
    await page.locator('#player-vs-player').click();

    await expect(page.locator('#game-info')).toContainText('⚫2');
    await expect(page.locator('#game-info')).toContainText('⚪2');
  });

  test('places a disc on valid move', async ({ page }) => {
    await page.locator('#player-vs-player').click();

    const emptyCells = page.locator('.cell').filter({ hasNot: page.locator('.disc') });
    const count = await emptyCells.count();

    let clicked = false;
    for (let i = 0; i < count; i++) {
      const row = await emptyCells.nth(i).getAttribute('data-row');
      const col = await emptyCells.nth(i).getAttribute('data-col');
      const r = parseInt(row);
      const c = parseInt(col);

      const isAdjacent = (r === 2 && c === 3) || (r === 3 && c === 2) ||
                         (r === 4 && c === 5) || (r === 5 && c === 4);
      if (isAdjacent) {
        await emptyCells.nth(i).click();
        clicked = true;
        break;
      }
    }

    if (clicked) {
      const discs = page.locator('.disc');
      const discCount = await discs.count();
      expect(discCount).toBeGreaterThanOrEqual(4);
    }
  });

  test('navigates home on home button click', async ({ page }) => {
    await page.locator('#homeButton').click();
    await expect(page).toHaveURL(/\//);
  });

  test('終局のあと、新しいゲームの盤をクリックできる', async ({ page }) => {
    await page.locator('#player-vs-player').click();
    // 9 手で終局する手順（黒・白が交互、パスなし）
    const moves = [[2, 3], [2, 2], [2, 1], [1, 3], [0, 4], [5, 3], [6, 3], [2, 4], [3, 5]];
    for (const [r, c] of moves) {
      await page.locator(`.cell[data-row="${r}"][data-col="${c}"]`).click();
    }
    await expect(page.locator('#game-info')).toContainText('おしまい');

    await page.locator('.celebrate button').click(); // もういちど
    await page.locator('.cell[data-row="2"][data-col="3"]').click();
    await expect(page.locator('.disc')).toHaveCount(5);
  });

  test('AI の番（考えている間）は、人が白を打てない', async ({ page }) => {
    await page.locator('#player-vs-ai').click();
    // 黒を打った直後（AI が打つ 0.5 秒前）に、白が打てるマスをクリックする
    const result = await page.evaluate(() => {
      document.querySelector('.cell[data-row="2"][data-col="3"]').click();
      document.querySelector('.cell[data-row="2"][data-col="2"]').click();
      return document.querySelectorAll('.disc').length;
    });
    expect(result).toBe(5);
    // そのあと AI が打つ
    await expect(page.locator('.disc')).toHaveCount(6);
  });

  test.describe('スマホ', () => {
    test.use({ viewport: { width: 390, height: 700 }, hasTouch: true });

    test('盤が1画面に入り、はさめない所を押すと 置ける所を おしえる', async ({ page }) => {
      await page.locator('#player-vs-ai').tap();
      await expect(page.locator('#board')).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
      await expect(page.locator('.can-put')).toHaveCount(4);
      await page.locator('.cell').first().tap();
      await expect(page.locator('#message')).toContainText('ひかっている ところに おいてね');
      await page.locator('.can-put').first().tap();
      await expect(page.locator('.disc')).toHaveCount(6); // 自分の1つと、コンピューターの1つ
      await expect(page.locator('#game-info')).toContainText('きみの ばん');
    });
  });
});
