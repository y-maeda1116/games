/**
 * たまごクイズの進みぐあいのテスト（毎日のながれ・レベル・保存）。
 */
const fc = require('fast-check');
const Logic = require('../../../games/learning_quiz/logic');
const Friends = require('../../../games/learning_quiz/friends');
const { seededRng } = require('../helpers/seeded-rng');

const D1 = '2026-01-31';
const D2 = '2026-02-01';

function started(start = 'easy') {
  const rng = seededRng(1);
  const state = Logic.createState();
  Logic.chooseStart(state, start, rng);
  Logic.chooseEgg(state, state.eggChoice[0], D1);
  return { state, rng };
}
/** さいしょの たんけんを おえて、つぎの たまごを えらんだところ */
function afterFirstDay() {
  const { state, rng } = started();
  Logic.finishRound(state, D1, rng);
  Logic.chooseEgg(state, state.eggChoice[1], D1);
  return { state, rng };
}
const play = (state, area, firstTries) => firstTries.map((ok, seed) => Logic.solve(state, { area, level: Logic.skillOf(state, area).level, seed }, ok));

describe('毎日のながれ', () => {
  test('さいしょの たまごは、その日の たんけんの あとに うまれ、つぎの たまごを えらべる', () => {
    const { state, rng } = started();
    const { id } = state.egg;
    expect(Logic.canHatch(state, D1)).toBe(false);
    expect(Logic.dailyReady(state, D1)).toBe(true);
    const result = Logic.finishRound(state, D1, rng);
    expect(result).toMatchObject({ born: id, foundEgg: true });
    expect(state.friends).toEqual([{ id, food: 0 }]);
    expect(state.eggChoice).toHaveLength(3);
    expect(state.eggChoice).not.toContain(id);
  });

  test('2こめからは つぎの日に うまれる。同じ日に 何回あそんでも たまごは 1つ', () => {
    const { state, rng } = afterFirstDay();
    expect(Logic.canHatch(state, D1)).toBe(false);
    expect(Logic.dailyReady(state, D1)).toBe(false);
    expect(Logic.finishRound(state, D1, rng)).toMatchObject({ born: null, foundEgg: false });
    expect(state.eggChoice).toBeNull();
    expect(Logic.canHatch(state, D2)).toBe(true);
    Logic.hatch(state);
    expect(state.friends).toHaveLength(2);
    expect(Logic.dailyReady(state, D2)).toBe(true);
  });

  test('何日 休んでも、たまごは まっていて、なにも へらない', () => {
    const { state } = afterFirstDay();
    play(state, 'kazu', [true, true, false]);
    const before = JSON.stringify(state);
    expect(Logic.canHatch(state, '2027-01-01')).toBe(true);
    expect(JSON.stringify(state)).toBe(before);
  });

  test('毎日あそぶと 30日で みんな そろい、そのあと きらきらの子が出て、ぜんぶ そろっても 遊べる', () => {
    const { state, rng } = started();
    Logic.finishRound(state, 'day-0', rng);
    let day = 0;
    while (state.eggChoice) {
      Logic.chooseEgg(state, state.eggChoice.at(-1), `day-${day}`);
      day += 1;
      expect(Logic.canHatch(state, `day-${day}`)).toBe(true);
      const id = Logic.hatch(state);
      expect(Friends.isShiny(id)).toBe(state.friends.length > Logic.KIND_COUNT);
      Logic.finishRound(state, `day-${day}`, rng);
    }
    expect(new Set(state.friends.map((f) => f.id)).size).toBe(Logic.KIND_COUNT * 2);
    expect(state.garden).toHaveLength(Logic.GARDEN_MAX);
    expect(Logic.dailyReady(state, `day-${day}`)).toBe(false);
    expect(Logic.dailyReady(state, `day-${day + 1}`)).toBe(true);
    expect(Logic.finishRound(state, `day-${day + 1}`, rng)).toMatchObject({ foundEgg: false, allFound: true });
  });

  test('日付は その土地の夜0時で かわる', () => {
    expect(Logic.dayOf(new Date(2026, 0, 31, 23, 59))).toBe(D1);
    expect(Logic.dayOf(new Date(2026, 1, 1, 0, 0))).toBe(D2);
  });

  test('1日に 3回あそんだら、休むように すすめる', () => {
    const { state, rng } = afterFirstDay();
    expect(Logic.finishRound(state, D1, rng).rest).toBe(false);
    expect(Logic.finishRound(state, D1, rng).rest).toBe(true);
  });
});

describe('問題とレベル', () => {
  test.each([['easy', 1], ['medium', 3], ['hard', 5]])('%s は レベル%i から', (start, level) => {
    const { state } = started(start);
    expect(Object.values(state.skills).map((s) => s.level)).toEqual([level, level, level]);
  });

  test('4回つづけて 1回でできると レベルが上がり、ほかの分野は かわらない', () => {
    const { state } = started();
    expect(play(state, 'kazu', [true, true, true, true]).map((r) => r.levelUp)).toEqual([false, false, false, true]);
    expect(state.skills.kazu.level).toBe(2);
    expect(state.skills.kotoba.level).toBe(1);
  });

  test('3回つづけて まよったら そっと 下がる。1より下には ならない', () => {
    const { state } = started('medium');
    play(state, 'tokei', [false, false, false]);
    expect(state.skills.tokei.level).toBe(2);
    play(state, 'tokei', Array(9).fill(false));
    expect(state.skills.tokei.level).toBe(1);
  });

  test('まちがえても ごはんは もらえて、その問題は つぎの たんけんで もう一度 出る。できたら 消える', () => {
    const { state, rng } = started();
    const [first] = Logic.createRound(state, null, rng);
    Logic.solve(state, first.source, false);
    expect([state.food, state.stars]).toEqual([1, 0]);
    const again = Logic.createRound(state, null, rng).filter((item) => item.source.review);
    expect(again).toHaveLength(1);
    expect(again[0].question).toEqual(first.question);
    Logic.solve(state, again[0].source, true);
    expect(state.review).toEqual([]);
  });

  test('1回の たんけんに 同じ問題は 出ない。えらんだ分野だけが 出る', () => {
    fc.assert(fc.property(fc.integer(), fc.constantFrom('easy', 'medium', 'hard'), fc.constantFrom(null, 'kotoba', 'kazu', 'tokei'), (seed, start, area) => {
      const { state } = started(start);
      const items = Logic.createRound(state, area, seededRng(seed));
      expect(items).toHaveLength(Logic.ROUND);
      expect(new Set(items.map((i) => i.question.key)).size).toBe(Logic.ROUND);
      if (area) expect(items.every((i) => i.question.area === area)).toBe(true);
      else expect(new Set(items.map((i) => i.question.area)).size).toBe(3);
    }));
  });
});

describe('ともだちと にわ', () => {
  test('ごはんを あげると 大きくなり、おとなに なったら ごはんは へらない', () => {
    const { state } = afterFirstDay();
    const { id } = state.friends[0];
    state.food = 100;
    const grew = Array.from({ length: 20 }, () => Logic.feed(state, id)).flatMap((r, i) => (r.grew ? [i + 1] : []));
    expect(grew).toEqual([6, 16]);
    expect(state.food).toBe(84);
    expect(Logic.stageOf(state.friends[0].food)).toBe(3);
  });

  test('ほしが たまると かざりが ふえる', () => {
    expect(Logic.decorations(4)).toEqual([]);
    expect(Logic.decorations(5)).toEqual(['🌷']);
    expect(Logic.nextDecoration(5)).toMatchObject({ emoji: '🌳', left: 7 });
    expect(Logic.nextDecoration(100000)).toBeNull();
  });

  test('ともだちは 30しゅるい いて、名前も絵も みんな ちがう', () => {
    expect(Friends.KINDS).toHaveLength(Logic.KIND_COUNT);
    expect(new Set(Friends.KINDS.map((k) => k.name)).size).toBe(Logic.KIND_COUNT);
    const ids = Array.from({ length: Logic.KIND_COUNT * 2 }, (_, i) => i);
    for (const stage of [1, 2, 3]) expect(new Set(ids.map((id) => Friends.friendSvg(id, stage))).size).toBe(ids.length);
    expect(Friends.KINDS.map((k) => k.name + k.talk).join('')).not.toMatch(/\p{Script=Han}/u);
  });
});

describe('保存', () => {
  test('保存して 読みなおしても 同じ', () => {
    const { state } = afterFirstDay();
    play(state, 'kotoba', [true, false, true]);
    state.spots = { egg: [0.2, 0.3] };
    expect(Logic.restore(JSON.stringify(state))).toEqual(state);
  });

  test('こわれた きろくでも 遊べる形に もどる', () => {
    fc.assert(fc.property(fc.anything(), fc.constantFrom(...Object.keys(Logic.createState())), (junk, key) => {
      const { state } = afterFirstDay();
      const text = JSON.stringify({ ...state, [key]: junk });
      const restored = Logic.restore(text);
      expect(Logic.restore(JSON.stringify(restored))).toEqual(restored);
      if (restored.start) Logic.createRound(restored, null, seededRng(1));
    }));
    for (const text of [null, '', '{', '[]', 'null', '{"v":2}']) expect(Logic.restore(text)).toEqual(Logic.createState());
  });
});
