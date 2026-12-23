/**
 * もぐもぐホールのルールのテスト（例と、ランダムな操作の並びによるプロパティベーステスト）。
 */
const fc = require('fast-check');
const Logic = require('../../../games/hole/logic');
const { seededRng } = require('../helpers/seeded-rng');

const DT = 1 / 60;
const levelArb = fc.constantFrom('easy', 'medium', 'hard');

/** 穴を 2 つ（自分とライバル）だけ、遠くに城が 1 つあるだけの町に置く */
function duel(level, me, rival) {
  const state = Logic.createState(level, seededRng(1));
  state.objects = state.objects.filter((o) => o.kind === 'castle').map((o) => ({ ...o, x: 2250, y: 150 }));
  state.holes = state.holes.slice(0, 2);
  const put = (hole, { x, y, score }) => Object.assign(hole, { x, y, score, r: Logic.radiusFor(score) });
  put(state.holes[0], me);
  put(state.holes[1], rival);
  return state;
}
const types = (state) => state.events.map((e) => e.type);

describe('もぐもぐホール: 例', () => {
  test('穴より小さい物は落ち、大きい物は落ちない', () => {
    const at = (r) => ({ x: 0, y: 0, r });
    expect(Logic.falls(at(30), at(10))).toBe(true);
    expect(Logic.falls(at(30), at(30))).toBe(false);
    expect(Logic.falls({ x: 100, y: 0, r: 30 }, at(10))).toBe(false);
  });

  test('のみこむと点が入り、物は消えて、しばらくすると戻る', () => {
    const state = duel('easy', { x: 200, y: 200, score: 0 }, { x: 2300, y: 2300, score: 0 });
    state.objects = [{ id: 0, kind: 'flower', emoji: '🌷', r: 10, points: 1, x: 200, y: 200, alive: true, regrowIn: 0, age: 1 }];
    Logic.step(state, null, DT);
    expect(state.holes[0].score).toBe(1);
    expect(state.objects[0].alive).toBe(false);
    expect(types(state)).toEqual(['eat']);

    // 穴が真上にいる間は戻らない
    for (let i = 0; i < 60 * 20; i++) Logic.step(state, null, DT);
    expect(state.objects[0].alive).toBe(false);
    Object.assign(state.holes[0], { x: 1500, y: 200 });
    Logic.step(state, null, DT);
    expect(state.objects[0].alive).toBe(true);
  });

  test('大きい穴は小さい穴をのみこみ、のみこまれた穴は小さくなって復活する', () => {
    const state = duel('medium', { x: 1000, y: 1000, score: 1000 }, { x: 1010, y: 1000, score: 100 });
    Logic.step(state, null, DT);
    expect(types(state)).toEqual(['swallow']);
    expect(state.holes[0].score).toBe(1040);
    expect(state.holes[1].score).toBe(60);
    expect(state.holes[1].out).toBeGreaterThan(0);
    for (let i = 0; i < 60 * 4; i++) Logic.step(state, null, DT);
    expect(state.holes[1].out).toBe(0);
  });

  test('かんたんでは自分はのみこまれない。ふつうではのみこまれる', () => {
    const me = { x: 1000, y: 1000, score: 0 };
    const rival = { x: 1005, y: 1000, score: 2000 };
    const easy = duel('easy', me, rival);
    Logic.step(easy, null, DT);
    expect(easy.holes[0].out).toBe(0);
    const medium = duel('medium', me, rival);
    Logic.step(medium, null, DT);
    expect(medium.holes[0].out).toBeGreaterThan(0);
  });

  test('町の物をすべてのみこめる大きさまで育つ余地がある', () => {
    const state = Logic.createState('easy', seededRng(3));
    const total = state.objects.reduce((n, o) => n + o.points, 0);
    const largest = Math.max(...Logic.KINDS.map((k) => k.r));
    expect(Logic.fits(Logic.radiusFor(total / 3), largest)).toBe(true);
    // 始めの大きさでも、のみこめる物がある
    expect(state.objects.some((o) => Logic.fits(Logic.BASE_RADIUS, o.r))).toBe(true);
  });

  test('時間が来たら終わり、そのあとは進まない', () => {
    const state = Logic.createState('easy', seededRng(5));
    state.timeLeft = 0.01;
    Logic.step(state, null, DT);
    expect(state.over).toBe(true);
    const before = JSON.stringify(state.holes);
    Logic.step(state, { x: 1, y: 0 }, DT);
    expect(JSON.stringify(state.holes)).toBe(before);
    expect(state.events).toEqual([]);
  });
});

describe('もぐもぐホール: ランダムな操作でも守られること', () => {
  test('点が増えると穴は必ず大きくなる', () => {
    fc.assert(fc.property(fc.nat(50000), fc.integer({ min: 1, max: 5000 }), (score, more) => {
      expect(Logic.radiusFor(score + more)).toBeGreaterThan(Logic.radiusFor(score));
    }));
  });

  test('建物どうしは重ならず、町の中に収まる', () => {
    fc.assert(fc.property(fc.integer(), (seed) => {
      const { objects } = Logic.createState('easy', seededRng(seed));
      objects.forEach((a, i) => {
        if (Math.min(a.x, a.y) < 0 || Math.max(a.x, a.y) > Logic.WORLD) throw new Error(`${a.kind} が町の外にある`);
        for (const b of objects.slice(i + 1)) {
          if (Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r) throw new Error(`${a.kind} と ${b.kind} が重なっている`);
        }
      });
    }), { numRuns: 15 });
  });

  test('穴は町の外に出ず、大きさは点と一致し、点の増減は出来事と一致する', () => {
    const moveArb = fc.record({ angle: fc.double({ min: 0, max: 7, noNaN: true }), power: fc.double({ min: 0, max: 3, noNaN: true }), frames: fc.integer({ min: 1, max: 90 }) });
    fc.assert(fc.property(fc.integer(), levelArb, fc.array(moveArb, { minLength: 1, maxLength: 12 }), (seed, level, moves) => {
      const state = Logic.createState(level, seededRng(seed));
      for (const { angle, power, frames } of moves) {
        for (let i = 0; i < frames; i++) {
          const before = state.holes.map((h) => h.score);
          Logic.step(state, { x: Math.cos(angle) * power, y: Math.sin(angle) * power }, DT);
          const swallowed = state.events.some((e) => e.type === 'swallow');
          state.holes.forEach((h) => {
            if (h.x < 0 || h.y < 0 || h.x > Logic.WORLD || h.y > Logic.WORLD) throw new Error('穴が町の外に出た');
            if (h.r !== Logic.radiusFor(h.score)) throw new Error('大きさと点が合わない');
            const eaten = state.events.filter((e) => e.type === 'eat' && e.hole === h).reduce((n, e) => n + e.obj.points, 0);
            if (!swallowed && h.score !== before[h.id] + eaten) throw new Error('点と食べた物が合わない');
          });
          const ids = state.events.filter((e) => e.type === 'eat').map((e) => e.obj.id);
          if (new Set(ids).size !== ids.length) throw new Error('同じ物を 2 回のみこんだ');
          if (level === 'easy' && state.holes[0].out > 0) throw new Error('かんたんで自分がのみこまれた');
        }
      }
      const scores = Logic.ranking(state).map((h) => h.score);
      expect(scores).toEqual([...scores].sort((a, b) => b - a));
    }), { numRuns: 25 });
  });
});
