document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('drawingCanvas');
    const ctx = canvas.getContext('2d');
    const brushSizeSlider = document.getElementById('brushSize');
    const brushButton = document.getElementById('brush');
    const eraserButton = document.getElementById('eraser');
    const undoButton = document.getElementById('undo');
    const redoButton = document.getElementById('redo');
    const saveButton = document.getElementById('save');
    const clearButton = document.getElementById('clear');
    const stampsButton = document.getElementById('stamps');
    const stampsPanel = document.getElementById('stampsPanel');
    const topicText = document.getElementById('topic');
    const letterGuide = document.getElementById('letter');
    const { sound } = window.Kids.setup();
    const t = (key, params) => window.i18n.t(`games.drawing.${key}`, params);
    
    // New elements
    const presetColors = document.querySelectorAll('.color-btn');
    const stampButtons = document.querySelectorAll('.stamp-btn');

    // かく所の大きさ。画面では CSS でちぢめる。たて長の画面では、たて長の紙にする
    // （とちゅうで変えると絵が消えるので、開いたときの向きのまま使う）
    canvas.width = 800;
    canvas.height = window.innerHeight > window.innerWidth ? 860 : 600;
    canvas.parentElement.style.setProperty('--ratio', canvas.width / canvas.height);

    let isDrawing = false;
    let lastX = 0;
    let lastY = 0;
    let currentColor = '#000000'; // Default to black
    let currentLineWidth = 16; // Default line width
    let isErasing = false;
    let selectedStamp = '';

    // Undo/Redo functionality
    let undoStack = [];
    let redoStack = [];
    const maxUndoSteps = 20;

    // --- Drawing Event Listeners (Mouse + Touch) ---
    
    // マウスイベント
    canvas.addEventListener('mousedown', handleStart);
    canvas.addEventListener('mousemove', handleMove);
    canvas.addEventListener('mouseup', handleEnd);
    canvas.addEventListener('mouseout', handleEnd);
    
    // タッチイベント（iOS対応）
    canvas.addEventListener('touchstart', handleStart, { passive: false });
    canvas.addEventListener('touchmove', handleMove, { passive: false });
    canvas.addEventListener('touchend', handleEnd);
    canvas.addEventListener('touchcancel', handleEnd);
    
    function getEventPos(e) {
        const rect = canvas.getBoundingClientRect();
        const clientX = e.clientX || (e.touches && e.touches[0] ? e.touches[0].clientX : 0);
        const clientY = e.clientY || (e.touches && e.touches[0] ? e.touches[0].clientY : 0);
        
        return {
            x: (clientX - rect.left) * (canvas.width / rect.width),
            y: (clientY - rect.top) * (canvas.height / rect.height)
        };
    }
    
    function handleStart(e) {
        e.preventDefault(); // iOS scrolling prevention
        
        // Save canvas state before starting to draw
        saveCanvasState();
        
        const pos = getEventPos(e);
        
        if (selectedStamp) {
            placeStamp(pos.x, pos.y);
        } else {
            isDrawing = true;
            [lastX, lastY] = [pos.x, pos.y];
            draw(pos.x + 0.1, pos.y); // ちょんと さわるだけでも 点がかける（長さ0の線は描かれない）
        }
    }
    
    function handleMove(e) {
        if (!isDrawing) return;
        e.preventDefault(); // iOS scrolling prevention
        
        const pos = getEventPos(e);
        draw(pos.x, pos.y);
    }
    
    function handleEnd() {
        if (isDrawing) {
            isDrawing = false;
            // Clear redo stack when new action is performed
            redoStack = [];
            updateUndoRedoButtons();
        }
    }

    // --- Drawing Function ---
    function draw(x, y) {
        ctx.beginPath();
        ctx.moveTo(lastX, lastY);
        ctx.lineTo(x, y);

        if (isErasing) {
            ctx.globalCompositeOperation = 'destination-out';
            ctx.lineWidth = currentLineWidth * 2; // Make eraser a bit wider
        } else {
            ctx.globalCompositeOperation = 'source-over';
            ctx.strokeStyle = currentColor;
            ctx.lineWidth = currentLineWidth;
        }
        ctx.lineCap = 'round'; // Makes lines smoother
        ctx.lineJoin = 'round'; // Makes joins smoother
        ctx.stroke();

        [lastX, lastY] = [x, y];
    }

    // --- Canvas State Management ---
    /** いまの絵を、べつの紙に写す。画像の文字列（toDataURL）にすると時間がかかり、かきはじめが おくれる */
    function snapshot(paper = document.createElement('canvas')) {
        paper.width = canvas.width; // 大きさを入れると、前の絵も消える
        paper.height = canvas.height;
        paper.getContext('2d').drawImage(canvas, 0, 0);
        return paper;
    }

    function saveCanvasState() {
        // いっぱいなら、いちばん古い控えの紙を使い回す
        undoStack.push(snapshot(undoStack.length >= maxUndoSteps ? undoStack.shift() : undefined));
        updateUndoRedoButtons();
    }

    function undo() {
        if (undoStack.length > 0) {
            redoStack.push(snapshot());
            const previousState = undoStack.pop();
            restoreCanvasState(previousState);
            updateUndoRedoButtons();
        }
    }

    function redo() {
        if (redoStack.length > 0) {
            undoStack.push(snapshot());
            const nextState = redoStack.pop();
            restoreCanvasState(nextState);
            updateUndoRedoButtons();
        }
    }

    function restoreCanvasState(paper) {
        // けしゴムの後だと、戻す絵まで消してしまうので、ふつうの描き方にもどす
        ctx.globalCompositeOperation = 'source-over';
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(paper, 0, 0);
    }

    function updateUndoRedoButtons() {
        undoButton.disabled = undoStack.length === 0;
        redoButton.disabled = redoStack.length === 0;
    }

    // --- Drawing Functions ---
    function placeStamp(x, y) {
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#000';
        ctx.font = '110px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(selectedStamp, x, y);
        sound(520, 780, 0.1);
        
        // Clear redo stack and update buttons
        redoStack = [];
        updateUndoRedoButtons();
    }

    // --- Toolbar Functionality ---
    function selectColor(color) {
        currentColor = color;
        setTool('brush');
        updateColorSelection(color);
    }

    function updateColorSelection(color) {
        // Update preset color selection
        presetColors.forEach(btn => btn.classList.remove('selected'));
        const matchingBtn = Array.from(presetColors).find(btn => btn.dataset.color === color);
        if (matchingBtn) {
            matchingBtn.classList.add('selected');
        }
    }

    function setTool(tool) {
        isErasing = false;
        
        // Reset all tool buttons
        brushButton.classList.remove('active');
        eraserButton.classList.remove('active');
        stampsButton.classList.remove('active');
        stampsPanel.hidden = true;
        document.querySelector('.preset-colors').hidden = false;
        
        // Clear stamp selection when switching to brush/eraser
        if (tool !== 'stamp') {
            selectedStamp = '';
            stampButtons.forEach(btn => btn.classList.remove('selected'));
        }
        
        switch(tool) {
            case 'brush':
                brushButton.classList.add('active');
                ctx.globalCompositeOperation = 'source-over';
                break;
            case 'eraser':
                eraserButton.classList.add('active');
                isErasing = true;
                break;
        }
    }

    function setBrushSize(size) {
        currentLineWidth = size;
    }

    function saveDrawing() {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const hours = String(now.getHours()).padStart(2, '0');
        const minutes = String(now.getMinutes()).padStart(2, '0');
        const seconds = String(now.getSeconds()).padStart(2, '0');
        
        const filename = `drawing_${year}${month}${day}_${hours}${minutes}${seconds}.png`;
        
        const link = document.createElement('a');
        link.download = filename;
        // 白い紙に かいた絵として保存する（とうめいのままだと、黒い画面で見えなくなる）
        const paper = document.createElement('canvas');
        paper.width = canvas.width;
        paper.height = canvas.height;
        const paperCtx = paper.getContext('2d');
        paperCtx.fillStyle = 'white';
        paperCtx.fillRect(0, 0, paper.width, paper.height);
        paperCtx.drawImage(canvas, 0, 0);
        link.href = paper.toDataURL();
        link.click();
    }

    function clearCanvas() {
        saveCanvasState(); // Save state before clearing
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        setTool('brush'); // Reset to brush tool
        redoStack = []; // Clear redo stack
        updateUndoRedoButtons();
    }

    // --- Event Listeners for Toolbar ---
    // Preset color buttons
    presetColors.forEach(btn => {
        btn.addEventListener('click', () => {
            selectColor(btn.dataset.color);
        });
    });

    brushSizeSlider.addEventListener('input', (e) => {
        setBrushSize(parseInt(e.target.value));
    });

    // Tool buttons
    brushButton.addEventListener('click', () => {
        setTool('brush');
    });

    eraserButton.addEventListener('click', () => {
        setTool('eraser');
    });

    // スタンプを えらぶ間は、色のかわりに スタンプを ならべる
    stampsButton.addEventListener('click', () => {
        setTool('stamp');
        stampsButton.classList.add('active');
        stampsPanel.hidden = false;
        document.querySelector('.preset-colors').hidden = true;
        stampButtons[0].click();
    });

    // Stamp selection
    stampButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            // Remove previous selection
            stampButtons.forEach(b => b.classList.remove('selected'));
            // Select current stamp
            btn.classList.add('selected');
            selectedStamp = btn.dataset.stamp;
        });
    });

    // Action buttons
    undoButton.addEventListener('click', () => {
        undo();
    });

    redoButton.addEventListener('click', () => {
        redo();
    });

    saveButton.addEventListener('click', () => {
        saveDrawing();
    });

    clearButton.addEventListener('click', () => {
        clearCanvas();
    });

    // --- おだいと、もじの なぞりがき ---
    const TOPICS = ['🐱 ねこ', '🚗 くるま', '🌻 ひまわり', '🍰 ケーキ', '🏠 いえ', '🐟 さかな', '🚀 ロケット', '👪 かぞく',
        '🍎 りんご', '⛄ ゆきだるま', '🐘 ぞう', '🌈 にじ', '👻 おばけ', '🦖 きょうりゅう', '🍙 おにぎり', '🎂 すきな たべもの'];
    const LETTERS = [...'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん'];
    let topicIndex = Math.floor(Math.random() * TOPICS.length);
    let letterIndex = -1;
    let showTopic = () => { topicText.textContent = t('free'); };

    function say(show) {
        showTopic = show;
        showTopic();
        sound(520, 660, 0.1);
    }

    document.getElementById('topicButton').addEventListener('click', () => {
        topicIndex = (topicIndex + 1) % TOPICS.length;
        letterGuide.textContent = '';
        say(() => { topicText.textContent = t('topic', { thing: TOPICS[topicIndex] }); });
    });

    // おすたびに あ→い→う と すすむ。前の字の上に重ならないように、紙を新しくする（もどす で戻せる）
    document.getElementById('letterButton').addEventListener('click', () => {
        letterIndex = (letterIndex + 1) % LETTERS.length;
        letterGuide.textContent = LETTERS[letterIndex];
        clearCanvas();
        say(() => { topicText.textContent = t('letter', { letter: LETTERS[letterIndex] }); });
    });
    window.addEventListener('languageChanged', () => showTopic());

    // --- Initial setup ---
    // Set default color and selection
    selectColor(currentColor);
    // Initialize brush size display
    setBrushSize(currentLineWidth);
    // Initialize undo/redo buttons
    updateUndoRedoButtons();
    // Set default tool
    setTool('brush');
    // Save initial blank canvas state
    saveCanvasState();

    // 多言語対応を初期化
    window.i18n.init().then(() => showTopic());
});
