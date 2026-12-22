/**
 * もぐもぐスネークのルールのテスト（例と、ランダムな操作の並びによるプロパティベーステスト）。
 */
const fc = require('fast-check');
const Logic = require('../../../games/snake/logic');
const { seededRng } = require('../helpers/seeded-rng');

const DT = 1 / 60;
const STRAIGHT = { angle: null, boost: false };
const levelArb = fc.constantFrom('easy', 'medium', 'hard');

/** 自分だけがいる、食べ物のない広場 */
function alone(level = 'easy') {
  const state = Logic.createState(level, seededRng(1));
  state.snakes = state.snakes.slice(0, 1);
  state.foods = [];
  Object.assign(state.snakes[0], { x: 0, y: 0, heading: 0, wanted: 0, path: [{ x: 0, y: 0 }], safe: 0 });
  return state;
}

/** 自分の目の前に、動かないライバルの体を縦に置く */
function withWall(level) {
  const state = Logic.createState(level, seededRng(1));
  state.snakes = state.snakes.slice(0, 2);
  const [me, wall] = state.snakes;
  Object.assign(me, { x: 0, y: 0, heading: 0, wanted: 0, path: [{ x: 0, y: 0 }], safe: 0 });
  const path = Array.from({ length: 40 }, (_, i) => ({ x: 60, y: 140 - i * Logic.SEG }));
  Object.assign(wall, { x: 60, y: 147, heading: Math.PI / 2, wanted: Math.PI / 2, path, mass: 200, safe: 0, thinkIn: 99 });
  return state;
}

describe('もぐもぐスネーク: 例', () => {
  test('食べると長くなる', () => {
    const state = alone();
    state.foods = [{ x: 5, y: 0, mass: 2, emoji: '🍎', dropped: false }];
    Logic.step(state, STRAIGHT, DT);
    expect(state.snakes[0].mass).toBeGreaterThanOrEqual(Logic.MIN_MASS + 2);
    expect(state.events.some((e) => e.type === 'eat')).toBe(true);
  });

  test('ほかのへびの体にぶつかるとハートが減り、体のあった所に食べ物が残る', () => {
    const state = withWall('easy');
    for (let i = 0; i < 60 && state.lives === 3; i++) Logic.step(state, STRAIGHT, DT);
    expect(state.lives).toBe(2);
    expect(state.over).toBe(false);
    expect(state.snakes[0].alive).toBe(false);
    expect(state.foods.some((f) => f.dropped)).toBe(true);
    for (let i = 0; i < 60 * 2; i++) Logic.step(state, STRAIGHT, DT);
    expect(state.snakes[0].alive).toBe(true);
  });

  test('ハートがなくなったら終わる', () => {
    const state = withWall('hard');
    for (let i = 0; i < 60 && !state.over; i++) Logic.step(state, STRAIGHT, DT);
    expect(state.lives).toBe(0);
    expect(state.over).toBe(true);
  });

  test('出てきた直後はぶつからない', () => {
    const state = withWall('hard');
    state.snakes[0].safe = 1;
    for (let i = 0; i < 40; i++) Logic.step(state, STRAIGHT, DT);
    expect(state.over).toBe(false);
  });

  test('自分の体にぶつかっても負けにならない', () => {
    const state = alone('hard');
    state.snakes[0].mass = 400;
    for (let i = 0; i < 60 * 8; i++) Logic.step(state, { angle: i * 0.05, boost: false }, DT);
    expect(state.over).toBe(false);
  });

  test('ダッシュすると速くなり、短くなる。いちばん短いときはダッシュできない', () => {
    const run = (mass, boost) => {
      const state = alone();
      state.snakes[0].mass = mass;
      Logic.step(state, { angle: 0, boost }, DT);
      return state.snakes[0];
    };
    expect(run(100, true).x).toBeGreaterThan(run(100, false).x * 1.5);
    expect(run(100, true).mass).toBeLessThan(100);
    expect(run(Logic.MIN_MASS, true).x).toBeCloseTo(run(Logic.MIN_MASS, false).x);
  });
});

describe('もぐもぐスネーク: ランダムな操作でも守られること', () => {
  const angleArb = fc.double({ min: -20, max: 20, noNaN: true });

  test('曲がる角度は上限を超えず、近いほうへ回る', () => {
    fc.assert(fc.property(angleArb, angleArb, fc.double({ min: 0, max: 1, noNaN: true }), (heading, wanted, max) => {
      const turned = Logic.turnToward(heading, wanted, max);
      expect(Math.abs(turned - heading)).toBeLessThanOrEqual(max + 1e-9);
      expect(Math.abs(Logic.angleDiff(turned, wanted))).toBeLessThanOrEqual(Math.abs(Logic.angleDiff(heading, wanted)) + 1e-9);
      expect(Math.abs(Logic.angleDiff(heading, wanted))).toBeLessThanOrEqual(Math.PI + 1e-9);
    }));
  });

  test('へびは広場から出ず、体はつながっていて、ハートと食べ物の数は決まりの範囲に収まる', () => {
    const moveArb = fc.record({ angle: fc.option(angleArb, { nil: null }), boost: fc.boolean(), frames: fc.integer({ min: 1, max: 90 }) });
    fc.assert(fc.property(fc.integer(), levelArb, fc.array(moveArb, { minLength: 1, maxLength: 12 }), (seed, level, moves) => {
      const state = Logic.createState(level, seededRng(seed));
      for (const { angle, boost, frames } of moves) {
        for (let i = 0; i < frames; i++) {
          const { lives, best } = state;
          Logic.step(state, { angle, boost }, DT);
          const crashed = state.events.some((e) => e.type === 'crash' && e.snake.isPlayer);
          if (state.lives !== lives - (crashed ? 1 : 0)) throw new Error('ハートの減り方がおかしい');
          if (state.over !== (state.lives === 0)) throw new Error('ハートと終わりが合わない');
          if (state.best < best) throw new Error('記録が下がった');
          if (state.foods.length > Logic.FOOD_LIMIT + Logic.FOOD_COUNT) throw new Error('食べ物が増えすぎた');
        }
        for (const s of state.snakes) {
          if (Math.hypot(s.x, s.y) > Logic.ARENA) throw new Error('広場の外に出た');
          if (s.mass < Logic.MIN_MASS) throw new Error('短くなりすぎた');
          if (s.path.length > Logic.pointsFor(s.mass) && s.alive) throw new Error('体が長さより長い');
          for (let i = 1; i < s.path.length; i++) {
            const gap = Math.hypot(s.path[i].x - s.path[i - 1].x, s.path[i].y - s.path[i - 1].y);
            if (Math.abs(gap - Logic.SEG) > 0.01) throw new Error(`体の間隔が ${gap}`);
          }
        }
      }
    }), { numRuns: 25 });
  });
});
