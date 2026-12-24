/**
 * @jest-environment node
 */
'use strict';

const fc = require('fast-check');
const Logic = require('../../../games/japan_map/logic');
const { INSET } = require('../../../games/japan_map/shapes');
const { seededRng } = require('../helpers/seeded-rng');

// 陸で となりあう県（都道府県コードの順）。県の形を とりちがえると、ここで合わなくなる
const NEIGHBORS = [
  [], [3, 5], [2, 4, 5], [3, 5, 6, 7], [2, 3, 4, 6], [4, 5, 7, 15], [4, 6, 8, 9, 10, 15],
  [7, 9, 11, 12], [7, 8, 10, 11], [7, 9, 11, 15, 20], [8, 9, 10, 12, 13, 19, 20], [8, 11, 13], [11, 12, 14, 19], [13, 19, 22],
  [6, 7, 10, 16, 20], [15, 17, 20, 21], [16, 18, 21], [17, 21, 25, 26], [11, 13, 14, 20, 22],
  [10, 11, 15, 16, 19, 21, 22, 23], [16, 17, 18, 20, 23, 24, 25], [14, 19, 20, 23], [20, 21, 22, 24],
  [21, 23, 25, 26, 29, 30], [18, 21, 24, 26], [18, 24, 25, 27, 28, 29], [26, 28, 29, 30], [26, 27, 31, 33], [24, 26, 27, 30], [24, 27, 29],
  [28, 32, 33, 34], [31, 34, 35], [28, 31, 34], [31, 32, 33, 35], [32, 34],
  [37, 38, 39], [36, 38], [36, 37, 39], [36, 38],
  [41, 43, 44], [40, 42], [41], [40, 44, 45, 46], [40, 43, 45], [43, 44, 46], [43, 45], [],
];

// 県庁のある所 [北緯, 東経]（およその場所）。沖縄県は わくの中に うつしてあるので、下で べつに見る
const OFFICES = [
  [43.06, 141.35], [40.82, 140.74], [39.70, 141.15], [38.27, 140.87], [39.72, 140.10], [38.24, 140.36], [37.75, 140.47],
  [36.34, 140.45], [36.57, 139.88], [36.39, 139.06], [35.86, 139.65], [35.60, 140.12], [35.69, 139.69], [35.45, 139.64],
  [37.90, 139.02], [36.70, 137.21], [36.59, 136.63], [36.07, 136.22], [35.66, 138.57], [36.65, 138.18], [35.39, 136.72],
  [34.98, 138.38], [35.18, 136.91], [34.73, 136.51], [35.00, 135.87], [35.02, 135.76], [34.69, 135.52], [34.69, 135.18],
  [34.69, 135.83], [34.23, 135.17], [35.50, 134.24], [35.47, 133.05], [34.66, 133.93], [34.40, 132.46], [34.19, 131.47],
  [34.07, 134.56], [34.34, 134.04], [33.84, 132.77], [33.56, 133.53], [33.61, 130.42], [33.25, 130.30], [32.74, 129.87],
  [32.79, 130.74], [33.24, 131.61], [31.91, 131.42], [31.56, 130.56],
];
const mercator = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * (180 / Math.PI);
const toMap = ([lat, lon]) => [(lon - 128) * 200, (mercator(46) - mercator(lat)) * 200];

describe('地図の形', () => {
  test('となりあう県が、ほんとうの日本と同じ', () => {
    const corners = Logic.prefectures.map((p) => new Set(p.rings.flat().map(String)));
    const actual = corners.map((mine, i) => corners.flatMap((other, j) => (
      i !== j && [...mine].filter((point) => other.has(point)).length > 1 ? [j + 1] : [])));
    expect(actual).toEqual(NEIGHBORS);
  });

  test('県庁のある所は、その県の形の中か、すぐそば（海ぞいの まるめ）にある', () => {
    OFFICES.forEach((office, i) => {
      const point = toMap(office);
      const own = Logic.prefecture(i + 1);
      const isNear = Logic.inside(own.rings, point) || own.rings.flat().some(([x, y]) => Math.hypot(x - point[0], y - point[1]) < 12);
      expect([own.kanji, isNear]).toEqual([own.kanji, true]);
      const others = Logic.prefectures.filter((p) => p !== own && Logic.inside(p.rings, point));
      expect(others.map((p) => p.kanji)).toEqual([]);
    });
  });

  test('沖縄県は わくの中にあり、ほかの県は わくに かからない', () => {
    const [x, y, w, h] = INSET;
    const isIn = ([px, py]) => px > x && px < x + w && py > y && py < y + h;
    expect(Logic.prefecture(47).rings.flat().every(isIn)).toBe(true);
    expect(Logic.prefectures.slice(0, 46).flatMap((p) => p.rings.flat()).some(isIn)).toBe(false);
  });

  test('となりの県とは ちがう色', () => {
    NEIGHBORS.forEach((codes, i) => codes.forEach((code) => {
      expect(Logic.prefecture(code).color).not.toBe(Logic.prefecture(i + 1).color);
    }));
  });

  test('ちほうの地図には、その ちほうの県が ぜんぶ入る', () => {
    Logic.REGIONS.forEach(({ codes }) => {
      const [x, y, w, h] = Logic.viewBox(codes);
      codes.flatMap((code) => Logic.prefecture(code).rings.flat()).forEach(([px, py]) => {
        expect(px > x && px < x + w && py > y && py < y + h).toBe(true);
      });
    });
  });
});

describe('はめる判定', () => {
  test('まん中に置けば どの県も はまり、小さな県も ゆびの太さの分は ずれてよい', () => {
    Logic.prefectures.forEach(({ rings, center }) => expect(Logic.inside(rings, center)).toBe(true)); // 絵も 海に出ない
    const [x, y] = Logic.prefecture(37).center; // 香川県
    expect(Logic.fits(37, [x, y - 48], 50)).toBe(true);
    expect(Logic.fits(37, [x, y - 200], 50)).toBe(false);
  });

  test('とおい県の まん中に置いても はまらず、正しい向きを教える', () => {
    const [kagawa, kochi] = [37, 39].map(Logic.prefecture);
    expect(Logic.fits(37, kochi.center, 40)).toBe(false);
    expect(Logic.direction(37, [kagawa.center[0], kochi.center[1]])).toBe('うえ');
    expect(Logic.direction(12, Logic.prefecture(14).center)).toBe('みぎ'); // 千葉は神奈川の みぎ
    expect(Logic.direction(35, Logic.prefecture(34).center)).toBe('ひだり'); // 山口は広島の ひだり
    expect(Logic.direction(46, Logic.prefecture(43).center)).toBe('した'); // 鹿児島は熊本の した
  });
});

describe('クイズ', () => {
  test('えらぶものは3つで、ぜんぶちがい、答えが入っている。同じ県は2回きかない', () => {
    const codesArb = fc.uniqueArray(fc.integer({ min: 1, max: 47 }), { minLength: 3, maxLength: 47 });
    fc.assert(fc.property(codesArb, fc.integer({ min: 1, max: 5 }), fc.integer(), (codes, count, seed) => {
      const questions = Logic.createQuiz(codes, count, seededRng(seed));
      expect(questions).toHaveLength(Math.min(count, codes.length));
      expect(new Set(questions.map((q) => q.answer)).size).toBe(questions.length);
      questions.forEach(({ answer, choices }) => {
        expect(new Set(choices).size).toBe(3);
        expect(choices).toContain(answer);
        choices.forEach((code) => expect(codes).toContain(code));
      });
    }));
  });
});
