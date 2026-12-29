/**
 * Shogi pure game logic — no DOM dependencies.
 * Attached to window.ShogiLogic for use by script.js.
 * Also exports via CommonJS for Jest unit tests.
 */
const ShogiLogic = (() => {
  const PIECES = {
    KING: '玉', ROOK: '飛', BISHOP: '角', GOLD: '金', SILVER: '銀',
    KNIGHT: '桂', LANCE: '香', PAWN: '歩',
    PROMOTED_ROOK: '龍', PROMOTED_BISHOP: '馬',
    PROMOTED_SILVER: '全', PROMOTED_KNIGHT: '圭',
    PROMOTED_LANCE: '杏', PROMOTED_PAWN: 'と',
  };

  const PROMOTION_MAP = {
    ROOK: 'PROMOTED_ROOK', BISHOP: 'PROMOTED_BISHOP',
    SILVER: 'PROMOTED_SILVER', KNIGHT: 'PROMOTED_KNIGHT',
    LANCE: 'PROMOTED_LANCE', PAWN: 'PROMOTED_PAWN',
  };

  const UNPROMOTED_MAP = {
    PROMOTED_ROOK: 'ROOK', PROMOTED_BISHOP: 'BISHOP',
    PROMOTED_SILVER: 'SILVER', PROMOTED_KNIGHT: 'KNIGHT',
    PROMOTED_LANCE: 'LANCE', PROMOTED_PAWN: 'PAWN',
  };

  const PROMOTABLE_PIECE_KEYS = Object.keys(PROMOTION_MAP);

  const PIECE_VALUES = {
    PAWN: 1, LANCE: 3, KNIGHT: 3, SILVER: 5, GOLD: 6,
    BISHOP: 8, ROOK: 10, KING: 1000,
    PROMOTED_PAWN: 4, PROMOTED_LANCE: 4, PROMOTED_KNIGHT: 4,
    PROMOTED_SILVER: 6, PROMOTED_BISHOP: 10, PROMOTED_ROOK: 12,
  };

  const PLAYER_SENTE = 'sente';
  const PLAYER_GOTE = 'gote';
  const SENTE_PROMOTION_ZONE = [0, 1, 2];
  const GOTE_PROMOTION_ZONE = [6, 7, 8];

  function deepCopyBoard(b) {
    return b.map(r => r.map(p => (p ? { ...p } : null)));
  }

  function getKingPosition(player, currentBoard) {
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const p = currentBoard[r][c];
        if (p && p.type === 'KING' && p.player === player) return { r, c };
      }
    }
    return null;
  }

  const pieceMoveLogic = {
    PAWN: (r, c, player) => {
      const dir = player === PLAYER_SENTE ? -1 : 1;
      return [[r + dir, c]];
    },
    LANCE: (r, c, player, p, b) => {
      const dir = player === PLAYER_SENTE ? -1 : 1;
      const m = [];
      for (let i = 1; i < 9; i++) {
        const nR = r + dir * i;
        if (nR < 0 || nR > 8) break;
        const tP = b[nR][c];
        if (tP) { if (tP.player !== player) m.push([nR, c]); break; }
        m.push([nR, c]);
      }
      return m;
    },
    KNIGHT: (r, c, player) => {
      const dir = player === PLAYER_SENTE ? -1 : 1;
      return [[r + dir * 2, c - 1], [r + dir * 2, c + 1]];
    },
    SILVER: (r, c, player) => {
      const dir = player === PLAYER_SENTE ? -1 : 1;
      return [[r + dir, c], [r + dir, c - 1], [r + dir, c + 1], [r - dir, c - 1], [r - dir, c + 1]];
    },
    GOLD: (r, c, player) => {
      const dir = player === PLAYER_SENTE ? -1 : 1;
      return [[r + dir, c], [r - dir, c], [r, c - 1], [r, c + 1], [r + dir, c - 1], [r + dir, c + 1]]
        .filter(([nr, nc]) => !(nr === r - dir && (nc === c - 1 || nc === c + 1)));
    },
    BISHOP: (r, c, player, p, b) => {
      const m = [];
      const dirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
      for (const [dr, dc] of dirs) {
        for (let i = 1; i < 9; i++) {
          const nR = r + dr * i, nC = c + dc * i;
          if (nR < 0 || nR > 8 || nC < 0 || nC > 8) break;
          const tP = b[nR][nC];
          if (tP) { if (tP.player !== player) m.push([nR, nC]); break; }
          m.push([nR, nC]);
        }
      }
      return m;
    },
    ROOK: (r, c, player, p, b) => {
      const m = [];
      const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (const [dr, dc] of dirs) {
        for (let i = 1; i < 9; i++) {
          const nR = r + dr * i, nC = c + dc * i;
          if (nR < 0 || nR > 8 || nC < 0 || nC > 8) break;
          const tP = b[nR][nC];
          if (tP) { if (tP.player !== player) m.push([nR, nC]); break; }
          m.push([nR, nC]);
        }
      }
      return m;
    },
    KING: (r, c) => {
      return [[r - 1, c - 1], [r - 1, c], [r - 1, c + 1], [r, c - 1], [r, c + 1], [r + 1, c - 1], [r + 1, c], [r + 1, c + 1]];
    },
    PROMOTED_ROOK: (r, c, player, p, b) => {
      let m = pieceMoveLogic.ROOK(r, c, player, p, b);
      m.push(...[[r + 1, c + 1], [r + 1, c - 1], [r - 1, c + 1], [r - 1, c - 1]]);
      return m;
    },
    PROMOTED_BISHOP: (r, c, player, p, b) => {
      let m = pieceMoveLogic.BISHOP(r, c, player, p, b);
      m.push(...[[r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]]);
      return m;
    },
  };
  pieceMoveLogic.PROMOTED_PAWN = pieceMoveLogic.GOLD;
  pieceMoveLogic.PROMOTED_LANCE = pieceMoveLogic.GOLD;
  pieceMoveLogic.PROMOTED_KNIGHT = pieceMoveLogic.GOLD;
  pieceMoveLogic.PROMOTED_SILVER = pieceMoveLogic.GOLD;

  function getValidMoves(pc, r, c, cB) {
    let k = pc.type;
    if (pc.promoted && PROMOTION_MAP[pc.type]) {
      k = PROMOTION_MAP[pc.type];
    }
    const fn = pieceMoveLogic[k];
    if (!fn) return [];
    return fn(r, c, pc.player, pc, cB)
      .filter(([tR, tC]) => tR >= 0 && tR < 9 && tC >= 0 && tC < 9 && (!cB[tR][tC] || cB[tR][tC].player !== pc.player));
  }

  function isInCheck(player, currentBoard) {
    const kingPos = getKingPosition(player, currentBoard);
    if (!kingPos) return false;
    const opp = player === PLAYER_SENTE ? PLAYER_GOTE : PLAYER_SENTE;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const p = currentBoard[r][c];
        if (p && p.player === opp) {
          const moves = getValidMoves(p, r, c, currentBoard);
          if (moves.some(([mr, mc]) => mr === kingPos.r && mc === kingPos.c)) return true;
        }
      }
    }
    return false;
  }

  function isCheckmate(player, currentBoard, senteCaptured, goteCaptured) {
    if (!isInCheck(player, currentBoard)) return false;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const p = currentBoard[r][c];
        if (p && p.player === player) {
          const moves = getValidMoves(p, r, c, currentBoard);
          for (const [mr, mc] of moves) {
            const tB = deepCopyBoard(currentBoard);
            const simPiece = { ...p };
            tB[mr][mc] = simPiece;
            tB[r][c] = null;
            // 注: 成り状態は王手判定に影響しない (isInCheck は相手駒の攻撃のみを
            // 走査するため)。移動先が同じなら成り/不成どちらの盤面でも判定は同じ。
            if (!isInCheck(player, tB)) return false;
          }
        }
      }
    }
    const captured = player === PLAYER_SENTE ? senteCaptured : goteCaptured;
    if (captured) {
      for (const cp of captured) {
        for (let dr = 0; dr < 9; dr++) {
          for (let dc = 0; dc < 9; dc++) {
            if (isLegalDrop(cp.type, dr, dc, player, currentBoard, senteCaptured, goteCaptured)) {
              return false;
            }
          }
        }
      }
    }
    return true;
  }

  function isPromotionZone(row, player) {
    return player === PLAYER_SENTE
      ? SENTE_PROMOTION_ZONE.includes(row)
      : GOTE_PROMOTION_ZONE.includes(row);
  }

  function canPromote(pc, toR, fromR, plyr) {
    if (pc.promoted || !PROMOTABLE_PIECE_KEYS.includes(pc.type)) return false;
    return isPromotionZone(toR, plyr) || isPromotionZone(fromR, plyr);
  }

  function mustPromote(pc, toR, plyr) {
    if (pc.type === 'PAWN' || pc.type === 'LANCE') {
      return plyr === PLAYER_SENTE ? toR === 0 : toR === 8;
    }
    if (pc.type === 'KNIGHT') {
      return plyr === PLAYER_SENTE ? (toR === 0 || toR === 1) : (toR === 7 || toR === 8);
    }
    return false;
  }

  function isValidDrop(key, toR, toC, player, cB) {
    if (cB[toR][toC]) return false;
    if ((key === 'PAWN' || key === 'LANCE') &&
        ((player === PLAYER_SENTE && toR === 0) || (player === PLAYER_GOTE && toR === 8))) return false;
    if (key === 'KNIGHT' &&
        ((player === PLAYER_SENTE && (toR === 0 || toR === 1)) || (player === PLAYER_GOTE && (toR === 7 || toR === 8)))) return false;
    if (key === 'PAWN') {
      for (let r = 0; r < 9; r++) {
        const ep = cB[r][toC];
        if (ep && ep.player === player && ep.type === 'PAWN' && !ep.promoted) return false;
      }
    }
    return true;
  }

  function opponentOf(player) {
    return player === PLAYER_SENTE ? PLAYER_GOTE : PLAYER_SENTE;
  }

  /** 打ったあとの盤。もとの盤は変えない */
  function boardAfterDrop(key, toR, toC, player, cB) {
    const tB = deepCopyBoard(cB);
    tB[toR][toC] = { type: key, player, promoted: false };
    return tB;
  }

  /** 打ったあとに自玉が取られない手か */
  function isSafeDrop(key, toR, toC, player, cB) {
    return !isInCheck(player, boardAfterDrop(key, toR, toC, player, cB));
  }

  /**
   * 打ち歩詰め: 歩を打って相手玉を詰ませる手。将棋の禁じ手。
   * (突き歩詰め = 盤上の歩を動かして詰ませる手は反則ではない)
   */
  function isUchifuzume(key, toR, toC, player, cB, senteCaptured, goteCaptured) {
    if (key !== 'PAWN') return false;
    const tB = boardAfterDrop('PAWN', toR, toC, player, cB);
    const opp = opponentOf(player);
    if (!isInCheck(opp, tB)) return false;
    return isCheckmate(opp, tB, senteCaptured, goteCaptured);
  }

  /**
   * 打てる手かどうか。isValidDrop (空きマス・行き所のない駒・二歩) に加えて、
   * 自玉を王手にさらす手と打ち歩詰めを禁じる。
   * 打った駒は持ち駒から 1 枚減るが、打ち歩詰めの判定は相手の持ち駒しか使わないので
   * 持ち駒の配列はそのまま渡してよい。
   */
  function isLegalDrop(key, toR, toC, player, cB, senteCaptured, goteCaptured) {
    if (!isValidDrop(key, toR, toC, player, cB) || !isSafeDrop(key, toR, toC, player, cB)) return false;
    return !isUchifuzume(key, toR, toC, player, cB, senteCaptured, goteCaptured);
  }

  const START_ROWS = [
    'LANCE KNIGHT SILVER GOLD KING GOLD SILVER KNIGHT LANCE',
    '. ROOK . . . . . BISHOP .',
    'PAWN PAWN PAWN PAWN PAWN PAWN PAWN PAWN PAWN',
  ].map((row) => row.split(' '));

  /** 対局を始めるときの盤。後手の並びを 180 度回すと先手の並びになる */
  function createBoard() {
    const rowOf = (types, player) => types.map((type) => (type === '.' ? null : { type, player, promoted: false }));
    const empty = () => Array(9).fill(null);
    return [
      ...START_ROWS.map((types) => rowOf(types, PLAYER_GOTE)),
      empty(), empty(), empty(),
      ...[...START_ROWS].reverse().map((types) => rowOf([...types].reverse(), PLAYER_SENTE)),
    ];
  }

  /** 動かしたあとの盤。もとの盤は変えない */
  function boardAfterMove(cB, fromR, fromC, toR, toC, promote = false) {
    const tB = deepCopyBoard(cB);
    const piece = tB[fromR][fromC];
    tB[toR][toC] = { ...piece, promoted: piece.promoted || promote };
    tB[fromR][fromC] = null;
    return tB;
  }

  /** 動かしたあとに自玉が取られない手か */
  function isSafeMove(cB, fromR, fromC, toR, toC) {
    return !isInCheck(cB[fromR][fromC].player, boardAfterMove(cB, fromR, fromC, toR, toC));
  }

  /**
   * コンピューターが指せる手と、その点数。王手をいちばん高く、つぎに価値の高い駒を取る手を選ぶ。
   * 成れるときは必ず成る。
   */
  function scoredActions(player, cB, senteCaptured, goteCaptured) {
    const opponent = opponentOf(player);
    const checkScore = (tB) => (isInCheck(opponent, tB) ? 50 : 0);
    const actions = [];
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const piece = cB[r][c];
        if (!piece || piece.player !== player) continue;
        for (const [toR, toC] of getValidMoves(piece, r, c, cB)) {
          if (!isSafeMove(cB, r, c, toR, toC)) continue;
          const target = cB[toR][toC];
          const promote = canPromote(piece, toR, r, player);
          const score = (target ? (PIECE_VALUES[target.type] || 1) * 10 : 0) + (promote ? 2 : 0)
            + checkScore(boardAfterMove(cB, r, c, toR, toC, promote));
          actions.push({ action: 'move', fromR: r, fromC: c, toR, toC, promote, score });
        }
      }
    }
    for (const { type } of player === PLAYER_SENTE ? senteCaptured : goteCaptured) {
      for (let toR = 0; toR < 9; toR++) {
        for (let toC = 0; toC < 9; toC++) {
          if (!isLegalDrop(type, toR, toC, player, cB, senteCaptured, goteCaptured)) continue;
          actions.push({ action: 'drop', type, toR, toC, score: 1 + checkScore(boardAfterDrop(type, toR, toC, player, cB)) });
        }
      }
    }
    return actions;
  }

  /** コンピューターの手。いちばん点数の高い手から 1 つ選ぶ。指せる手がなければ null */
  function chooseAction(player, cB, senteCaptured, goteCaptured, rng = Math.random) {
    const actions = scoredActions(player, cB, senteCaptured, goteCaptured);
    if (actions.length === 0) return null;
    const best = Math.max(...actions.map((a) => a.score));
    const bestActions = actions.filter((a) => a.score === best);
    return bestActions[Math.floor(rng() * bestActions.length)];
  }

  /** 千日手の判定に使う局面のキー (盤面・両者の持ち駒・手番)。 */
  function positionKey(cB, senteCaptured, goteCaptured, toMove) {
    const cells = [];
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const p = cB[r][c];
        cells.push(p ? `${p.player[0]}${p.type}${p.promoted ? '+' : ''}` : '.');
      }
    }
    const hand = (list) => (list || []).map((p) => p.type).sort().join(',');
    return `${cells.join(' ')}|${hand(senteCaptured)}|${hand(goteCaptured)}|${toMove}`;
  }

  /**
   * 千日手の判定。history は対局開始からの局面の列で、各要素は
   * { key, mover, check } (mover: その局面を作った手の指し手、開始局面は null。
   * check: その手で相手に王手をかけたか)。
   * 最後の局面が 4 回目の出現なら千日手。1 回目から 4 回目までの間で、
   * 片方の手がすべて王手なら、その側の負け (連続王手の千日手)。それ以外は引き分け。
   * 千日手でなければ null。
   */
  function judgeRepetition(history) {
    if (!history || history.length === 0) return null;
    const last = history[history.length - 1];
    const idx = [];
    history.forEach((h, i) => { if (h.key === last.key) idx.push(i); });
    if (idx.length < 4) return null;
    const span = history.slice(idx[idx.length - 4] + 1);
    for (const side of [PLAYER_SENTE, PLAYER_GOTE]) {
      const mine = span.filter((h) => h.mover === side);
      if (mine.length > 0 && mine.every((h) => h.check)) {
        return { result: 'loss', loser: side };
      }
    }
    return { result: 'draw' };
  }

  return {
    PIECES, PROMOTION_MAP, UNPROMOTED_MAP, PROMOTABLE_PIECE_KEYS, PIECE_VALUES,
    PLAYER_SENTE, PLAYER_GOTE, SENTE_PROMOTION_ZONE, GOTE_PROMOTION_ZONE,
    deepCopyBoard, getKingPosition, getValidMoves, isInCheck, isCheckmate,
    isPromotionZone, canPromote, mustPromote, isValidDrop,
    isUchifuzume, isLegalDrop, createBoard, isSafeMove, isSafeDrop, chooseAction, positionKey, judgeRepetition,
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ShogiLogic;
}

if (typeof window !== 'undefined') {
  window.ShogiLogic = ShogiLogic;
}
