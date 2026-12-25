const { test, expect } = require('@playwright/test');

const card = (page, name) => page.locator('#palette .card').filter({ hasText: name });
const play = (page) => page.locator('#playButton').tap();
const actor = (page, id) => page.locator(`#actors [data-actor="${id}"]`);
const message = (page) => page.locator('#message');
const save = (page, data) => page.evaluate((text) => localStorage.setItem('storySave', text), JSON.stringify({
  stories: [], rounds: 0, swapped: true, sentence: { place: 'field', nouns: ['cat', 'fish'], marks: ['が', 'を'], verb: 'eat' }, ...data,
}));

/** おてほんの絵を 見て（data-actor と data-art）、？を うめる */
async function answer(page) {
  const verb = await page.evaluate(() => {
    const has = (selector) => Boolean(document.querySelector(`#actors ${selector}`));
    if (has('[data-art="belly"]')) return 'たべる';
    if (has('[data-art="tube"]')) return 'ふくらます';
    if (has('[data-art="feather"]')) return 'くすぐる';
    if (has('[data-art="smoke"]')) return 'へんしんする';
    return has('[data-actor="goal"]') ? 'のる' : 'もちあげる';
  });
  const artOf = (id) => actor(page, id).first().getAttribute('data-art');
  const agent = await artOf('agent');
  const other = await artOf(await actor(page, 'object').count() ? 'object' : await actor(page, 'goal').count() ? 'goal' : 'changed');
  for (const id of [agent, other]) {
    if (await page.locator('.slot.noun.blank').count()) await page.locator(`#palette [data-id="${id}"]`).tap();
  }
  if (await page.locator('.slot.verb.blank').count()) await card(page, verb).tap();
  const first = await page.locator('.slot.noun').first().textContent();
  const agentName = await page.evaluate((id) => window.StoryWords.wordOf(id).name, agent);
  return { mark: first === agentName ? 'が' : /のる|へんしんする/.test(verb) ? 'に' : 'を' };
}

test.describe('おはなしづくり', () => {
  test.use({ viewport: { width: 390, height: 700 }, hasTouch: true });

  test.beforeEach(async ({ page }) => {
    await page.goto('/games/story/');
  });

  test('おすだけで おはなしが 動き、字を 入れかえると はんたいの ことが 起きる', async ({ page }) => {
    await play(page);
    await expect(message(page)).toHaveText('はらっぱで ねこが さかなを たべる');
    await expect(message(page)).toContainText('さかなは ねこの おなかの なか');
    await expect(message(page)).toContainText('いれかえると どうなるかな');
    await card(page, 'たべられる ほう').tap();
    await expect(page.locator('.slot.mark')).toHaveText(['を', 'が']);
    await play(page);
    await expect(message(page)).toHaveText('はらっぱで ねこを さかなが たべる');
    await expect(message(page)).toContainText('ねこは さかなの おなかの なか');
    await expect(actor(page, 'agent')).toHaveAttribute('data-art', 'fish');
    const [eater, food] = await Promise.all(['agent', 'object'].map((id) => actor(page, id).boundingBox()));
    expect(food.width).toBeLessThan(eater.width / 2);
    expect(food.x).toBeGreaterThan(eater.x);
    expect(food.x + food.width).toBeLessThan(eater.x + eater.width);
  });

  test('ことばが ふえ、ずかんから もういちど 見られる。とじても のこる', async ({ page }) => {
    await save(page, { stories: ['eat.cat.fish.', 'eat.fish.cat.'] });
    await page.reload();
    await page.locator('.slot.verb').tap();
    await expect(page.locator('#palette .card')).toHaveCount(4);
    await card(page, 'のる').tap();
    await expect(page.locator('.slot.mark')).toHaveText(['が', 'に']);
    await play(page);
    await expect(page.locator('.celebrate')).toContainText('「くすぐる」');
    await page.locator('.celebrate button').tap();
    await expect(page.locator('#palette .card')).toHaveCount(5);
    await page.reload();
    await expect(page.locator('.slot.verb')).toHaveText('のる');
    await page.locator('#bookButton').tap();
    await expect(page.locator('#book-note')).toContainText('3 / 108まい');
    await page.getByRole('button', { name: 'さかなが たべる' }).tap();
    await expect(message(page)).toHaveText('はらっぱで さかなが ねこを たべる');
  });

  test('ことばが いちばん多いときも、スクロールしないで ぜんぶ 見える', async ({ page }) => {
    const sentence = { place: 'field', nouns: ['cat', 'dino', 'apple'], marks: ['が', 'に', 'を'], verb: 'give' };
    await save(page, { rounds: 99, sentence });
    for (const [width, height] of [[390, 700], [375, 553], [360, 640], [820, 1180], [844, 390]]) {
      await page.setViewportSize({ width, height });
      await page.reload();
      for (const [kind, count] of [['noun', 12], ['mark', 4], ['verb', 9], ['place', 4]]) {
        await page.locator(`.slot.${kind}`).first().tap();
        await expect(page.locator('#palette .card')).toHaveCount(count);
        for (const part of ['#scene', '.slot.verb', '#palette .card:last-child', '#playButton']) {
          await expect(page.locator(part), `${width}x${height} ${kind} ${part}`).toBeInViewport({ ratio: 1 });
        }
        const cut = await page.locator('.slot, .card, .small, #playButton').evaluateAll((all) => (
          all.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent)));
        expect(cut, `${width}x${height} ${kind}`).toEqual([]);
      }
    }
  });

  test('おだいは、ちがっても はげまして おてほんを 見せ、5もん できると ほめてくれる', async ({ page }) => {
    test.setTimeout(90_000);
    await page.locator('#modeButton').tap();
    for (let number = 1; number <= 5; number++) {
      await expect(message(page)).toContainText(`${number}もんめ`);
      await expect(page.locator('#label')).toHaveText('おてほん');
      await expect(page.locator('#playButton')).toBeDisabled();
      const { mark } = await answer(page);
      if (number === 1) {
        await page.locator(`#palette .card[data-id="${mark === 'が' ? (await page.locator('#palette .card').last().getAttribute('data-id')) : 'が'}"]`).tap();
        await play(page);
        await expect(page.locator('#label')).toHaveText('きみの おはなし');
        await expect(message(page)).toContainText('おもしろい おはなし');
        await expect(page.locator('#label')).toHaveText('おてほん');
      }
      if (await page.locator('.slot.mark').first().textContent() !== mark) {
        await page.locator('.slot.mark').first().tap();
        await page.locator(`#palette .card[data-id="${mark}"]`).tap();
      }
      await play(page);
      await expect(message(page)).toContainText('おてほんと おなじ！');
      const next = message(page).filter({ hasText: `${number + 1}もんめ` });
      const dialog = page.locator('.celebrate button');
      await expect(next.or(dialog).first()).toBeVisible();
      if (number < 5 && await dialog.count()) await dialog.tap();
    }
    await expect(page.locator('.celebrate')).toContainText('あたらしい ことば');
    await page.locator('.celebrate button').tap();
    await expect(page.locator('.celebrate')).toContainText('ぜんぶ できた');
    // おうちのひとページのための記録。1もんめだけ まちがえた
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('playHistory')).skills['story.match'])).toBe('01111');
  });

  test('じゆうに もどれて、ホームにも もどれる', async ({ page }) => {
    await page.locator('#modeButton').tap();
    await expect(page.locator('.slot.mark').first()).toHaveText('？');
    await page.locator('#modeButton').tap();
    await expect(page.locator('.slot.mark')).toHaveText(['が', 'を']);
    await page.locator('#diceButton').tap();
    await expect(page.locator('body')).toHaveClass(/playing/);
    await page.locator('#homeButton').tap();
    await expect(page).toHaveURL(/index\.html$|\/$/);
  });
});
