const { createBoard, chooseAction, isSafeMove, isInCheck, getValidMoves } = require('../../../games/shogi/logic');
const { seededRng } = require('../helpers/seeded-rng');

const emptyBoard = () => Array(9).fill(null).map(() => Array(9).fill(null));
const pc = (type, player, promoted = false) => ({ type, player, promoted });

test('はじめの盤は 20枚ずつで、180度まわすと 同じ形', () => {
  const board = createBoard();
  for (const player of ['sente', 'gote']) expect(board.flat().filter((p) => p?.player === player)).toHaveLength(20);
  board.forEach((row, r) => row.forEach((piece, c) => {
    expect(board[8 - r][8 - c]?.type).toBe(piece?.type);
  }));
  expect(board[7][1].type).toBe('BISHOP');
  expect(board[7][7].type).toBe('ROOK');
});

describe('コンピューターの手', () => {
  test('ただで取れる 高い駒を取る。盤は かえない', () => {
    const board = emptyBoard();
    board[0][4] = pc('KING', 'gote');
    board[8][0] = pc('KING', 'sente');
    board[3][4] = pc('ROOK', 'gote');
    board[3][1] = pc('GOLD', 'sente');
    board[3][7] = pc('PAWN', 'sente');
    const before = JSON.stringify(board);
    expect(chooseAction('gote', board, [], [], seededRng(1))).toMatchObject({ action: 'move', fromR: 3, fromC: 4, toR: 3, toC: 1 });
    expect(JSON.stringify(board)).toBe(before);
  });

  test('王手を されたら、王が取られない手だけを えらぶ', () => {
    const board = emptyBoard();
    board[0][4] = pc('KING', 'gote');
    board[8][4] = pc('KING', 'sente');
    board[5][4] = pc('ROOK', 'sente');
    board[2][0] = pc('GOLD', 'gote');
    expect(isInCheck('gote', board)).toBe(true);
    for (let seed = 1; seed <= 20; seed++) {
      const { action, fromR, fromC, toR, toC } = chooseAction('gote', board, [], [], seededRng(seed));
      expect(action).toBe('move');
      expect(isSafeMove(board, fromR, fromC, toR, toC)).toBe(true);
      expect(getValidMoves(board[fromR][fromC], fromR, fromC, board)).toContainEqual([toR, toC]);
    }
  });

  test('もちごまで 王手が できるなら打つ', () => {
    const board = emptyBoard();
    board[0][0] = pc('KING', 'gote');
    board[8][4] = pc('KING', 'sente');
    expect(chooseAction('gote', board, [], [pc('ROOK', 'gote')], seededRng(1))).toMatchObject({ action: 'drop', type: 'ROOK', score: 51 });
  });

  test('させる手がなければ null', () => {
    const board = emptyBoard();
    expect(chooseAction('gote', board, [], [], seededRng(1))).toBeNull();
  });
});
