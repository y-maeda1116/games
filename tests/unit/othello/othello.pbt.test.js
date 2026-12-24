/**
 * オセロのプロパティベーステスト。
 * 1. 石を返す判定（logic.js）を、別の書き方の素朴なモデルと、ランダムな盤・ランダムな対局で比べる
 * 2. 画面（script.js）の状態機械: 対局の開始・クリック・時間経過をランダムに並べ、モデルと DOM が一致することを確かめる
 *
 * 確かめる性質（別途の検証で確かめたもの）
 * - AI（白）の番の間は、人のクリックを受け付けない
 * - 終局で止めた盤のクリックは、新しいゲームで戻る
 */
const fc = require('fast-check');
const Logic = require('../../../games/othello/logic');
const { loadGame } = require('../helpers/load-game');

const { BOARD_SIZE: SIZE, EMPTY, PLAYER_BLACK: B, PLAYER_WHITE: W } = Logic;
const other = (p) => (p === B ? W : B);

function same(actual, expected, what) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${what}: 実際 ${JSON.stringify(actual)} / 期待 ${JSON.stringify(expected)}`);
  }
}

// ---- モデル: 8 方向それぞれを「線」として取り出し、先頭から相手の石が続いたあとに自分の石があれば返す ----
const DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];

function modelFlips(board, row, col, player) {
  if (board[row][col] !== EMPTY) return [];
  const flips = [];
  for (const [dr, dc] of DIRS) {
    const line = [];
    for (let r = row + dr, c = col + dc; r >= 0 && r < SIZE && c >= 0 && c < SIZE; r += dr, c += dc) {
      line.push({ r, c, v: board[r][c] });
    }
    const k = line.findIndex((x) => x.v !== other(player));
    if (k > 0 && line[k].v === player) flips.push(...line.slice(0, k).map(({ r, c }) => ({ r, c })));
  }
  return flips;
}

const modelMoves = (board, player) => {
  const moves = [];
  for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) if (modelFlips(board, r, c, player).length) moves.push([r, c]);
  return moves;
};

const key = (list) => list.map(({ r, c }) => r * SIZE + c).sort((a, b) => a - b);
const cloneBoard = (b) => b.map((row) => row.slice());

// ---- 生成器 ----
// ランダムな盤は、石が混み合うように空きを少なめにする。端・角の手が出るよう、行と列には 0 と 7 を混ぜる
const cellArb = fc.oneof({ weight: 1, arbitrary: fc.constant(EMPTY) }, { weight: 2, arbitrary: fc.constantFrom(B, W) });
const boardArb = fc.array(fc.array(cellArb, { minLength: SIZE, maxLength: SIZE }), { minLength: SIZE, maxLength: SIZE });
const coord = fc.oneof({ weight: 1, arbitrary: fc.constantFrom(0, SIZE - 1) }, { weight: 2, arbitrary: fc.integer({ min: 0, max: SIZE - 1 }) });
const playerArb = fc.constantFrom(B, W);

describe('othello logic: 素朴なモデルとの差分', () => {
  test('getValidMoves は、返す石の集合がモデルと一致する', () => {
    fc.assert(
      fc.property(boardArb, coord, coord, playerArb, (board, r, c, p) => {
        same(key(Logic.getValidMoves(board, r, c, p)), key(modelFlips(board, r, c, p)), 'flips');
      }),
      { numRuns: 1000 },
    );
  });

  test('ランダムな対局で、返した石・石の総数・パス・終局判定がモデルと一致する', () => {
    fc.assert(
      fc.property(fc.array(fc.nat(), { minLength: 70, maxLength: 70 }), (picks) => {
        const board = Logic.createInitialBoard();
        let player = B;
        for (const pick of picks) {
          const mb = modelMoves(board, B);
          const mw = modelMoves(board, W);
          same(Logic.hasAnyValidMoves(board, B), mb.length > 0, 'hasAnyValidMoves(B)');
          same(Logic.hasAnyValidMoves(board, W), mw.length > 0, 'hasAnyValidMoves(W)');
          same(Logic.checkGameOver(board), mb.length === 0 && mw.length === 0, 'checkGameOver');
          if (Logic.checkGameOver(board)) break;
          const moves = player === B ? mb : mw;
          if (moves.length === 0) { player = other(player); continue; }
          const [r, c] = moves[pick % moves.length];
          const before = cloneBoard(board);
          const flips = Logic.getValidMoves(board, r, c, player);
          board[r][c] = player;
          Logic.flipDiscs(board, flips, player);
          const s = Logic.calculateScores(board);
          const total = board.flat().filter((x) => x !== EMPTY).length;
          same(s.black + s.white, total, 'scores の合計 = 石の総数');
          same(total, before.flat().filter((x) => x !== EMPTY).length + 1, '1 手で石は 1 つ増える');
          // 返したのは相手の石だけ、ほかのマスは変わらない
          for (let i = 0; i < SIZE; i++) for (let j = 0; j < SIZE; j++) {
            const changed = before[i][j] !== board[i][j];
            const expected = (i === r && j === c) || flips.some((f) => f.r === i && f.c === j);
            same(changed, expected, `(${i},${j}) の変化`);
          }
          player = other(player);
        }
      }),
      { numRuns: 200 },
    );
  });
});

// ---- 画面の状態機械 ----
const info = () => document.getElementById('game-info').textContent;
const board = () => document.getElementById('board');

function freshBoard() {
  const b = Array.from({ length: SIZE }, () => Array(SIZE).fill(EMPTY));
  b[3][3] = W; b[3][4] = B; b[4][3] = B; b[4][4] = W;
  return b;
}

function scoresOf(b) {
  let black = 0, white = 0;
  b.flat().forEach((x) => { if (x === B) black++; else if (x === W) white++; });
  return { black, white };
}

function expectedInfo(m) {
  const { black, white } = scoresOf(m.board);
  if (m.over) {
    const result = black > white ? '⚫の かち！' : white > black ? '⚪の かち！' : 'ひきわけ！';
    return `おしまい！ ${result}（⚫${black} ⚪${white}）`;
  }
  const names = m.mode === 'pva' ? ['⚫ きみの ばん', '⚪ コンピューターの ばん'] : ['⚫ くろの ばん', '⚪ しろの ばん'];
  return `${names[m.current === B ? 0 : 1]}（⚫${black} ⚪${white}）`;
}

function assertSync(m) {
  if (m.mode === null) { same(info(), 'ひとりか ふたりか えらんでね！', '開始前の表示'); return; }
  const cells = [...board().children];
  same(cells.length, SIZE * SIZE, 'マスの数');
  const actual = cells.map((cell) => {
    const d = cell.querySelector('.disc');
    return d ? (d.classList.contains('black') ? B : W) : EMPTY;
  });
  same(actual, m.board.flat(), '盤');
  same(info(), expectedInfo(m), '表示');
  // 置ける所の しるしは、人の番のときだけ、置けるマスすべてに出る
  if (!m.over) {
    const hints = cells.flatMap((cell, i) => (cell.classList.contains('can-put') ? [i] : []));
    const moves = m.mode === 'pva' && m.current === W ? [] : modelMoves(m.board, m.current).map(([r, c]) => r * SIZE + c);
    same(hints, moves, '置ける所の しるし');
  }
  same(board().style.pointerEvents, m.over ? 'none' : '', '終局したら盤を止め、新しいゲームで戻す');
}

function schedule(m) { m.timers.push(m.now + 500); }

function modelEnd(m) { m.over = true; }

function modelAi(m) {
  if (m.current !== W || m.mode !== 'pva') return;
  let best = null, max = -1;
  for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
    if (m.board[r][c] !== EMPTY) continue;
    const f = modelFlips(m.board, r, c, W);
    if (f.length > max) { max = f.length; best = { r, c, f }; }
  }
  const noMoves = (p) => modelMoves(m.board, p).length === 0;
  if (best && best.f.length > 0) {
    m.board[best.r][best.c] = W;
    best.f.forEach(({ r, c }) => { m.board[r][c] = W; });
    m.current = B;
    if (noMoves(B) && noMoves(W)) modelEnd(m);
    else if (noMoves(B)) { m.current = W; schedule(m); }
  } else {
    m.current = B;
    if (noMoves(B) && noMoves(W)) modelEnd(m);
    else if (noMoves(B)) modelEnd(m);
  }
}

function modelClick(m, r, c) {
  if (m.mode === 'pva' && m.current === W) return;
  if (m.board[r][c] !== EMPTY) return;
  const f = modelFlips(m.board, r, c, m.current);
  if (f.length === 0) return;
  m.board[r][c] = m.current;
  f.forEach((x) => { m.board[x.r][x.c] = m.current; });
  m.current = other(m.current);
  const noMoves = (p) => modelMoves(m.board, p).length === 0;
  if (noMoves(B) && noMoves(W)) { modelEnd(m); return; }
  if (m.mode === 'pva' && m.current === W) { schedule(m); return; }
  if (noMoves(m.current)) {
    m.current = other(m.current);
    if (m.mode === 'pva' && m.current === W) schedule(m);
    else if (noMoves(m.current)) modelEnd(m);
  }
}

function modelAdvance(m, ms) {
  const target = m.now + ms;
  for (;;) {
    m.timers.sort((a, b) => a - b);
    if (!m.timers.length || m.timers[0] > target) break;
    m.now = m.timers.shift();
    modelAi(m);
  }
  m.now = target;
}

const newModel = () => ({ mode: null, board: freshBoard(), current: B, over: false, timers: [], now: 0 });

class Start {
  constructor(mode) { this.mode = mode; }
  check() { return true; }
  run(m) {
    document.getElementById(this.mode === 'pvp' ? 'player-vs-player' : 'player-vs-ai').click();
    // 前のゲームのタイマーは残る（モデルでも残す）
    Object.assign(m, { mode: this.mode, board: freshBoard(), current: B, over: false });
    assertSync(m);
  }
  toString() { return `start(${this.mode})`; }
}

class Click {
  constructor(r, c) { this.r = r; this.c = c; }
  check(m) { return m.mode !== null && !m.over; } // 終局後の盤は pointer-events: none でクリックできない
  run(m) {
    board().children[this.r * SIZE + this.c].click();
    modelClick(m, this.r, this.c);
    assertSync(m);
  }
  toString() { return `click(${this.r},${this.c})`; }
}

// 合法手の 1 つをクリックする（対局を進めて終局まで届かせるため）
class ClickLegal {
  constructor(pick) { this.pick = pick; }
  check(m) { return m.mode !== null && !m.over; }
  run(m, verify = true) {
    const moves = modelMoves(m.board, m.current);
    if (moves.length) {
      const [r, c] = moves[this.pick % moves.length];
      board().children[r * SIZE + c].click();
      modelClick(m, r, c);
    }
    if (verify) assertSync(m);
  }
  toString() { return `clickLegal(#${this.pick})`; }
}

// 終局まで合法手を打ち続ける（AI の番は 0.5 秒進める）。終局後に新しいゲームを始めたときの確認に届かせる
class PlayToEnd {
  constructor(picks) { this.picks = picks; }
  check(m) { return m.mode !== null && !m.over; }
  run(m) {
    for (let i = 0; i < 200 && !m.over; i++) {
      if (m.mode === 'pva' && m.current === W) {
        jest.advanceTimersByTime(500); modelAdvance(m, 500);
      } else {
        new ClickLegal(this.picks[i % this.picks.length]).run(m, false);
      }
    }
    assertSync(m);
  }
  toString() { return `playToEnd(${this.picks.join(',')})`; }
}

class Wait {
  constructor(ms) { this.ms = ms; }
  check() { return true; }
  run(m) { jest.advanceTimersByTime(this.ms); modelAdvance(m, this.ms); assertSync(m); }
  toString() { return `wait(${this.ms}ms)`; }
}

// AI の 0.5 秒（499 / 500 ms）の境界を多めにする
const waitMs = fc.oneof(
  { weight: 3, arbitrary: fc.constantFrom(0, 1, 499, 500, 501) },
  { weight: 1, arbitrary: fc.integer({ min: 0, max: 2000 }) },
);

const commandsArb = fc.commands([
  fc.constantFrom('pvp', 'pva').map((mode) => new Start(mode)),
  fc.tuple(coord, coord).map(([r, c]) => new Click(r, c)),
  fc.nat().map((n) => new ClickLegal(n)),
  fc.nat().map((n) => new ClickLegal(n)),
  fc.array(fc.nat(), { minLength: 1, maxLength: 8 }).map((p) => new PlayToEnd(p)),
  waitMs.map((ms) => new Wait(ms)),
], { maxCommands: 20, size: 'max' });

describe('othello 画面: 状態機械（モデルと DOM の一致）', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('操作の列をどう並べても、モデルと実際の盤が一致する', () => {
    fc.assert(
      fc.property(commandsArb, (cmds) => {
        jest.clearAllTimers();
        loadGame('othello', ['logic.js', 'script.js']);
        const model = newModel();
        assertSync(model);
        fc.modelRun(() => ({ model, real: {} }), cmds);
      }),
      { numRuns: 20 },
    );
  });
});
