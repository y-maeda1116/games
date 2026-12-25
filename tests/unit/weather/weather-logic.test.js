/**
 * おてんきしらべの 答えが正しいことのテスト。
 *
 * logic.js の計算をなぞると、同じ間違いを見のがす。そこで「子供が見るもの」（問題の文と、カレンダーの 1日ずつの おてんき）だけを読み、
 * 印を 1つずつ ならべて 答えを出し、正解とされる答えが それ1つだけなことを確かめる。
 */
const Logic = require('../../../games/weather/logic');
const Art = require('../../../games/weather/art');
const { seededRng } = require('../helpers/seeded-rng');

const TRIPS = Logic.LEVELS.flatMap((level) => Logic.PLACES.flatMap((place, p) => Array.from({ length: 150 }, (_, i) => (
  Logic.createTrip({ ...Logic.createState(), level: level.id }, place.id, seededRng(p * 1000 + i))))));
const NAMES = new Map(Logic.KINDS.map((kind) => [kind.name, kind.id]));

/** 1日ずつ 見て、その おてんきの日だけ 印を ならべる */
const marksOf = (days, name) => days.filter((day) => day === NAMES.get(name)).map(() => '○');

/** 2つの列から 1つずつ 同時に とっていき、のこった 印 */
function leftover(a, b) {
  const [left, right] = [[...a], [...b]];
  while (left.length && right.length) {
    left.pop();
    right.pop();
  }
  return { left, right };
}

/** 問題の文だけを読んで 答える。読めない文なら null */
function solve(text, { days, kinds }) {
  const names = [...NAMES].filter(([, id]) => kinds.includes(id)).map(([name]) => name);
  let m = text.match(/^いちばん (おおい|すくない) /);
  if (m) {
    const winners = names.filter((name) => names.every((other) => {
      const { left, right } = leftover(marksOf(days, name), marksOf(days, other));
      return other === name || (m[1] === 'おおい' ? left.length > 0 : right.length > 0);
    }));
    expect(winners).toHaveLength(1);
    return NAMES.get(winners[0]);
  }
  m = text.match(/^(.+?)は (.+?)より なんにち (おおい|すくない)？/);
  if (m) {
    const { left, right } = leftover(marksOf(days, m[1]), marksOf(days, m[2]));
    const [rest, none] = m[3] === 'おおい' ? [left, right] : [right, left];
    expect(none).toHaveLength(0);
    return rest.length;
  }
  m = text.match(/^(.+?)の ひと (.+?)の ひは .+あわせて/);
  if (m) return [...marksOf(days, m[1]), ...marksOf(days, m[2])].length;
  m = text.match(/^(.+?)の ひは .+を 1つ (?:つかう|たべる|のむ)よ。ぜんぶで/);
  return m ? marksOf(days, m[1]).length : null;
}

describe('よほう', () => {
  test('日数・おてんきの数が むずかしさの とおりで、グラフから はみ出さない', () => {
    for (const { days, kinds, level, place } of TRIPS) {
      expect(days.length).toBeGreaterThanOrEqual(level.days[0]);
      expect(days.length).toBeLessThanOrEqual(level.days[1]);
      expect(kinds).toHaveLength(level.kinds);
      expect(new Set(days)).toEqual(new Set(kinds));
      kinds.forEach((kind) => {
        expect(place.kinds).toContain(kind);
        expect(days.filter((day) => day === kind).length).toBeLessThanOrEqual(level.rows);
      });
    }
  });
});

describe('もんだい', () => {
  test('文を読んで 1つずつ数えた答えと、正解が いつも同じ', () => {
    const seen = new Set();
    for (const trip of TRIPS) {
      for (const task of trip.tasks) {
        const answer = solve(Logic.textOf(task), trip);
        expect(answer).not.toBeNull();
        expect([Logic.textOf(task), Logic.answerOf(task, trip)]).toEqual([Logic.textOf(task), answer]);
        if (!Logic.isChoice(task)) expect(answer).toBeGreaterThan(0);
        if (!Logic.isChoice(task)) expect(answer).toBeLessThanOrEqual(12);
        seen.add(task.type);
      }
    }
    expect([...seen].sort()).toEqual(['diff', 'least', 'less', 'most', 'pack', 'sum']);
  });

  test('ヒントに出る数も 正しく、2回めまでは 答えの数を言わない', () => {
    for (const trip of TRIPS) {
      for (const task of trip.tasks) {
        const answer = Logic.answerOf(task, trip);
        const wrongs = Logic.isChoice(task) ? trip.kinds.filter((kind) => kind !== answer) : [answer - 1, answer + 1].filter((n) => n > 0);
        for (const wrong of wrongs) {
          for (const misses of [1, 2]) {
            const hint = Logic.hintOf(task, wrong, trip, misses);
            const counts = [...hint.matchAll(/(\p{Script=Hiragana}+)は (\d+)にち/gu)];
            counts.forEach(([, name, n]) => expect(marksOf(trip.days, name)).toHaveLength(Number(n)));
            if (!Logic.isChoice(task)) expect(counts).toHaveLength(misses === 1 ? 0 : task.kinds.length);
            if (['pack', 'sum'].includes(task.type) && misses === 1) expect(hint).toContain(wrong < answer ? 'たりない' : 'あまっちゃう');
          }
        }
      }
    }
  });

  test('文に 漢字を つかわない', () => {
    const texts = TRIPS.flatMap((trip) => trip.tasks.map(Logic.textOf));
    const names = [...Logic.FINDS, ...Logic.PLACES, ...Logic.KINDS, ...Logic.LEVELS].map((x) => x.name);
    expect([...texts, ...names].join('')).not.toMatch(/[一-龠A-Za-z]/);
  });
});

describe('たびと みつけたもの', () => {
  test('かんたんでも、くり返せば すべての ばしょで ぜんぶ見つかる', () => {
    const state = Logic.createState();
    const random = seededRng(5);
    const opened = [];
    let count = 0;
    for (const place of Logic.PLACES) {
      expect(Logic.tripsToOpen(state, place)).toBe(0);
      while (place.finds.some((find) => !state.finds.includes(find.id))) {
        const trip = Logic.createTrip(state, place.id, random);
        trip.finds.forEach((find, i) => { if (find) expect(find.kind).toBe(trip.days.at(i)); });
        const news = Logic.endTrip(state, trip, false).opened;
        if (news) opened.push(news.id);
        count += 1;
        expect(count).toBeLessThan(80);
      }
    }
    expect(new Set(state.finds).size).toBe(state.finds.length);
    expect(state.finds).toHaveLength(Logic.FINDS.length);
    expect(opened).toEqual(Logic.PLACES.slice(2).map((place) => place.id));
  });

  test('つづけて 3回 できたら つぎの むずかしさを すすめ、まちがえても 何も へらない', () => {
    const state = Logic.createState();
    const go = (clean) => Logic.endTrip(state, Logic.createTrip(state, 'field', seededRng(state.trips)), clean).next?.id ?? null;
    expect([go(true), go(true), go(false), go(true), go(true), go(true)]).toEqual([null, null, null, null, null, 'medium']);
    expect(state).toMatchObject({ trips: 6, level: 'easy' });
    state.level = 'hard';
    expect([go(true), go(true), go(true)]).toEqual([null, null, null]);
  });
});

describe('保存と まいにちの きろく', () => {
  test('保存して 読み直しても 同じ。こわれた所だけ 捨てる', () => {
    const state = Logic.createState();
    Logic.endTrip(state, Logic.createTrip(state, 'sea', seededRng(1)), true);
    Logic.writeDiary(state, '2026-12-25', 'snow');
    const again = Logic.restore(JSON.stringify(state));
    expect({ ...again, finds: new Set(again.finds) }).toEqual({ ...state, finds: new Set(state.finds) });
    for (const text of [null, '', '{', 'null', '[]', '{"v":2}']) expect(Logic.restore(text)).toEqual(Logic.createState());
    expect(Logic.restore('{"v":1,"level":"x","trips":3,"clean":-1,"finds":["field.sun.0","zzz"],"diary":{"2026-12-25":"sun","x":"sun","2026-12-24":"fire"}}'))
      .toEqual({ v: 1, level: 'easy', trips: 3, clean: 0, finds: ['field.sun.0'], diary: { '2026-12-25': 'sun' } });
  });

  test('同じ日は かきかえ、その月の分だけ グラフに出す。古い日から 消える', () => {
    const state = Logic.createState();
    Logic.writeDiary(state, '2026-11-30', 'rain');
    Logic.writeDiary(state, '2026-12-02', 'sun');
    Logic.writeDiary(state, '2026-12-01', 'sun');
    Logic.writeDiary(state, '2026-12-02', 'cloud');
    expect([...Logic.monthOf(state, '2026-12-25')]).toEqual([[1, 'sun'], [2, 'cloud']]);
    for (let i = 0; i < 100; i++) Logic.writeDiary(state, new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10), 'sun');
    expect(Object.keys(state.diary)).toHaveLength(62);
    expect(Object.keys(state.diary).at(-1)).toBe('2027-04-10');
  });
});

test('すべての おてんきと ばしょに 絵がある', () => {
  Logic.KINDS.forEach(({ id }) => expect(Art.icon(id)).not.toContain('undefined'));
  for (const place of Logic.PLACES) for (const kind of [...place.kinds, 'night']) expect(Art.scene(place.id, kind)).not.toContain('undefined');
});
