const {
  PLAYER_SENTE, PLAYER_GOTE,
  isCheckmate, isValidDrop, isUchifuzume, isLegalDrop,
  positionKey, judgeRepetition,
} = require('../../../games/shogi/logic');

const emptyBoard = () => Array(9).fill(null).map(() => Array(9).fill(null));
const pc = (type, player) => ({ type, player, promoted: false });

// 後手玉 (0,4) の両脇を後手の香で、(1,3)(1,5) と (1,4) を先手の金 (2,4) で押さえた局面。
// (1,4) に歩を打つと詰む。
function mateNetBoard() {
  const b = emptyBoard();
  b[0][4] = pc('KING', PLAYER_GOTE);
  b[0][3] = pc('LANCE', PLAYER_GOTE);
  b[0][5] = pc('LANCE', PLAYER_GOTE);
  b[2][4] = pc('GOLD', PLAYER_SENTE);
  b[8][0] = pc('KING', PLAYER_SENTE);
  return b;
}

describe('打ち歩詰め', () => {
  test('歩を打って詰ませる手は打ち歩詰めで、打てない', () => {
    const b = mateNetBoard();
    const hand = [pc('PAWN', PLAYER_SENTE)];
    expect(isValidDrop('PAWN', 1, 4, PLAYER_SENTE, b)).toBe(true);
    expect(isUchifuzume('PAWN', 1, 4, PLAYER_SENTE, b, hand, [])).toBe(true);
    expect(isLegalDrop('PAWN', 1, 4, PLAYER_SENTE, b, hand, [])).toBe(false);
  });

  test('歩以外の駒なら、打って詰ませてよい', () => {
    const b = mateNetBoard();
    const hand = [pc('GOLD', PLAYER_SENTE)];
    expect(isUchifuzume('GOLD', 1, 4, PLAYER_SENTE, b, hand, [])).toBe(false);
    expect(isLegalDrop('GOLD', 1, 4, PLAYER_SENTE, b, hand, [])).toBe(true);
  });

  test('王手でも詰まない歩打ちは打てる (玉が歩を取れる)', () => {
    const b = mateNetBoard();
    b[2][4] = null; // 歩にひもがない
    const hand = [pc('PAWN', PLAYER_SENTE)];
    expect(isUchifuzume('PAWN', 1, 4, PLAYER_SENTE, b, hand, [])).toBe(false);
    expect(isLegalDrop('PAWN', 1, 4, PLAYER_SENTE, b, hand, [])).toBe(true);
  });

  test('相手が打たれた歩を取れるなら打ち歩詰めではない', () => {
    const b = mateNetBoard();
    b[0][5] = pc('SILVER', PLAYER_GOTE); // 後手の銀は斜め前の (1,4) に利く
    const hand = [pc('PAWN', PLAYER_SENTE)];
    expect(isUchifuzume('PAWN', 1, 4, PLAYER_SENTE, b, hand, [])).toBe(false);
    expect(isLegalDrop('PAWN', 1, 4, PLAYER_SENTE, b, hand, [])).toBe(true);
  });

  test('盤上の歩を突いて詰ませる手 (突き歩詰め) は反則ではなく詰み', () => {
    const b = mateNetBoard();
    b[1][4] = pc('PAWN', PLAYER_SENTE);
    expect(isCheckmate(PLAYER_GOTE, b, [], [])).toBe(true);
  });

  test('後手が打つ打ち歩詰めも禁じる', () => {
    const b = emptyBoard();
    b[8][4] = pc('KING', PLAYER_SENTE);
    b[8][3] = pc('LANCE', PLAYER_SENTE);
    b[8][5] = pc('LANCE', PLAYER_SENTE);
    b[6][4] = pc('GOLD', PLAYER_GOTE);
    b[0][0] = pc('KING', PLAYER_GOTE);
    const hand = [pc('PAWN', PLAYER_GOTE)];
    expect(isUchifuzume('PAWN', 7, 4, PLAYER_GOTE, b, [], hand)).toBe(true);
    expect(isLegalDrop('PAWN', 7, 4, PLAYER_GOTE, b, [], hand)).toBe(false);
  });

  test('持ち駒の歩を合駒に打って王手を防げるなら詰みではない', () => {
    // 先手玉 (8,8) に後手の飛 (8,0) が横から王手。逃げ道は先手の香でふさがっている。
    const b = emptyBoard();
    b[8][8] = pc('KING', PLAYER_SENTE);
    b[7][8] = pc('LANCE', PLAYER_SENTE);
    b[7][7] = pc('LANCE', PLAYER_SENTE);
    b[8][0] = pc('ROOK', PLAYER_GOTE);
    b[0][0] = pc('KING', PLAYER_GOTE);
    expect(isCheckmate(PLAYER_SENTE, b, [pc('PAWN', PLAYER_SENTE)], [])).toBe(false);
    expect(isCheckmate(PLAYER_SENTE, b, [], [])).toBe(true);
  });
});

describe('千日手', () => {
  const h = (key, mover, check = false) => ({ key, mover, check });

  test('同じ局面が 3 回までなら続ける', () => {
    const hist = [h('A', null), h('B', 's'), h('C', 'g'), h('D', 's'), h('A', 'g'),
      h('B', 's'), h('C', 'g'), h('D', 's'), h('A', 'g')];
    expect(judgeRepetition(hist)).toBeNull();
  });

  test('同じ局面が 4 回で引き分け', () => {
    const hist = [h('A', null)];
    for (let i = 0; i < 3; i++) {
      hist.push(h('B', PLAYER_SENTE), h('C', PLAYER_GOTE), h('D', PLAYER_SENTE), h('A', PLAYER_GOTE));
    }
    expect(judgeRepetition(hist)).toEqual({ result: 'draw' });
  });

  test('片方が王手をかけ続けた千日手は、王手をかけた側の負け', () => {
    const hist = [h('A', null)];
    for (let i = 0; i < 3; i++) {
      hist.push(h('B', PLAYER_SENTE, true), h('C', PLAYER_GOTE), h('D', PLAYER_SENTE, true), h('A', PLAYER_GOTE));
    }
    expect(judgeRepetition(hist)).toEqual({ result: 'loss', loser: PLAYER_SENTE });
  });

  test('王手が途中で途切れたら連続王手ではなく引き分け', () => {
    const hist = [h('A', null)];
    for (let i = 0; i < 3; i++) {
      hist.push(h('B', PLAYER_SENTE, true), h('C', PLAYER_GOTE), h('D', PLAYER_SENTE, i !== 1), h('A', PLAYER_GOTE));
    }
    expect(judgeRepetition(hist)).toEqual({ result: 'draw' });
  });

  test('後手の連続王手は後手の負け', () => {
    const hist = [h('A', null)];
    for (let i = 0; i < 3; i++) {
      hist.push(h('B', PLAYER_SENTE), h('C', PLAYER_GOTE, true), h('D', PLAYER_SENTE), h('A', PLAYER_GOTE, true));
    }
    expect(judgeRepetition(hist)).toEqual({ result: 'loss', loser: PLAYER_GOTE });
  });

  test('局面のキーは手番と持ち駒を区別する', () => {
    const b = mateNetBoard();
    const k1 = positionKey(b, [], [], PLAYER_SENTE);
    expect(positionKey(b, [], [], PLAYER_GOTE)).not.toBe(k1);
    expect(positionKey(b, [pc('PAWN', PLAYER_SENTE)], [], PLAYER_SENTE)).not.toBe(k1);
    expect(positionKey(b, [], [pc('PAWN', PLAYER_GOTE)], PLAYER_SENTE)).not.toBe(k1);
    const b2 = mateNetBoard();
    b2[2][4] = { ...b2[2][4] };
    expect(positionKey(b2, [], [], PLAYER_SENTE)).toBe(k1);
  });

  test('持ち駒の並び順は局面の区別に使わない', () => {
    const b = mateNetBoard();
    const a = [pc('PAWN', PLAYER_SENTE), pc('GOLD', PLAYER_SENTE)];
    expect(positionKey(b, a, [], PLAYER_SENTE)).toBe(positionKey(b, [...a].reverse(), [], PLAYER_SENTE));
  });
});
