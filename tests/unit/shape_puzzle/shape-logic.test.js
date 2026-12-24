/**
 * @jest-environment node
 */
'use strict';

const fc = require('fast-check');
const Logic = require('../../../games/shape_puzzle/logic');
const { BOXES } = require('../../../games/shape_puzzle/pictures');
const { seededRng } = require('../helpers/seeded-rng');

const pictures = BOXES.flatMap((box) => box.pictures.map((p) => ({ ...p, kinds: box.kinds, cells: Logic.cellsOf(...p.points) })));
const byId = (id) => pictures.find((p) => p.id === id);
const sorted = (list) => [...list].sort();
const numbers = (list) => [...list].sort((a, b) => a - b);

/** ならべ方が、かさならず、はみ出さず、ピースを ぜんぶ使って うめているか */
function expectExact(cells, kinds, model) {
  expect(sorted(model.map((p) => p.kind))).toEqual(sorted(kinds));
  expect(numbers(model.flatMap(Logic.covered))).toEqual(numbers(cells));
}

describe('えの データ', () => {
  test.each(pictures.map((p) => [p.name, p]))('%s は、はこの ピースで ぴったり うまる', (_, picture) => {
    const model = Logic.solve(new Set(picture.cells), picture.kinds);
    expect(model).not.toBeNull();
    expectExact(picture.cells, picture.kinds, model);
  });

  test('id は かさならず、なまえは 漢字も英語もない', () => {
    expect(new Set(pictures.map((p) => p.id)).size).toBe(pictures.length);
    pictures.forEach((p) => expect(p.name).toMatch(/^[ぁ-んァ-ヶー ]+$/));
  });

  test('おなじ はこの えは、どれも ちがう形', () => {
    BOXES.forEach((box) => {
      const shapes = box.pictures.map((p) => Logic.cellsOf(...p.points).join());
      expect(new Set(shapes).size).toBe(shapes.length);
    });
  });
});

describe('はめる判定', () => {
  test('見本と ちがう ならべ方でも、ぴったり うまれば ぜんぶ うまったことになる', () => {
    const { cells } = byId('present');
    const free = new Set(cells);
    const one = [{ kind: 'small', turn: 0, x: 0, y: 0 }, { kind: 'small', turn: 2, x: 0, y: 0 }];
    const two = [{ kind: 'small', turn: 1, x: 0, y: 0 }, { kind: 'small', turn: 3, x: 0, y: 0 }];
    [one, two].forEach((model) => {
      model.forEach((p) => expect(Logic.fits(free, p)).toBe(true));
      expect(Logic.freeCells(cells, model).size).toBe(0);
    });
    expect(Logic.covered(one[0])).not.toEqual(Logic.covered(two[0]));
  });

  test('かさなる所と はみ出す所には はまらない', () => {
    const { cells } = byId('bus');
    const square = { kind: 'square', turn: 0, x: 0, y: 0 };
    const free = Logic.freeCells(cells, [square]);
    expect(Logic.fits(free, square)).toBe(false);
    expect(Logic.fits(free, { ...square, x: 1 })).toBe(true);
    expect(Logic.fits(free, { ...square, x: 2 })).toBe(false);
    expect(Logic.fits(new Set(cells), { ...square, x: -1 })).toBe(false);
  });

  test('いちばん近い はまる所を えらび、とおければ はまらない', () => {
    const free = new Set(byId('bus').cells);
    expect(Logic.snap(free, 'square', 0, 0.7, 0.2, 0.8)).toEqual({ x: 1, y: 0 });
    expect(Logic.snap(free, 'square', 0, 0.3, 0.2, 0.8)).toEqual({ x: 0, y: 0 });
    expect(Logic.snap(free, 'square', 0, 2.5, 0, 0.8)).toBeNull();
  });

  test('まわして おなじ形は、1つに まとめる', () => {
    const counts = ['small', 'middle', 'big', 'square', 'slant', 'long', 'diamond'].map((kind) => Logic.turns(kind).length);
    expect(counts).toEqual([4, 4, 4, 1, 2, 2, 1]);
  });
});

describe('ヒント', () => {
  /** ヒントの とおりに うごかす */
  function follow(picture, placed) {
    const model = Logic.solve(new Set(picture.cells), picture.kinds);
    let now = placed;
    for (let step = 0; step < 20 && now.length < picture.kinds.length; step++) {
      const { place, remove } = Logic.hint(picture.cells, picture.kinds, now, model);
      now = place ? [...now, place] : now.filter((p) => !remove.includes(p));
    }
    return now;
  }

  test('どの えも、どんなに でたらめに置いたあとでも、ヒントの とおりで かんせいする', () => {
    fc.assert(fc.property(fc.constantFrom(...pictures), fc.integer(), (picture, seed) => {
      const rng = seededRng(seed);
      const placed = [];
      picture.kinds.forEach((kind) => {
        const piece = { kind, turn: Math.floor(rng() * Logic.turns(kind).length), x: Math.floor(rng() * 5), y: Math.floor(rng() * 4) };
        if (Logic.fits(Logic.freeCells(picture.cells, placed), piece)) placed.push(piece);
      });
      expectExact(picture.cells, picture.kinds, follow(picture, placed));
    }), { numRuns: 200 });
  });
});

describe('がったい', () => {
  /** kinds の ならべ方を ぜんぶ たどる */
  function everyAnswer(free, kinds, placed, visit) {
    if (kinds.length === 0) {
      visit(placed);
      return;
    }
    const first = Math.min(...free);
    new Set(kinds).forEach((kind) => {
      const rest = [...kinds];
      rest.splice(kinds.indexOf(kind), 1);
      Logic.turns(kind).forEach((_, turn) => {
        for (let y = 0; y < 5; y++) {
          for (let x = 0; x < 6; x++) {
            const piece = { kind, turn, x, y };
            if (Logic.fits(free, piece) && Logic.covered(piece).includes(first)) {
              everyAnswer(Logic.freeCells(free, [piece]), rest, [...placed, piece], visit);
            }
          }
        }
      });
    });
  }

  test('ずかんの がったいは、どれも どこかの えの 答えの中で 見つけられる', () => {
    const found = new Set();
    pictures.forEach(({ cells, kinds }) => everyAnswer(new Set(cells), kinds, [], (answer) => {
      answer.forEach((a, i) => answer.slice(i + 1).forEach((b) => found.add(Logic.combine(a, b)?.id)));
    }));
    const ids = Logic.recipes().map((r) => r.id);
    expect(ids.length).toBeGreaterThanOrEqual(9);
    expect(ids.filter((id) => !found.has(id))).toEqual([]);
  });

  test('はなれた ピースは がったいに ならない', () => {
    const small = { kind: 'small', turn: 0, x: 0, y: 0 };
    expect(Logic.combine(small, { ...small, turn: 2 }).id).toBe('small+small+square');
    expect(Logic.combine(small, { ...small, turn: 2, x: 2 })).toBeNull();
  });

  test('ずかんの絵は、2つの ピースで その形を つくっている', () => {
    Logic.recipes().forEach((recipe) => expect(Logic.combine(...Logic.split(recipe)).id).toBe(recipe.id));
  });
});

describe('おまかせ', () => {
  test('あなの あいた形と、かどだけで つながる形を 見分ける', () => {
    const square = (x, y) => [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]];
    const ring = [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2]].map(([x, y]) => square(x, y));
    expect(Logic.isPlain(Logic.cellsOf(square(0, 0), square(1, 0)))).toBe(true);
    expect(Logic.isPlain(Logic.cellsOf(...ring))).toBe(false);
    expect(Logic.isPlain(Logic.cellsOf(square(0, 0), square(1, 1)))).toBe(false);
  });

  test('いつも つながった形で、作った ならべ方で ぴったり うまる', () => {
    fc.assert(fc.property(fc.integer(), fc.integer({ min: 3, max: 5 }), (seed, count) => {
      const { cells, kinds, model } = Logic.randomPicture(count, seededRng(seed));
      expect(kinds).toHaveLength(count);
      expectExact(cells, kinds, model);
      expect(Logic.isPlain(cells)).toBe(true);
      expect(Logic.boxOf(cells)).toMatchObject({ x: 0, y: 0 });
    }), { numRuns: 300 });
  });
});
