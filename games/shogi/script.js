document.addEventListener('DOMContentLoaded', () => {
  // DOM Elements
  const boardContainer = document.getElementById('game-board-container');
  const playerTurnElement = document.getElementById('player-turn');
  const newGameButton = document.getElementById('new-game-btn');
  const senteCapturedContainer = document.getElementById(
    'sente-captured-pieces',
  );
  const goteCapturedContainer = document.getElementById('gote-captured-pieces');
  const aloneButton = document.getElementById('alone');
  const togetherButton = document.getElementById('together');
  const pieceInfoElement = document.getElementById('piece-info');
  const promoteDialog = document.getElementById('promote');
  const { sound, tune } = window.Kids.setup();

  // --- Piece Definitions from ShogiLogic ---
  const {
    PIECES,
    PROMOTION_MAP,
    UNPROMOTED_MAP,
    PIECE_VALUES,
    PLAYER_SENTE,
    PLAYER_GOTE,
    deepCopyBoard,
    getValidMoves,
    isInCheck,
    isCheckmate,
    canPromote,
    mustPromote,
    isValidDrop,
    isUchifuzume,
    isLegalDrop,
    positionKey,
    judgeRepetition,
  } = window.ShogiLogic;
  // こまの よみかたと うごきかた
  const PIECE_INFO = new Map([
    ['KING', ['おう', 'まわりに ひとつ。とられたら まけ！']],
    ['ROOK', ['ひしゃ', 'たてと よこに どこまでも！']],
    ['BISHOP', ['かく', 'ななめに どこまでも！']],
    ['GOLD', ['きん', 'まえ・よこ・うしろ・ななめまえに ひとつ。']],
    ['SILVER', ['ぎん', 'まえと ななめに ひとつ。']],
    ['KNIGHT', ['けいま', 'ぴょんと とびこえて、2つ まえの となりへ！']],
    ['LANCE', ['きょうしゃ', 'まえに どこまでも！']],
    ['PAWN', ['ふ', 'まえに ひとつ。']],
    ['PROMOTED_ROOK', ['りゅう', 'たてと よこに どこまでも。ななめにも ひとつ！']],
    ['PROMOTED_BISHOP', ['うま', 'ななめに どこまでも。たてと よこにも ひとつ！']],
    ['PROMOTED_SILVER', ['なりぎん', 'きんと おなじ うごき。']],
    ['PROMOTED_KNIGHT', ['なりけい', 'きんと おなじ うごき。']],
    ['PROMOTED_LANCE', ['なりきょう', 'きんと おなじ うごき。']],
    ['PROMOTED_PAWN', ['と', 'きんと おなじ うごき。']],
  ]);
  const START_TEXT = 'こまを タッチすると、うごける ところが ひかるよ！';

  let board = [];
  let currentPlayer = PLAYER_SENTE;
  let selectedPiece = null;
  let selectedPieceForDrop = null;
  let senteCapturedPieces = [];
  let goteCapturedPieces = [];
  let isGameOver = false;
  let gameStatusMessage = '';
  let isSinglePlayerMode = true;
  let isAiThinking = false;
  let isAskingPromotion = false; // 成るか きいている間は、つぎの手を受けつけない
  let positionHistory = []; // 千日手の判定用 ({key, mover, check})

  // --- DOM Utility ---
  function getSquareElement(row, col) {
    return document.querySelector(
      `.square[data-row='${row}'][data-col='${col}']`,
    );
  }

  // --- Valid Move Highlighting ---
  function clearAllValidMoveHighlights() {
    document.querySelectorAll('.valid-move-highlight, .selected-piece-square').forEach((sq) => {
      sq.classList.remove('valid-move-highlight', 'selected-piece-square');
    });
    pieceInfoElement.textContent = START_TEXT;
  }

  function showPieceInfo(key) {
    const [name, howTo] = PIECE_INFO.get(key);
    pieceInfoElement.textContent = `「${name}」 ${howTo}`;
  }

  /** 動かしたあとに 自分の王が とられる手は、光らせない */
  function isSafeMove(piece, fromRow, fromCol, toRow, toCol) {
    const tempBoard = deepCopyBoard(board);
    tempBoard[toRow][toCol] = {...piece};
    tempBoard[fromRow][fromCol] = null;
    return !isInCheck(piece.player, tempBoard);
  }

  function showValidMoveHighlights(piece, fromRow, fromCol) {
    clearAllValidMoveHighlights();
    if (!piece) return;

    sound(520, 620, 0.08);
    showPieceInfo(piece.promoted ? PROMOTION_MAP[piece.type] : piece.type);
    getSquareElement(fromRow, fromCol).classList.add('selected-piece-square');
    getValidMoves(piece, fromRow, fromCol, board)
      .filter(([r, c]) => isSafeMove(piece, fromRow, fromCol, r, c))
      .forEach(([r, c]) => getSquareElement(r, c).classList.add('valid-move-highlight'));
  }

  /** もちごまを 打てる所を光らせる */
  function showDropHighlights(key) {
    sound(520, 620, 0.08);
    showPieceInfo(key);
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (isLegalDrop(key, r, c, currentPlayer, board, senteCapturedPieces, goteCapturedPieces)) {
          getSquareElement(r, c).classList.add('valid-move-highlight');
        }
      }
    }
  }

  // --- Game Initialization & Rendering ---
  function initializeBoard() {
    board = Array(9)
      .fill(null)
      .map(() => Array(9).fill(null));
    senteCapturedPieces = [];
    goteCapturedPieces = [];
    isGameOver = false;
    gameStatusMessage = '';
    isAiThinking = false;
    clearTimeout(aiTimer); // 前の対局の コンピューターの手を止める
    const place = (k, p, r, c) => {
      board[r][c] = {type: k, player: p, promoted: false};
    };
    place('LANCE', PLAYER_GOTE, 0, 0);
    place('KNIGHT', PLAYER_GOTE, 0, 1);
    place('SILVER', PLAYER_GOTE, 0, 2);
    place('GOLD', PLAYER_GOTE, 0, 3);
    place('KING', PLAYER_GOTE, 0, 4);
    place('GOLD', PLAYER_GOTE, 0, 5);
    place('SILVER', PLAYER_GOTE, 0, 6);
    place('KNIGHT', PLAYER_GOTE, 0, 7);
    place('LANCE', PLAYER_GOTE, 0, 8);
    place('ROOK', PLAYER_GOTE, 1, 1);
    place('BISHOP', PLAYER_GOTE, 1, 7);
    for (let i = 0; i < 9; i++) place('PAWN', PLAYER_GOTE, 2, i);
    for (let i = 0; i < 9; i++) place('PAWN', PLAYER_SENTE, 6, i);
    place('BISHOP', PLAYER_SENTE, 7, 1);
    place('ROOK', PLAYER_SENTE, 7, 7);
    place('LANCE', PLAYER_SENTE, 8, 0);
    place('KNIGHT', PLAYER_SENTE, 8, 1);
    place('SILVER', PLAYER_SENTE, 8, 2);
    place('GOLD', PLAYER_SENTE, 8, 3);
    place('KING', PLAYER_SENTE, 8, 4);
    place('GOLD', PLAYER_SENTE, 8, 5);
    place('SILVER', PLAYER_SENTE, 8, 6);
    place('KNIGHT', PLAYER_SENTE, 8, 7);
    place('LANCE', PLAYER_SENTE, 8, 8);
    selectedPiece = null;
    selectedPieceForDrop = null;
    currentPlayer = PLAYER_SENTE;
    positionHistory = [
      {
        key: positionKey(board, senteCapturedPieces, goteCapturedPieces, currentPlayer),
        mover: null,
        check: false,
      },
    ];
    clearAllValidMoveHighlights();
    updatePlayerTurnDisplay();
    renderBoard();
  }
  function renderBoard() {
    boardContainer.innerHTML = '';
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const sq = document.createElement('div');
        sq.classList.add('square');
        sq.dataset.row = r;
        sq.dataset.col = c;
        const pD = board[r][c];
        if (pD) {
          const pE = document.createElement('div');
          pE.classList.add('piece', pD.player);
          let dSK = pD.type;
          if (pD.promoted && PROMOTION_MAP[pD.type]) {
            dSK = PROMOTION_MAP[pD.type];
          }
          pE.textContent = PIECES[dSK];
          if (pD.type === 'KING' && isInCheck(pD.player, board))
            pE.classList.add('in-check');
          sq.appendChild(pE);
        }
        if (
          selectedPiece &&
          selectedPiece.fromRow === r &&
          selectedPiece.fromCol === c
        )
          sq.classList.add('selected-piece-square');
        /* Optional: highlight selected piece's square */ boardContainer.appendChild(
          sq,
        );
      }
    }
    addSquareClickListeners();
    renderCapturedPieces();
    updatePlayerTurnDisplay();
  }
  function renderCapturedPieces() {
    const setup = (cont, list, owner) => {
      if (!cont) return;
      cont.innerHTML = '';
      const counts = {};
      list.forEach((p) => (counts[p.type] = (counts[p.type] || 0) + 1));
      Object.entries(counts).forEach(([key, count]) => {
        const disp = document.createElement('button');
        disp.classList.add('captured-piece-display');
        if (
          selectedPieceForDrop &&
          selectedPieceForDrop.type === key &&
          currentPlayer === owner
        )
          disp.classList.add('selected-for-drop');
        disp.textContent = count > 1 ? `${PIECES[key]}×${count}` : PIECES[key];
        disp.dataset.pieceTypeKey = key;
        if (
          currentPlayer === owner &&
          !isGameOver &&
          !(isSinglePlayerMode && currentPlayer === PLAYER_GOTE)
        )
          disp.addEventListener('click', () =>
            handleCapturedPieceClick(key, owner),
          );
        cont.appendChild(disp);
      });
    };
    setup(senteCapturedContainer, senteCapturedPieces, PLAYER_SENTE);
    setup(goteCapturedContainer, goteCapturedPieces, PLAYER_GOTE);
  }
  function playerName(player) {
    if (isSinglePlayerMode) return player === PLAYER_SENTE ? 'きみ' : 'コンピューター';
    return player === PLAYER_SENTE ? 'したの ひと' : 'うえの ひと';
  }
  function updatePlayerTurnDisplay() {
    let turnText = `${playerName(currentPlayer)}の ばん`;
    if (isGameOver) turnText = gameStatusMessage;
    else if (isAiThinking) turnText = 'コンピューターが かんがえているよ…';
    else if (gameStatusMessage) turnText = `${gameStatusMessage} ${turnText}`;
    playerTurnElement.textContent = turnText;
  }

  // --- AI Logic --- (Same as before)
  let aiTimer = null;
  function makeAiMove() {
    isAiThinking = true;
    updatePlayerTurnDisplay();
    aiTimer = setTimeout(() => {
      let allLegalActions = [];
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          const piece = board[r][c];
          if (piece && piece.player === PLAYER_GOTE) {
            const moves = getValidMoves(piece, r, c, board);
            for (const [mr, mc] of moves) {
              const tempBoard = deepCopyBoard(board);
              const pieceCopy = {...piece};
              const capturedPieceOnTarget = tempBoard[mr][mc];
              tempBoard[mr][mc] = pieceCopy;
              tempBoard[r][c] = null;
              let isPromotion = false;
              if (
                canPromote(pieceCopy, mr, r, PLAYER_GOTE) &&
                !pieceCopy.promoted
              ) {
                isPromotion = true;
              }
              const pieceForCheckTest = {...pieceCopy};
              if (isPromotion) pieceForCheckTest.promoted = true;
              tempBoard[mr][mc] = pieceForCheckTest;
              if (!isInCheck(PLAYER_GOTE, tempBoard)) {
                let score = 0;
                if (capturedPieceOnTarget)
                  score += (PIECE_VALUES[capturedPieceOnTarget.type] || 1) * 10;
                if (isPromotion) score += 2;
                if (isInCheck(PLAYER_SENTE, tempBoard)) score += 50;
                allLegalActions.push({
                  action: 'move',
                  piece,
                  fromR: r,
                  fromC: c,
                  toR: mr,
                  toC: mc,
                  promotion: isPromotion,
                  score,
                });
              }
            }
          }
        }
      }
      for (const capPiece of goteCapturedPieces) {
        for (let dr = 0; dr < 9; dr++) {
          for (let dc = 0; dc < 9; dc++) {
            if (
              isLegalDrop(
                capPiece.type,
                dr,
                dc,
                PLAYER_GOTE,
                board,
                senteCapturedPieces,
                goteCapturedPieces,
              )
            ) {
              const tempBoard = deepCopyBoard(board);
              tempBoard[dr][dc] = {
                type: capPiece.type,
                player: PLAYER_GOTE,
                promoted: false,
              };
              let score = 1;
              if (isInCheck(PLAYER_SENTE, tempBoard)) score += 50;
              allLegalActions.push({
                action: 'drop',
                pieceTypeKey: capPiece.type,
                toR: dr,
                toC: dc,
                score,
              });
            }
          }
        }
      }
      if (allLegalActions.length === 0) {
        isAiThinking = false;
        updatePlayerTurnDisplay();
        return;
      }
      allLegalActions.sort((a, b) => b.score - a.score);
      const bestScore = allLegalActions[0].score;
      const bestMoves = allLegalActions.filter((m) => m.score === bestScore);
      const chosenAction =
        bestMoves[Math.floor(Math.random() * bestMoves.length)];
      if (chosenAction.action === 'move') {
        const pieceToMove = board[chosenAction.fromR][chosenAction.fromC];
        const targetPiece = board[chosenAction.toR][chosenAction.toC];
        if (targetPiece) {
          let unpromotedTypeKey =
            UNPROMOTED_MAP[targetPiece.type] || targetPiece.type;
          goteCapturedPieces.push({
            type: unpromotedTypeKey,
            originalPlayer: targetPiece.player,
          });
        }
        board[chosenAction.fromR][chosenAction.fromC] = null;
        // すでに成っている こまは、動いても成ったまま
        pieceToMove.promoted = pieceToMove.promoted || chosenAction.promotion;
        board[chosenAction.toR][chosenAction.toC] = pieceToMove;
      } else if (chosenAction.action === 'drop') {
        board[chosenAction.toR][chosenAction.toC] = {
          type: chosenAction.pieceTypeKey,
          player: PLAYER_GOTE,
          promoted: false,
        };
        const dropIdx = goteCapturedPieces.findIndex(
          (p) => p.type === chosenAction.pieceTypeKey,
        );
        if (dropIdx > -1) goteCapturedPieces.splice(dropIdx, 1);
      }
      isAiThinking = false;
      switchPlayerAndCheckGameEnd();
    }, 500);
  }

  // --- Click Handlers & Game Flow ---
  function warn(text) {
    sound(330, 300, 0.1);
    pieceInfoElement.textContent = text;
  }
  function handleCapturedPieceClick(typeKey, owner) {
    if (
      isGameOver ||
      isAskingPromotion ||
      currentPlayer !== owner ||
      (isSinglePlayerMode && currentPlayer === PLAYER_GOTE)
    )
      return;
    clearAllValidMoveHighlights();
    if (selectedPieceForDrop && selectedPieceForDrop.type === typeKey) {
      selectedPieceForDrop = null;
    } else {
      selectedPieceForDrop = {type: typeKey, originalPlayer: owner};
      selectedPiece = null;
      showDropHighlights(typeKey);
    }
    renderCapturedPieces();
    updatePlayerTurnDisplay();
  }
  /** こまを成るか きいて、答えを返す。画面を閉じただけなら「しない」 */
  function askPromotion(type) {
    isAskingPromotion = true;
    return new Promise((resolve) => {
      const [before] = PIECE_INFO.get(type);
      const [after, howTo] = PIECE_INFO.get(PROMOTION_MAP[type]);
      document.getElementById('promote-text').textContent = `「${before}」が「${after}」に なるよ！\n${howTo}`;
      promoteDialog.returnValue = '';
      promoteDialog.addEventListener('close', () => {
        isAskingPromotion = false;
        resolve(promoteDialog.returnValue === 'yes');
      }, {once: true});
      promoteDialog.showModal();
    });
  }
  document.getElementById('promote-yes').addEventListener('click', () => promoteDialog.close('yes'));
  document.getElementById('promote-no').addEventListener('click', () => promoteDialog.close('no'));

  async function handleSquareClick(event) {
    if (
      isGameOver ||
      isAiThinking ||
      isAskingPromotion ||
      (isSinglePlayerMode && currentPlayer === PLAYER_GOTE && !isAiThinking)
    )
      return;
    const clickedSq = event.target.closest('.square');
    if (!clickedSq) return;
    const toR = parseInt(clickedSq.dataset.row);
    const toC = parseInt(clickedSq.dataset.col);
    if (selectedPieceForDrop) {
      const pieceToDropKey = selectedPieceForDrop.type;
      if (board[toR][toC]) {
        if (board[toR][toC].player === currentPlayer) {
          selectedPiece = {piece: board[toR][toC], fromRow: toR, fromCol: toC};
          selectedPieceForDrop = null;
          showValidMoveHighlights(
            selectedPiece.piece,
            selectedPiece.fromRow,
            selectedPiece.fromCol,
          );
          renderCapturedPieces();
          updatePlayerTurnDisplay();
        } else {
          warn('そこには おけないよ。ひかっている ところに おいてね！');
        }
        return;
      }
      if (isValidDrop(pieceToDropKey, toR, toC, currentPlayer, board)) {
        const tempBoard = deepCopyBoard(board);
        tempBoard[toR][toC] = {
          type: pieceToDropKey,
          player: currentPlayer,
          promoted: false,
        };
        if (isInCheck(currentPlayer, tempBoard)) {
          warn('そこだと おうさまが とられちゃうよ！');
          return;
        }
        if (
          isUchifuzume(
            pieceToDropKey,
            toR,
            toC,
            currentPlayer,
            board,
            senteCapturedPieces,
            goteCapturedPieces,
          )
        ) {
          warn('もちごまの 「ふ」で とどめは させない きまりだよ！');
          return;
        }
        board[toR][toC] = tempBoard[toR][toC];
        const hand =
          currentPlayer === PLAYER_SENTE
            ? senteCapturedPieces
            : goteCapturedPieces;
        const idx = hand.findIndex((p) => p.type === pieceToDropKey);
        if (idx > -1) hand.splice(idx, 1);
        selectedPieceForDrop = null;
        clearAllValidMoveHighlights();
        switchPlayerAndCheckGameEnd();
      } else {
        warn('そこには おけないよ。ひかっている ところに おいてね！');
      }
    } else if (selectedPiece) {
      const {piece, fromRow, fromCol} = selectedPiece;
      if (fromRow === toR && fromCol === toC) {
        selectedPiece = null;
        clearAllValidMoveHighlights();
        return;
      }
      const targetPiece = board[toR][toC];
      if (targetPiece && targetPiece.player === currentPlayer) {
        selectedPiece = {piece: targetPiece, fromRow: toR, fromCol: toC};
        showValidMoveHighlights(
          selectedPiece.piece,
          selectedPiece.fromRow,
          selectedPiece.fromCol,
        );
        return;
      }
      const validMoves = getValidMoves(piece, fromRow, fromCol, board);
      if (validMoves.some(([r, c]) => r === toR && c === toC)) {
        let pieceToMoveCopy = {...piece};
        if (!isSafeMove(piece, fromRow, fromCol, toR, toC)) {
          warn('そこだと おうさまが とられちゃうよ！');
          return;
        }
        if (canPromote(pieceToMoveCopy, toR, fromRow, currentPlayer)) {
          if (
            mustPromote(pieceToMoveCopy, toR, currentPlayer) ||
            (await askPromotion(pieceToMoveCopy.type))
          ) {
            pieceToMoveCopy.promoted = true;
          }
        }
        let actualMovedPiece = {...piece};
        if (targetPiece && targetPiece.player !== currentPlayer) {
          const captured = targetPiece;
          let unpromotedTypeKey =
            UNPROMOTED_MAP[captured.type] || captured.type;
          (currentPlayer === PLAYER_SENTE
            ? senteCapturedPieces
            : goteCapturedPieces
          ).push({type: unpromotedTypeKey, originalPlayer: captured.player});
        }
        board[fromRow][fromCol] = null;
        if (canPromote(actualMovedPiece, toR, fromRow, currentPlayer)) {
          if (
            mustPromote(actualMovedPiece, toR, currentPlayer) ||
            pieceToMoveCopy.promoted
          ) {
            actualMovedPiece.promoted = true;
          }
        }
        board[toR][toC] = actualMovedPiece;
        selectedPiece = null;
        clearAllValidMoveHighlights();
        switchPlayerAndCheckGameEnd();
      } else {
        warn('そこには うごけないよ。ひかっている ところに うごかしてね！');
      }
    } else {
      const pieceOnSq = board[toR][toC];
      if (pieceOnSq && pieceOnSq.player === currentPlayer) {
        selectedPiece = {piece: pieceOnSq, fromRow: toR, fromCol: toC};
        selectedPieceForDrop = null;
        showValidMoveHighlights(
          selectedPiece.piece,
          selectedPiece.fromRow,
          selectedPiece.fromCol,
        );
        renderCapturedPieces();
        updatePlayerTurnDisplay();
      } else if (!pieceOnSq) {
        clearAllValidMoveHighlights();
      }
    }
  }
  function switchPlayerAndCheckGameEnd() {
    const prevPlayer = currentPlayer;
    let winner = null;
    sound(440, 330, 0.08);
    currentPlayer = currentPlayer === PLAYER_SENTE ? PLAYER_GOTE : PLAYER_SENTE;
    gameStatusMessage = '';
    if (
      isCheckmate(currentPlayer, board, senteCapturedPieces, goteCapturedPieces)
    ) {
      gameStatusMessage = `つみ！ ${playerName(prevPlayer)}の かち！`;
      winner = prevPlayer;
      isGameOver = true;
    } else {
      const givesCheck = isInCheck(currentPlayer, board);
      positionHistory.push({
        key: positionKey(board, senteCapturedPieces, goteCapturedPieces, currentPlayer),
        mover: prevPlayer,
        check: givesCheck,
      });
      const repetition = judgeRepetition(positionHistory);
      if (repetition && repetition.result === 'loss') {
        winner = repetition.loser === PLAYER_SENTE ? PLAYER_GOTE : PLAYER_SENTE;
        gameStatusMessage = `おなじ おうてを くりかえしたよ。${playerName(winner)}の かち！`;
        isGameOver = true;
      } else if (repetition) {
        gameStatusMessage = 'おなじ かたちが 4かい でたから、ひきわけ！';
        isGameOver = true;
      } else if (givesCheck) {
        gameStatusMessage = 'おうて！';
      }
    }
    clearAllValidMoveHighlights();
    renderBoard();
    if (isGameOver) {
      celebrate(winner);
    } else if (isSinglePlayerMode && currentPlayer === PLAYER_GOTE) {
      makeAiMove();
    }
  }
  function celebrate(winner) {
    tune(523, 659, 784);
    const lost = isSinglePlayerMode && winner === PLAYER_GOTE;
    window.Kids.celebrate({
      emoji: lost ? '💪' : '🏆',
      title: winner ? `${playerName(winner)}の かち！` : 'ひきわけ！',
      text: lost ? 'さいごまで よく がんばったね！' : 'すごい しょうぶ だったね！',
      button: 'もういちど ▶',
      onNext: startGame,
    });
  }
  function addSquareClickListeners() {
    const squares = document.querySelectorAll('.square');
    squares.forEach((sq) => {
      sq.removeEventListener('click', handleSquareClick);
      sq.addEventListener('click', handleSquareClick);
    });
  }

  // Event Listeners for Controls
  newGameButton.addEventListener('click', startGame);
  const setMode = (alone) => {
    isSinglePlayerMode = alone;
    aloneButton.setAttribute('aria-pressed', String(alone));
    togetherButton.setAttribute('aria-pressed', String(!alone));
    startGame();
  };
  aloneButton.addEventListener('click', () => setMode(true));
  togetherButton.addEventListener('click', () => setMode(false));

  function startGame() {
    initializeBoard();
  }
  startGame();
});
