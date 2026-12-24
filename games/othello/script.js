document.addEventListener('DOMContentLoaded', () => {
    const boardElement = document.getElementById('board');
    const gameInfoElement = document.getElementById('game-info');
    const messageElement = document.getElementById('message');
    // 単体テストでは logic.js と script.js だけを読み込むので、なくても動くようにする
    const kids = window.Kids ? window.Kids.setup() : null;
    const pvpButton = document.getElementById('player-vs-player');
    const pvaButton = document.getElementById('player-vs-ai');

    const { BOARD_SIZE, EMPTY, PLAYER_BLACK, PLAYER_WHITE, getValidMoves: _getValidMoves, flipDiscs: _flipDiscs, calculateScores, hasAnyValidMoves, checkGameOver } = window.OthelloLogic;

    let board = [];
    let currentPlayer;
    let gameMode = null; // 'pvp' (Player vs Player) or 'pva' (Player vs AI)

    /**
     * Initializes the game board array and sets up the initial pieces.
     * Also creates the visual board cells in HTML.
     */
    function initializeBoard() {
        boardElement.innerHTML = ''; // Clear any existing cells
        board = Array(BOARD_SIZE).fill(null).map(() => Array(BOARD_SIZE).fill(EMPTY));

        // Create HTML cell elements
        for (let r = 0; r < BOARD_SIZE; r++) {
            for (let c = 0; c < BOARD_SIZE; c++) {
                const cell = document.createElement('div');
                cell.classList.add('cell');
                cell.dataset.row = r;
                cell.dataset.col = c;
                cell.addEventListener('click', () => handleCellClick(r, c));
                boardElement.appendChild(cell);
            }
        }

        // Set initial pieces
        // Standard Othello setup:
        // D4 (3,3) = White, E4 (3,4) = Black
        // D5 (4,3) = Black, E5 (4,4) = White
        _placeDiscInternal(3, 3, PLAYER_WHITE);
        _placeDiscInternal(3, 4, PLAYER_BLACK);
        _placeDiscInternal(4, 3, PLAYER_BLACK);
        _placeDiscInternal(4, 4, PLAYER_WHITE);
    }

    /**
     * Internal helper to place a disc on the board array.
     * This function does NOT update the visual board.
     */
    function _placeDiscInternal(row, col, player) {
        if (row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE) {
            board[row][col] = player;
        }
    }

    /**
     * Renders the current state of the board array to the HTML board.
     */
    function renderBoard() {
        for (let r = 0; r < BOARD_SIZE; r++) {
            for (let c = 0; c < BOARD_SIZE; c++) {
                const cell = boardElement.children[r * BOARD_SIZE + c];
                cell.innerHTML = ''; // Clear previous disc
                cell.classList.toggle('can-put', isHumanTurn() && _getValidMoves(board, r, c, currentPlayer).length > 0);
                if (board[r][c] !== EMPTY) {
                    const disc = document.createElement('div');
                    disc.classList.add('disc');
                    disc.classList.add(board[r][c] === PLAYER_BLACK ? 'black' : 'white');
                    cell.appendChild(disc);
                }
            }
        }
    }

    /**
     * Updates the game information display (current player, scores).
     */
    function updateGameInfo() {
        const scores = calculateScores(board);
        let turn = currentPlayer === PLAYER_BLACK ? '⚫ くろの ばん' : '⚪ しろの ばん';
        if (gameMode === 'pva') turn = currentPlayer === PLAYER_BLACK ? '⚫ きみの ばん' : '⚪ コンピューターの ばん';
        gameInfoElement.textContent = `${turn}（⚫${scores.black} ⚪${scores.white}）`;
        renderBoard(); // 置ける所の しるしを、いまの番に合わせる
    }

    function say(text) {
        messageElement.textContent = text;
    }

    function isHumanTurn() {
        return !(gameMode === 'pva' && currentPlayer === PLAYER_WHITE);
    }

    /**
     * Starts a new game with the selected mode.
     * @param {string} mode - The game mode ('pvp' or 'pva').
     */
    function startGame(mode) {
        gameMode = mode;
        currentPlayer = PLAYER_BLACK; // Black always starts
        boardElement.style.pointerEvents = ''; // 前のゲームの終局で止めたクリックを戻す
        initializeBoard(); // Initializes board data and HTML structure
        renderBoard();     // Renders the initial state
        updateGameInfo();  // Updates player info
        pvpButton.setAttribute('aria-pressed', String(mode === 'pvp'));
        pvaButton.setAttribute('aria-pressed', String(mode === 'pva'));
        say('⚫と ⚪で はさむと、ひっくりかえるよ！ ひかっている ところに おけるよ。');
    }

    // --- Event Handlers and Game Logic ---

    function handleCellClick(row, col) {
        if (!gameMode) {
            return;
        }

        // AI（白）の番は、人のクリックを受け付けない（AI が考えている 0.5 秒の間に、人が白を打てていた）
        if (gameMode === 'pva' && currentPlayer === PLAYER_WHITE) {
            return;
        }

        if (board[row][col] === EMPTY) {
            const validMoves = _getValidMoves(board, row, col, currentPlayer);
            if (validMoves.length > 0) {
                _placeDiscInternal(row, col, currentPlayer);
                _flipDiscs(board, validMoves, currentPlayer);
                if (kids) kids.sound(440, 660, 0.1);
                say('');

                // Switch player
                currentPlayer = (currentPlayer === PLAYER_BLACK) ? PLAYER_WHITE : PLAYER_BLACK;
                updateGameInfo(); // Update info for the new player

                if (checkGameOver(board)) {
                    endGame();
                    return;
                }

                // If PvA and it's AI's turn (White)
                if (gameMode === 'pva' && currentPlayer === PLAYER_WHITE) {
                    setTimeout(aiMove, 500); // AI makes a move after a short delay
                } else if (!hasAnyValidMoves(board, currentPlayer)) {
                    say(`${currentPlayer === PLAYER_BLACK ? '⚫' : '⚪'}は おける ところが ないから、おやすみ！`);
                    currentPlayer = (currentPlayer === PLAYER_BLACK) ? PLAYER_WHITE : PLAYER_BLACK; // Pass turn
                    updateGameInfo();
                     if (gameMode === 'pva' && currentPlayer === PLAYER_WHITE) { // If AI's turn again after pass
                        setTimeout(aiMove, 500);
                    } else if (hasAnyValidMoves(board, currentPlayer)) {
                        // Current player (after pass) has moves
                    } else {
                         // Neither player has moves
                        endGame();
                    }
                }


            } else {
                say('そこは はさめないよ。ひかっている ところに おいてね！');
            }

        } else {
            say('もう いしが あるよ。ひかっている ところに おいてね！');
        }
    }

    function endGame() {
        const scores = calculateScores(board);
        let result = 'ひきわけ！';
        if (scores.black > scores.white) result = '⚫の かち！';
        if (scores.white > scores.black) result = '⚪の かち！';
        gameInfoElement.textContent = `おしまい！ ${result}（⚫${scores.black} ⚪${scores.white}）`;
        say('もういちど あそぶ ときは、うえの ボタンを おしてね！');
        if (kids) celebrate(scores, result);
        // Optionally disable board clicks here
        boardElement.style.pointerEvents = 'none';
    }

    function celebrate(scores, result) {
        const alone = gameMode === 'pva';
        const won = scores.black > scores.white;
        const count = `⚫${scores.black}こ ⚪${scores.white}こ`;
        kids.tune(523, 659, 784);
        window.Kids.celebrate({
            emoji: alone && !won ? '💪' : '🏆',
            title: alone && won ? 'きみの かち！' : result,
            text: alone && !won ? `${count}\nさいごまで よく がんばったね！` : count,
            button: 'もういちど ▶',
            onNext: () => startGame(gameMode),
        });
    }

    function aiMove() {
        if (currentPlayer !== PLAYER_WHITE || gameMode !== 'pva') return;

        let bestMove = null;
        let maxFlips = -1;

        // Find all possible moves for AI
        for (let r = 0; r < BOARD_SIZE; r++) {
            for (let c = 0; c < BOARD_SIZE; c++) {
                if (board[r][c] === EMPTY) {
                    const flips = _getValidMoves(board, r, c, PLAYER_WHITE);
                    if (flips.length > maxFlips) {
                        maxFlips = flips.length;
                        bestMove = { r, c, flips };
                    }
                }
            }
        }

        if (bestMove && bestMove.flips.length > 0) {
            _placeDiscInternal(bestMove.r, bestMove.c, PLAYER_WHITE);
            _flipDiscs(board, bestMove.flips, PLAYER_WHITE);
            if (kids) kids.sound(330, 440, 0.1);

            currentPlayer = PLAYER_BLACK; // Switch to human player
            updateGameInfo();

            if (checkGameOver(board)) {
                endGame();
            } else if (!hasAnyValidMoves(board, PLAYER_BLACK)) {
                say('おける ところが ないから、⚫は おやすみ！');
                currentPlayer = PLAYER_WHITE; // AI's turn again
                updateGameInfo(); // Reflect AI is playing again
                setTimeout(aiMove, 500);
            }
        } else {
            // AI has no valid moves, pass turn to human
            say('⚪は おける ところが ないから、おやすみ！ もういちど ⚫の ばん！');
            currentPlayer = PLAYER_BLACK;
            updateGameInfo();
            if (checkGameOver(board)) { // Check if game ends after AI passes
                endGame();
            } else if (!hasAnyValidMoves(board, PLAYER_BLACK)) {
                endGame();
            }
        }
    }

    // --- Initialize Game ---
    pvpButton.addEventListener('click', () => startGame('pvp'));
    pvaButton.addEventListener('click', () => startGame('pva'));

    gameInfoElement.textContent = 'ひとりか ふたりか えらんでね！';
});
