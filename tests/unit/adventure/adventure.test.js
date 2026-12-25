/**
 * きょうの ぼうけんのテスト: 3つの えらび方、たからばこ、保存。
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const Adventure = require('../../../assets/js/adventure.js');

const ROOT = path.resolve(__dirname, '../../..');
const { GROUPS, TREASURES, PLACES } = Adventure;
const DAYS = Array.from({ length: 800 }, (_, i) => new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10));
const TODAY = '2026-12-25';
const fresh = (day = TODAY) => Adventure.restore(null, day);
const reload = (state, day = state.day) => Adventure.restore(JSON.stringify(state), day);
const playAll = (state) => state.games.forEach((game) => Adventure.play(state, game));

describe('きょうの3つの えらび方', () => {
  test('たまごクイズのほかの すべてのゲームが、どれか1つの なかまに入っている', () => {
    const games = fs.readdirSync(path.join(ROOT, 'games')).filter((name) => name !== 'learning_quiz');
    expect(GROUPS.flat().sort()).toEqual(games.sort());
  });

  test('どの日も、なかまごとに1つずつで、同じ日なら いつも同じ', () => {
    for (const day of DAYS) {
      const games = Adventure.pickGames(day);
      games.forEach((game, i) => expect(GROUPS.at(i)).toContain(game));
      expect(Adventure.pickGames(day)).toEqual(games);
    }
  });

  test('2日続けて同じゲームは出ず、いちばん大きい なかまの数の2ばいの日数で どのゲームも出る', () => {
    const span = Math.max(...GROUPS.map((group) => group.length)) * 2;
    const picks = DAYS.map(Adventure.pickGames);
    picks.slice(1).forEach((games, i) => games.forEach((game) => expect(picks.at(i)).not.toContain(game)));
    for (let i = 0; i + span <= picks.length; i++) {
      expect(new Set(picks.slice(i, i + span).flat()).size).toBe(GROUPS.flat().length);
    }
  });
});

describe('ごほうび', () => {
  test('3つ遊ぶと たからばこが1つ。同じゲームや ほかのゲームでは ふえない', () => {
    const state = fresh();
    const other = GROUPS.flat().find((game) => !state.games.includes(game));
    expect(Adventure.play(state, other)).toBe(false);
    expect(Adventure.play(state, state.games[0])).toBe(true);
    expect(Adventure.play(state, state.games[0])).toBe(false);
    expect(Adventure.openChest(state)).toBeNull();
    playAll(state);
    playAll(state);
    expect(state.chests).toBe(1);
    expect(Adventure.openChest(state)).toMatchObject({ id: 'shell', shiny: false, last: false });
    expect(state).toMatchObject({ chests: 0, treasures: 1 });
    expect(reload(state).done).toHaveLength(3);
  });

  test('あけなかった たからばこと 集めた たからは、何日休んでも なくならない', () => {
    const state = { ...fresh(), treasures: 4 };
    playAll(state);
    const later = reload(state, '2027-02-01');
    expect(later).toMatchObject({ day: '2027-02-01', done: [], chests: 1, treasures: 4 });
    expect(later.games).toEqual(Adventure.pickGames('2027-02-01'));
  });

  test('ばしょの さいごの たからで そろい、30この あとは きらきらになる', () => {
    const state = { ...fresh(), chests: 31 };
    const opened = Array.from({ length: 31 }, () => Adventure.openChest(state));
    expect(opened.slice(0, 30).map((item) => item.id)).toEqual(TREASURES.map((item) => item.id));
    expect(opened.map((item, i) => (item.last ? i : -1)).filter((i) => i >= 0)).toEqual([5, 11, 17, 23, 29]);
    expect(opened.map((item) => item.shiny).indexOf(true)).toBe(30);
  });

  test.each([[0, 0, 0], [1, 1, 0], [30, 1, 1], [31, 2, 1], [60, 2, 2], [95, 2, 2]])('%i こ集めたときの ちず', (count, first, last) => {
    const found = Adventure.mapOf(count).flatMap((place) => place.treasures).map((item) => item.found);
    expect([found.at(0), found.at(-1)]).toEqual([first, last]);
  });
});

describe('保存', () => {
  test('その日のうちは、保存した3つを使う', () => {
    const games = GROUPS.map((group) => group.find((game) => !Adventure.pickGames(TODAY).includes(game)));
    expect(reload({ ...fresh(), games, done: [games[1]] })).toMatchObject({ games, done: [games[1]] });
  });

  test.each(['', '{', 'null', '[]', '{"v":2,"treasures":9}'])('こわれた保存 %j は はじめから', (text) => {
    expect(Adventure.restore(text, TODAY)).toEqual(fresh());
  });

  test('一部だけ こわれていても、集めた たからは残る', () => {
    const state = Adventure.restore(JSON.stringify({ v: 1, day: TODAY, games: ['x', 'y', 'z'], done: 5, chests: -1, treasures: 7 }), TODAY);
    expect(state).toEqual({ ...fresh(), treasures: 7 });
  });
});

describe('ことば', () => {
  test.each(['ja', 'en'])('%s: たからと ばしょの ぜんぶに なまえがある', (lang) => {
    const { adventure } = JSON.parse(fs.readFileSync(path.join(ROOT, `assets/lang/${lang}.json`), 'utf8'));
    expect(Object.keys(adventure.places)).toEqual(PLACES.map((place) => place.id));
    expect(Object.keys(adventure.treasures)).toEqual(TREASURES.map((item) => item.id));
    if (lang === 'ja') expect(JSON.stringify(Object.values(adventure.treasures))).not.toMatch(/[一-龠]/);
  });
});
