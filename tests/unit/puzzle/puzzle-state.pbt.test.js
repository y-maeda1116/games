/**
 * パズル（ドラッグ・タッチではめ込む / 勝利判定）の状態機械テスト。
 * 操作の列をランダムに作り、素朴なモデルと実際の DOM の状態が毎回一致することを確かめる。
 *
 * 確かめる性質（別途の検証で確かめたもの）
 * - どの順にはめても行き詰まらない（はめていないピースには、同じグループの空きスロットが残る）
 * - はまったピースは動かせない（タッチでも）。動かせると正解数だけが増え、1 枚で「You Win!」になっていた
 * - 「You Win!」は全スロットが埋まったときだけ出る
 */
const fc = require('fast-check');
const { loadGame } = require('../helpers/load-game');

const N = 9;
const THRESHOLD = 15;

// ---- 画像のモック（jsdom には canvas が無いので、ピースごとの色を差し込む） ----
const colorsRef = { current: null };
const pixelCache = new Map();

beforeAll(() => {
  global.Image = class {
    set src(_v) {
      Promise.resolve().then(() => this.onload && this.onload());
    }
  };
  HTMLCanvasElement.prototype.getContext = () => ({
    drawImage() {},
    getImageData(x, y, w, h) {
      const idx = (y / 100) * 3 + x / 100;
      const [r, g, b] = colorsRef.current[idx];
      const key = `${r},${g},${b}`;
      if (!pixelCache.has(key)) {
        const data = new Uint8ClampedArray(w * h * 4);
        for (let i = 0; i < data.length; i += 4) {
          data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255;
        }
        pixelCache.set(key, data);
      }
      return { data: pixelCache.get(key) };
    },
  });
});

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

// ---- モデル: 平均色が近いピースを同じグループにする貪欲法（実装とは別に素朴に書く） ----
function modelGroups(colors) {
  const assigned = Array(N).fill(-1);
  const groups = Array(N).fill(null);
  let id = 0;
  for (let i = 0; i < N; i++) {
    if (assigned[i] !== -1) continue;
    assigned[i] = id;
    const members = [i];
    for (let j = i + 1; j < N; j++) {
      if (assigned[j] !== -1) continue;
      const close = [0, 1, 2].every((k) => Math.abs(colors[i][k] - colors[j][k]) < THRESHOLD);
      if (close) { assigned[j] = id; members.push(j); }
    }
    members.forEach((m) => { groups[m] = members; });
    id++;
  }
  return groups;
}

// ---- 生成器 ----
// 色の差の境界（14 / 15 / 16）を混ぜる。全部同じ色（1 グループ）と、全部ばらばら（9 グループ）も出す
const channel = fc.oneof(
  { weight: 3, arbitrary: fc.constantFrom(0, 14, 15, 16, 29, 30, 31, 100, 255) },
  { weight: 1, arbitrary: fc.integer({ min: 0, max: 255 }) },
);
const color = fc.tuple(channel, channel, channel);
// 基準の色から ±16 ずらした色（差がちょうど 15 になる組が出やすい）
const nearColors = fc.tuple(color, fc.array(fc.tuple(...[0, 1, 2].map(() => fc.integer({ min: -16, max: 16 }))), { minLength: N, maxLength: N }))
  .map(([base, ds]) => ds.map((d) => base.map((v, k) => Math.min(255, Math.max(0, v + d[k])))));
const colorsArb = fc.oneof(
  { weight: 3, arbitrary: fc.array(color, { minLength: N, maxLength: N }) },
  { weight: 3, arbitrary: nearColors },
  { weight: 2, arbitrary: color.map((c) => Array(N).fill(c)) },
  { weight: 1, arbitrary: fc.constant(Array.from({ length: N }, (_, i) => [i * 30, 0, 0])) },
);
const pieceArb = fc.integer({ min: 0, max: N - 1 });
const slotArb = fc.integer({ min: 0, max: N - 1 });

// 比べるだけの軽い検査（expect を何千回も呼ぶと遅いので、ずれたときだけ例外にする）
function same(actual, expected, what) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${what}: 実際 ${JSON.stringify(actual)} / 期待 ${JSON.stringify(expected)}`);
  }
}

// ---- 状態機械 ----
function dom() {
  const slots = [...document.querySelectorAll('.puzzle-slot')];
  const pieces = [...document.querySelectorAll('.puzzle-piece')];
  const byId = (i) => pieces.find((p) => p.dataset.pieceId === String(i));
  return { slots, pieces, byId, area: document.getElementById('pieces-area'), msg: document.getElementById('message-area') };
}

function assertSync(model) {
  const { slots, pieces, area, msg } = dom();
  same(slots.length, N, 'slots');
  same(pieces.length, N, 'pieces');
  slots.forEach((slot, s) => {
    const occupant = slot.querySelector('.puzzle-piece');
    same(occupant ? Number(occupant.dataset.pieceId) : null, model.slots[s], `slot ${s} の中身`);
    same(slot.classList.contains('occupied'), model.slots[s] !== null, `slot ${s} の occupied`);
    if (occupant) same(occupant.getAttribute('draggable'), 'false', 'はめたピースは draggable=false');
  });
  const inArea = [...area.querySelectorAll('.puzzle-piece')].map((p) => Number(p.dataset.pieceId)).sort((a, b) => a - b);
  const unplaced = [...Array(N).keys()].filter((i) => !model.slots.includes(i));
  same(inArea, unplaced, 'ピース置き場のピース');
  const full = model.slots.every((x) => x !== null);
  same(msg.textContent, full ? 'You Win!' : '', 'メッセージ');

  // 行き詰まらない: グループごとに、はめていないピースの数 = 空きスロットの数
  const seen = new Set();
  model.groups.forEach((g) => {
    if (seen.has(g)) return;
    seen.add(g);
    const left = g.filter((i) => unplaced.includes(i)).length;
    const empty = g.filter((s) => model.slots[s] === null).length;
    same(left, empty, '行き詰まらない（ピースの数 = 空きスロットの数）');
  });
}

function place(model, p, s) {
  if (!model.slots.includes(p) && model.slots[s] === null && model.groups[p].includes(s)) model.slots[s] = p;
}

function mouseDrop(p, s) {
  const { byId, slots } = dom();
  const piece = byId(p);
  const dt = { setData() {}, effectAllowed: '', dropEffect: '' };
  const ev = (type, target) => {
    const e = new Event(type, { bubbles: true, cancelable: true });
    e.dataTransfer = dt;
    target.dispatchEvent(e);
  };
  ev('dragstart', piece);
  ev('drop', slots[s]);
  ev('dragend', piece);
}

function touch(target, type, x, y, below) {
  document.elementFromPoint = () => below;
  const e = new Event(type, { bubbles: true, cancelable: true });
  const t = [{ clientX: x, clientY: y }];
  e.touches = t;
  e.changedTouches = t;
  target.dispatchEvent(e);
}

class MouseDrop {
  constructor(p, s) { this.p = p; this.s = s; }
  check(m) { return !m.slots.includes(this.p); } // はめたピースは draggable=false でつかめない
  async run(m) { place(m, this.p, this.s); mouseDrop(this.p, this.s); assertSync(m); }
  toString() { return `mouseDrop(piece ${this.p} -> slot ${this.s})`; }
}

// タッチでつかんで離す。離した先は、スロット / スロットに入っているピースの上 / 盤の外
class TouchDrop {
  constructor(p, s, onPiece) { this.p = p; this.s = s; this.onPiece = onPiece; }
  check() { return true; }
  async run(m) {
    const { byId, slots } = dom();
    const slot = slots[this.s];
    const inside = slot.querySelector('.puzzle-piece');
    const below = this.onPiece && inside ? inside : slot;
    const piece = byId(this.p);
    touch(piece, 'touchstart', 1, 1, below);
    touch(piece, 'touchmove', 2, 2, below);
    touch(piece, 'touchend', 2, 2, below);
    place(m, this.p, this.s);
    assertSync(m);
  }
  toString() { return `touchDrop(piece ${this.p} -> slot ${this.s}${this.onPiece ? ', on piece' : ''})`; }
}

class TouchOutside {
  constructor(p) { this.p = p; }
  check() { return true; }
  async run(m) {
    const piece = dom().byId(this.p);
    touch(piece, 'touchstart', 1, 1, null);
    touch(piece, 'touchend', 500, 500, null);
    assertSync(m);
  }
  toString() { return `touchOutside(piece ${this.p})`; }
}

class Shuffle {
  check() { return true; }
  async run(m) { document.getElementById('shuffle-button').click(); assertSync(m); }
  toString() { return 'shuffle'; }
}

class Reset {
  constructor(colors) { this.colors = colors; }
  check() { return true; }
  async run(m) {
    colorsRef.current = this.colors;
    document.getElementById('reset-button').click();
    await flush();
    m.slots = Array(N).fill(null);
    m.groups = modelGroups(this.colors);
    assertSync(m);
  }
  toString() { return `reset(${JSON.stringify(this.colors)})`; }
}

// 自分の正しいスロットにはめる（常にはまる。全部はめて勝利まで届かせるため）
class DropHome {
  constructor(p, touch) { this.p = p; this.touch = touch; }
  check() { return true; }
  async run(m) {
    if (this.touch) await new TouchDrop(this.p, this.p, false).run(m);
    else if (!m.slots.includes(this.p)) await new MouseDrop(this.p, this.p).run(m);
    assertSync(m);
  }
  toString() { return `dropHome(piece ${this.p}${this.touch ? ', touch' : ''})`; }
}

const commandsArb = fc.commands([
  fc.tuple(pieceArb, fc.boolean()).map(([p, t]) => new DropHome(p, t)),
  fc.tuple(pieceArb, fc.boolean()).map(([p, t]) => new DropHome(p, t)),
  fc.tuple(pieceArb, fc.boolean()).map(([p, t]) => new DropHome(p, t)),
  fc.tuple(pieceArb, slotArb).map(([p, s]) => new MouseDrop(p, s)),
  fc.tuple(pieceArb, slotArb, fc.boolean()).map(([p, s, on]) => new TouchDrop(p, s, on)),
  pieceArb.map((p) => new TouchOutside(p)),
  fc.constant(new Shuffle()),
  colorsArb.map((c) => new Reset(c)),
], { maxCommands: 50, size: 'max' });

describe('puzzle: 状態機械（モデルと DOM の一致）', () => {
  test('操作の列をどう並べても、モデルと実際の盤が一致する', async () => {
    await fc.assert(
      fc.asyncProperty(colorsArb, commandsArb, async (colors, cmds) => {
        colorsRef.current = colors;
        window.alert = () => {};
        loadGame('puzzle', ['script.js']);
        await flush();
        const model = { slots: Array(N).fill(null), groups: modelGroups(colors) };
        assertSync(model);
        await fc.asyncModelRun(() => ({ model, real: {} }), cmds);
      }),
      { numRuns: 40 },
    );
  }, 60000);

  test('反例: タッチで 1 枚をはめ直し続けても、勝利にならない', async () => {
    const colors = Array(N).fill([10, 10, 10]);
    colorsRef.current = colors;
    loadGame('puzzle', ['script.js']);
    await flush();
    const model = { slots: Array(N).fill(null), groups: modelGroups(colors) };
    for (let k = 0; k < N; k++) {
      await new TouchDrop(0, k, false).run(model);
    }
    expect(model.slots.filter((x) => x !== null)).toHaveLength(1);
    expect(dom().msg.textContent).toBe('');
  });
});
