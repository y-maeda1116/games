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
    PLAYER_SENTE,
    PLAYER_GOTE,
    getValidMoves,
    isInCheck,
    isCheckmate,
    canPromote,
    mustPromote,
    isValidDrop,
    isUchifuzume,
    isLegalDrop,
    createBoard,
    isSafeMove,
    isSafeDrop,
    chooseAction,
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

  function showValidMoveHighlights(piece, fromRow, fromCol) {
    clearAllValidMoveHighlights();
    if (!piece) return;

    sound(520, 620, 0.08);
    showPieceInfo(piece.promoted ? PROMOTION_MAP[piece.type] : piece.type);
    getSquareElement(fromRow, fromCol).classList.add('selected-piece-square');
    getValidMoves(piece, fromRow, fromCol, board)
      // 動かしたあとに 自分の王が とられる手は、光らせない
      .filter(([r, c]) => isSafeMove(board, fromRow, fromCol, r, c))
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
    board = createBoard();
    senteCapturedPieces = [];
    goteCapturedPieces = [];
    isGameOver = false;
    gameStatusMessage = '';
    isAiThinking = false;
    clearTimeout(aiTimer); // 前の対局の コンピューターの手を止める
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

  // --- 盤を かえる ---
  const handOf = (player) => (player === PLAYER_SENTE ? senteCapturedPieces : goteCapturedPieces);

  /** currentPlayer の こまを動かす。相手の こまが あれば、もちごまにする */
  function movePiece(fromRow, fromCol, toRow, toCol, promote) {
    const piece = board[fromRow][fromCol];
    const target = board[toRow][toCol];
    if (target) {
      handOf(currentPlayer).push({
        type: UNPROMOTED_MAP[target.type] || target.type,
        originalPlayer: target.player,
      });
    }
    board[fromRow][fromCol] = null;
    // すでに成っている こまは、動いても成ったまま
    board[toRow][toCol] = {...piece, promoted: piece.promoted || promote};
  }

  /** currentPlayer の もちごまを打つ */
  function dropPiece(type, row, col) {
    board[row][col] = {type, player: currentPlayer, promoted: false};
    const hand = handOf(currentPlayer);
    const index = hand.findIndex((p) => p.type === type);
    if (index > -1) hand.splice(index, 1);
  }

  // --- コンピューターの ばん（手の えらび方は logic.js の chooseAction） ---
  let aiTimer = null;
  function makeAiMove() {
    isAiThinking = true;
    updatePlayerTurnDisplay();
    aiTimer = setTimeout(() => {
      const chosen = chooseAction(PLAYER_GOTE, board, senteCapturedPieces, goteCapturedPieces);
      isAiThinking = false;
      if (!chosen) {
        updatePlayerTurnDisplay();
        return;
      }
      if (chosen.action === 'move') movePiece(chosen.fromR, chosen.fromC, chosen.toR, chosen.toC, chosen.promote);
      else dropPiece(chosen.type, chosen.toR, chosen.toC);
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
        if (!isSafeDrop(pieceToDropKey, toR, toC, currentPlayer, board)) {
          warn('そこだと おうさまが とられちゃうよ！');
          return;
        }
        if (isUchifuzume(pieceToDropKey, toR, toC, currentPlayer, board, senteCapturedPieces, goteCapturedPieces)) {
          warn('もちごまの 「ふ」で とどめは させない きまりだよ！');
          return;
        }
        dropPiece(pieceToDropKey, toR, toC);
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
        if (!isSafeMove(board, fromRow, fromCol, toR, toC)) {
          warn('そこだと おうさまが とられちゃうよ！');
          return;
        }
        const promote = canPromote(piece, toR, fromRow, currentPlayer)
          && (mustPromote(piece, toR, currentPlayer) || (await askPromotion(piece.type)));
        movePiece(fromRow, fromCol, toR, toC, promote);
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
