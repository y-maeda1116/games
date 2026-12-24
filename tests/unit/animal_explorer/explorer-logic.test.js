/**
 * @jest-environment node
 */
'use strict';

const Logic = require('../../../games/animal_explorer/logic');
const Art = require('../../../games/animal_explorer/art');
const { ANIMALS, PLACES, PRINT_NAMES, animalsIn } = require('../../../games/animal_explorer/animals');
const { seededRng } = require('../helpers/seeded-rng');

const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1);
const IDS = ANIMALS.map((a) => a.id);
const withFinds = (id, count) => {
  const state = Logic.createState();
  for (let i = 0; i < count; i++) Logic.find(state, id);
  return state;
};
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

describe('いきものと クイズ', () => {
  const facts = ANIMALS.flatMap((a) => a.facts.map((fact, i) => [`${a.name} ${i + 1}`, a, fact]));

  test('どの場所にも、1かいで さがす数より多い いきものがいる', () => {
    expect(new Set(IDS).size).toBe(IDS.length);
    PLACES.forEach((place) => expect(animalsIn(place.id).length).toBeGreaterThan(3));
  });

  test.each(facts)('%s: 正解は1つで、3つとも ちがう ことばと絵', (_, a, fact) => {
    const options = [fact.a, ...fact.wrong];
    expect(options).toHaveLength(3);
    expect(new Set(options.map(([icon]) => icon)).size).toBe(3);
    expect(new Set(options.map(([, label]) => label)).size).toBe(3);
  });

  test('漢字が ない', () => {
    expect(JSON.stringify([ANIMALS, PLACES, [...PRINT_NAMES], Logic.RANKS])).not.toMatch(/[一-龠]/);
  });

  // 食べものを きく いきものが、資料で「食べる」と たしかめられた もの。まちがいの選択肢に 入れてはいけない
  const DIET = new Map(Object.entries({
    usagi: ['くさや きのめ', 'くさ', 'はっぱ'],
    nanafushi: ['はっぱ'],
    mogura: ['みみず', 'ほかの むし'],
    kamakiri: ['ほかの むし'],
    kawasemi: ['さかな', 'ほかの むし'],
    mizukamakiri: ['ちいさな いきもの', 'さかな', 'ほかの むし'],
    fukurou: ['ねずみ', 'ほかの むし', 'とり'],
    koumori: ['とんでいる むし', 'ほかの むし'],
  }));
  test('食べものの問題は、たしかめた いきものだけに出し、食べるものを まちがいに しない', () => {
    const asked = ANIMALS.filter((a) => a.facts.some((f) => f.q.includes('たべる')));
    expect(asked.map((a) => a.id).sort()).toEqual([...DIET.keys()].sort());
    for (const a of asked) {
      const fact = a.facts.find((f) => f.q.includes('たべる'));
      expect(DIET.get(a.id)).toContain(fact.a[1]);
      fact.wrong.forEach(([, label]) => expect(DIET.get(a.id)).not.toContain(label));
    }
  });

  test('つかう絵が ぜんぶ ある', () => {
    expect([...Art.ANIMAL_IDS].sort()).toEqual([...IDS].sort());
    ANIMALS.forEach((a) => {
      if (a.way === 'track') expect(Art.PRINT_IDS).toContain(a.print);
      [a.spot, a.decoy].filter(Boolean).forEach((kind) => expect(Art.PROP_IDS).toContain(kind));
      expect(Art.backgroundFor(a)).toContain('<svg');
    });
    PRINT_NAMES.forEach((_, print) => expect(Art.PRINT_IDS).toContain(print));
  });
});

describe('さがす場面', () => {
  const cases = IDS.flatMap((id) => [0, 1, 2].map((level) => [id, level]));

  test.each(cases)('%s（むずかしさ %i）: いる場所は1つで、画面の中に 重ならずに ならぶ', (id, level) => {
    for (const seed of SEEDS) {
      const round = Logic.createRound(withFinds(id, level), id, seededRng(seed));
      expect(round.level).toBe(level);
      expect(round.spots.filter((s) => s.target)).toHaveLength(1);
      round.spots.forEach((a, i) => {
        expect(a.x).toBeGreaterThan(30);
        expect(a.x).toBeLessThan(Logic.WIDTH - 30);
        expect(a.y).toBeGreaterThan(80);
        expect(a.y).toBeLessThan(Logic.HEIGHT - 30);
        round.spots.slice(i + 1).forEach((b) => expect(distance(a, b)).toBeGreaterThan(60));
      });
    }
  });

  test.each(ANIMALS.filter((a) => a.way === 'track').map((a) => [a.id, a]))('%s: あとは 1しゅるいずつで、目あての あとは とぎれず 着く', (id, animal) => {
    for (const seed of SEEDS) {
      const { spots } = Logic.createRound(withFinds(id, seed % 3), id, seededRng(seed));
      expect(new Set(spots.map((s) => s.print)).size).toBe(spots.length);
      const target = spots.find((s) => s.target);
      expect(target.print).toBe(animal.print);
      target.prints.forEach((mark, i) => {
        if (i) expect(distance(mark, target.prints[i - 1])).toBeLessThan(48);
      });
      expect(distance(target.prints.at(-1), target)).toBeLessThan(95);
      // ほかの あとも、3つより多く のこっている（とぎれても たどれる）
      spots.forEach((s) => expect(s.prints.length).toBeGreaterThan(3));
    }
  });

  test('かるがもの みちには、みずかきの ない からすの あとが まざる', () => {
    SEEDS.forEach((seed) => {
      const { spots } = Logic.createRound(Logic.createState(), 'karugamo', seededRng(seed));
      expect(spots.map((s) => s.print)).toContain('karasu');
    });
  });

  test('こえは いる場所で いちばん大きく、はなれるほど 小さい', () => {
    for (const seed of SEEDS) {
      const round = Logic.createRound(Logic.createState(), 'uguisu', seededRng(seed));
      const target = round.spots.find((s) => s.target);
      const byDistance = [...round.spots].sort((a, b) => distance(a, target) - distance(b, target));
      const loud = byDistance.map((s) => Logic.loudness(round, s));
      expect(loud[0]).toBe(1);
      loud.slice(1).forEach((value, i) => expect(value).toBeLessThanOrEqual(loud[i]));
    }
  });
});

describe('たんけんと ずかん', () => {
  test('まだ見つけていない いきものから出る。2かい行けば その場所は ぜんぶ見つかる', () => {
    for (const { id: place } of PLACES) {
      const state = Logic.createState();
      const rng = seededRng(7);
      for (let i = 0; i < 2; i++) {
        const plan = Logic.planOuting(state, place, rng);
        expect(new Set(plan).size).toBe(3);
        plan.forEach((id) => Logic.find(state, id));
      }
      animalsIn(place).forEach((a) => expect(Logic.findsOf(state, a.id)).toBeGreaterThan(0));
    }
  });

  test('わかっていない ことから きき、ぜんぶ うまると いちばん上の 称号になる', () => {
    const state = Logic.createState();
    const rng = seededRng(3);
    for (const id of IDS) {
      expect(Logic.find(state, id)).toBe(true);
      expect(Logic.find(state, id)).toBe(false);
      const first = Logic.ask(state, id, rng);
      expect(first.options.filter((o) => o.right)).toHaveLength(1);
      expect(Logic.learn(state, first)).toBe(true);
      const second = Logic.ask(state, id, rng);
      expect(second.index).not.toBe(first.index);
      expect(Logic.learn(state, second)).toBe(true);
      expect(Logic.learn(state, Logic.ask(state, id, rng))).toBe(false);
    }
    expect(Logic.stars(state)).toBe(Logic.RANKS.at(-1).need);
    expect(Logic.rankOf(state)).toBe(Logic.RANKS.at(-1));
    expect(Logic.nextRank(state)).toBeNull();
    const again = Logic.restore(Logic.serialize(state));
    expect(Logic.serialize(again)).toBe(Logic.serialize(state));
  });

  test.each([null, '', '{', '5', '{"finds":3}', '{"finds":[["usagi","x"],["dragon",2]],"known":[["shika",[0]]]}'])('こわれた記録 %s は はじめから', (text) => {
    expect(Logic.stars(Logic.restore(text))).toBe(0);
  });
});
