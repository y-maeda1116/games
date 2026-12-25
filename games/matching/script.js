document.addEventListener('DOMContentLoaded', () => {
    const gameBoard = document.getElementById('game-board');
    const messageArea = document.getElementById('message-area');
    const resetButton = document.getElementById('reset-button');
    // 単体テストでは script.js だけを読み込むので、なくても動くようにする
    const kids = window.Kids ? window.Kids.setup() : null;
    const t = (key, params) => window.i18n.t(`games.matching.${key}`, params);

    const LEVELS = { easy: 6, medium: 10, hard: 15 }; // ペアの数
    const HIRAGANA = 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん';
    const toKatakana = (c) => String.fromCharCode(c.charCodeAt(0) + 0x60);

    // 「なかま」の つくりかた。[表に出る字1, 字2] を count 組。どの組も まぎれない
    const DECKS = {
        animals: (count) => shuffle([...'🐱🐶🐠🐦🦁🐘🐼🐨🦊🐻🐵🐸🦉🦋🐞🐰🐷🐮🐙🐢']).slice(0, count).map((a) => [a, a]),
        // へ と ヘ は 見分けがつかないので使わない
        letters: (count) => shuffle([...HIRAGANA].filter((c) => c !== 'へ')).slice(0, count).map((c) => [c, toKatakana(c)]),
        // こたえが ぜんぶ ちがう たしざん
        sums: (count) => Array.from({ length: count }, (_, i) => {
            const sum = i + 2;
            const left = 1 + Math.floor(Math.random() * (sum - 1));
            return [`${left}+${sum - left}`, String(sum)];
        }),
    };

    let currentDeck = 'animals';
    let currentDifficulty = 'easy';

    let flippedCards = [];
    let flipBackTimer = null; // そろわなかった 2 枚を裏に戻すタイマー
    let matchedPairs = 0;
    let totalPairs = 0;
    let turns = 0;
    let boardId = 0; // 盤を作り直すたびに増える

    // Function to shuffle an array (Fisher-Yates shuffle)
    function shuffle(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
        return array;
    }

    /** 画面の向きに合わせて、カードが大きく見える ならべかたにする */
    function layout() {
        const cards = totalPairs * 2;
        const portrait = window.innerHeight > window.innerWidth;
        const short = { 12: 3, 20: 4, 30: 5 }[cards];
        const cols = portrait ? short : cards / short;
        gameBoard.style.setProperty('--cols', cols);
        gameBoard.style.setProperty('--rows', cards / cols);
    }

    function createCard(face, pair) {
        const card = document.createElement('button');
        card.classList.add('card');
        card.dataset.item = pair; // 同じ値の 2 枚が なかま

        const cardFront = document.createElement('div');
        cardFront.classList.add('card-face', 'card-front');
        cardFront.textContent = '⭐';

        const cardBack = document.createElement('div');
        cardBack.classList.add('card-face', 'card-back');
        cardBack.classList.toggle('long', face.length > 2 && face.includes('+'));
        cardBack.textContent = face;

        card.append(cardFront, cardBack);
        card.addEventListener('click', handleCardClick);
        return card;
    }

    // Function to create the game board
    function createBoard() {
        const pairs = DECKS[currentDeck](LEVELS[currentDifficulty]);
        totalPairs = pairs.length;
        boardId++;
        messageArea.textContent = '';
        matchedPairs = 0;
        turns = 0;
        // 前の盤のタイマーを止める（残っていると、新しい盤でめくったカードが flippedCards から消え、
        // 表のまま二度とめくれなくなる）
        clearTimeout(flipBackTimer);
        flipBackTimer = null;
        flippedCards = [];

        const cards = shuffle(pairs.flatMap(([a, b]) => [createCard(a, b), createCard(b, b)]));
        cards.forEach((card, index) => { card.dataset.id = index; });
        gameBoard.replaceChildren(...cards);
        layout();

        document.querySelectorAll('.choice').forEach((choice) => {
            const on = choice.dataset.deck === currentDeck || choice.dataset.level === currentDifficulty;
            choice.setAttribute('aria-pressed', String(on));
        });
    }

    // Function to handle card click
    function handleCardClick(event) {
        const clickedCard = event.currentTarget;

        // Ignore click if card is already flipped or matched
        if (flippedCards.length === 2 || clickedCard.classList.contains('flipped') || clickedCard.classList.contains('matched')) {
            return;
        }

        clickedCard.classList.add('flipped');
        flippedCards.push(clickedCard);

        if (flippedCards.length === 2) {
            turns++;
            checkForMatch();
        } else if (kids) {
            kids.sound(520, 620, 0.08);
        }
    }

    // Function to check for a match
    function checkForMatch() {
        const [card1, card2] = flippedCards;

        if (card1.dataset.item === card2.dataset.item) {
            // Match found
            card1.classList.add('matched');
            card2.classList.add('matched');
            matchedPairs++;
            flippedCards = [];

            if (matchedPairs === totalPairs) {
                messageArea.textContent = window.i18n ? window.i18n.t('common.youWin') : 'You Win!';
                if (kids) celebrate();
            } else if (kids) {
                kids.tune(660, 880);
            }
        } else {
            if (kids) kids.sound(330, 300, 0.1);
            // No match, flip back after a delay
            flipBackTimer = setTimeout(() => {
                card1.classList.remove('flipped');
                card2.classList.remove('flipped');
                flippedCards = [];
                flipBackTimer = null;
            }, 1000); // 1 second delay
        }
    }

    /** めくった回数の いちばん少ない記録を、種類と枚数ごとに残す */
    function saveRecord() {
        const key = `matchingTurns-${currentDeck}-${currentDifficulty}`;
        try {
            const best = Number(window.Players.getItem(key)) || Infinity;
            if (turns < best) window.Players.setItem(key, String(turns));
            return best !== Infinity && turns < best;
        } catch {
            return false; // 保存できなくても続ける
        }
    }

    function celebrate() {
        kids.tune(523, 659, 784, 1047);
        const isRecord = saveRecord();
        const finished = boardId;
        // さいごの 2 枚を見てから お祝いする。待つあいだに盤を替えたら、お祝いしない
        setTimeout(() => {
            if (boardId !== finished) return;
            window.Kids.celebrate({
                emoji: '🃏',
                title: t('done'),
                text: t('turns', { count: turns }) + (isRecord ? `\n${t('record')}` : ''),
                button: t('again'),
                onNext: createBoard,
            });
        }, 900);
    }

    // Reset game
    resetButton.addEventListener('click', createBoard);

    // Difficulty setting function
    window.setDifficulty = function(level) {
        currentDifficulty = level;
        createBoard();
    }

    document.querySelectorAll('[data-level]').forEach((button) => {
        button.addEventListener('click', () => window.setDifficulty(button.dataset.level));
    });
    document.querySelectorAll('[data-deck]').forEach((button) => {
        button.addEventListener('click', () => {
            currentDeck = button.dataset.deck;
            createBoard();
        });
    });
    window.addEventListener('resize', layout);

    // 多言語対応を初期化
    if (window.i18n) {
        window.i18n.init();
    }

    // Initialize the game
    createBoard();
});
