const { test, expect } = require('@playwright/test');
const { ANIMALS } = require('../../games/animal_explorer/animals');

const KEY = 'animalExplorer';
/** id の いきものが さいしょに出るようにする。level は その いきものを見つけた回数 */
async function meet(page, id, level = 0) {
  const finds = ANIMALS.map((a) => [a.id, a.id === id ? level : 9]).filter(([, n]) => n);
  await page.evaluate(([key, data]) => localStorage.setItem(key, data), [KEY, JSON.stringify({ finds, known: [] })]);
  await page.reload();
  await page.locator(`[data-place="${ANIMALS.find((a) => a.id === id).place}"]`).click();
}

test.describe('いきものたんけん', () => {
  test.use({ viewport: { width: 390, height: 700 }, hasTouch: true });

  test.beforeEach(async ({ page }) => {
    await page.clock.install(); // 見つけたときの うごきを 待たずに進めるため
    await page.goto('/games/animal_explorer/');
  });

  /** ヒントで ひかった所を しらべる。ライトの面でも、ヒントが てらしてくれる */
  const findByHint = async (page) => {
    await page.locator('#hintButton').tap();
    await page.locator('.spot.glow').tap({ force: true });
    await page.clock.runFor(1200);
    await expect(page.locator('#found')).toBeVisible();
  };
  const right = (id) => ANIMALS.find((a) => a.id === id).facts[0].a[1];

  test('3びき見つけると おわり、ずかんと 場所の絵が ふえて、記録がのこる', async ({ page }) => {
    await page.locator('[data-place="mori"]').tap();
    for (let i = 0; i < 3; i++) {
      await findByHint(page);
      const name = (await page.locator('#foundName').textContent()).replace('✨ ', '');
      await page.locator('.option', { hasText: right(ANIMALS.find((a) => a.name === name).id) }).tap();
      await expect(page.locator('#fact')).toContainText('ずかんに かいたよ');
      await page.locator('#nextButton').tap();
    }
    await expect(page.locator('.celebrate')).toContainText('あたらしく 3びき');
    await expect(page.locator('.celebrate')).toContainText('わくわく たんけんか');
    await expect(page.locator('.celebrate')).toContainText('あと 1ぴき');
    await page.locator('.celebrate button').tap();
    await page.reload();
    await expect(page.locator('#bookCount')).toHaveText('3 / 20');
    await expect(page.locator('[data-place="mori"] .shadow')).toHaveCount(1);
    await page.locator('#bookButton').tap();
    await expect(page.locator('.tile[aria-label="まだ ひみつ"]')).toHaveCount(17);
    await expect(page.locator('#page')).toContainText('⭐');
    await expect(page.locator('#page')).toContainText('また みつけると わかるよ');
  });

  test('ちがう あしあとを えらんでも、だれの あとか分かって つづけられる', async ({ page }) => {
    await meet(page, 'usagi');
    const count = await page.locator('.spot').count();
    for (let i = 0; i < count; i++) {
      await page.locator('.spot').nth(i).tap();
      if (await page.locator('.pop').count()) break;
      await expect(page.locator('#message')).toContainText('あしあとだったよ');
    }
    await page.clock.runFor(1200);
    await expect(page.locator('#foundName')).toContainText('のうさぎ');
  });

  test('まちがえた こたえは うすくなり、もういちど えらべる', async ({ page }) => {
    await meet(page, 'shika');
    await findByHint(page);
    await page.locator('.option', { hasText: 'おかあさん' }).tap();
    await expect(page.locator('#foundName')).toContainText('おしい');
    await expect(page.locator('.option:disabled')).toHaveCount(1);
    await page.locator('.option', { hasText: 'おとうさん' }).tap();
    await expect(page.locator('#fact')).toContainText('おす');
  });

  test('なぞると こえが出て、近いほど大きい。なぞっただけでは しらべない', async ({ page }) => {
    await meet(page, 'uguisu');
    await page.locator('#hintButton').tap(); // こえの ぬしの いちを 知る
    const target = await page.locator('.spot.glow').boundingBox();
    const box = await page.locator('#scene').boundingBox();
    const loud = async (x, y) => {
      await page.mouse.move(x, y);
      return Number(await page.locator('#voice').getAttribute('data-loud'));
    };
    const far = target.x > box.x + box.width / 2 ? box.x + 15 : box.x + box.width - 15;
    await page.mouse.move(far, box.y + 50);
    await page.mouse.down();
    const quiet = await loud(far, box.y + 60);
    expect(await loud(target.x + target.width / 2, target.y + target.height / 2)).toBeGreaterThan(quiet + 0.3);
    await page.mouse.up();
    await expect(page.locator('.pop')).toHaveCount(0);
    await expect(page.locator('.checked')).toHaveCount(0);
  });

  test('くらい所の タッチは まず てらすだけ。見えてから しらべる', async ({ page }) => {
    await meet(page, 'fukurou');
    const box = await page.locator('#scene').boundingBox();
    // いちばん上の れつは、はじめの ライトが とどかない
    const index = await page.locator('.spot').evaluateAll((all) => all.findIndex((e) => parseFloat(e.style.top) < 30));
    const spot = page.locator('.spot').nth(index);
    const first = await page.locator('#dark').getAttribute('style');
    await spot.tap();
    expect(await page.locator('#dark').getAttribute('style')).not.toBe(first);
    await expect(page.locator('.pop, .checked')).toHaveCount(0);
    await spot.tap();
    await expect(page.locator('.pop, .checked')).toHaveCount(1);
    expect(box.width).toBeGreaterThan(300);
  });

  test('とちゅうで もどっても、あとから 画面が かわらない', async ({ page }) => {
    await page.locator('[data-place="umi"]').tap();
    await page.locator('#hintButton').tap();
    await page.locator('.spot.glow').tap({ force: true });
    await page.locator('#backButton').tap();
    await page.clock.runFor(3000);
    await expect(page.locator('#menu')).toBeVisible();
    await page.locator('[data-place="umi"]').tap();
    await findByHint(page);
  });

  test('記録が こわれていても はじめから遊べる', async ({ page }) => {
    await page.evaluate((key) => localStorage.setItem(key, '{"finds":7}'), KEY);
    await page.reload();
    await expect(page.locator('#bookCount')).toHaveText('0 / 20');
  });

  for (const [name, width, height] of [['スマホ', 390, 700], ['小さいスマホ', 360, 640], ['スマホ横', 740, 360], ['タブレット', 768, 1024], ['タブレット横', 1024, 768]]) {
    test(`${name}: どの いきものも、いちばん多い ときに 1画面に入り、漢字がない`, async ({ page }) => {
      test.setTimeout(90_000);
      await page.setViewportSize({ width, height });
      const check = (selectors) => page.evaluate((list) => {
        const found = [];
        if (document.documentElement.scrollWidth > window.innerWidth) found.push('横にはみ出す');
        if (/[一-龠]/.test(document.body.innerText)) found.push('漢字がある');
        for (const selector of list) {
          for (const e of document.querySelectorAll(selector)) {
            const box = e.getBoundingClientRect();
            if (!box.width) continue;
            if (box.bottom > window.innerHeight + 1 || box.right > window.innerWidth + 1 || box.left < -1) found.push(`${selector} が見えない ${box.bottom}`);
            if (e.tagName === 'BUTTON' && Math.min(box.width, box.height) < 44) found.push(`${selector} が小さい ${box.width}`);
            if (e.innerText.trim() && e.id !== 'scene' && e.scrollWidth > e.clientWidth + 1) found.push(`${selector} の文字が はみ出す`);
          }
        }
        return found;
      }, selectors);
      const problems = [];
      for (const { id } of ANIMALS) {
        await meet(page, id, 2);
        problems.push(...(await check(['#scene', '#clue', '#message', '#hintButton', '.spot'])).map((m) => `${id} ${m}`));
        await findByHint(page);
        problems.push(...(await check(['#portrait', '#question', '.option'])).map((m) => `${id} クイズ ${m}`));
        await page.locator('.option', { hasText: right(id) }).tap();
        problems.push(...(await check(['#fact', '#nextButton'])).map((m) => `${id} こたえ ${m}`));
      }
      expect(problems).toEqual([]);
    });

    test(`${name}: おわりの お祝いは、いちばん長い文でも ボタンが見える`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.locator('[data-place="yoru"]').tap();
      for (let i = 0; i < 3; i++) {
        await findByHint(page);
        while (await page.locator('#answer').isHidden()) await page.locator('.option:enabled').first().tap();
        await page.locator('#nextButton').tap();
      }
      await expect(page.locator('.celebrate')).toContainText('なったよ');
      const [dialog, button] = await Promise.all([page.locator('.celebrate').boundingBox(), page.locator('.celebrate button').boundingBox()]);
      expect(button.y + button.height).toBeLessThanOrEqual(dialog.y + dialog.height);
      expect(dialog.y + dialog.height).toBeLessThanOrEqual(height);
    });
  }
});
