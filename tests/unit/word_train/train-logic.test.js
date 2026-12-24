'use strict';

const { WORDS, END_WORDS } = require('../../../games/word_train/words.js');
const Logic = require('../../../games/word_train/logic.js');
const { seededRng } = require('../helpers/seeded-rng.js');

/*
 * ゲーム側の判定（headOf・routes など）は使わず、画面に出る ことばの文字だけを見て確かめる。
 * にごる音の表も、ここで べつに書いておく。
 */
const FAMILIES = ['かが', 'きぎ', 'くぐ', 'けげ', 'こご', 'さざ', 'しじ', 'すず', 'せぜ', 'そぞ', 'ただ', 'ちぢ', 'つづ',
  'てで', 'とど', 'はばぱ', 'ひびぴ', 'ふぶぷ', 'へべぺ', 'ほぼぽ'];
const confusing = (a, b) => a !== b && FAMILIES.some((f) => f.includes(a) && f.includes(b));
const end = (word) => word[word.length - 1];
const correct = (train, cards) => cards.filter((c) => c[0] === end(end(train)) && end(c) !== 'ん');
const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);

/** えきに つくまで遊ぶ。pick が、正しい絵のうち どれをえらぶかを決める */
function ride(state, rng, pick, check = () => {}) {
  for (let i = 0; !Logic.isArrived(state); i++) {
    if (i > 50) throw new Error('えきに つかない');
    check(state);
    const right = correct(state.train, state.cards);
    if (!right.length) throw new Error(`行き止まり: ${state.train.join('→')}`);
    if (Logic.choose(state, pick(right), rng) !== 'ok') throw new Error('正しい絵なのに つながらない');
  }
}

describe('ことば', () => {
  test('名前も絵も かさならず、ひらがなだけで書いてある', () => {
    const all = [...WORDS, ...END_WORDS];
    expect(new Set(all.map((w) => w.name)).size).toBe(all.length);
    expect(new Set(all.map((w) => w.picture)).size).toBe(all.length);
    all.forEach((w) => {
      expect(w.name).toMatch(/^[ぁ-ん]{2,6}$/);
      expect(w.picture).not.toBe('');
    });
  });

  test('つぎの文字が 人によってちがう ことばは ない（のばす音・小さい文字・を・ぢ・づ）', () => {
    [...WORDS, ...END_WORDS].forEach(({ name }) => {
      expect(name).not.toMatch(/[ーぁぃぅぇぉゃゅょっゎをぢづ]$/);
      expect(name).not.toMatch(/^.[ぁぃぅぇぉゃゅょ]/);
    });
  });

  test('「ん」で おわるのは、「ん」の なかまだけ', () => {
    expect(WORDS.filter((w) => end(w.name) === 'ん')).toEqual([]);
    expect(END_WORDS.filter((w) => end(w.name) !== 'ん')).toEqual([]);
  });
});

describe.each([['easy', 4], ['hard', 6]])('%s の 出題', (level, size) => {
  test.each([
    ['さいしょの絵', (right) => right[0]],
    ['さいごの絵', (right) => right[right.length - 1]],
  ])('どの列車も、正しい絵の %s を えらびつづけて えきまで行ける', (_, pick) => {
    for (const seed of SEEDS) {
      const rng = seededRng(seed);
      const state = Logic.createState(rng);
      Logic.setLevel(state, level, rng);
      for (let trip = 0; trip < 18; trip++) {
        ride(state, rng, pick, ({ cards, train }) => {
          // 何万回も通るので、expect は 1回に まとめる
          const traps = cards.filter((c) => end(c) === 'ん').length;
          const fair = new Set(cards).size === size
            && !cards.some((c) => train.includes(c) || confusing(c[0], end(end(train))))
            && traps <= (level === 'hard' ? 1 : 0);
          if (!fair) throw new Error(`出してはいけない絵がある: ${train.join('→')} / ${cards.join(' ')}`);
        });
        const { train } = state;
        expect(train).toHaveLength(Math.min(5 + trip, 20));
        expect(new Set(train).size).toBe(train.length);
        for (let i = 1; i < train.length; i++) expect(train[i][0]).toBe(end(train[i - 1]));
        Logic.arrive(state, rng);
      }
    }
  });
});

test('まちがえても 列車は へらず、のこりから えらびなおせる', () => {
  const rng = seededRng(3);
  const state = Logic.createState(rng);
  const before = [...state.train];
  const right = correct(state.train, state.cards);
  state.cards.filter((c) => !right.includes(c)).forEach((c) => expect(Logic.choose(state, c, rng)).toBe('miss'));
  expect(state.train).toEqual(before);
  expect(state.cards.sort()).toEqual(right.sort());
  expect(Logic.choose(state, right[0], rng)).toBe('ok');
});

test('「ん」で おわる絵は、文字があっていても つながらず、そのことを おしえる', () => {
  let seen = 0;
  for (const seed of SEEDS) {
    const rng = seededRng(seed);
    const state = Logic.createState(rng);
    Logic.setLevel(state, 'hard', rng);
    const trap = state.cards.find((c) => end(c) === 'ん');
    if (!trap) continue;
    seen += 1;
    expect(trap[0]).toBe(end(state.train[0]));
    expect(Logic.choose(state, trap, rng)).toBe('end');
    expect(state.train).toHaveLength(1);
  }
  expect(seen).toBeGreaterThan(0);
});

test('遊びつづければ、ずかんは ぜんぶ うまる', () => {
  const rng = seededRng(8);
  const state = Logic.createState(rng);
  for (let trip = 0; trip < 150 && state.found.length < WORDS.length; trip++) {
    ride(state, rng, (right) => right.find((c) => !state.found.includes(c)) || right[0]);
    Logic.arrive(state, rng);
  }
  expect(WORDS.map((w) => w.name).filter((n) => !state.found.includes(n))).toEqual([]);
});

test('うんてんしゅは 1かいごとに ふえ、みんな そろったあとも 遊べる', () => {
  const rng = seededRng(5);
  const state = Logic.createState(rng);
  const friends = Logic.DRIVERS.map(() => {
    ride(state, rng, (right) => right[0]);
    return Logic.arrive(state, rng);
  });
  expect(friends).toEqual([...Logic.DRIVERS.slice(1), null]);
  expect(Logic.driversOf(state)).toEqual(Logic.DRIVERS);
  expect(state.best).toBe(16);
});

describe('保存', () => {
  test('とちゅうの列車から つづけられて、そのまま えきまで行ける', () => {
    for (const seed of SEEDS) {
      const rng = seededRng(seed);
      const state = Logic.createState(rng);
      Logic.choose(state, correct(state.train, state.cards)[0], rng);
      const again = Logic.restore(Logic.serialize(state), rng);
      expect(again.train).toEqual(state.train);
      expect(again.found).toEqual(expect.arrayContaining(state.train));
      ride(again, rng, (right) => right[0]);
    }
  });

  test.each([
    null, '', '{', '[]', '{"found":3}',
    '{"found":[],"train":["ねこ","いぬ"],"route":["いか","かさ","さい"],"trips":0}',
    '{"found":["ないことば"],"train":["ないことば"],"route":[],"trips":-4,"driver":99,"level":"constructor"}',
  ])('こわれた保存 %s でも 遊べる', (text) => {
    const rng = seededRng(2);
    const state = Logic.restore(text, rng);
    expect(state.driver).toBe(0);
    ride(state, rng, (right) => right[0]);
    expect(state.train).toHaveLength(5);
  });
});
