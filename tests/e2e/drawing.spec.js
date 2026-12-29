const { test, expect } = require('@playwright/test');

test.describe('Drawing Game', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/games/drawing/');
  });

  test('loads with canvas and toolbar', async ({ page }) => {
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('#drawingCanvas')).toBeVisible();
    await expect(page.locator('#toolbar')).toBeVisible();
  });

  test('canvas has correct dimensions', async ({ page }) => {
    const width = await page.locator('#drawingCanvas').evaluate(el => el.width);
    const height = await page.locator('#drawingCanvas').evaluate(el => el.height);
    expect(width).toBe(800);
    expect(height).toBe(600);
  });

  test('selects brush tool by default', async ({ page }) => {
    await expect(page.locator('#brush')).toHaveClass(/active/);
  });

  test('switches to eraser on click', async ({ page }) => {
    await page.locator('#eraser').click();
    await expect(page.locator('#eraser')).toHaveClass(/active/);
    await expect(page.locator('#brush')).not.toHaveClass(/active/);
  });

  test('selects a preset color', async ({ page }) => {
    const redBtn = page.locator('.color-btn').first();
    await redBtn.click();
    await expect(redBtn).toHaveClass(/selected/);
  });

  test('undo button is enabled after initial canvas save', async ({ page }) => {
    const isDisabled = await page.locator('#undo').isDisabled();
    expect(isDisabled).toBe(false);
  });

  test('redo button starts disabled', async ({ page }) => {
    const isDisabled = await page.locator('#redo').isDisabled();
    expect(isDisabled).toBe(true);
  });

  test('clears canvas on clear button click', async ({ page }) => {
    const before = await page.locator('#drawingCanvas').evaluate(el => el.toDataURL());
    await page.locator('#clear').click();
    const after = await page.locator('#drawingCanvas').evaluate(el => el.toDataURL());
    expect(before).toBe(after);
  });

  test('navigates home on home button click', async ({ page }) => {
    await page.locator('#homeButton').click();
    await expect(page).toHaveURL(/\//);
  });

  test.describe('スマホ', () => {
    test.use({ viewport: { width: 390, height: 700 }, hasTouch: true, locale: 'ja-JP' });

    /** 画面の点（かく所の左上から、幅と高さの割合）の色。[赤, 緑, 青, 濃さ] */
    const colorAt = (page, x, y) => page.locator('#drawingCanvas').evaluate((c, [px, py]) => (
      [...c.getContext('2d').getImageData(Math.round(c.width * px), Math.round(c.height * py), 1, 1).data]), [x, y]);
    const touchAt = async (page, x, y) => {
      const box = await page.locator('#drawingCanvas').boundingBox();
      await page.touchscreen.tap(box.x + box.width * x, box.y + box.height * y);
    };

    test('かく所と どうぐが、横にはみ出さず1画面に入る', async ({ page }) => {
      await expect(page.locator('#drawingCanvas')).toBeInViewport({ ratio: 1 });
      await expect(page.locator('#save')).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    });

    test('さわった所に、えらんだ色がつく', async ({ page }) => {
      await page.locator('.color-btn').first().tap();
      await touchAt(page, 0.8, 0.9);
      expect(await colorAt(page, 0.8, 0.9)).toEqual([255, 0, 0, 255]);
      expect((await colorAt(page, 0.5, 0.5))[3]).toBe(0);
    });

    test('けしゴムを使ったあとに もどすと、絵が ちゃんと もどる', async ({ page }) => {
      await page.locator('.color-btn').first().tap();
      await touchAt(page, 0.3, 0.3);
      await page.locator('#eraser').tap();
      await touchAt(page, 0.3, 0.3);
      expect((await colorAt(page, 0.3, 0.3))[3]).toBe(0);
      await page.locator('#undo').tap();
      await expect.poll(() => colorAt(page, 0.3, 0.3)).toEqual([255, 0, 0, 255]);
      await page.locator('#redo').tap();
      expect((await colorAt(page, 0.3, 0.3))[3]).toBe(0);
    });

    test('スタンプを おせる', async ({ page }) => {
      await page.locator('#stamps').tap();
      await page.locator('.stamp-btn').nth(1).tap();
      await touchAt(page, 0.5, 0.5);
      expect((await colorAt(page, 0.5, 0.5))[3]).toBeGreaterThan(0);
    });

    test('おだいと なぞりがきの もじを 出せる', async ({ page }) => {
      await page.locator('#letterButton').tap();
      await expect(page.locator('#letter')).toHaveText('あ');
      await expect(page.locator('#topic')).toHaveText('「あ」を なぞってみよう！');
      await page.locator('#letterButton').tap();
      await expect(page.locator('#letter')).toHaveText('い');
      await page.locator('#topicButton').tap();
      await expect(page.locator('#letter')).toHaveText('');
      await expect(page.locator('#topic')).toContainText('を かいてみよう！');
    });
  });
});
