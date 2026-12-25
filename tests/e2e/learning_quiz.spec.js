const { test, expect } = require('@playwright/test');

const screenName = (page) => page.locator('body').getAttribute('data-screen');
const horizontalOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

/** 選択肢を順にさわって 1もん とく。まちがえても、必ず正解にたどりつけることも確かめる */
async function solveOne(page, number) {
  const done = page.locator('.step.done');
  await expect(done).toHaveCount(number - 1);
  for (let i = 0; i < 60; i++) {
    const options = page.locator('#options button:enabled');
    const count = await options.count();
    if (count === 0) break;
    await options.nth(i % count).click();
  }
  await expect(done).toHaveCount(number);
  await expect(page.locator('#feedback')).toHaveClass('good');
  await page.clock.runFor(2500);
}

async function playRound(page) {
  for (let number = 1; number <= 8; number++) await solveOne(page, number);
  await expect(page.locator('#result-title')).toContainText('たんけん せいこう');
}

async function hatch(page) {
  await expect(page.locator('#hatch-title')).toContainText('うごいて いるよ');
  for (let i = 0; i < 3; i++) await page.locator('#hatch-egg').click();
  await expect(page.locator('#hatch-title')).toContainText('うまれたよ');
  await page.locator('#hatch-button').click();
}

/** むずかしさと さいしょの たまごを えらんで、にわに出る */
async function begin(page, start = 'easy') {
  await page.locator(`.start-button[data-start="${start}"]`).click();
  await page.locator('.egg-choice').first().click();
  await expect(page.locator('#daily-button')).toBeVisible();
}

test.describe('まいにち たまごクイズ', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test.beforeEach(async ({ page }) => {
    // にわの ともだちは ずっと ゆれているので、動きを止めてさわる
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.install({ time: new Date('2026-04-06T16:00:00') });
    await page.goto('/games/learning_quiz/');
  });

  test('きょう たまごを見つけて、つぎの日に うまれる', async ({ page }) => {
    await begin(page);
    await page.locator('#daily-button').click();
    await playRound(page);
    // おうちのひとページのための記録。8もんぶん
    const skills = await page.evaluate(() => Object.entries(JSON.parse(localStorage.getItem('playHistory')).skills));
    expect(skills.every(([id]) => id.startsWith('quiz.'))).toBe(true);
    expect(skills.map(([, answers]) => answers).join('')).toMatch(/^[01]{8}$/);
    await page.locator('#result-button').click();
    await hatch(page);
    await page.locator('.egg-choice').nth(1).click();
    await expect(page.locator('#garden-message')).toContainText('あした うまれるよ');
    await expect(page.locator('.friend')).toHaveCount(1);
    await expect(page.locator('#daily-button')).toBeHidden();

    // 同じ日に ひらきなおしても、まだ うまれない
    await page.reload();
    await expect(page.locator('.egg')).toHaveCount(1);
    expect(await screenName(page)).toBe('garden');

    await page.clock.setFixedTime(new Date('2026-04-07T07:00:00'));
    await page.reload();
    await hatch(page);
    await expect(page.locator('.friend')).toHaveCount(2);
    await expect(page.locator('#daily-button')).toBeVisible();
  });

  test('まちがえたら、えらんだものが きえて ヒントが出る。せめる ことばは 出さない', async ({ page }) => {
    // 正解の番号を先に知るため、出題をひとつに きめておく
    await page.evaluate(() => {
      const { make } = window.QuizQuestions;
      const fixed = make('kazu', 1, 5);
      window.QuizLogic.createRound = () => Array.from({ length: 8 }, () => ({ source: { area: 'kazu', level: 1, seed: 5 }, question: fixed }));
      window.answerIndex = fixed.answer;
    });
    await begin(page);
    await page.locator('#daily-button').click();
    const answer = await page.evaluate(() => window.answerIndex);
    const wrong = page.locator('#options button').nth((answer + 1) % 3);
    await wrong.click();
    await expect(wrong).toBeDisabled();
    await expect(page.locator('#feedback')).toHaveClass('cheer');
    await expect(page.locator('.step.done')).toHaveCount(0);
    await page.locator('#options button').nth(answer).click();
    await expect(page.locator('#feedback')).toContainText('できたね');
    await expect(page.locator('.step.done')).toHaveCount(1);
  });

  test('ごはんを あげると へり、ずかんから にわに もどれる', async ({ page }) => {
    await begin(page);
    await page.locator('#daily-button').click();
    await playRound(page);
    await page.locator('#result-button').click();
    await hatch(page);
    await page.locator('.egg-choice').first().click();
    await expect(page.locator('#food')).toHaveText('8');
    for (let i = 0; i < 6; i++) await page.locator('.friend').click();
    await expect(page.locator('#food')).toHaveText('2');
    await expect(page.locator('.friend')).toHaveAttribute('data-stage', '2');
    await page.locator('#book-button').click();
    await expect(page.locator('#book-title')).toContainText('1 / 30');
    await page.locator('.book-item:enabled').click();
    await expect(page.locator('#book-detail')).toContainText('こども');
    await page.locator('#quit-button').click();
    await expect(page.locator('#garden')).toBeVisible();
  });

  test('にわの ものを 指で うごかすと、場所を おぼえている', async ({ page }) => {
    await begin(page);
    const egg = page.locator('.egg');
    const box = await egg.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + 120, box.y + 120, { steps: 5 });
    await page.mouse.up();
    const moved = await egg.boundingBox();
    expect(Math.abs(moved.x - box.x)).toBeGreaterThan(40);
    await page.reload();
    expect(await egg.boundingBox()).toEqual(moved);
  });

  for (const start of ['easy', 'medium', 'hard']) {
    for (const [width, height] of [[320, 568], [390, 844], [820, 1180], [844, 390]]) {
      test(`${start}: ${width}x${height} で はみ出さず、ボタンは 指で おせる大きさ`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await begin(page, start);
        await page.locator('#daily-button').click();
        for (let number = 1; number <= 8; number++) {
          expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
          for (const option of await page.locator('#options button').all()) {
            const box = await option.boundingBox();
            expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(48);
            // スクロールしなくても、こたえが全部見える
            expect(box.y + box.height).toBeLessThanOrEqual(height);
            expect(await option.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
          }
          await solveOne(page, number);
        }
      });
    }
  }

  test('保存した きろくが こわれていても はじめられる', async ({ page }) => {
    await page.evaluate(() => localStorage.setItem('eggQuizSave', '{"v":1,"friends":7'));
    await page.reload();
    await begin(page);
  });

  test('ホームボタンで トップに もどる', async ({ page }) => {
    await page.locator('#homeButton').click();
    await expect(page).toHaveURL(/\/index\.html$/);
  });
});
