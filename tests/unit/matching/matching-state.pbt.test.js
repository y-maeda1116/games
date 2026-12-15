/**
 * 神経衰弱の状態機械テスト。カードをめくる・時間が過ぎる・リセット・難易度の変更をランダムに並べ、
 * 素朴なモデルと実際の DOM の状態が毎回一致することを確かめる。
 *
 * 確かめる性質（別途の検証で確かめたもの）
 * - そろわなかった 2 枚は 1 秒後に裏へ戻る。リセットや難易度の変更で盤が替わったら、前の盤のタイマーは働かない
 *   （残っていると、新しい盤でめくったカードが表のまま戻らず、クリアできなくなっていた）
 * - 「You Win!」は全部のペアがそろったときだけ出る
 */
const fc = require('fast-check');
const { loadGame } = require('../helpers/load-game');

const PAIRS = { easy: 6, medium: 10, hard: 15 };
const FLIP_BACK_MS = 1000;

function same(actual, expected, what) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${what}: 実際 ${JSON.stringify(actual)} / 期待 ${JSON.stringify(expected)}`);
  }
}

const cardsOf = () => [...document.querySelectorAll('#game-board .card')];

// 盤を作り直したあとのモデル（カードの絵柄は DOM から読む。並びはランダムなので）
function freshModel(level) {
  const items = cardsOf().map((c) => c.dataset.item);
  same(items.length, PAIRS[level] * 2, 'カードの枚数');
  const counts = {};
  items.forEach((it) => { counts[it] = (counts[it] || 0) + 1; });
  same(Object.values(counts).every((n) => n === 2), true, '絵柄はちょうど 2 枚ずつ');
  return { level, items, faceUp: new Set(), matched: new Set(), flipped: [], timer: null, pairs: 0 };
}

function assertSync(m) {
  const cards = cardsOf();
  cards.forEach((c, i) => {
    same(c.classList.contains('flipped') || c.classList.contains('matched'), m.faceUp.has(i) || m.matched.has(i), `card ${i} の表裏`);
    same(c.classList.contains('matched'), m.matched.has(i), `card ${i} の matched`);
  });
  same(document.getElementById('message-area').textContent, m.pairs === PAIRS[m.level] ? 'You Win!' : '', 'メッセージ');
  // そろっていないのに表のカードは、多くても 2 枚
  same(m.faceUp.size <= 2, true, '表のままのカードの数');
}

function click(m, i) {
  if (m.flipped.length === 2 || m.faceUp.has(i) || m.matched.has(i)) return;
  m.faceUp.add(i);
  m.flipped.push(i);
  if (m.flipped.length === 2) {
    const [a, b] = m.flipped;
    if (m.items[a] === m.items[b]) {
      m.faceUp.delete(a); m.faceUp.delete(b);
      m.matched.add(a); m.matched.add(b);
      m.pairs++;
      m.flipped = [];
    } else {
      m.timer = FLIP_BACK_MS;
    }
  }
}

function advance(m, ms) {
  if (m.timer !== null) {
    m.timer -= ms;
    if (m.timer <= 0) {
      m.flipped.forEach((i) => m.faceUp.delete(i));
      m.flipped = [];
      m.timer = null;
    }
  }
}

class Click {
  constructor(i) { this.i = i; }
  check() { return true; }
  run(m) {
    const cards = cardsOf();
    click(m, this.i % cards.length);
    cards[this.i % cards.length].click();
    assertSync(m);
  }
  toString() { return `click(${this.i})`; }
}

// 絵柄が同じ 2 枚を続けてめくる（クリアまで届かせるため）
class ClickPair {
  constructor(i) { this.i = i; }
  check() { return true; }
  run(m) {
    const cards = cardsOf();
    const a = this.i % cards.length;
    const b = m.items.findIndex((it, k) => k !== a && it === m.items[a]);
    [a, b].forEach((k) => { click(m, k); cards[k].click(); });
    assertSync(m);
  }
  toString() { return `clickPair(${this.i})`; }
}

class Wait {
  constructor(ms) { this.ms = ms; }
  check() { return true; }
  run(m) { advance(m, this.ms); jest.advanceTimersByTime(this.ms); assertSync(m); }
  toString() { return `wait(${this.ms}ms)`; }
}

class Reset {
  check() { return true; }
  run(m) {
    document.getElementById('reset-button').click();
    Object.assign(m, freshModel(m.level));
    assertSync(m);
  }
  toString() { return 'reset'; }
}

class SetDifficulty {
  constructor(level) { this.level = level; }
  check() { return true; }
  run(m) {
    window.setDifficulty(this.level);
    Object.assign(m, freshModel(this.level));
    assertSync(m);
  }
  toString() { return `setDifficulty(${this.level})`; }
}

// 待ち時間は、1 秒ちょうど・1 ミリ秒前・0 を多めにする
const waitMs = fc.oneof(
  { weight: 3, arbitrary: fc.constantFrom(0, 1, 999, 1000, 1001) },
  { weight: 1, arbitrary: fc.integer({ min: 0, max: 3000 }) },
);
const idx = fc.integer({ min: 0, max: 29 });

const commandsArb = fc.commands([
  idx.map((i) => new Click(i)),
  idx.map((i) => new ClickPair(i)),
  waitMs.map((ms) => new Wait(ms)),
  fc.constant(new Reset()),
  fc.constantFrom('easy', 'medium', 'hard').map((l) => new SetDifficulty(l)),
], { maxCommands: 60, size: 'max' });

describe('matching: 状態機械（モデルと DOM の一致）', () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });

  test('操作の列をどう並べても、モデルと実際の盤が一致する', () => {
    fc.assert(
      fc.property(commandsArb, (cmds) => {
        jest.clearAllTimers();
        loadGame('matching', ['script.js']);
        const model = freshModel('easy');
        assertSync(model);
        fc.modelRun(() => ({ model, real: {} }), cmds);
      }),
      { numRuns: 40 },
    );
  });

  test('反例: そろわなかった直後にリセットしても、新しい盤はクリアできる', () => {
    loadGame('matching', ['script.js']);
    const m = freshModel('easy');
    const cards = cardsOf();
    const a = 0;
    const b = m.items.findIndex((it) => it !== m.items[a]);
    cards[a].click();
    cards[b].click(); // そろわない
    new Reset().run(m);
    new Click(0).run(m);
    new Wait(FLIP_BACK_MS).run(m);
    new Wait(FLIP_BACK_MS).run(m);
    // 最後まで解ける
    for (let i = 0; i < m.items.length; i++) {
      new Wait(FLIP_BACK_MS).run(m);
      new ClickPair(i).run(m);
    }
    same(document.getElementById('message-area').textContent, 'You Win!', 'クリア');
  });
});
