/* もぐもぐホール: 描画と画面。ルールは logic.js */
(() => {
  const Logic = window.HoleLogic;
  const Arena = window.Arena;
  const { WORLD, PITCH, ROAD, BLOCKS } = Logic;
  const BEST_KEY = 'holeBest';
  const FALL_SEC = 0.35;

  const $ = (id) => document.getElementById(id);
  const canvas = $('game-canvas');
  const ctx = canvas.getContext('2d');
  const size = Arena.fitCanvas(canvas);
  const input = Arena.createInput(canvas);
  const sound = Arena.createSound($('soundButton'));
  const t = (key, params) => window.i18n.t(`games.${key}`, params);

  let state = Logic.createState('easy');
  let playing = false;
  let falling = [];   // 落ちていく途中の物
  let popups = [];    // 「+5」の文字
  let lastTime = 0;
  let zoom = 1;

  const player = () => state.holes[0];

  function start(level) {
    state = Logic.createState(level);
    falling = [];
    popups = [];
    playing = true;
    updateHud();
  }

  function finish() {
    playing = false;
    const rank = Logic.ranking(state).indexOf(player()) + 1;
    const score = player().score;
    const isRecord = Arena.saveBest(BEST_KEY, score);
    $('result-title').textContent = rank === 1 ? t('arena.win') : t('arena.rank', { rank });
    $('result-text').textContent = t('hole.result', { score }) + (isRecord ? ` ${t('arena.record')}` : '');
    $('result').hidden = false;
    $('best').textContent = Arena.readBest(BEST_KEY);
    document.body.classList.remove('playing');
    sound(440, 880, 0.4);
    window.PlayLog?.finish();
  }

  function updateHud() {
    $('time-left').textContent = Math.ceil(state.timeLeft);
    $('score').textContent = player().score;
    const max = size.w < 600 ? 3 : 5;
    Arena.showRanking($('ranking'), Logic.ranking(state).map((h) => ({ emoji: h.emoji, isPlayer: h.isPlayer, value: h.score })), max);
  }

  function handle(event) {
    if (event.type === 'eat') {
      falling.push({ obj: event.obj, x: event.obj.x, y: event.obj.y, hole: event.hole, t: 0 });
      if (event.hole.isPlayer) {
        popups.push({ text: `+${event.obj.points}`, x: event.obj.x, y: event.obj.y, big: event.obj.points >= 25, t: 0 });
        sound(520 - Math.min(400, event.obj.r * 4), 180, 0.1);
      }
    } else if (event.type === 'swallow') {
      popups.push({ text: event.prey.emoji, x: event.x, y: event.y, big: true, t: 0 });
      if (event.hole.isPlayer) sound(300, 900, 0.25);
      if (event.prey.isPlayer) sound(400, 80, 0.4);
    }
  }

  function step(dt) {
    if (!playing) return;
    Logic.step(state, input.vector(), dt);
    state.events.forEach(handle);
    if (state.over) finish();
  }

  function drawTown() {
    ctx.fillStyle = '#7c8594';
    ctx.fillRect(0, 0, WORLD, WORLD);
    const block = PITCH - ROAD;
    for (let by = 0; by < BLOCKS; by++) {
      for (let bx = 0; bx < BLOCKS; bx++) {
        ctx.fillStyle = (bx + by) % 2 === 0 ? '#c9d8a8' : '#b4d998';
        ctx.beginPath();
        ctx.roundRect(bx * PITCH + ROAD / 2, by * PITCH + ROAD / 2, block, block, 26);
        ctx.fill();
      }
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 5;
    ctx.setLineDash([26, 22]);
    ctx.beginPath();
    for (let i = 1; i < BLOCKS; i++) {
      ctx.moveTo(0, i * PITCH);
      ctx.lineTo(WORLD, i * PITCH);
      ctx.moveTo(i * PITCH, 0);
      ctx.lineTo(i * PITCH, WORLD);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawHole(hole) {
    if (hole.out > 0) return;
    const { x, y, r } = hole;
    const depth = ctx.createRadialGradient(x, y + r * 0.25, r * 0.2, x, y, r);
    depth.addColorStop(0, '#05060a');
    depth.addColorStop(0.75, '#141824');
    depth.addColorStop(1, '#3b4256');
    ctx.fillStyle = depth;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = hole.color;
    ctx.lineWidth = Math.max(4, r * 0.09);
    ctx.stroke();
  }

  /** 物の絵。足元（当たり判定の円）より少し上にはみ出して立っているように見せる */
  const drawObject = (obj, x, y, scale) => Arena.drawEmoji(ctx, obj.emoji, x, y - obj.r * 0.25 * scale, obj.r * 2.7 * scale);

  /** 自分の穴に絵がかぶっているか（かぶる物は透かして、穴を見失わないようにする） */
  function covers(obj, hole) {
    const half = obj.r * 1.2;
    const dx = Math.max(0, Math.abs(hole.x - obj.x) - half);
    const dy = Math.max(0, Math.abs(hole.y - (obj.y - obj.r * 0.25)) - half);
    return hole.out <= 0 && obj.r > hole.r * 0.8 && Math.hypot(dx, dy) < hole.r * 0.7;
  }

  function drawFalling() {
    for (const f of falling) {
      const p = f.t / FALL_SEC;
      const { hole } = f;
      ctx.save();
      ctx.beginPath();
      ctx.arc(hole.x, hole.y, hole.r, 0, Math.PI * 2);
      // 上の半分は穴のふちより手前に見えるので切り取らない
      ctx.rect(hole.x - hole.r * 2, hole.y - hole.r * 3, hole.r * 4, hole.r * 3);
      ctx.clip();
      ctx.globalAlpha = 1 - p * p;
      drawObject(f.obj, f.x + (hole.x - f.x) * p, f.y + (hole.y - f.y) * p, 1 - p * 0.6);
      ctx.restore();
    }
  }

  function drawLabels() {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const hole of state.holes) {
      if (hole.out <= 0) Arena.drawEmoji(ctx, hole.emoji, hole.x, hole.y - hole.r - 16 / zoom, 30 / zoom);
    }
    ctx.lineJoin = 'round';
    for (const p of popups) {
      ctx.globalAlpha = 1 - p.t;
      ctx.font = `800 ${(p.big ? 34 : 20) / zoom}px sans-serif`;
      ctx.lineWidth = 5 / zoom;
      ctx.strokeStyle = '#1f2937';
      ctx.fillStyle = '#fde047';
      const y = p.y - (20 + p.t * 50) / zoom;
      ctx.strokeText(p.text, p.x, y);
      ctx.fillText(p.text, p.x, y);
    }
    ctx.globalAlpha = 1;
  }

  function draw(dt) {
    falling = falling.filter((f) => (f.t += dt) < FALL_SEC);
    popups = popups.filter((p) => (p.t += dt * 1.3) < 1);

    // 穴が大きくなるほど引いて見せる
    const me = player();
    const target = Math.min(size.w, size.h) / (330 + me.r * 5.2);
    zoom += (target - zoom) * Math.min(1, dt * 3);

    ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
    ctx.fillStyle = '#5b9bd5';
    ctx.fillRect(0, 0, size.w, size.h);
    ctx.translate(size.w / 2, size.h / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-me.x, -me.y);

    drawTown();
    [...state.holes].sort((a, b) => a.r - b.r).forEach(drawHole);
    drawFalling();

    const halfW = size.w / 2 / zoom;
    const halfH = size.h / 2 / zoom;
    state.objects
      .filter((o) => o.alive && Math.abs(o.x - me.x) < halfW + o.r * 2 && Math.abs(o.y - me.y) < halfH + o.r * 2)
      .sort((a, b) => a.y - b.y)
      .forEach((o) => {
        ctx.globalAlpha = covers(o, me) ? 0.45 : 1;
        drawObject(o, o.x, o.y, Math.min(1, 0.2 + o.age * 2));
      });
    ctx.globalAlpha = 1;
    drawLabels();

    ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
    if (playing) input.draw(ctx);

    lastTime += dt;
    if (playing && lastTime > 0.15) {
      lastTime = 0;
      updateHud();
    }
  }

  $('best').textContent = Arena.readBest(BEST_KEY);
  Arena.setupMenu(start);
  Arena.startLoop(step, draw, size);
})();
