document.addEventListener('DOMContentLoaded', () => {
    const piecesArea = document.getElementById('pieces-area');
    const puzzleBoard = document.getElementById('puzzle-board');
    const messageArea = document.getElementById('message-area');
    const resetButton = document.getElementById('reset-button');
    const sample = document.getElementById('sample');
    // 単体テストでは script.js だけを読み込むので、なくても動くようにする
    const kids = window.Kids ? window.Kids.setup() : null;
    const t = (key, params) => window.i18n.t(`games.puzzle.${key}`, params);

    const availableImages = ['sea', 'train', 'castle', 'dino', 'space', 'forest', 'snow', 'cake']
        .map((name) => `../../assets/images/puzzle_game/${name}.svg`);
    let selectedImageUrl; // Will be set in initGame

    const COUNT_KEY = 'puzzleCount';
    const puzzleRows = 3; // For a 3x3 puzzle
    const puzzleCols = 3;
    const totalPieces = puzzleRows * puzzleCols;

    // Assuming the image is 300x300, so each piece is 100x100
    const pieceWidth = 100;
    const pieceHeight = 100;
    const imageWidth = 300;
    const imageHeight = 300;

    let correctlyPlacedPieces = 0;
    let draggedPiece = null;
    let visualGroups = {};

    function computeVisualGroups(imgSrc) {
        return new Promise((resolve) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
                const canvas = document.createElement('canvas');
                canvas.width = imageWidth;
                canvas.height = imageHeight;
                const ctx = canvas.getContext('2d', { willReadFrequently: true });
                ctx.drawImage(img, 0, 0, imageWidth, imageHeight);

                const pieceColors = [];
                for (let i = 0; i < totalPieces; i++) {
                    const row = Math.floor(i / puzzleCols);
                    const col = i % puzzleCols;
                    const data = ctx.getImageData(
                        col * pieceWidth, row * pieceHeight,
                        pieceWidth, pieceHeight
                    ).data;
                    let rSum = 0, gSum = 0, bSum = 0;
                    const count = data.length / 4;
                    for (let j = 0; j < data.length; j += 4) {
                        rSum += data[j];
                        gSum += data[j + 1];
                        bSum += data[j + 2];
                    }
                    pieceColors.push({ r: rSum / count, g: gSum / count, b: bSum / count });
                }

                const threshold = 15;
                const groups = {};
                const assigned = new Array(totalPieces).fill(-1);
                let groupId = 0;

                for (let i = 0; i < totalPieces; i++) {
                    if (assigned[i] !== -1) continue;
                    assigned[i] = groupId;
                    const members = [i];
                    for (let j = i + 1; j < totalPieces; j++) {
                        if (assigned[j] !== -1) continue;
                        const dr = Math.abs(pieceColors[i].r - pieceColors[j].r);
                        const dg = Math.abs(pieceColors[i].g - pieceColors[j].g);
                        const db = Math.abs(pieceColors[i].b - pieceColors[j].b);
                        if (dr < threshold && dg < threshold && db < threshold) {
                            assigned[j] = groupId;
                            members.push(j);
                        }
                    }
                    members.forEach(m => { groups[m] = members; });
                    groupId++;
                }

                resolve(groups);
            };
            img.onerror = () => {
                const groups = {};
                for (let i = 0; i < totalPieces; i++) { groups[i] = [i]; }
                resolve(groups);
            };
            img.src = imgSrc;
        });
    }

    async function initGame() {
        // さっきと同じ絵は つづけて出さない
        const others = availableImages.filter((url) => url !== selectedImageUrl);
        selectedImageUrl = others[Math.floor(Math.random() * others.length)];

        piecesArea.replaceChildren();
        puzzleBoard.replaceChildren();
        messageArea.textContent = '';
        correctlyPlacedPieces = 0;
        sample.src = selectedImageUrl;

        visualGroups = await computeVisualGroups(selectedImageUrl);

        const pieces = [];

        for (let i = 0; i < totalPieces; i++) {
            const piece = document.createElement('div');
            piece.classList.add('puzzle-piece');
            piece.style.backgroundImage = `url(${selectedImageUrl})`;

            const row = Math.floor(i / puzzleCols);
            const col = i % puzzleCols;

            // 置き場と盤で大きさが変わるので、割合で切り出す
            piece.style.backgroundPosition = `${col * 50}% ${row * 50}%`;

            piece.setAttribute('draggable', true);
            piece.dataset.pieceId = i;
            piece.dataset.correctSlot = `slot-${i}`;

            pieces.push(piece);

            const slot = document.createElement('div');
            slot.classList.add('puzzle-slot');
            slot.dataset.slotId = `slot-${i}`;

            puzzleBoard.appendChild(slot);

            slot.addEventListener('dragover', handleDragOver);
            slot.addEventListener('dragleave', handleDragLeave);
            slot.addEventListener('drop', handleDrop);
        }

        shuffleArray(pieces).forEach(piece => {
            piecesArea.appendChild(piece);
            piece.addEventListener('dragstart', handleDragStart);
            piece.addEventListener('dragend', handleDragEnd);
            piece.addEventListener('touchstart', handleTouchStart, { passive: false });
            piece.addEventListener('touchmove', handleTouchMove, { passive: false });
            piece.addEventListener('touchend', handleTouchEnd, { passive: false });
        });
    }

    function shuffleArray(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
        return array;
    }

    // --- Drag and Drop Handlers ---
    function handleDragStart(event) {
        draggedPiece = event.target;
        event.dataTransfer.setData('text/plain', event.target.dataset.pieceId);
        event.dataTransfer.effectAllowed = 'move';
        setTimeout(() => {
            event.target.style.opacity = '0.5'; // Make it semi-transparent while dragging
        }, 0);
    }

    function handleDragEnd(event) {
        event.target.style.opacity = '1'; // Reset opacity
        draggedPiece = null;
        // If not dropped on a valid slot, it will remain in piecesArea or snap back (later)
    }

    // --- Touch Event Handlers (iOS対応) ---
    let touchPiece = null;
    let touchStart = null;

    function handleTouchStart(event) {
        event.preventDefault();
        // はめたピースは動かさない（マウスのドラッグは draggable=false で止まるが、タッチは止まらない。
        // 動かせると、同じピースを何度もはめ直して正解数だけが増え、途中で「You Win!」になる）
        if (event.target.getAttribute('draggable') === 'false') return;
        touchPiece = event.target;
        draggedPiece = touchPiece;
        
        const touch = event.touches[0];
        touchStart = { x: touch.clientX, y: touch.clientY };
        touchPiece.classList.add('dragging');
    }

    function handleTouchMove(event) {
        if (!touchPiece) return;
        event.preventDefault();

        // 置き場の ならびを くずさないように、元の場所から ずらして見せる
        const touch = event.touches[0];
        touchPiece.style.transform = `translate(${touch.clientX - touchStart.x}px, ${touch.clientY - touchStart.y}px) scale(1.4)`;
    }

    function handleTouchEnd(event) {
        if (!touchPiece) return;
        event.preventDefault();
        
        const touch = event.changedTouches[0];
        const elementBelow = document.elementFromPoint(touch.clientX, touch.clientY);
        const targetSlot = elementBelow ? elementBelow.closest('.puzzle-slot') : null;
        
        // Reset piece styles
        touchPiece.classList.remove('dragging');
        touchPiece.style.transform = '';

        if (targetSlot) {
            // Simulate drop event
            const fakeEvent = {
                target: targetSlot,
                preventDefault: () => {}
            };
            handleDrop(fakeEvent);
        } else {
            // Return to pieces area if not dropped on valid slot
            if (touchPiece.parentNode !== piecesArea) {
                piecesArea.appendChild(touchPiece);
            }
        }
        
        touchPiece = null;
        draggedPiece = null;
    }

    function handleDragOver(event) {
        event.preventDefault(); // Necessary to allow dropping
        if (event.target.classList.contains('puzzle-slot') && !event.target.hasChildNodes()) {
            event.target.classList.add('drag-over');
            event.dataTransfer.dropEffect = 'move';
        } else {
            event.dataTransfer.dropEffect = 'none';
        }
    }

    function handleDragLeave(event) {
        if (event.target.classList.contains('puzzle-slot')) {
            event.target.classList.remove('drag-over');
        }
    }

    function handleDrop(event) {
        event.preventDefault();
        const targetSlot = event.target.closest('.puzzle-slot');
        if (!targetSlot) return;
        targetSlot.classList.remove('drag-over');

        if (!draggedPiece) return;

        const pieceIndex = parseInt(draggedPiece.dataset.pieceId);
        const targetIndex = parseInt(targetSlot.dataset.slotId.replace('slot-', ''));
        const compatibleSlots = visualGroups[pieceIndex] || [pieceIndex];

        const isCompatible = compatibleSlots.includes(targetIndex) && !targetSlot.hasChildNodes();

        if (isCompatible) {
            targetSlot.appendChild(draggedPiece);
            draggedPiece.setAttribute('draggable', false);
            draggedPiece.style.cursor = 'default';
            targetSlot.classList.add('occupied');
            correctlyPlacedPieces++;

            if (correctlyPlacedPieces === totalPieces) {
                messageArea.textContent = window.i18n ? window.i18n.t('common.youWin') : 'You Win!';
                if (kids) celebrate();
            } else if (kids) {
                kids.tune(660, 880);
            }
        } else {
            // ちがう所でも だまって もどさず、ぷるっと ふるえて知らせる
            if (kids) kids.sound(330, 300, 0.1);
            const piece = draggedPiece;
            piece.classList.add('oops');
            setTimeout(() => piece.classList.remove('oops'), 400);
            if (!draggedPiece.parentNode || draggedPiece.parentNode !== piecesArea) {
                piecesArea.appendChild(draggedPiece);
            }
        }
    }

    function celebrate() {
        const count = window.Arena.readBest(COUNT_KEY) + 1;
        window.Arena.saveBest(COUNT_KEY, count);
        kids.tune(523, 659, 784, 1047);
        const finished = selectedImageUrl;
        // できあがった絵を見てから お祝いする。待つあいだに つぎの絵にしたら、お祝いしない
        setTimeout(() => {
            if (selectedImageUrl !== finished) return;
            window.Kids.celebrate({
                emoji: '🧩', title: t('done'), text: t('count', { count }), button: t('nextButton'), onNext: initGame,
            });
        }, 1300);
    }

    // Shuffle pieces function
    function shufflePieces() {
        // Get all pieces currently in the pieces area
        const pieces = Array.from(piecesArea.querySelectorAll('.puzzle-piece'));
        
        // Remove all pieces from pieces area 
        pieces.forEach(piece => piece.remove());
        
        // Shuffle the pieces array
        shuffleArray(pieces);
        
        // Add shuffled pieces back to pieces area
        pieces.forEach(piece => {
            piecesArea.appendChild(piece);
        });
    }

    // Button event listeners
    const shuffleButton = document.getElementById('shuffle-button');
    shuffleButton.addEventListener('click', shufflePieces);
    resetButton.addEventListener('click', initGame);

    if (window.i18n) window.i18n.init();

    // Initialize the game
    initGame();
});
