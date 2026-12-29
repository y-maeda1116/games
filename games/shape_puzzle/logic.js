/**
 * かたちパズルの ルール（DOM に依存しない）。
 *
 * ますを 2本の ななめ線で 4つの 三角に分け（0=うえ 1=みぎ 2=した 3=ひだり）、形を その 三角の あつまりとして あつかう。
 * だから、見本と ちがう ならべ方でも、ぴったり うまれば 正解と わかる。
 */
const ShapeLogic = (() => {
  const { pick } = typeof module !== 'undefined' && module.exports ? require('../../assets/js/dice') : window.Dice;
  const STRIDE = 32; // 1れつの ますの数。どの えも これより小さい

  // 形の なまえと かど。1 = ますの 1ぺん
  const KINDS = new Map([
    ['small', { name: 'ちいさい さんかく', points: [[0, 0], [1, 1], [0, 1]] }],
    ['middle', { name: 'ちゅうくらいの さんかく', points: [[1, 0], [2, 1], [0, 1]] }],
    ['big', { name: 'おおきい さんかく', points: [[0, 0], [2, 2], [0, 2]] }],
    ['square', { name: 'しかく', points: [[0, 0], [1, 0], [1, 1], [0, 1]] }],
    ['slant', { name: 'ななめ しかく', points: [[1, 0], [2, 0], [1, 1], [0, 1]] }],
    ['long', { name: 'ながい しかく', points: [[0, 0], [2, 0], [2, 1], [0, 1]] }],
    ['diamond', { name: 'ダイヤ', points: [[1, 0], [2, 1], [1, 2], [0, 1]] }],
    // ここから下は、ピースには なく、がったいで できる形
    ['mirror', { name: 'ななめ しかく', points: [[0, 0], [1, 0], [2, 1], [1, 1]], same: 'slant' }],
    ['bigSquare', { name: 'おおきい しかく', points: [[0, 0], [2, 0], [2, 2], [0, 2]] }],
    ['huge', { name: 'とても おおきい さんかく', points: [[2, 0], [4, 2], [0, 2]] }],
  ]);

  const keyOf = (x, y, part) => (y * STRIDE + x) * 4 + part;
  const shift = (key, x, y) => key + (y * STRIDE + x) * 4;
  const xOf = (key) => Math.floor(key / 4) % STRIDE;
  const yOf = (key) => Math.floor(key / 4 / STRIDE);
  const byNumber = (a, b) => a - b;

  function inside([px, py], points) {
    let result = false;
    points.forEach(([ax, ay], i) => {
      const [bx, by] = points.at(i - 1);
      if ((ay > py) !== (by > py) && px < ((bx - ax) * (py - ay)) / (by - ay) + ax) result = !result;
    });
    return result;
  }

  const CENTERS = [[1 / 2, 1 / 6], [5 / 6, 1 / 2], [1 / 2, 5 / 6], [1 / 6, 1 / 2]];

  /** かどの ならび（いくつでも）を、小さな三角の番号の あつまりに直す */
  function cellsOf(...polygons) {
    const all = polygons.flat();
    const cells = [];
    for (let y = 0; y < Math.max(...all.map((p) => p[1])); y++) {
      for (let x = 0; x < Math.max(...all.map((p) => p[0])); x++) {
        CENTERS.forEach(([cx, cy], part) => {
          if (polygons.some((points) => inside([x + cx, y + cy], points))) cells.push(keyOf(x, y, part));
        });
      }
    }
    return cells;
  }

  /** 左上に よせて、同じ形なら 同じ文字になるようにする */
  function signature(cells) {
    const left = Math.min(...cells.map(xOf));
    const top = Math.min(...cells.map(yOf));
    return cells.map((c) => shift(c, -left, -top)).sort(byNumber).join();
  }

  /** 右に 90度ずつ まわした形。まわしても同じ形は 1つにまとめる */
  function turnsOf(points) {
    const turns = [];
    let now = points;
    for (let i = 0; i < 4; i++) {
      const left = Math.min(...now.map((p) => p[0]));
      const top = Math.min(...now.map((p) => p[1]));
      now = now.map(([x, y]) => [x - left, y - top]);
      const cells = cellsOf(now);
      const sign = signature(cells);
      if (!turns.some((t) => t.sign === sign)) {
        turns.push({ points: now, cells, sign, w: Math.max(...now.map((p) => p[0])), h: Math.max(...now.map((p) => p[1])) });
      }
      now = now.map(([x, y]) => [-y, x]);
    }
    return turns;
  }
  const TURNS = new Map([...KINDS].map(([id, kind]) => [id, turnsOf(kind.points)]));
  const turns = (kind) => TURNS.get(kind);
  const turnOf = (kind, turn) => turns(kind).at(turn % turns(kind).length);

  /** 置いたピース { kind, turn, x, y } が うめる 小さな三角 */
  const covered = ({ kind, turn, x, y }) => turnOf(kind, turn).cells.map((c) => shift(c, x, y));

  /** まだ あいている所。target は えの形、placed は 置いたピース */
  function freeCells(target, placed) {
    const free = new Set(target);
    placed.forEach((p) => covered(p).forEach((c) => free.delete(c)));
    return free;
  }

  const inBoard = (x, y) => x >= 0 && y >= 0 && x < STRIDE - 4;
  const fits = (free, piece) => inBoard(piece.x, piece.y) && covered(piece).every((c) => free.has(c));

  /** (x, y) の いちばん近くで、ぴったり はまる所。reach より とおければ null */
  function snap(free, kind, turn, x, y, reach) {
    let best = null;
    for (let gy = Math.ceil(y - reach); gy <= y + reach; gy++) {
      for (let gx = Math.ceil(x - reach); gx <= x + reach; gx++) {
        const far = Math.hypot(gx - x, gy - y);
        if (far <= reach && (!best || far < best.far) && fits(free, { kind, turn, x: gx, y: gy })) best = { x: gx, y: gy, far };
      }
    }
    return best && { x: best.x + 0, y: best.y + 0 }; // + 0 は -0 を 0 にする
  }

  /** kinds を ぜんぶ使って free を うめる ならべ方。なければ null */
  function solve(free, kinds) {
    if (free.size === 0) return kinds.length === 0 ? [] : null;
    const first = Math.min(...free);
    for (const kind of new Set(kinds)) {
      const rest = kinds.slice();
      rest.splice(kinds.indexOf(kind), 1);
      for (let turn = 0; turn < turns(kind).length; turn++) {
        for (const cell of turnOf(kind, turn).cells) {
          if (cell % 4 !== first % 4) continue;
          const piece = { kind, turn, x: xOf(first) - xOf(cell), y: yOf(first) - yOf(cell) };
          if (!fits(free, piece)) continue;
          const answer = solve(freeCells(free, [piece]), rest);
          if (answer) return [piece, ...answer];
        }
      }
    }
    return null;
  }

  /** count こ えらぶ 組み合わせ */
  function choose(list, count) {
    if (count === 0) return [[]];
    return list.flatMap((item, i) => choose(list.slice(i + 1), count - 1).map((rest) => [item, ...rest]));
  }

  /**
   * つぎの 一手。このまま できるなら { place: ピース }、
   * どれかを うごかさないと できないなら { remove: うごかす ピースたち }（いちばん少ない数）。
   * model は 見本の ならべ方。見本どおりに 進んでいる間は、見本に合わせて教える。
   */
  function hint(target, kinds, placed, model) {
    const sign = (p) => covered(p).join();
    const done = new Set(placed.map(sign));
    const left = model.filter((p) => !done.has(sign(p)));
    if (left.length === model.length - placed.length) return { place: left[0] };
    for (let count = 0; count <= placed.length; count++) {
      for (const remove of choose(placed, count)) {
        const stay = placed.filter((p) => !remove.includes(p));
        const rest = kinds.slice();
        stay.forEach((p) => rest.splice(rest.indexOf(p.kind), 1));
        const answer = solve(freeCells(target, stay), rest);
        if (answer) return count === 0 ? { place: answer[0] } : { remove };
      }
    }
    return null;
  }

  /* ---------- がったい（2つで べつの形） ---------- */

  const kindBySign = new Map([...KINDS].flatMap(([id, kind]) => turns(id).map((t) => [t.sign, kind.same || id])));
  const order = [...KINDS.keys()];
  const recipeId = (a, b, result) => [...[a, b].sort((p, q) => order.indexOf(p) - order.indexOf(q)), result].join('+');

  /** 2つの ピースを合わせると 名前のある形になるか。なれば { id, a, b, result } */
  function combine(a, b) {
    const result = kindBySign.get(signature([...covered(a), ...covered(b)]));
    if (!result) return null;
    const id = recipeId(a.kind, b.kind, result);
    const [first, second] = id.split('+');
    return { id, a: first, b: second, result };
  }

  /** ひとつの形を、2つの ピースに分ける ならべ方（図鑑の絵に使う） */
  function split({ a, b, result }) {
    for (const whole of turns(result)) {
      const answer = solve(new Set(whole.cells), [a, b]);
      if (answer) return answer;
    }
    return null;
  }

  /** がったいの しゅるいを ぜんぶ しらべる */
  function recipes() {
    const pieces = order.slice(0, order.indexOf('mirror'));
    return order.filter((id) => !KINDS.get(id).same).flatMap((result) => (
      pieces.flatMap((a, i) => pieces.slice(i).map((b) => ({ id: recipeId(a, b, result), a, b, result })))
    )).filter(split);
  }

  /* ---------- 形の ふちどり ---------- */

  /** 小さな三角の あつまりの ふち。SVG の path の d になる */
  function outline(cells) {
    const edges = new Map(); // 'x,y>x,y' → [はじめ, おわり]
    cells.forEach((cell) => {
      const x = xOf(cell);
      const y = yOf(cell);
      const corners = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]];
      const part = cell % 4;
      const from = corners.at(part);
      const to = corners.at((part + 1) % 4);
      const middle = [x + 0.5, y + 0.5];
      [[from, to], [to, middle], [middle, from]].forEach(([p, q]) => {
        if (!edges.delete(`${q}>${p}`)) edges.set(`${p}>${q}`, [p, q]);
      });
    });
    let d = '';
    while (edges.size > 0) {
      const [key, [start, next]] = edges.entries().next().value;
      edges.delete(key);
      d += `M${start}`;
      let at = next;
      while (String(at) !== String(start)) {
        d += `L${at}`;
        const [nextKey, edge] = [...edges].find(([, [p]]) => String(p) === String(at));
        edges.delete(nextKey);
        at = edge[1];
      }
      d += 'Z';
    }
    return d;
  }

  const boxOf = (cells) => {
    const xs = cells.map(xOf);
    const ys = cells.map(yOf);
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) + 1 - x, h: Math.max(...ys) + 1 - y };
  };

  /* ---------- おまかせ ---------- */

  /** 長さ 1ぺん分より たくさん くっついているか（かどだけで つながる形を ふせぐ） */
  function touching(cells, other) {
    const all = new Set(other);
    const beside = (c) => [shift(c, 0, -1) + 2, shift(c, 1, 0) + 2, shift(c, 0, 1) - 2, shift(c, -1, 0) - 2].at(c % 4);
    return cells.some((c) => all.has(beside(c)));
  }

  const RANDOM_KINDS = ['small', 'small', 'middle', 'square', 'slant', 'big', 'long', 'diamond'];
  const SIZE = 4; // おまかせの えの、たてと よこの ますの数

  /** ふちが ひと回りで、あなも、かどだけで つながる所も ないか */
  function isPlain(cells) {
    const loops = outline(cells).split('M').slice(1);
    const corners = loops.at(0).replace('Z', '').split('L');
    return loops.length === 1 && new Set(corners).size === corners.length;
  }

  /** ピースを くっつけて新しい形を作る。作った ならべ方が そのまま 答えになる */
  function randomPicture(count, rng = Math.random) {
    for (;;) {
      const model = [];
      const filled = new Set();
      for (let tries = 0; tries < 200 && model.length < count; tries++) {
        const kind = pick(RANDOM_KINDS, rng);
        const turn = Math.floor(rng() * turns(kind).length);
        const { w, h } = turnOf(kind, turn);
        const piece = { kind, turn, x: Math.floor(rng() * (SIZE - w + 1)), y: Math.floor(rng() * (SIZE - h + 1)) };
        const cells = covered(piece);
        if (cells.some((c) => filled.has(c)) || (model.length > 0 && !touching(cells, filled))) continue;
        cells.forEach((c) => filled.add(c));
        model.push(piece);
      }
      const cells = [...filled];
      // あなの あいた形などは 見て わかりにくいので、作りなおす
      if (model.length === count && isPlain(cells)) {
        const box = boxOf(cells);
        return {
          cells: cells.map((c) => shift(c, -box.x, -box.y)).sort(byNumber),
          model: model.map((p) => ({ ...p, x: p.x - box.x, y: p.y - box.y })),
          kinds: model.map((p) => p.kind),
        };
      }
    }
  }

  return {
    KINDS, turns, turnOf, cellsOf, covered, freeCells, fits, snap, solve, hint, combine, split, recipes, outline, isPlain, boxOf, randomPicture,
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = ShapeLogic;
if (typeof window !== 'undefined') window.ShapeLogic = ShapeLogic;
