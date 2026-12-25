const { test, expect } = require('@playwright/test');

const COUNTS = new Map([['ひとつ', 1], ['ふたつ', 2], ['みっつ', 3]]);
const save = (page, data) => page.evaluate((d) => localStorage.setItem('shopSave', JSON.stringify(
  { v: 1, level: 1, sales: 0, stage: 1, decorations: [], gifts: [], ...d },
)), data);
const numberIn = async (locator) => Number((await locator.textContent()).match(/(\d+)えん/)[1]);

/** 注文を読んで、しなものを とる。合計（えん）を返す */
async function takeGoods(page) {
  await expect(page.locator('#play')).toHaveAttribute('data-phase', 'pick');
  const order = (await page.locator('#speech').textContent()).replace(/ ください$/, '');
  let total = 0;
  for (const part of order.split('と、 ')) {
    const [name, count] = part.split('を ');
    const good = page.locator('.shelf-good').filter({ has: page.getByText(name, { exact: true }) });
    const price = await numberIn(good.locator('b'));
    for (let i = 0; i < COUNTS.get(count); i++) {
      await good.tap();
      total += price;
    }
  }
  await expect(page.locator('#play')).toHaveAttribute('data-phase', 'pay');
  return total;
}

/** つかえる お金から、ちょうど amount になる おき方を さがして おく */
async function putExactly(page, amount) {
  const labels = await page.locator('#choices .money').evaluateAll((all) => all.map((b) => parseInt(b.getAttribute('aria-label'), 10)));
  const register = (await page.locator('#guide').textContent()).includes('レジ');
  const search = (left, from) => {
    if (left === 0) return [];
    for (let i = from; i < labels.length; i++) {
      const value = labels.at(i);
      const rest = value <= left ? search(left - value, register ? i : i + 1) : null;
      if (rest) return [i, ...rest];
    }
    return null;
  };
  if (register) labels.reverse();
  const order = search(amount, 0);
  for (const i of order) await page.locator('#choices .money').nth(register ? labels.length - 1 - i : i).tap();
}

async function serve(page) {
  const total = await takeGoods(page);
  const paid = page.locator('.paid [role="img"]');
  const answer = await paid.count() ? parseInt(await paid.getAttribute('aria-label'), 10) - total : total;
  await putExactly(page, answer);
  await expect(page.locator('#doneButton')).toBeInViewport({ ratio: 1 });
  await page.locator('#doneButton').tap();
  await expect(page.locator('#play')).toHaveAttribute('data-phase', 'thanks');
}

async function serveDay(page) {
  await page.locator('#openButton').tap();
  for (let i = 0; i < 5; i++) await serve(page);
  await expect(page.locator('.celebrate')).toContainText('おつかれさま');
  await page.locator('.celebrate button').tap();
}

test.describe('おみせやさん', () => {
  test.use({ viewport: { width: 390, height: 700 }, hasTouch: true });

  test.beforeEach(async ({ page }) => {
    await page.goto('/games/shop/');
  });

  test('はじめてでも、5人に 売ると かざりを もらえて お店が 大きくなる。記録も のこる', async ({ page }) => {
    await page.locator('.level-card').first().tap();
    await expect(page.locator('#stageName')).toHaveText('やたい');
    await serveDay(page);
    await page.locator('.gift-card').first().tap();
    await expect(page.locator('.celebrate')).toContainText('おおきく なったよ');
    await page.locator('.celebrate button').tap();
    await expect(page.locator('#stageName')).toHaveText('ちいさな おみせ');
    await page.reload();
    await expect(page.locator('#sales')).toHaveText('うりあげ 💰5');
    await expect(page.locator('.decoration')).toHaveCount(1);
    // おうちのひとページのための記録
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('playHistory')).skills)).toEqual({ 'shop.exact': '11111' });
  });

  for (const level of [4, 6, 8]) {
    test(`むずかしさ ${level} でも、正しく はらえば 1日を おえられ、ボタンは いつも 画面の中`, async ({ page }) => {
      await save(page, { level, sales: 85, stage: 6 });
      await page.reload();
      await serveDay(page);
      await expect(page.locator('.gift-card')).toHaveCount(3);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    });
  }

  // いちばん お金が多くなる 2つの場合。くじ引きに たよらず、いつも この注文に して 確かめる
  const WORST = [
    { name: 'さいふが いっぱい', order: { kind: 'exact', total: 999, target: 999, coins: [500, 500, 100, 100, 100, 100, 100, 50, 50, 10, 10, 10, 10, 5, 5, 1, 1, 1, 1] } },
    { name: 'おつりを こまかく おく', order: { kind: 'change', total: 501, paid: 1000, target: 499, coins: [1, 5, 10, 50, 100, 500] } },
  ];
  for (const { name, order } of WORST) {
    for (const [width, height] of [[390, 700], [360, 640], [844, 390]]) {
      test(`${name}でも、ボタンと トレイが ${width}×${height} の画面に おさまる`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await save(page, { level: 8, sales: 85, stage: 6 });
        await page.reload();
        await page.evaluate((worst) => {
          const create = window.ShopLogic.createDay;
          window.ShopLogic.createDay = (state) => {
            const day = create(state);
            const lines = day.shelf.slice(0, 2).map((good) => ({ ...good, count: 1 }));
            return { ...day, orders: day.orders.map(() => ({ ...worst, lines })) };
          };
        }, order);
        await page.locator('#openButton').tap();
        await takeGoods(page);
        const fits = async () => {
          for (const id of ['#doneButton', '#counter']) await expect(page.locator(id)).toBeInViewport({ ratio: 1 });
        };
        await fits();
        // ちがう額で 3回 おして、ヒントを ぜんぶ出す
        await page.locator('#choices .money:enabled').first().tap();
        for (let i = 0; i < 3; i++) await page.locator('#doneButton').tap();
        await fits();
        const max = order.kind === 'exact' ? order.coins.length : 24;
        for (let i = 1; i < max; i++) await page.locator('#choices .money:enabled').first().tap();
        await expect(page.locator('#tray .money')).toHaveCount(max);
        await fits();
      });
    }
  }

  test('ちがう しなものを とっても、やさしく おしえて もらえる', async ({ page }) => {
    await save(page, {});
    await page.reload();
    await page.locator('#openButton').tap();
    const wanted = (await page.locator('#speech').textContent()).split('を ')[0];
    await page.locator('.shelf-good').filter({ hasNotText: wanted }).first().tap();
    await expect(page.locator('#speech')).toContainText(`${wanted}は どれかな？`);
    await expect(page.locator('.shelf-good.look')).toContainText(wanted);
    await expect(page.locator('#bag .good')).toHaveCount(0);
  });

  test('お金が ちがうと ヒントが 出て、もどして やりなおせる', async ({ page }) => {
    await save(page, { level: 2 });
    await page.reload();
    await page.locator('#openButton').tap();
    const total = await takeGoods(page);
    await page.locator('#choices .money').last().tap();
    await page.locator('#doneButton').tap();
    await expect(page.locator('#speech')).toContainText('もう すこし いるみたい');
    await page.locator('#tray .money').first().tap();
    await expect(page.locator('#tray .money')).toHaveCount(0);
    await expect(page.locator('#doneButton')).toBeDisabled();
    await putExactly(page, total);
    await page.locator('#doneButton').tap();
    await expect(page.locator('#receipt')).toContainText('ぴったり');
  });

  test('もじは ひらがなと カタカナだけ', async ({ page }) => {
    await save(page, { level: 6 });
    await page.reload();
    await page.locator('#openButton').tap();
    await takeGoods(page);
    expect(await page.locator('body').textContent()).not.toMatch(/[一-龠]/);
  });

  test('ホームに もどれる', async ({ page }) => {
    await page.locator('#homeButton').tap();
    await expect(page).toHaveURL(/index\.html$|\/$/);
  });
});
