const { test, expect } = require('@playwright/test');

test.describe('Shogi', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/games/shogi/');
    await page.locator('#together').click(); // りょうほうの こまを動かすため、ふたりで あそぶ
  });

  test('loads with game container and controls', async ({ page }) => {
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('#game-board-container')).toBeVisible();
    await expect(page.locator('#new-game-btn')).toBeVisible();
    await expect(page.locator('#homeButton')).toBeVisible();
  });

  test('renders 81 squares on the board', async ({ page }) => {
    const squares = page.locator('.square');
    await expect(squares).toHaveCount(81);
  });

  test('displays initial pieces with kanji', async ({ page }) => {
    const pieces = page.locator('.piece');
    const count = await pieces.count();
    expect(count).toBeGreaterThan(0);

    const firstPieceText = await pieces.first().textContent();
    expect(firstPieceText.length).toBeGreaterThan(0);
  });

  test('selects a piece and shows highlights', async ({ page }) => {
    const sentePieceSquare = page.locator('.square').filter({ has: page.locator('.piece.sente') }).first();
    await sentePieceSquare.dispatchEvent('click');

    const highlights = page.locator('.valid-move-highlight');
    const count = await highlights.count();
    expect(count).toBeGreaterThan(0);
  });

  test('shows valid move highlights on piece selection', async ({ page }) => {
    const sentePiece = page.locator('.piece.sente').first();
    await sentePiece.click();

    const highlights = page.locator('.valid-move-highlight');
    const count = await highlights.count();
    expect(count).toBeGreaterThan(0);
  });

  test('resets game on New Game button click', async ({ page }) => {
    const sentePiece = page.locator('.piece.sente').first();
    await sentePiece.click();

    await page.locator('#new-game-btn').click();

    const selectedSquares = page.locator('.selected-piece-square');
    await expect(selectedSquares).toHaveCount(0);
  });

  test('navigates home on home button click', async ({ page }) => {
    await page.locator('#homeButton').click();
    await expect(page).toHaveURL(/\//);
  });
  test('同じ局面が 4 回で千日手の引き分けになる', async ({ page }) => {
    const sq = (r, c) => page.locator(`.square[data-row='${r}'][data-col='${c}']`);
    const move = async (fr, fc, tr, tc) => {
      await sq(fr, fc).dispatchEvent('click');
      await sq(tr, tc).dispatchEvent('click');
    };
    // 先手と後手の金を 1 マス出して戻す。4 手で開始局面に戻る。
    for (let i = 0; i < 3; i++) {
      await expect(page.locator('#player-turn')).not.toContainText('ひきわけ');
      await move(8, 3, 7, 3);
      await move(0, 3, 1, 3);
      await move(7, 3, 8, 3);
      await move(1, 3, 0, 3);
    }
    await expect(page.locator('#player-turn')).toContainText('ひきわけ');
    // 終局後は駒を動かせない
    await move(8, 3, 7, 3);
    await expect(sq(8, 3).locator('.piece.sente')).toHaveCount(1);
  });

  test('新しいゲームで千日手の記録が消える', async ({ page }) => {
    const sq = (r, c) => page.locator(`.square[data-row='${r}'][data-col='${c}']`);
    const move = async (fr, fc, tr, tc) => {
      await sq(fr, fc).dispatchEvent('click');
      await sq(tr, tc).dispatchEvent('click');
    };
    for (let i = 0; i < 2; i++) {
      await move(8, 3, 7, 3);
      await move(0, 3, 1, 3);
      await move(7, 3, 8, 3);
      await move(1, 3, 0, 3);
    }
    await page.locator('#new-game-btn').click();
    // 前の対局と合わせると 4 回目になるが、新しい対局では 2 回目
    await move(8, 3, 7, 3);
    await move(0, 3, 1, 3);
    await move(7, 3, 8, 3);
    await move(1, 3, 0, 3);
    await expect(page.locator('#player-turn')).not.toContainText('ひきわけ');
    await expect(page.locator('#player-turn')).toContainText('したの ひとの ばん');
  });

  test.describe('スマホ', () => {
    test.use({ viewport: { width: 390, height: 700 }, hasTouch: true });
    const sq = (page, r, c) => page.locator(`.square[data-row='${r}'][data-col='${c}']`);

    test('盤と もちごまが、横にはみ出さず1画面に入る', async ({ page }) => {
      await expect(page.locator('#gote-captured-pieces')).toBeInViewport({ ratio: 1 });
      await expect(page.locator('#sente-captured-pieces')).toBeInViewport({ ratio: 1 });
      await expect(page.locator('#piece-info')).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    });

    test('こまをタッチすると、よみかたと 動ける所が分かる', async ({ page }) => {
      await sq(page, 6, 4).tap();
      await expect(page.locator('#piece-info')).toHaveText('「ふ」 まえに ひとつ。');
      await expect(page.locator('.valid-move-highlight')).toHaveCount(1);
      await sq(page, 4, 4).tap();
      await expect(page.locator('#piece-info')).toContainText('そこには うごけないよ');
    });

    test('ひとりで: 指すと コンピューターが指し、また自分の番になる', async ({ page }) => {
      await page.locator('#alone').tap();
      const before = await page.locator('.piece.gote').evaluateAll((p) => p.map((x) => x.parentElement.dataset.row + x.parentElement.dataset.col));
      await sq(page, 6, 4).tap();
      await sq(page, 5, 4).tap();
      await expect(page.locator('#player-turn')).toHaveText('きみの ばん');
      const after = await page.locator('.piece.gote').evaluateAll((p) => p.map((x) => x.parentElement.dataset.row + x.parentElement.dataset.col));
      expect(after).not.toEqual(before);
    });

    test('かくを とって 成り、もちごまを打てる', async ({ page }) => {
      const move = async (a, b) => {
        await sq(page, ...a).tap();
        await sq(page, ...b).tap();
      };
      await move([6, 2], [5, 2]);
      await move([2, 6], [3, 6]);
      await move([7, 1], [1, 7]); // かくの道が通ったので、相手のかくを とる
      await expect(page.locator('#promote')).toContainText('「かく」が「うま」に なるよ！');
      await page.locator('#promote-yes').tap();
      await expect(sq(page, 1, 7)).toHaveText('馬');
      await move([0, 6], [1, 7]); // 銀で とりかえす
      await expect(page.locator('#gote-captured-pieces')).toHaveText('角');
      await page.locator('#sente-captured-pieces button').tap();
      await expect(page.locator('#piece-info')).toContainText('「かく」');
      await sq(page, 4, 4).tap();
      await expect(sq(page, 4, 4).locator('.piece.sente')).toHaveText('角');
      await expect(page.locator('#sente-captured-pieces button')).toHaveCount(0);
    });
  });
});
