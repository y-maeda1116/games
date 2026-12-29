const Dice = require('../../../assets/js/dice');
const { seededRng } = require('../helpers/seeded-rng');

const LIST = Object.freeze(Array.from({ length: 20 }, (_, i) => i));

describe('pick', () => {
  test('乱数の はしでも、ならびの中から えらぶ', () => {
    expect(Dice.pick(LIST, () => 0)).toBe(0);
    expect(Dice.pick(LIST, () => 0.999999)).toBe(19);
  });
  test('からっぽなら undefined', () => {
    expect(Dice.pick([], () => 0.5)).toBeUndefined();
  });
});

describe('sample', () => {
  test('かさならないように えらぶ', () => {
    const chosen = Dice.sample(LIST, 8, seededRng(1));
    expect(chosen).toHaveLength(8);
    expect(new Set(chosen).size).toBe(8);
    chosen.forEach((n) => expect(LIST).toContain(n));
  });
  test('たりなければ あるだけ', () => {
    expect(Dice.sample([1, 2], 5, seededRng(1)).sort()).toEqual([1, 2]);
  });
});

describe('shuffle', () => {
  test('もとの ならびを かえずに、同じ中身を まぜて返す', () => {
    const result = Dice.shuffle(LIST, seededRng(1));
    expect(result).not.toEqual([...LIST]);
    expect([...result].sort((a, b) => a - b)).toEqual([...LIST]);
  });
  test('同じ種なら 同じならび', () => {
    expect(Dice.shuffle(LIST, seededRng(7))).toEqual(Dice.shuffle(LIST, seededRng(7)));
  });
  test('からっぽと 1つだけ', () => {
    expect(Dice.shuffle([])).toEqual([]);
    expect(Dice.shuffle([42])).toEqual([42]);
  });
  test('どの ならびも おなじくらい出る', () => {
    const rng = seededRng(3);
    const counts = new Map();
    for (let i = 0; i < 6000; i++) {
      const key = Dice.shuffle(['a', 'b', 'c'], rng).join('');
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    expect(counts.size).toBe(6);
    counts.forEach((count) => expect(Math.abs(count - 1000)).toBeLessThan(150));
  });
});
