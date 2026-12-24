const { test, expect } = require('@playwright/test');

const start = (page, id) => page.locator(`[data-picture="${id}"]`).tap();
const slots = (page) => page.locator('.slot:not(.used)');
const placed = (page) => page.locator('#pieces .piece');

/** 絵の上の場所（ます）を、画面の px に直す */
const toScreen = (page, x, y) => page.evaluate(([px, py]) => {
  const point = new DOMPoint(px, py).matrixTransform(document.getElementById('board').getScreenCTM());
  return { x: point.x, y: point.y };
}, [x, y]);

/** 指の動き。points を じゅんに なぞって はなす */
async function touch(page, points) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await send('touchStart', [points[0]]);
  for (const point of points.slice(1)) await send('touchMove', [point]);
  await send('touchEnd', []);
  await cdp.detach();
}

const middleOf = async (locator) => {
  const box = await locator.boundingBox();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/** ピースの まん中が (x, y) ますに くるように はこぶ。ピースは指より 56px 上に出る */
async function carry(page, locator, x, y) {
  const from = await middleOf(locator);
  const to = await toScreen(page, x, y);
  await touch(page, [from, { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }, { x: to.x, y: to.y + 56 }]);
}

/** ヒントの とおりに、まわして はこぶ */
async function followHint(page) {
  const before = await placed(page).count();
  await page.locator('#hintButton').tap();
  const slot = page.locator('.slot.glow');
  await expect(slot).toHaveCount(1);
  const goal = await page.locator('#marks .show').evaluate((p) => {
    const { x, y, width, height } = p.getBBox();
    return { d: p.getAttribute('d'), x: x + width / 2, y: y + height / 2 };
  });
  const index = await slot.evaluate((s) => [...s.parentNode.children].indexOf(s));
  const piece = page.locator('.slot').nth(index);
  for (let i = 0; i < 4; i++) {
    // むきが 合っているかは、ヒントの文で わかる
    if ((await page.locator('#message').innerText()).includes('はこんでみよう')) break;
    await piece.tap();
    await page.locator('#hintButton').tap();
  }
  await carry(page, piece, goal.x, goal.y);
  if (await page.locator('#win').isHidden()) await expect(placed(page)).toHaveCount(before + 1);
}

async function solve(page) {
  for (let i = 0; i < 8 && await page.locator('#win').isHidden(); i++) {
    await followHint(page);
    // せつめいの 文が 2行に おさまり、えに かさならない
    expect(await page.locator('#message').evaluate((m) => m.scrollHeight - m.clientHeight)).toBeLessThanOrEqual(1);
  }
  await expect(page.locator('#win')).toBeVisible();
}

test.describe('かたちパズル', () => {
  test.use({ viewport: { width: 390, height: 700 }, hasTouch: true });

  test.beforeEach(async ({ page }) => {
    // はじめの むきを きめておく（まわす前は いつも 0）
    await page.addInitScript(() => { Math.random = () => 0; });
    await page.goto('/games/shape_puzzle/');
  });

  test('さわると まわり、はこぶと はまって、おなじ ピースで つぎの えに すすむ', async ({ page }) => {
    await start(page, 'present');
    await carry(page, slots(page).first(), 0.5, 0.5);
    await expect(placed(page)).toHaveCount(1);
    await slots(page).first().tap();
    await expect(placed(page)).toHaveCount(1); // さわっただけでは はこばれない
    await expect(page.locator('#message')).toContainText('くるっ');
    await slots(page).first().tap();
    await carry(page, slots(page).first(), 0.5, 0.5);
    await expect(page.locator('#message')).toContainText('プレゼントに へんしん！');
    await expect(page.locator('#winRecipes')).toContainText('ちいさい さんかく 2まいで しかく！');
    await page.locator('#nextButton').tap();
    await expect(page.locator('#message')).toContainText('おやま');

    await page.reload(); // 記録は残る
    await expect(page.locator('[data-picture="present"]')).toHaveClass(/done/);
    await page.locator('#bookButton').tap();
    await expect(page.locator('.recipe:not(.unknown)')).toHaveCount(1);
  });

  test('見本の線と ちがう ならべ方でも、ぴったりなら かんせいする', async ({ page }) => {
    await start(page, 'present');
    const guides = await page.locator('.guide').evaluateAll((all) => all.map((g) => g.getAttribute('d')));
    // むき 0 と 2 か、むき 1 と 3 で しかくに なる。見本に ない ほうを つくる
    const model = await page.evaluate(() => window.ShapeLogic.solve(new Set(window.ShapeLogic.cellsOf([[0, 0], [1, 0], [1, 1], [0, 1]])), ['small', 'small']).map((p) => p.turn));
    expect(guides).toHaveLength(2);
    const other = model.includes(0) ? [1, 3] : [0, 2];
    for (const turn of other) {
      const slot = slots(page).first();
      for (let i = 0; i < turn; i++) await slot.tap();
      await carry(page, slot, 0.5, 0.5);
    }
    await expect(page.locator('#win')).toBeVisible();
  });

  test('指が すこし ぶれても「まわす」。おいた ピースも まわせて、そとに出すと もどる', async ({ page }) => {
    await start(page, 'present');
    const slot = slots(page).first();
    const at = await middleOf(slot);
    const before = await slot.locator('.shape').getAttribute('d');
    await touch(page, [at, { x: at.x + 6, y: at.y + 5 }]);
    await expect(slot.locator('.shape')).not.toHaveAttribute('d', before);
    await expect(placed(page)).toHaveCount(0);

    await carry(page, slot, 0.5, 0.5);
    const piece = placed(page).first();
    const turned = await piece.locator('.shape').getAttribute('d');
    const box = await piece.boundingBox();
    // さんかくの どのむきでも 当たるように、まん中を さわる
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect(piece.locator('.shape')).not.toHaveAttribute('d', turned);

    await carry(page, piece, 0.5, 4);
    await expect(placed(page)).toHaveCount(0);
    await expect(slots(page)).toHaveCount(2);
  });

  test('はまらないときは せめずに教え、3回で ヒントが ひかる', async ({ page }) => {
    await start(page, 'mountain');
    for (let i = 0; i < 3; i++) {
      await carry(page, slots(page).first(), 0.5, 0.5);
      await expect(page.locator('#message')).toContainText('くるっと まわすと');
    }
    await expect(page.locator('#hintButton')).toHaveClass(/glow/);
    await solve(page);
  });

  test('ゆきどまりに なったら、ヒントが うごかす ピースを 教える', async ({ page }) => {
    await start(page, 'bus');
    await page.locator('.slot').nth(1).tap(); // さんかく 2まいを、べつべつの しかくの所に 置く
    await carry(page, page.locator('.slot').nth(1), 0.5, 0.5);
    await carry(page, page.locator('.slot').nth(2), 1.5, 0.5);
    await expect(placed(page)).toHaveCount(2);
    await page.locator('#hintButton').tap();
    await expect(page.locator('.piece.move')).toHaveCount(1);
    await expect(page.locator('#message')).toContainText('うごかしてみよう');
  });

  for (const viewport of [{ width: 390, height: 700 }, { width: 320, height: 568 }, { width: 768, height: 1024 }, { width: 1024, height: 768 }, { width: 700, height: 360 }]) {
    test(`${viewport.width}×${viewport.height} で、7まいの えも スクロールなしで できる`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await start(page, 'swan');
      await expect(page.locator('.slot')).toHaveCount(7);
      for (const id of ['#message', '#board', '#tray', '#hintButton']) await expect(page.locator(id)).toBeInViewport({ ratio: 1 });
      // いちばん ちいさい ピースも、指で さわれる大きさ
      const board = await page.locator('#board').boundingBox();
      expect(board.height).toBeGreaterThan(150);
      expect(await page.evaluate(() => document.getElementById('board').getScreenCTM().a)).toBeGreaterThan(26);
      await solve(page);
      await expect(page.locator('#nextButton')).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]))
        .toEqual([viewport.width, viewport.height]);
    });
  }

  test('「なぞの いきもの」が うまれて、ずかんに のこる', async ({ page }) => {
    await page.evaluate(() => { let n = 7; Math.random = () => { n = (n * 16807) % 2147483647; return n / 2147483647; }; });
    await page.locator('#randomButton').tap();
    await solve(page);
    await expect(page.locator('#message')).toContainText('うまれたよ！');
    await page.locator('#backButton').tap();
    await page.locator('#bookButton').tap();
    await expect(page.locator('#creatures .picture')).toHaveCount(1);
  });

  test('はこの えが ぜんぶ できると お祝いが出る', async ({ page }) => {
    await page.evaluate(() => localStorage.setItem('shapePuzzleCleared', '["present:easy","eraser:easy"]'));
    await page.reload();
    await page.locator('#continueButton').tap();
    await expect(page.locator('#message')).toContainText('おやま');
    await solve(page);
    await page.locator('#nextButton').tap();
    await expect(page.locator('.celebrate')).toContainText('3この ものに');
    await page.locator('.celebrate button').tap();
    await expect(page.locator('#message')).toContainText('ボート');
  });

  test('キーボードでも あそべて、ホームに もどれる', async ({ page }) => {
    await page.locator('[data-level="hard"]').tap();
    await start(page, 'bus');
    await expect(page.locator('.guide')).toHaveCount(0);
    await page.locator('.slot').first().press('ArrowRight');
    await expect(placed(page)).toHaveCount(1);
    await placed(page).first().press('ArrowRight'); // となりの しかくの所へ
    await page.locator('.slot').nth(1).press('ArrowRight');
    await page.locator('.slot').nth(2).press('Enter');
    await page.locator('.slot').nth(2).press('Enter');
    await page.locator('.slot').nth(2).press('ArrowRight');
    await expect(page.locator('#message')).toContainText('バスに へんしん！');
    await page.locator('#backButton').tap();
    await expect(page.locator('[data-picture="bus"]')).toContainText('👑');
    await page.locator('#homeButton').tap();
    await expect(page).toHaveURL(/index\.html$|\/$/);
  });
});
