/**
 * もぐもぐスネークのルール（DOM に依存しない）。
 * 乱数は rng（0 以上 1 未満を返す関数）で受け取り、同じ rng なら同じ結果になる。
 */
const SnakeLogic = (() => {
  const ARENA = 1300;        // まるい広場の半径
  const SEG = 7;             // 体の点と点の間隔
  const MIN_MASS = 10;
  const MAX_POINTS = 220;    // 体の点の上限（重くならないように）
  const FOOD_COUNT = 380;
  const FOOD_LIMIT = 900;    // 落とした食べ物を含めた上限
  const SPEED = 150;
  const BOOST = 1.75;
  const BOOST_COST = 7;      // ダッシュ中に 1 秒で減る長さ
  const SAFE_SEC = 2.5;      // 出てきた直後にぶつからない時間

  const LEVELS = {
    easy: { rivals: 5, lives: 3, rivalSpeed: 0.75, look: 60, thinkSec: 0.45, rivalMass: 25 },
    medium: { rivals: 8, lives: 2, rivalSpeed: 0.9, look: 110, thinkSec: 0.28, rivalMass: 60 },
    hard: { rivals: 11, lives: 1, rivalSpeed: 1, look: 170, thinkSec: 0.15, rivalMass: 120 },
  };

  const RIVALS = [
    { emoji: '🐶', color: '#f97316' },
    { emoji: '🐱', color: '#ec4899' },
    { emoji: '🐸', color: '#16a34a' },
    { emoji: '🐼', color: '#475569' },
    { emoji: '🦊', color: '#ef4444' },
    { emoji: '🐰', color: '#a855f7' },
    { emoji: '🐵', color: '#b45309' },
    { emoji: '🐯', color: '#eab308' },
    { emoji: '🐧', color: '#0ea5e9' },
    { emoji: '🐷', color: '#fb7185' },
    { emoji: '🐨', color: '#14b8a6' },
  ];
  const FRUITS = ['🍎', '🍓', '🍇', '🍊', '🍌', '🍑'];

  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const radiusFor = (mass) => Math.min(30, 10 + 0.7 * Math.sqrt(Math.max(0, mass)));
  const pointsFor = (mass) => Math.min(MAX_POINTS, 12 + Math.floor(Math.max(0, mass) * 0.35));

  /** 角度の差を -PI から PI にそろえる */
  function angleDiff(from, to) {
    const d = (to - from) % (Math.PI * 2);
    if (d > Math.PI) return d - Math.PI * 2;
    if (d < -Math.PI) return d + Math.PI * 2;
    return d;
  }

  /** wanted の向きへ、1 回に maxTurn まで曲がる */
  function turnToward(heading, wanted, maxTurn) {
    const d = angleDiff(heading, wanted);
    return heading + Math.max(-maxTurn, Math.min(maxTurn, d));
  }

  function randomPoint(rng, radius) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * radius;
    return { x: Math.cos(a) * d, y: Math.sin(a) * d };
  }

  const makeFruit = (rng) => ({
    ...randomPoint(rng, ARENA - 30),
    mass: 2,
    emoji: FRUITS[Math.floor(rng() * FRUITS.length)],
    dropped: false,
  });

  function setMass(snake, mass) {
    snake.mass = Math.max(MIN_MASS, mass);
    snake.r = radiusFor(snake.mass);
  }

  /** ほかのへびの体から離れた場所に置く */
  function placeSnake(state, snake, mass) {
    let best = null;
    let bestGap = -Infinity;
    for (let i = 0; i < 12; i++) {
      const p = randomPoint(state.rng, ARENA * 0.85);
      let gap = Infinity;
      for (const other of state.snakes) {
        if (other === snake || !other.alive) continue;
        gap = Math.min(gap, distance(other, p));
        for (let j = 0; j < other.path.length; j += 4) gap = Math.min(gap, distance(other.path[j], p));
      }
      if (gap > bestGap) {
        best = p;
        bestGap = gap;
      }
    }
    const heading = Math.atan2(-best.y, -best.x); // 広場の中央を向く
    Object.assign(snake, best, { heading, wanted: heading, path: [{ ...best }], alive: true, out: 0, safe: SAFE_SEC, boosting: false, thinkIn: 0 });
    setMass(snake, mass);
  }

  function createState(level, rng = Math.random) {
    const config = LEVELS[level] || LEVELS.easy;
    const state = { config, rng, snakes: [], foods: [], time: 0, lives: config.lives, best: MIN_MASS, over: false, events: [] };
    const add = (props, mass) => {
      const snake = { id: state.snakes.length, dropIn: 0, ...props };
      placeSnake(state, snake, mass);
      state.snakes.push(snake);
    };
    add({ isPlayer: true, emoji: '⭐', color: '#6366f1' }, MIN_MASS);
    RIVALS.slice(0, config.rivals).forEach((rival) => add({ isPlayer: false, ...rival }, MIN_MASS + rng() * config.rivalMass));
    for (let i = 0; i < FOOD_COUNT; i++) state.foods.push(makeFruit(rng));
    return state;
  }

  /** (x, y) に半径 r の頭があるとき、snake 以外の体に当たるか */
  function hitsBody(state, snake, x, y, r) {
    for (const other of state.snakes) {
      if (other === snake || !other.alive || other.safe > 0) continue;
      const reach = (r + other.r) * 0.8;
      if (Math.hypot(other.x - x, other.y - y) < reach) return true;
      for (const p of other.path) {
        if (Math.hypot(p.x - x, p.y - y) < reach) return true;
      }
    }
    return false;
  }

  /** ライバルの向き: 近くて大きい食べ物へ。前に体や壁があれば、いちばん近い空いた向きへ曲がる */
  function think(state, snake) {
    const { config, rng, foods } = state;
    let wanted = snake.heading + (rng() - 0.5);
    let bestValue = 0;
    for (const food of foods) {
      const d = distance(snake, food);
      if (d > 420) continue;
      const turn = Math.abs(angleDiff(snake.heading, Math.atan2(food.y - snake.y, food.x - snake.x)));
      const value = food.mass / (d + 40 + turn * 60);
      if (value > bestValue) {
        bestValue = value;
        wanted = Math.atan2(food.y - snake.y, food.x - snake.x);
      }
    }
    const isClear = (angle) => [0.4, 0.7, 1].every((part) => {
      const d = snake.r + config.look * part;
      const x = snake.x + Math.cos(angle) * d;
      const y = snake.y + Math.sin(angle) * d;
      return Math.hypot(x, y) < ARENA - snake.r && !hitsBody(state, snake, x, y, snake.r);
    });
    const offsets = [0, 0.5, -0.5, 1, -1, 1.7, -1.7, 2.6, -2.6];
    const free = offsets.find((offset) => isClear(wanted + offset));
    return free === undefined ? snake.heading + Math.PI / 2 : wanted + free;
  }

  function advance(state, snake, speed, dt) {
    const maxTurn = (4.6 - snake.r * 0.06) * dt;
    snake.heading = turnToward(snake.heading, snake.wanted, maxTurn);
    snake.x += Math.cos(snake.heading) * speed * dt;
    snake.y += Math.sin(snake.heading) * speed * dt;
    // 広場のふちは通れないが、ぶつかっても負けにはならない
    const d = Math.hypot(snake.x, snake.y);
    const limit = ARENA - snake.r;
    if (d > limit) {
      snake.x *= limit / d;
      snake.y *= limit / d;
    }
    let last = snake.path[0];
    let gap = distance(snake, last);
    while (gap >= SEG) {
      last = { x: last.x + ((snake.x - last.x) / gap) * SEG, y: last.y + ((snake.y - last.y) / gap) * SEG };
      snake.path.unshift(last);
      gap = distance(snake, last);
    }
    const max = pointsFor(snake.mass);
    if (snake.path.length > max) snake.path.length = max;
  }

  const dropFood = (state, x, y, mass) => {
    if (state.foods.length < FOOD_LIMIT) state.foods.push({ x, y, mass, emoji: '🍬', dropped: true });
  };

  /** 体のあった場所に、長さの 6 割ぶんの食べ物を残す */
  function burst(state, snake) {
    const count = Math.max(4, Math.min(60, Math.floor(snake.mass / 4)));
    const mass = (snake.mass * 0.6) / count;
    for (let i = 0; i < count; i++) {
      const p = snake.path[Math.floor((i / count) * snake.path.length)];
      dropFood(state, p.x + (state.rng() - 0.5) * snake.r, p.y + (state.rng() - 0.5) * snake.r, mass);
    }
  }

  function kill(state, snake) {
    snake.alive = false;
    burst(state, snake);
    state.events.push({ type: 'crash', snake, x: snake.x, y: snake.y });
    if (!snake.isPlayer) {
      snake.out = 3;
      return;
    }
    state.lives -= 1;
    snake.out = 1.6;
    if (state.lives <= 0) state.over = true;
  }

  /**
   * dt 秒すすめる。input は { angle, boost }。angle が null ならまっすぐ進む。
   * 起きたことは state.events に入る（描画と音に使う）。
   */
  function step(state, input, dt) {
    state.events = [];
    if (state.over) return state;
    const { snakes, config, rng } = state;
    state.time += dt;

    for (const snake of snakes) {
      if (!snake.alive) {
        snake.out -= dt;
        if (snake.out <= 0) {
          placeSnake(state, snake, snake.isPlayer ? snake.mass / 2 : MIN_MASS + rng() * config.rivalMass);
          state.events.push({ type: 'respawn', snake });
        }
        continue;
      }
      snake.safe = Math.max(0, snake.safe - dt);
      let speed = SPEED;
      if (snake.isPlayer) {
        if (input.angle !== null) snake.wanted = input.angle;
        snake.boosting = input.boost && snake.mass > MIN_MASS + 1;
        if (snake.boosting) {
          speed *= BOOST;
          setMass(snake, snake.mass - BOOST_COST * dt);
          snake.dropIn -= dt;
          // 体が短すぎるうちは落とさない（しっぽが口のすぐそばにあり、自分で食べ直してしまう）
          if (snake.dropIn <= 0 && snake.path.length > 10) {
            snake.dropIn = 0.3;
            const tail = snake.path[snake.path.length - 1];
            dropFood(state, tail.x, tail.y, 1);
          }
        }
      } else {
        speed *= config.rivalSpeed;
        snake.thinkIn -= dt;
        if (snake.thinkIn <= 0) {
          snake.thinkIn = config.thinkSec;
          snake.wanted = think(state, snake);
        }
      }
      advance(state, snake, speed, dt);
    }

    // 食べる。同じ食べ物は 1 ぴきだけが取る
    state.foods = state.foods.filter((food) => {
      const eater = snakes.find((s) => s.alive && distance(s, food) < s.r + 14);
      if (!eater) return true;
      setMass(eater, eater.mass + food.mass);
      state.events.push({ type: 'eat', snake: eater, food });
      return false;
    });
    let fruits = state.foods.reduce((n, f) => n + (f.dropped ? 0 : 1), 0);
    for (; fruits < FOOD_COUNT; fruits++) state.foods.push(makeFruit(rng));

    // 全員ぶん判定してから倒す（順番で有利にならないように）
    const crashed = snakes.filter((s) => s.alive && s.safe <= 0 && hitsBody(state, s, s.x, s.y, s.r));
    crashed.forEach((s) => kill(state, s));

    state.best = Math.max(state.best, Math.floor(snakes[0].mass));
    return state;
  }

  /** 長い順。倒れているへびは入れない（自分は常に入れる） */
  const ranking = (state) => state.snakes
    .filter((s) => s.alive || s.isPlayer)
    .sort((a, b) => b.mass - a.mass || a.id - b.id);

  return {
    ARENA, SEG, MIN_MASS, MAX_POINTS, FOOD_COUNT, FOOD_LIMIT, LEVELS,
    radiusFor, pointsFor, angleDiff, turnToward, createState, step, ranking,
  };
})();

// CommonJS export for Jest
if (typeof module !== 'undefined' && module.exports) {
  module.exports = SnakeLogic;
}

// Browser global
if (typeof window !== 'undefined') {
  window.SnakeLogic = SnakeLogic;
}
