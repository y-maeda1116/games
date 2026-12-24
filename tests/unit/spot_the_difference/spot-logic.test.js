/**
 * @jest-environment node
 */
'use strict';

const fc = require('fast-check');
const Logic = require('../../../games/spot_the_difference/logic');
const { seededRng } = require('../helpers/seeded-rng');

const sceneArb = fc.nat(Logic.SCENES.length - 1);
const levelArb = fc.constantFrom(...Logic.LEVELS.keys());

describe('まちがいさがしの絵', () => {
  test('まちがいの数は むずかしさどおりで、説明のあるマスだけ左右がちがう', () => {
    fc.assert(fc.property(sceneArb, levelArb, fc.integer(), (scene, level, seed) => {
      const { cells, count } = Logic.createPicture(scene, level, seededRng(seed));
      expect(cells).toHaveLength(Logic.COLS * Logic.ROWS);
      expect(count).toBe(Logic.LEVELS.get(level));
      const wrong = cells.filter((c) => c.left.emoji !== c.right.emoji || c.left.look !== c.right.look);
      expect(wrong).toHaveLength(count);
      expect(wrong).toEqual(cells.filter((c) => c.difference));
    }), { numRuns: 500 });
  });

  test('1まいめの絵に、同じものは2つ出ない（どれが まちがいか まよわない）', () => {
    fc.assert(fc.property(sceneArb, levelArb, fc.integer(), (scene, level, seed) => {
      const { cells } = Logic.createPicture(scene, level, seededRng(seed));
      expect(new Set(cells.map((c) => c.left.emoji)).size).toBe(cells.length);
    }));
  });

  test('ことばは ひらがなと カタカナだけ', () => {
    const words = Logic.SCENES.flatMap((s) => [s.name, ...[...s.top, ...s.bottom].map(([, name]) => name)]);
    words.forEach((word) => expect(word).toMatch(/^[ぁ-んァ-ヶー ]+$/));
  });
});
