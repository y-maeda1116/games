/** おうちのひとページ: 記録の残し方（play-history.js）と まとめ方（parents/logic.js） */
const fs = require('node:fs');
const path = require('node:path');
const History = require('../../../assets/js/play-history.js');
const Report = require('../../../parents/logic.js');
const Questions = require('../../../games/learning_quiz/questions.js');
const Quiz = require('../../../games/learning_quiz/logic.js');

const ROOT = path.resolve(__dirname, '../../..');
const empty = () => History.restore(null);
const reader = (data) => (key) => (key in data ? data[key] : null);
const answers = (state, skill, text) => [...text].forEach((c) => History.addAnswer(state, skill, c === '1', '2026-12-25'));

describe('記録', () => {
  test('時間は日とゲームごとに足され、保存して読み直しても同じ', () => {
    const state = empty();
    History.addTime(state, 'shop', 10, '2026-12-24');
    History.addTime(state, 'shop', 5, '2026-12-25');
    History.addTime(state, 'robot', 7, '2026-12-25');
    answers(state, 'shop.exact', '101');
    const again = History.restore(History.serialize(state));
    expect(again).toEqual(state);
    expect(again.since).toBe('2026-12-24');
    expect(again.games.get('shop')).toEqual({ seconds: 15, last: '2026-12-25' });
    expect(again.days.get('2026-12-25').get('robot')).toBe(7);
  });

  test('日ごとの記録と答えの記録は、新しい分だけ残り、合計は減らない', () => {
    const state = empty();
    for (let i = 1; i <= 30; i++) History.addTime(state, 'shop', 10, `2026-11-${String(i).padStart(2, '0')}`);
    answers(state, 'train.link', '0'.repeat(30) + '1'.repeat(15));
    expect(state.days.size).toBe(History.KEEP_DAYS);
    expect([...state.days.keys()].at(-1)).toBe('2026-11-30');
    expect(state.games.get('shop').seconds).toBe(300);
    expect(state.skills.get('train.link')).toBe('00000' + '1'.repeat(15));
  });

  test('こわれた記録は、読める所だけ使う', () => {
    for (const text of ['', '{', 'null', '[]', '{"v":9}']) expect(History.restore(text)).toEqual(empty());
    const state = History.restore('{"v":1,"since":3,"days":{"x":{"shop":5},"2026-12-25":{"shop":-1,"robot":4}},"games":{"shop":5,"robot":[4,"2026-12-25"]},"skills":{"a":"12","b":"01"}}');
    expect([...state.days]).toEqual([['2026-12-25', new Map([['robot', 4]])]]);
    expect([...state.games.keys()]).toEqual(['robot']);
    expect([...state.skills]).toEqual([['b', '01']]);
  });
});

describe('まとめ', () => {
  test('10問より少ないうちは決めつけず、たまったら割合で分ける', () => {
    const state = empty();
    answers(state, 'shop.exact', '1'.repeat(9));
    answers(state, 'shop.change', '0000011111');
    answers(state, 'quiz.add', '11111');
    answers(state, 'quiz.addPicture', '11101');
    answers(state, 'train.link', '1101101101');
    const names = Object.fromEntries(Object.entries(Report.skillsOf(state)).map(([k, rows]) => [k, rows.map((r) => r.name)]));
    expect(names).toEqual({ good: ['たし算'], steady: ['しりとり'], hard: ['おつり'], few: ['お金をちょうど払う'] });
  });

  test('記録をはじめる前の日は 0分ではなく、分からない日になる', () => {
    const state = empty();
    History.addTime(state, 'shop', 90, '2026-12-30');
    const week = Report.weekOf(state, '2027-01-01');
    expect(week.map((d) => d.seconds)).toEqual([null, null, null, null, 90, 0, 0]);
    expect(week.at(-1)).toMatchObject({ day: '2027-01-01', label: '金' });
    expect(Report.weekOf(empty(), '2027-01-01').every((d) => d.seconds === null)).toBe(true);
  });

  test('前からある記録だけでも、遊んだゲームと進みぐあいが分かる', () => {
    const read = reader({
      playedGames: '["games/rhythm/"]', robotGame: '{"cleared":{"go-1":2},"random":1}', japanMapFound: '[37,38]', snakeBest: '42',
      shopSave: '{"v":1,"level":5,"sales":12,"stage":2,"decorations":[],"gifts":[]}', storySave: '{', dressUpSave: 'null', animalExplorer: '{"finds":3}',
    });
    const { played, unplayed } = Report.gamesOf(empty(), read);
    expect(played.map((g) => g.id).sort()).toEqual(['japan_map', 'rhythm', 'robot', 'shop', 'snake']);
    expect(played.every((g) => g.last === null && g.seconds === 0)).toBe(true);
    expect(played.find((g) => g.id === 'robot').progress).toEqual(['解いた面 2']);
    expect(played.length + unplayed.length).toBe(Report.GAMES.length);
  });

  test('まちがえた問題は、クイズで出たものと同じ問題になる', () => {
    const state = Quiz.createState();
    Quiz.chooseStart(state, 'medium', () => 0.5);
    state.eggChoice = [1, 2, 3];
    Quiz.solve(state, { area: 'kazu', level: 3, seed: 123 }, false);
    const { text, done } = Questions.make('kazu', 3, 123);
    expect(Report.reviewsOf(reader({ eggQuizSave: JSON.stringify(state) }))).toEqual([{ text, done }]);
    expect(Report.reviewsOf(reader({}))).toEqual([]);
  });

  test('苦戦している分野を先に、つぎに まだ遊んでいないゲームをすすめる', () => {
    const state = empty();
    answers(state, 'shop.change', '0'.repeat(10));
    const plans = Report.plansOf(Report.skillsOf(state), Report.GAMES.filter((g) => g.id === 'story'));
    expect(plans.map((p) => p.game.id)).toEqual(['shop', 'story']);
  });

  test('時間の書き方', () => {
    expect([0, 20, 60, 3600, 5400].map(Report.minutes)).toEqual(['0分', '1分未満', '1分', '1時間', '1時間30分']);
  });
});

describe('入れ忘れがない', () => {
  test('すべてのゲームが、トップページと同じ名前でのっている', () => {
    expect(Report.GAMES.map((g) => g.id).sort()).toEqual(fs.readdirSync(path.join(ROOT, 'games')).sort());
    const home = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replaceAll('&#8203;', '');
    for (const { id, name, icon } of Report.GAMES) {
      const card = home.split(`href="games/${id}/"`)[1].split('</a>')[0];
      expect(card).toContain(`>${name}<`);
      expect(card).toContain(`>${icon}<`);
    }
  });

  test('クイズに出る どの種類の問題も、分野に入っている', () => {
    const ids = Report.SKILLS.flatMap((s) => s.ids);
    expect(new Set(ids).size).toBe(ids.length);
    const kinds = new Set();
    for (const area of Questions.AREAS) {
      for (let level = 1; level <= Questions.MAX_LEVEL; level++) {
        for (let seed = 0; seed < 300; seed++) kinds.add(`quiz.${Questions.make(area, level, seed).kind}`);
      }
    }
    expect([...kinds].sort()).toEqual(ids.filter((id) => id.startsWith('quiz.')).sort());
  });
});
