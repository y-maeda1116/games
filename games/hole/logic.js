/**
 * もぐもぐホールのルール（DOM に依存しない）。
 * 乱数は rng（0 以上 1 未満を返す関数）で受け取り、同じ rng なら同じ結果になる。
 */
const HoleLogic = (() => {
  const WORLD = 2400;      // 町の一辺
  const PITCH = 480;       // 区画 + 道路の幅
  const ROAD = 90;         // 道路の幅
  const BLOCKS = WORLD / PITCH;
  const BASE_RADIUS = 24;
  const REGROW_SEC = 14;   // のみこまれた物が元の場所に戻るまで
  const RESPAWN_SEC = 3;   // のみこまれた穴が復活するまで

  // r は地面に接している部分の半径。穴がこれより大きくないと落ちない
  const KINDS = [
    { id: 'flower', emoji: '🌷', r: 10, points: 1 },
    { id: 'ball', emoji: '⚽', r: 12, points: 1 },
    { id: 'cone', emoji: '🚧', r: 16, points: 2 },
    { id: 'tree', emoji: '🌳', r: 27, points: 5 },
    { id: 'car', emoji: '🚗', r: 32, points: 8 },
    { id: 'bus', emoji: '🚌', r: 42, points: 14 },
    { id: 'house', emoji: '🏠', r: 54, points: 25 },
    { id: 'building', emoji: '🏢', r: 78, points: 60 },
    { id: 'castle', emoji: '🏰', r: 115, points: 200 },
  ];
  const KIND_BY_ID = new Map(KINDS.map((k) => [k.id, k]));

  // rivalCanEatPlayer が false の間は、ライバルにのみこまれない
  const LEVELS = {
    easy: { seconds: 90, rivals: 3, rivalSpeed: 0.55, sample: 60, rivalCanEatPlayer: false },
    medium: { seconds: 90, rivals: 5, rivalSpeed: 0.75, sample: 180, rivalCanEatPlayer: true },
    hard: { seconds: 90, rivals: 7, rivalSpeed: 0.92, sample: 450, rivalCanEatPlayer: true },
  };

  const RIVALS = [
    { emoji: '🐶', color: '#f97316' },
    { emoji: '🐱', color: '#ec4899' },
    { emoji: '🐸', color: '#22c55e' },
    { emoji: '🐼', color: '#64748b' },
    { emoji: '🦊', color: '#ef4444' },
    { emoji: '🐰', color: '#a855f7' },
    { emoji: '🐵', color: '#b45309' },
  ];

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  const radiusFor = (score) => BASE_RADIUS + 5.5 * Math.max(0, score) ** 0.4;
  const speedFor = (r) => 200 + r * 0.6;

  /** 半径 holeR の穴が、半径 objR の物を落とせる大きさか */
  const fits = (holeR, objR) => holeR >= objR * 1.05;

  /** 物の重心が穴のふちより内側に入ったら落ちる */
  const falls = (hole, obj) => fits(hole.r, obj.r) && distance(hole, obj) < hole.r - obj.r * 0.35;

  /** a が b の穴をのみこめるか（2 割以上大きく、b の大部分が a の中にある） */
  const swallows = (a, b) => a.r >= b.r * 1.2 && distance(a, b) < a.r - b.r * 0.3;

  function setScore(hole, score) {
    hole.score = Math.max(0, Math.floor(score));
    hole.r = radiusFor(hole.score);
  }

  function createObjects(rng) {
    const objects = [];
    const add = (id, x, y) => {
      const kind = KIND_BY_ID.get(id);
      objects.push({ id: objects.length, kind: id, emoji: kind.emoji, r: kind.r, points: kind.points, x, y, alive: true, regrowIn: 0, age: 1 });
    };
    /** first 番目から後に置いた物と かさならないか。区画どうしは道路の幅だけ離れているので、区画の中では その区画の物だけ見ればよい */
    function isFree(x, y, r, first = 0) {
      for (let i = first; i < objects.length; i++) {
        const o = objects[i];
        if ((o.x - x) ** 2 + (o.y - y) ** 2 < (o.r + r + 6) ** 2) return false;
      }
      return true;
    }
    let blockStart = 0;

    /** 区画の中の空いている所に置く。見つからなければ置かない */
    const scatter = (id, count, left, top, size) => {
      const { r } = KIND_BY_ID.get(id);
      for (let n = 0; n < count; n++) {
        for (let attempt = 0; attempt < 20; attempt++) {
          const x = left + r + rng() * (size - 2 * r);
          const y = top + r + rng() * (size - 2 * r);
          if (isFree(x, y, r, blockStart)) {
            add(id, x, y);
            break;
          }
        }
      }
    };

    const size = PITCH - ROAD;
    const middle = Math.floor(BLOCKS / 2);
    for (let by = 0; by < BLOCKS; by++) {
      for (let bx = 0; bx < BLOCKS; bx++) {
        const left = bx * PITCH + ROAD / 2;
        const top = by * PITCH + ROAD / 2;
        blockStart = objects.length;
        if (bx === middle && by === middle) {
          add('castle', left + size / 2, top + size / 2);
        } else if ((bx + by) % 2 === 0) {
          scatter('building', 2, left, top, size);
        } else {
          scatter('house', 3, left, top, size);
        }
        scatter('tree', 5, left, top, size);
        scatter('cone', 5, left, top, size);
        scatter('ball', 8, left, top, size);
        scatter('flower', 14, left, top, size);
      }
    }

    // 車とバスは道路の上
    for (let line = 1; line < BLOCKS; line++) {
      for (let n = 0; n < 7; n++) {
        const id = n % 3 === 2 ? 'bus' : 'car';
        const { r } = KIND_BY_ID.get(id);
        const along = 60 + rng() * (WORLD - 120);
        const [x, y] = n % 2 === 0 ? [along, line * PITCH] : [line * PITCH, along];
        if (isFree(x, y, r)) add(id, x, y);
      }
    }
    return objects;
  }

  /** ほかの穴からなるべく離れた道路の上を選ぶ（建物の裏に隠れて始まらないように） */
  function pickSpawn(holes, rng) {
    let best = null;
    let bestGap = -Infinity;
    for (let i = 0; i < 12; i++) {
      const line = (1 + Math.floor(rng() * (BLOCKS - 1))) * PITCH;
      const along = 100 + rng() * (WORLD - 200);
      const p = rng() < 0.5 ? { x: along, y: line } : { x: line, y: along };
      const gap = Math.min(...holes.filter((h) => h.out <= 0).map((h) => distance(h, p) - h.r), WORLD);
      if (gap > bestGap) {
        best = p;
        bestGap = gap;
      }
    }
    return best;
  }

  function createState(level, rng = Math.random) {
    const config = LEVELS[level] || LEVELS.easy;
    const holes = [];
    const add = (props) => {
      const hole = { id: holes.length, x: 0, y: 0, vx: 0, vy: 0, score: 0, r: BASE_RADIUS, out: 0, thinkIn: 0, aim: null, ...props };
      Object.assign(hole, pickSpawn(holes, rng));
      holes.push(hole);
    };
    add({ isPlayer: true, emoji: '⭐', color: '#6366f1' });
    RIVALS.slice(0, config.rivals).forEach((rival) => add({ isPlayer: false, ...rival }));
    return { config, rng, holes, objects: createObjects(rng), timeLeft: config.seconds, over: false, events: [] };
  }

  /** ライバルの行き先: 大きい穴からは逃げ、それ以外は近くて点の高い物へ向かう */
  function think(state, hole) {
    const { holes, objects, rng, config } = state;
    const danger = holes.find((h) => h !== hole && h.out <= 0 && h.r >= hole.r * 1.2 && distance(h, hole) < h.r + hole.r + 90);
    if (danger) {
      const d = distance(danger, hole) || 1;
      return { x: hole.x + ((hole.x - danger.x) / d) * 300, y: hole.y + ((hole.y - danger.y) / d) * 300 };
    }
    let best = null;
    let bestValue = 0;
    const consider = (target, points) => {
      const value = points / (distance(hole, target) + 60);
      if (value > bestValue) {
        best = { x: target.x, y: target.y };
        bestValue = value;
      }
    };
    for (let i = 0; i < config.sample; i++) {
      const obj = objects[Math.floor(rng() * objects.length)];
      if (obj.alive && fits(hole.r, obj.r)) consider(obj, obj.points);
    }
    for (const prey of holes) {
      if (prey === hole || prey.out > 0 || hole.r < prey.r * 1.25) continue;
      if (prey.isPlayer && !config.rivalCanEatPlayer) continue;
      if (distance(hole, prey) < 350) consider(prey, 10 + prey.score * 0.1);
    }
    return best || { x: rng() * WORLD, y: rng() * WORLD };
  }

  function moveHole(hole, dir, factor, dt) {
    const length = Math.hypot(dir.x, dir.y);
    const strength = length > 1 ? 1 / length : 1;
    const speed = speedFor(hole.r) * factor;
    hole.x = clamp(hole.x + dir.x * strength * speed * dt, 0, WORLD);
    hole.y = clamp(hole.y + dir.y * strength * speed * dt, 0, WORLD);
  }

  /**
   * dt 秒すすめる。input は自分の向き {x, y}（長さ 1 で最高速、null なら止まる）。
   * 起きたことは state.events に入る（描画と音に使う）。
   */
  function step(state, input, dt) {
    state.events = [];
    if (state.over) return state;
    const { holes, objects, config, rng } = state;

    for (const hole of holes) {
      if (hole.out > 0) {
        hole.out -= dt;
        if (hole.out <= 0) {
          hole.out = 0;
          Object.assign(hole, pickSpawn(holes.filter((h) => h !== hole), rng), { aim: null, thinkIn: 0 });
          state.events.push({ type: 'respawn', hole });
        }
        continue;
      }
      if (hole.isPlayer) {
        if (input) moveHole(hole, input, 1, dt);
        continue;
      }
      hole.thinkIn -= dt;
      if (hole.thinkIn <= 0 || !hole.aim || distance(hole, hole.aim) < 6) {
        hole.aim = think(state, hole);
        hole.thinkIn = 0.5 + rng() * 0.7;
      }
      const d = distance(hole, hole.aim);
      if (d > 1) moveHole(hole, { x: (hole.aim.x - hole.x) / d, y: (hole.aim.y - hole.y) / d }, config.rivalSpeed, dt);
    }

    for (const obj of objects) {
      if (!obj.alive) {
        obj.regrowIn -= dt;
        // 穴の真上には戻さない
        if (obj.regrowIn <= 0 && holes.every((h) => h.out > 0 || distance(h, obj) > h.r + obj.r + 20)) {
          obj.alive = true;
          obj.age = 0;
        }
        continue;
      }
      obj.age += dt;
      // 重なったときは大きい穴が先に取る
      let eater = null;
      for (const hole of holes) {
        if (hole.out <= 0 && falls(hole, obj) && (!eater || hole.r > eater.r)) eater = hole;
      }
      if (eater) {
        obj.alive = false;
        obj.regrowIn = REGROW_SEC;
        setScore(eater, eater.score + obj.points);
        state.events.push({ type: 'eat', hole: eater, obj });
      }
    }

    for (const a of holes) {
      for (const b of holes) {
        if (a === b || a.out > 0 || b.out > 0 || !swallows(a, b)) continue;
        if (b.isPlayer && !config.rivalCanEatPlayer) continue;
        setScore(a, a.score + 10 + b.score * 0.3);
        setScore(b, b.score * 0.6);
        b.out = RESPAWN_SEC;
        state.events.push({ type: 'swallow', hole: a, prey: b, x: b.x, y: b.y });
      }
    }

    state.timeLeft = Math.max(0, state.timeLeft - dt);
    if (state.timeLeft === 0) state.over = true;
    return state;
  }

  /** 点の高い順。同点なら自分が上 */
  const ranking = (state) => [...state.holes].sort((a, b) => b.score - a.score || a.id - b.id);

  return { WORLD, PITCH, ROAD, BLOCKS, BASE_RADIUS, KINDS, LEVELS, radiusFor, fits, falls, swallows, createState, step, ranking };
})();

// CommonJS export for Jest
if (typeof module !== 'undefined' && module.exports) {
  module.exports = HoleLogic;
}

// Browser global
if (typeof window !== 'undefined') {
  window.HoleLogic = HoleLogic;
}
