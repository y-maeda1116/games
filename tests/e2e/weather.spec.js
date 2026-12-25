const { test, expect } = require('@playwright/test');

const save = (page, data) => page.evaluate((d) => localStorage.setItem('weatherSave', JSON.stringify(
  { v: 1, level: 'easy', trips: 0, clean: 0, finds: [], diary: {}, ...d },
)), data);
const speech = (page) => page.locator('#speech');
const KINDS = new Map([['sun', 'はれ'], ['cloud', 'くもり'], ['rain', 'あめ'], ['snow', 'ゆき'], ['wind', 'かぜ']]);

/** カレンダーの絵を 1日ずつ 見る。グラフの足もとの絵と 同じものを さがす */
const readDays = (page) => page.evaluate(() => {
  const icons = new Map([...document.querySelectorAll('#board .column')].map((c) => [c.querySelector('.foot svg').innerHTML, c.dataset.kind]));
  return [...document.querySelectorAll('#calendar .day svg')].map((svg) => icons.get(svg.innerHTML));
});
const column = (page, kind) => page.locator(`#board .column[data-kind="${kind}"]`);

async function buildGraph(page) {
  const days = await readDays(page);
  for (const kind of days) await column(page, kind).tap();
  if (await page.getByRole('button', { name: 'グラフが できた！' }).count()) await page.getByRole('button', { name: 'グラフが できた！' }).tap();
  await expect(speech(page)).toContainText('グラフが できた！');
  await page.getByRole('button', { name: 'たびの じゅんび' }).tap();
  return days;
}

/** 文を読み、カレンダーを 数えた数で 答える */
function answer(text, days) {
  const counts = new Map([...KINDS].map(([id, name]) => [name, days.filter((d) => d === id).length]).filter(([, n]) => n > 0));
  const named = [...text.matchAll(/はれ|くもり|あめ|ゆき|かぜ/g)].map(([name]) => counts.get(name));
  if (text.startsWith('いちばん')) {
    const sorted = [...counts].sort((a, b) => b[1] - a[1]);
    const [name] = sorted.at(text.includes('おおい') ? 0 : -1);
    return [...KINDS].find(([, n]) => n === name)[0];
  }
  if (text.includes('より')) return Math.abs(named[0] - named[1]);
  return text.includes('あわせて') ? named[0] + named[1] : named[0];
}

/** ＋（last）か −（first）を つづけて おす。1回ずつ タップすると 時間が かかるため、まとめて おす */
const press = (page, which, times) => page.evaluate(([w, n]) => {
  for (let i = 0; i < n; i++) [...document.querySelectorAll('.step')].at(w === 'last' ? -1 : 0).click();
}, [which, times]);

async function give(page, value) {
  if (typeof value === 'string') {
    await page.locator(`.answer[data-kind="${value}"]`).tap();
    return;
  }
  for (let i = 0; i < value; i++) await page.locator('.step').last().tap();
  await expect(page.locator('#panel .kids-button')).toBeInViewport({ ratio: 1 });
  await page.locator('#panel .kids-button').tap();
}

async function prepare(page, days, count) {
  let last = '';
  for (let i = 0; i < count; i++) {
    await expect(speech(page)).not.toHaveText(last);
    await expect(speech(page)).toContainText(/いちばん|いくつ|なんにち/);
    await expect(page.locator('#panel button:enabled').first()).toBeVisible();
    await give(page, answer(await speech(page).textContent(), days));
    await expect(speech(page)).toContainText(/せいかい|ぴったり/);
    last = await speech(page).textContent();
  }
  await expect(page.locator('#trip')).toBeVisible();
}

test.describe('おてんきしらべ', () => {
  test.use({ viewport: { width: 390, height: 700 }, hasTouch: true });

  test.beforeEach(async ({ page }) => {
    await page.goto('/games/weather/');
  });

  test('グラフを つくって じゅんびすると、よほうの とおりの たびに なる。記録も のこる', async ({ page }) => {
    test.setTimeout(60_000);
    await page.locator('.place').first().tap();
    const days = await buildGraph(page);
    await expect(page.locator('#calendar')).toBeHidden();
    await prepare(page, days, 2);
    for (let i = 0; i < days.length; i++) await expect(page.locator('#tripText')).toContainText(`${i + 1}にちめは ${KINDS.get(days[i])}！`);
    await expect(page.locator('#tripText')).toContainText('0'); // つかいきって ぴったり
    await expect(page.locator('.celebrate')).toContainText('はじめて あったよ！');
    await page.locator('.celebrate button').tap();
    await expect(page.locator('#home')).toBeVisible();
    await page.reload();
    await expect(page.locator('.place').first().locator('i:not(.hidden)')).toHaveCount(3);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('playHistory')).skills))
      .toEqual({ 'weather.record': '1', 'weather.pack': '1', 'weather.most': '1' });
  });

  for (const [level, name] of [['medium', 'ふつう'], ['hard', 'むずかしい']]) {
    test(`${name}も、数えて つくった グラフで さいごまで できる`, async ({ page }) => {
      await save(page, { trips: 1, clean: 2, level });
      await page.reload();
      await page.locator('.place').nth(1).tap();
      const days = await buildGraph(page);
      await prepare(page, days, 3);
      await page.locator('#skipButton').tap();
      await page.locator('.celebrate button').tap();
      await expect(page.locator('.celebrate')).toContainText('「もり」に いけるように なったよ！');
      await page.locator('.celebrate button').tap();
      await expect(page.locator('.place').nth(2)).toBeEnabled();
    });
  }

  test('ちがっても せめずに、数える所を おしえて やりなおせる', async ({ page }) => {
    await save(page, { level: 'medium' });
    await page.reload();
    await page.locator('.place').first().tap();
    const days = await readDays(page);
    await page.getByRole('button', { name: 'グラフが できた！' }).tap();
    await expect(speech(page)).toContainText('もういちど かぞえてみよう');
    await page.getByRole('button', { name: 'グラフが できた！' }).tap();
    await expect(speech(page)).toContainText('ひからせたよ');
    const first = await page.locator('.column.focus').getAttribute('data-kind');
    await expect(page.locator('.day.now')).toHaveCount(days.filter((d) => d === first).length);
    const other = days.findIndex((d) => d !== first);
    await page.locator('.day').nth(other).tap();
    await expect(page.locator('.day').nth(other)).toHaveClass(/checked/);
    await column(page, first).tap();
    await page.locator('.minus:enabled').tap();
    await buildGraph(page);

    const right = answer(await speech(page).textContent(), days);
    await give(page, right + 1);
    await expect(speech(page)).toContainText('あまっちゃう');
    await expect(page.locator('.cell.matched')).toHaveCount(right);
    await page.locator('.step').first().tap();
    await expect(page.locator('.cell.matched')).toHaveCount(0);
    await page.locator('#panel .kids-button').tap();
    await expect(speech(page)).toContainText('ぴったり');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('playHistory')).skills)).toEqual({ 'weather.record': '0', 'weather.pack': '0' });
  });

  test('きょうの おてんきを 記録でき、かえられて、グラフに出る', async ({ page }) => {
    await page.locator('.today-kind').filter({ hasText: 'あめ' }).tap();
    await page.locator('.today-kind').filter({ hasText: 'はれ' }).tap();
    await expect(page.locator('#todayText')).toHaveText('きょうの そとは はれ！ きろく したよ');
    await page.reload();
    await page.locator('#diaryButton').tap();
    await expect(page.locator('#diary-text')).toContainText('1にち きろく したよ。いちばん おおいのは はれ！');
    await expect(page.locator('#diary-graph .cell')).toHaveCount(1);
    await page.locator('#closeDiary').tap();
    await expect(page.locator('#diary')).toBeHidden();
  });

  for (const [width, height] of [[390, 700], [375, 553], [360, 640], [820, 1180], [844, 390]]) {
    test(`${width}×${height} の画面に、どの場面も おさまる`, async ({ page }) => {
      test.setTimeout(60_000);
      await page.setViewportSize({ width, height });
      const fits = async (...parts) => {
        for (const part of parts) for (const e of await page.locator(part).all()) await expect(e, part).toBeInViewport({ ratio: 0.99 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
        const cut = await page.locator('button:visible, #bubble:visible, .bag:visible, #home:visible, #play:visible, #trip:visible').evaluateAll((all) => (
          all.filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).map((e) => e.id || e.className)));
        expect(cut).toEqual([]);
      };
      for (const level of ['easy', 'medium', 'hard']) {
        await save(page, { level, trips: 20 });
        await page.reload();
        await fits('#today', '.place', '#levels .choice');
        await page.locator('.place').nth(1).tap();
        await fits('#bubble', '.day', '.column', '.minus', '#panel');
        const days = await buildGraph(page);
        const count = level === 'easy' ? 2 : 3;
        for (let i = 0; i < count; i++) {
          await expect(speech(page)).toContainText(/いちばん|？/);
          const right = answer(await speech(page).textContent(), days);
          // いちばん 長い ヒントと、いちばん 多い 数の ときも
          if (typeof right === 'number') {
            await press(page, 'last', 12);
            for (let n = 0; n < 2; n++) await page.locator('#panel .kids-button').tap();
            await fits('#bubble', '.column', '#panel', '#panel .kids-button', '.step');
            await press(page, 'first', 12 - right);
            await page.locator('#panel .kids-button').tap();
          } else {
            await fits('#bubble', '.column', '.answer');
            await give(page, right);
          }
          await expect(speech(page)).toContainText(/せいかい|ぴったり/);
          await expect.poll(async () => await page.locator('#trip').isVisible() || !/せいかい|ぴったり/.test(await speech(page).textContent())).toBe(true);
        }
        await expect(page.locator('#trip')).toBeVisible();
        await fits('#tripText', '#scene', '#strip', '#skipButton');
      }
    });
  }

  test('もじは ひらがなと カタカナだけ', async ({ page }) => {
    expect(await page.locator('body').innerText()).not.toMatch(/[一-龠]/);
    await page.locator('.place').first().tap();
    expect(await page.locator('body').innerText()).not.toMatch(/[一-龠]/);
  });

  test('ホームに もどれる', async ({ page }) => {
    await page.locator('#homeButton').tap();
    await expect(page).toHaveURL(/index\.html$|\/$/);
  });
});
