const { test, expect } = require('@playwright/test');

const save = async (page, data) => {
  await page.evaluate((d) => localStorage.setItem('measureSave', JSON.stringify({ v: 1, level: 1, served: 0, cards: 0, ...d })), data);
  await page.reload();
};
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('measureSave')));
const phase = (page) => page.locator('#play').getAttribute('data-phase');

/** 5人とも 同じ種類の たのみごとに する */
const only = (page, kind) => page.evaluate((k) => {
  const Logic = window.MeasureLogic;
  Logic.createDay = (state) => Array.from({ length: Logic.CUSTOMERS }, () => Logic.createOrder(k, Logic.LEVELS.at(state.level - 1), Math.random));
}, kind);

/** てんびんを見る。みぎが 下なら プラス、たいらなら 0 */
const lean = (page) => page.evaluate(() => {
  const [l, r] = ['left', 'right'].map((n) => document.querySelector(`[data-pan="${n}"] > path:last-child`).getBoundingClientRect().top);
  return Math.abs(r - l) < 1 ? 0 : r - l;
});

/** てんびんに 1つずつ のせて、のこった ものの番号を返す */
async function findByBalance(page, heavy) {
  const things = page.locator('.thing');
  const count = await things.count();
  let best = 0;
  await things.nth(0).tap();
  for (let i = 1; i < count; i++) {
    await things.nth(i).tap();
    const bestIsLeft = await page.evaluate((name) => document.querySelector('[data-pan="left"]').innerHTML.includes(name), await markOf(page, best));
    const down = await lean(page);
    const winnerIsLeft = heavy ? down < 0 : down > 0;
    const loser = winnerIsLeft === bestIsLeft ? i : best;
    best = loser === i ? best : i;
    if (count > 2) await things.nth(loser).tap(); // まけたほうを おろす
  }
  return best;
}
const markOf = (page, index) => page.locator('.thing').nth(index).locator('svg text').textContent();

/** はりの さきに いちばん近い 目もり */
const readDial = (page) => page.evaluate(() => {
  const center = (el) => { const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const [cx, cy] = center(document.querySelector('#scene svg > circle:last-child'));
  const turn = document.querySelector('[data-needle]').getAttribute('transform').match(/rotate\(([\d.]+)/)[1];
  const angle = (el) => { const [x, y] = center(el); return (Math.atan2(x - cx, cy - y) * 180) / Math.PI; };
  const off = (el) => Math.abs(((angle(el) - turn + 540) % 360) - 180);
  return Number([...document.querySelectorAll('[data-tick]')].sort((a, b) => off(a) - off(b))[0].dataset.tick);
});

async function alignRuler(page) {
  const { from, to, y } = await page.evaluate(() => {
    const zero = document.querySelector('[data-tick="0"]').getBoundingClientRect();
    const svg = document.querySelector('#scene svg');
    const left = Number(document.querySelector('[data-long]').dataset.left);
    const point = new DOMPoint(left, 0).matrixTransform(svg.getScreenCTM());
    return { from: zero.x + zero.width / 2, to: point.x, y: zero.y + 30 };
  });
  await page.mouse.move(from + 40, y);
  await page.mouse.down();
  await page.mouse.move((from + to) / 2 + 40, y);
  await page.mouse.move(to + 42, y);
  await page.mouse.up();
  await expect(page.locator('#guide')).toContainText('0が ぴったり');
}
const readRuler = (page) => page.evaluate(() => {
  const svg = document.querySelector('#scene svg');
  const end = new DOMPoint(Number(document.querySelector('[data-long]').dataset.right), 0).matrixTransform(svg.getScreenCTM()).x;
  const off = (el) => { const r = el.getBoundingClientRect(); return Math.abs(r.x + r.width / 2 - end); };
  return Number([...document.querySelectorAll('[data-tick]')].sort((a, b) => off(a) - off(b))[0].dataset.tick);
});

const answer = (page, text) => page.locator('.answer').getByText(text, { exact: true }).tap();
const mmText = (mm) => [mm >= 10 ? `${Math.floor(mm / 10)}センチ` : '', mm % 10 ? `${mm % 10}ミリ` : ''].filter(Boolean).join(' ');
const gramText = (g) => (g < 1000 ? `${g}グラム` : [`${Math.floor(g / 1000)}キロ`, g % 1000 ? `${g % 1000}グラム` : ''].filter(Boolean).join(' '));

/** 画面だけを見て、いまの たのみごとに こたえる */
async function serve(page) {
  await expect(page.locator('#play')).not.toHaveAttribute('data-phase', 'thanks');
  const kind = await page.locator('#play').getAttribute('data-kind');
  const ask = await page.locator('#speech').textContent();
  const kilo = await page.locator('#scene svg > text').allTextContents().then((t) => t.includes('キロ'));
  if (kind === 'compare') {
    const best = await findByBalance(page, !ask.includes('かるい'));
    if (await page.locator('.thing').count() > 2) await page.locator('#doneButton').tap();
    await page.locator('.thing').nth(best).tap();
  } else if (kind === 'blocks' || kind === 'line') {
    while (await phase(page) === 'touch') await page.locator('.tool.add').tap();
    if (kind === 'blocks') expect(await lean(page)).toBe(0);
    await answer(page, `${await page.locator('[data-block]').count()}こ`);
  } else if (kind === 'weights') {
    const coins = await page.locator('.coin').count();
    for (let i = 0; i < coins; i++) {
      while (await phase(page) === 'touch') {
        await page.locator('.coin').nth(i).tap();
        if (await lean(page) > 0) { await page.locator('.tool.back').tap(); break; }
      }
    }
    const shown = await page.locator('[data-weight] text').allTextContents();
    await answer(page, gramText(shown.map(Number).reduce((a, b) => a + b, 0)));
  } else if (kind === 'ruler') {
    await alignRuler(page);
    await answer(page, mmText(await readRuler(page)));
  } else if (kind === 'dial') {
    const value = await readDial(page);
    await answer(page, kilo ? `${value}キロ` : gramText(value));
  } else {
    for (let i = 0; i < 40; i++) {
      const value = await readDial(page);
      if (ask.includes(`を ${kilo ? `${value}キロ` : gramText(value)} ください`)) break;
      await page.locator('.tool.add').tap();
    }
    await page.locator('#doneButton').tap();
  }
}

async function findPresent(page) {
  await expect(page.locator('#speech')).toContainText('プレゼント');
  const best = await findByBalance(page, true);
  await page.locator('#doneButton').tap();
  await page.locator('.thing').nth(best).tap();
}

test.describe('はかりやさん', () => {
  test.use({ viewport: { width: 390, height: 700 }, hasTouch: true, contextOptions: { reducedMotion: 'reduce' } });

  test.beforeEach(async ({ page }) => {
    await page.clock.install();
    await page.goto('/games/measure/');
  });

  test('はじめてでも、5人の たのみごとに こたえて カードを もらえる。記録も のこる', async ({ page }) => {
    await page.locator('.level-card').first().tap();
    await expect(page.locator('#found')).toHaveText('0 / 15');
    await page.locator('#openButton').tap();
    for (let i = 0; i < 5; i++) {
      await serve(page);
      await expect(page.locator('#play')).toHaveAttribute('data-phase', 'thanks');
      await page.clock.runFor(2500);
    }
    await findPresent(page);
    await expect(page.locator('.celebrate')).toContainText('1えんだま');
    await expect(page.locator('.play-toast')).toBeVisible(); // スタンプ
    await page.locator('.celebrate button').tap();
    await expect(page.locator('#found')).toHaveText('1 / 15');
    await page.reload();
    expect(await saved(page)).toEqual({ v: 1, level: 2, served: 5, cards: 1 });
    await page.locator('#book .card').first().tap();
    await expect(page.locator('.celebrate')).toContainText('ちょうど 1グラム');
    const { skills } = await page.evaluate(() => JSON.parse(localStorage.getItem('playHistory')));
    expect(Object.values(skills).join('')).toBe('11111');
  });

  for (const level of [2, 3, 4, 5, 6]) {
    test(`むずかしさ ${level} でも、絵を よめば 1回で こたえられ、横に はみ出さない`, async ({ page }) => {
      await save(page, { level });
      await page.locator('#openButton').tap();
      for (let i = 0; i < 5; i++) {
        await serve(page);
        await expect(page.locator('#play')).toHaveAttribute('data-phase', 'thanks');
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
        await page.clock.runFor(2500);
      }
      const { skills } = await page.evaluate(() => JSON.parse(localStorage.getItem('playHistory')));
      expect(Object.values(skills).join('')).toBe('11111');
    });
  }

  const SCREENS = [[390, 700], [360, 640], [844, 390], [820, 1180]];
  const KINDS = [['compare', 5], ['weights', 6], ['ruler', 6], ['dial', 6], ['pour', 6]];
  for (const [width, height] of SCREENS) {
    test(`ボタンも 絵も ${width}×${height} の画面に おさまる`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      for (const [kind, level] of KINDS) {
        await save(page, { level });
        await only(page, kind);
        await page.locator('#openButton').tap();
        for (const part of ['#scene', '#choices']) await expect(page.locator(part), `${kind} ${part}`).toBeInViewport({ ratio: 1 });
        if (['compare', 'pour'].includes(kind)) await expect(page.locator('#doneButton')).toBeInViewport({ ratio: 1 });
        expect((await page.locator('#scene').boundingBox()).height).toBeGreaterThan(180);
        // どの ヒントに なっても、ふきだしが きれない
        const over = await page.evaluate(([k, l]) => {
          const Logic = window.MeasureLogic;
          const [speech, bubble, front] = ['speech', 'bubble', 'front'].map((id) => document.getElementById(id));
          const texts = Array.from({ length: 30 }, () => Logic.createOrder(k, Logic.LEVELS[l - 1], Math.random)).flatMap((o) => [
            Logic.askText(o), ...[1, 2].flatMap((m) => [true, false].map((aligned) => Logic.hintText(o, m, { given: 0, aligned }))),
          ]);
          texts.push('いちばん おもい はこに、おれいの プレゼントが あるよ！', 'きいろい はこは からっぽ！ もういちど くらべて みよう');
          return texts.filter((text) => {
            speech.textContent = text;
            speech.classList.toggle('long', text.length > 24);
            return bubble.offsetHeight > front.clientHeight;
          });
        }, [kind, level]);
        expect(over, `${width}×${height}`).toEqual([]);
      }
    });
  }

  test('ちがう こたえでも やさしく おしえてもらえ、つみきに 数字が つく', async ({ page }) => {
    await save(page, { level: 2 });
    await only(page, 'blocks');
    await page.locator('#openButton').tap();
    while (await phase(page) === 'touch') await page.locator('.tool.add').tap();
    const count = await page.locator('[data-block]').count();
    await page.locator('.answer').filter({ hasNotText: `${count}こ` }).first().tap();
    await expect(page.locator('#speech')).toContainText('いっしょに かぞえよう');
    await expect(page.locator('[data-block] text').last()).toHaveText(String(count));
    await expect(page.locator('.answer:disabled')).toHaveCount(1);
    await answer(page, `${count}こ`);
    await expect(page.locator('#play')).toHaveAttribute('data-phase', 'thanks');
  });

  test('こなは おしている あいだ ふえ、はなすと とまる。おおすぎたら もどせる', async ({ page }) => {
    await save(page, { level: 5 });
    await only(page, 'pour');
    await page.locator('#openButton').tap();
    const box = await page.locator('.tool.add').boundingBox();
    await page.mouse.move(box.x + 40, box.y + 40);
    await page.mouse.down();
    await page.clock.runFor(6000);
    expect(await readDial(page)).toBe(950); // 1まわりは しない
    await page.mouse.up();
    await page.clock.runFor(1000);
    await page.locator('#doneButton').tap();
    await expect(page.locator('#speech')).toContainText('すこし おおいみたい');
    await page.locator('.tool.back').tap();
    await page.clock.runFor(1000);
    expect(await readDial(page)).toBe(900);
  });

  test('からっぽの はこを あけても、もういちど さがせる', async ({ page }) => {
    await save(page, { level: 1 });
    await page.evaluate(() => { window.MeasureLogic.CUSTOMERS = 0; });
    await page.locator('#openButton').tap();
    const best = await findByBalance(page, true);
    await page.locator('#doneButton').tap();
    await page.locator('.thing').nth((best + 1) % 3).tap();
    await expect(page.locator('#speech')).toContainText('からっぽ');
    await expect(page.locator('.celebrate')).toHaveCount(0);
    await page.locator('#doneButton').tap();
    await page.locator('.thing').nth(best).tap();
    await expect(page.locator('.celebrate')).toBeVisible();
  });

  test('15まい そろうと、2まわりめは きらきらに なる', async ({ page }) => {
    await save(page, { level: 3, cards: 17 });
    await expect(page.locator('#found')).toHaveText('15 / 15');
    await expect(page.locator('.card.shiny')).toHaveCount(2);
    expect(await page.locator('body').textContent()).not.toMatch(/[一-龠]/);
  });

  test('ホームに もどれる', async ({ page }) => {
    await page.locator('#homeButton').tap();
    await expect(page).toHaveURL(/index\.html$|\/$/);
  });
});
