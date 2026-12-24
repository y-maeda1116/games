const { test, expect } = require('@playwright/test');

/** その県の、地図の上での まん中（画面の px） */
const centerOf = (page, code) => page.evaluate((c) => {
  const { center } = window.MapLogic.prefecture(c);
  const point = new DOMPoint(...center).matrixTransform(document.getElementById('map').getScreenCTM());
  return { x: point.x, y: point.y };
}, code);

/** ほんものの指の動きで (x, y) まで はこぶ。ピースは指より 56px 上に出る */
async function carry(page, code, { x, y }) {
  const box = await page.locator(`.piece[data-code="${code}"]`).boundingBox();
  const cdp = await page.context().newCDPSession(page);
  const send = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await send('touchStart', [from]);
  await send('touchMove', [{ x: (from.x + x) / 2, y: (from.y + y + 56) / 2 }]);
  await send('touchMove', [{ x, y: y + 56 }]);
  await expect(page.locator('#ghost')).toBeVisible();
  await send('touchEnd', []);
}

const firstPiece = async (page) => Number(await page.locator('.piece').first().getAttribute('data-code'));

/** 答えを しらべて、クイズを ぜんぶ とく */
async function solveQuiz(page) {
  await expect(page.locator('.answer')).toHaveCount(3);
  while (await page.locator('.answer').count() > 0) {
    const lit = page.locator('#map .target');
    const name = await lit.count() > 0
      ? await lit.evaluate((s) => window.MapLogic.prefecture(Number(s.dataset.code)).name)
      : await page.locator('#message').evaluate((m) => window.MapLogic.prefectures.find((p) => m.textContent.includes(`「${p.famous}」`)).name);
    await page.locator('.answer', { hasText: name }).tap();
    await expect(page.locator('#message')).toContainText('せいかい！');
    await page.locator('#tray .kids-button').tap();
  }
}

test.describe('にほんちずパズル', () => {
  test.use({ viewport: { width: 390, height: 700 }, hasTouch: true });

  test.beforeEach(async ({ page }) => {
    await page.goto('/games/japan_map/');
  });

  test('しこくを指だけで はめると、クイズと お祝いが出て、日本の地図に色がつく', async ({ page }) => {
    await page.locator('[data-region="shikoku"]').tap();
    for (let n = 4; n > 0; n--) {
      const code = await firstPiece(page);
      await carry(page, code, await centerOf(page, code));
      await expect(page.locator(`#map .placed[data-code="${code}"]`)).toHaveCount(1);
      await expect(page.locator('#message')).toContainText('ゆうめいだよ！');
    }
    await page.locator('#tray .kids-button').tap();
    await solveQuiz(page);
    await expect(page.locator('.celebrate')).toContainText('4こ');
    await page.locator('.celebrate button').tap();
    await expect(page.locator('#japan .placed')).toHaveCount(4);
    await expect(page.locator('#collected')).toContainText('4 / 47');
    await expect(page.locator('[data-region="shikoku"]')).toContainText('🐣');

    await page.reload(); // 記録は残る
    await page.locator('#bookButton').tap();
    await expect(page.locator('.entry')).toHaveCount(47);
    await expect(page.locator('.entry .art')).toHaveCount(4);
    await expect(page.locator('#pages')).toContainText('うどん');
  });

  for (const viewport of [{ width: 390, height: 700 }, { width: 768, height: 1024 }, { width: 1024, height: 768 }, { width: 700, height: 360 }]) {
    test(`${viewport.width}×${viewport.height} で、どの ちほうも スクロールなしで はめられる`, async ({ page }) => {
      await page.setViewportSize(viewport);
      for (const id of await page.locator('.region').evaluateAll((all) => all.map((r) => r.dataset.region))) {
        await page.locator(`[data-region="${id}"]`).tap();
        await expect(page.locator('#tray')).toBeInViewport({ ratio: 1 });
        await expect(page.locator('#map')).toBeInViewport({ ratio: 1 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
        while (await page.locator('.piece').count() > 0) {
          const code = await firstPiece(page);
          const { x, y } = await centerOf(page, code);
          await page.locator('.piece').first().tap();
          await page.touchscreen.tap(x, y);
          await expect(page.locator(`#map .placed[data-code="${code}"]`), `${id}: ${code}`).toHaveCount(1);
        }
        await page.locator('#backButton').tap();
      }
      await expect(page.locator('#collected')).toContainText('ぜんぶ そろったよ');
    });
  }

  test('ちがう所に置いても せめずに向きを教え、2回めで ひかって教える', async ({ page }) => {
    await page.locator('[data-level="medium"]').tap();
    await page.locator('[data-region="kyushu"]').tap();
    const code = await firstPiece(page);
    const far = await centerOf(page, code === 47 ? 40 : 47); // おきなわは どの県からも とおい
    await carry(page, code, far);
    await expect(page.locator('#message')).toContainText(/おしい！ .+は もっと (うえ|した|みぎ|ひだり)だよ/);
    await expect(page.locator('#map .glow')).toHaveCount(0);
    await carry(page, code, far);
    await expect(page.locator(`#map .glow[data-code="${code}"]`)).toHaveCount(1);
    await expect(page.locator('#map .placed')).toHaveCount(0);
  });

  test('ヒントは、えらんだピースの場所を光らせる', async ({ page }) => {
    await page.locator('[data-level="hard"]').tap();
    await page.locator('[data-region="kanto"]').tap();
    const code = await firstPiece(page);
    await page.locator('#hintButton').tap();
    await expect(page.locator(`#map .glow[data-code="${code}"]`)).toHaveCount(1);
  });

  test('クイズで まちがえると、えらんだ県のことを教えて もういちど えらべる', async ({ page }) => {
    await page.evaluate(() => localStorage.setItem('japanMapFound', '[37,38,39]'));
    await page.reload();
    await page.locator('#quizButton').tap();
    const right = await page.locator('#message').evaluate((m) => window.MapLogic.prefectures.find((p) => m.textContent.includes(`「${p.famous}」`)).name);
    const wrong = page.locator('.answer').filter({ hasNotText: right }).first();
    await wrong.tap();
    await expect(page.locator('#message')).toContainText('もういちど！');
    await expect(wrong).toBeDisabled();
    await page.locator('.answer', { hasText: right }).tap();
    await expect(page.locator('#message')).toContainText('せいかい！');
  });

  test('キーボードでも はめられ、ホームにもどれる', async ({ page }) => {
    await page.locator('[data-region="shikoku"]').tap();
    const code = await firstPiece(page);
    await page.locator('.piece').first().press('Enter');
    await page.locator(`#map [data-code="${code}"]`).press('Enter');
    await expect(page.locator(`#map .placed[data-code="${code}"]`)).toHaveCount(1);
    await page.locator('#homeButton').tap();
    await expect(page).toHaveURL(/index\.html$|\/$/);
  });
});
