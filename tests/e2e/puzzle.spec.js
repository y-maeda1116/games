const { test, expect } = require('@playwright/test');

test.describe('Jigsaw Puzzle', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/games/puzzle/');
  });

  test('loads with puzzle areas and buttons', async ({ page }) => {
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('#pieces-area')).toBeVisible();
    await expect(page.locator('#puzzle-board')).toBeVisible();
    await expect(page.locator('#shuffle-button')).toBeVisible();
    await expect(page.locator('#reset-button')).toBeVisible();
  });

  test('generates 9 puzzle pieces', async ({ page }) => {
    const pieces = page.locator('.puzzle-piece');
    await expect(pieces).toHaveCount(9);
  });

  test('generates 9 puzzle slots', async ({ page }) => {
    const slots = page.locator('.puzzle-slot');
    await expect(slots).toHaveCount(9);
  });

  test('pieces have background images', async ({ page }) => {
    const firstPiece = page.locator('.puzzle-piece').first();
    const bgImage = await firstPiece.evaluate(el =>
      window.getComputedStyle(el).backgroundImage
    );
    expect(bgImage).toContain('url');
  });

  test('shuffles pieces on shuffle button click', async ({ page }) => {
    const getPieceOrder = async () => {
      const pieces = page.locator('.puzzle-piece');
      const count = await pieces.count();
      const ids = [];
      for (let i = 0; i < count; i++) {
        ids.push(await pieces.nth(i).getAttribute('data-piece-id'));
      }
      return ids;
    };

    const before = await getPieceOrder();
    await page.locator('#shuffle-button').click();
    const after = await getPieceOrder();
    expect(after).not.toEqual(before);
  });

  test('navigates home on home button click', async ({ page }) => {
    await page.locator('#homeButton').click();
    await expect(page).toHaveURL(/\//);
  });

  test('はめたピースはタッチで動かせず、はめ直しで正解数が増えない', async ({ page }) => {
    await expect(page.locator('.puzzle-piece')).toHaveCount(9);

    const result = await page.evaluate(() => {
      const touch = (type, el, x, y) => {
        const t = new Touch({ identifier: 1, target: el, clientX: x, clientY: y });
        el.dispatchEvent(new TouchEvent(type, {
          bubbles: true, cancelable: true,
          touches: type === 'touchend' ? [] : [t],
          changedTouches: [t],
        }));
      };
      const center = (el) => {
        const r = el.getBoundingClientRect();
        return [r.left + r.width / 2, r.top + r.height / 2];
      };
      const piece = document.querySelector('.puzzle-piece[data-piece-id="0"]');
      const slot = document.querySelector('.puzzle-slot[data-slot-id="slot-0"]');
      const area = document.getElementById('pieces-area');

      // 9 回: ピース 0 を自分のスロットにはめ、つかみ直してスロットの外で離す
      for (let i = 0; i < 9; i++) {
        const [sx, sy] = center(slot);
        touch('touchstart', piece, ...center(piece));
        touch('touchend', piece, sx, sy);
        const [ax, ay] = center(area);
        touch('touchstart', piece, ...center(piece));
        touch('touchend', piece, ax, ay);
      }
      return {
        message: document.getElementById('message-area').textContent,
        placed: document.querySelectorAll('.puzzle-slot .puzzle-piece').length,
      };
    });

    expect(result.message).not.toContain('You Win');
    expect(result.placed).toBe(1);
  });
});
