/* もぐもぐスネーク: 描画と画面。ルールは logic.js */
(() => {
  const Logic = window.SnakeLogic;
  const Arena = window.Arena;
  const { ARENA } = Logic;
  const BEST_KEY = 'snakeBest';

  const $ = (id) => document.getElementById(id);
  const canvas = $('game-canvas');
  const ctx = canvas.getContext('2d');
  const size = Arena.fitCanvas(canvas);
  const input = Arena.createInput(canvas);
  const sound = Arena.createSound($('soundButton'));
  const t = (key, params) => window.i18n.t(`games.${key}`, params);

  let state = Logic.createState('easy');
  let playing = false;
  let boostKey = false;
  let boostTouch = false;
  let sparks = [];
  let lastHud = 0;
  let zoom = 1;

  const player = () => state.snakes[0];

  function start(level) {
    state = Logic.createState(level);
    sparks = [];
    boostKey = false;
    boostTouch = false;
    playing = true;
    updateHud();
  }

  function finish() {
    playing = false;
    const isRecord = Arena.saveBest(BEST_KEY, state.best);
    $('result-title').textContent = t('arena.over');
    $('result-text').textContent = t('snake.result', { score: state.best }) + (isRecord ? ` ${t('arena.record')}` : '');
    $('result').hidden = false;
    $('best').textContent = Arena.readBest(BEST_KEY);
    document.body.classList.remove('playing');
    window.PlayLog?.finish();
  }

  function updateHud() {
    $('lives').textContent = '❤️'.repeat(state.lives);
    $('score').textContent = Math.floor(player().mass);
    const max = size.w < 600 ? 3 : 5;
    Arena.showRanking($('ranking'), Logic.ranking(state).map((s) => ({ emoji: s.emoji, isPlayer: s.isPlayer, value: Math.floor(s.mass) })), max);
  }

  function handle(event) {
    if (event.type === 'eat' && event.snake.isPlayer) {
      sound(event.food.dropped ? 700 : 520, event.food.dropped ? 1000 : 760, 0.06);
    } else if (event.type === 'crash') {
      sparks.push({ x: event.x, y: event.y, t: 0 });
      if (event.snake.isPlayer) sound(300, 60, 0.5);
    }
  }

  function step(dt) {
    if (!playing) return;
    const dir = input.vector();
    Logic.step(state, { angle: dir ? Math.atan2(dir.y, dir.x) : null, boost: boostKey || boostTouch }, dt);
    state.events.forEach(handle);
    if (state.over) finish();
  }

  function drawArena() {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, ARENA, 0, Math.PI * 2);
    ctx.fillStyle = '#a7d98b';
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = '#9acf7d';
    const tile = 100;
    const me = player();
    const halfW = size.w / 2 / zoom + tile;
    const halfH = size.h / 2 / zoom + tile;
    for (let ix = Math.floor((me.x - halfW) / tile); ix * tile < me.x + halfW; ix++) {
      for (let iy = Math.floor((me.y - halfH) / tile); iy * tile < me.y + halfH; iy++) {
        if ((ix + iy) % 2 === 0) ctx.fillRect(ix * tile, iy * tile, tile, tile);
      }
    }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(0, 0, ARENA + 8, 0, Math.PI * 2);
    ctx.strokeStyle = '#8b5e34';
    ctx.lineWidth = 18;
    ctx.stroke();
  }

  function drawSnake(snake) {
    if (!snake.alive) return;
    ctx.save();
    // 出てきた直後（ぶつからない間）は点滅
    if (snake.safe > 0) ctx.globalAlpha = 0.55 + 0.3 * Math.sin(state.time * 14);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const body = () => {
      ctx.beginPath();
      ctx.moveTo(snake.x, snake.y);
      snake.path.forEach((p) => ctx.lineTo(p.x, p.y));
      ctx.stroke();
    };
    ctx.strokeStyle = 'rgba(31, 41, 55, 0.55)';
    ctx.lineWidth = snake.r * 2 + 5;
    body();
    ctx.strokeStyle = snake.color;
    ctx.lineWidth = snake.r * 2;
    body();
    // 背中のもよう
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    const every = Math.max(3, Math.round((snake.r * 1.5) / Logic.SEG));
    for (let i = every; i < snake.path.length; i += every) {
      const p = snake.path[i];
      ctx.beginPath();
      ctx.arc(p.x, p.y, snake.r * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }
    // 目
    for (const side of [-1, 1]) {
      const a = snake.heading + side * 0.7;
      const ex = snake.x + Math.cos(a) * snake.r * 0.6;
      const ey = snake.y + Math.sin(a) * snake.r * 0.6;
      ctx.fillStyle = 'white';
      ctx.beginPath();
      ctx.arc(ex, ey, snake.r * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(ex + Math.cos(snake.heading) * snake.r * 0.14, ey + Math.sin(snake.heading) * snake.r * 0.14, snake.r * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    Arena.drawEmoji(ctx, snake.emoji, snake.x, snake.y - snake.r - 20 / zoom, 30 / zoom);
  }

  function draw(dt) {
    sparks = sparks.filter((s) => (s.t += dt * 1.6) < 1);
    const me = player();
    const target = Math.min(size.w, size.h) / (480 + me.r * 12);
    zoom += (target - zoom) * Math.min(1, dt * 3);

    ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
    ctx.fillStyle = '#1e3a5f';
    ctx.fillRect(0, 0, size.w, size.h);
    ctx.translate(size.w / 2, size.h / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-me.x, -me.y);

    drawArena();
    const halfW = size.w / 2 / zoom + 30;
    const halfH = size.h / 2 / zoom + 30;
    for (const f of state.foods) {
      if (Math.abs(f.x - me.x) > halfW || Math.abs(f.y - me.y) > halfH) continue;
      Arena.drawEmoji(ctx, f.emoji, f.x, f.y, f.dropped ? 22 + Math.min(16, f.mass * 2) : 30);
    }
    [...state.snakes].reverse().forEach(drawSnake);
    for (const s of sparks) Arena.drawEmoji(ctx, '💥', s.x, s.y, 60 + s.t * 60);

    ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
    if (playing) input.draw(ctx);

    lastHud += dt;
    if (playing && lastHud > 0.15) {
      lastHud = 0;
      updateHud();
    }
  }

  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || !playing) return;
    boostKey = true;
    e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') boostKey = false;
  });
  window.addEventListener('blur', () => {
    boostKey = false;
    boostTouch = false;
  });
  const boostButton = $('boost-button');
  const setBoost = (on) => {
    boostTouch = on;
    boostButton.classList.toggle('on', on);
  };
  boostButton.addEventListener('pointerdown', (e) => {
    boostButton.setPointerCapture(e.pointerId);
    setBoost(true);
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((type) => boostButton.addEventListener(type, () => setBoost(false)));
  boostButton.addEventListener('contextmenu', (e) => e.preventDefault());

  $('best').textContent = Arena.readBest(BEST_KEY);
  Arena.setupMenu(start);
  Arena.startLoop(step, draw, size);
})();
