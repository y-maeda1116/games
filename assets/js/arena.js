/**
 * 上から見下ろす形のゲーム（hole / snake）で共通に使う部品。
 * 操作（マウス・タッチ・キーボード）、画面の大きさ合わせ、ゲームループ、絵文字の描画、音、記録の保存。
 */
const Arena = (() => {
  const STEP = 1 / 60;

  const KEYS = new Map([
    ['ArrowUp', [0, -1]], ['KeyW', [0, -1]],
    ['ArrowDown', [0, 1]], ['KeyS', [0, 1]],
    ['ArrowLeft', [-1, 0]], ['KeyA', [-1, 0]],
    ['ArrowRight', [1, 0]], ['KeyD', [1, 0]],
  ]);

  /** 保存はプライベートモードなどで例外になることがあるので、失敗しても遊べるようにする */
  const storeIn = (open) => ({
    get(key) {
      try { return open().getItem(key); } catch { return null; }
    },
    set(key, value) {
      try { open().setItem(key, value); } catch { /* 保存できなくても続ける */ }
    },
  });
  const device = storeIn(() => localStorage); // 音の設定など、端末のもの
  const records = storeIn(() => window.Players); // 子供ごとの記録

  /** 画面いっぱいの canvas。返り値の size は CSS ピクセル */
  function fitCanvas(canvas) {
    const size = { w: 0, h: 0, dpr: 1 };
    const resize = () => {
      size.dpr = Math.min(2, window.devicePixelRatio || 1);
      size.w = window.innerWidth;
      size.h = window.innerHeight;
      canvas.width = Math.round(size.w * size.dpr);
      canvas.height = Math.round(size.h * size.dpr);
    };
    window.addEventListener('resize', resize);
    resize();
    return size;
  }

  /**
   * 向きの入力。vector() は長さ 0〜1 の {x, y} か、入力がなければ null。
   * - キーボード: 矢印 / WASD
   * - マウス: 画面の中央（自分のいる所）からポインターへの向き
   * - タッチ: 触った所からのドラッグの向き
   */
  function createInput(canvas) {
    const pressed = new Set();
    let mouse = null;
    let touch = null;

    window.addEventListener('keydown', (e) => {
      if (!KEYS.has(e.code)) return;
      pressed.add(e.code);
      mouse = null;
      if (document.body.classList.contains('playing')) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => pressed.delete(e.code));
    window.addEventListener('blur', () => {
      pressed.clear();
      touch = null;
    });

    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') {
        mouse = { x: e.clientX, y: e.clientY };
      } else if (!touch) {
        touch = { id: e.pointerId, baseX: e.clientX, baseY: e.clientY, x: e.clientX, y: e.clientY };
        canvas.setPointerCapture(e.pointerId);
      }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') {
        mouse = { x: e.clientX, y: e.clientY };
      } else if (touch && touch.id === e.pointerId) {
        touch.x = e.clientX;
        touch.y = e.clientY;
        // 指が離れすぎたら基準点を引きずる（向きをすぐ変えられるように）
        const d = Math.hypot(touch.x - touch.baseX, touch.y - touch.baseY);
        if (d > 60) {
          touch.baseX = touch.x - ((touch.x - touch.baseX) / d) * 60;
          touch.baseY = touch.y - ((touch.y - touch.baseY) / d) * 60;
        }
      }
    });
    const release = (e) => {
      if (touch && touch.id === e.pointerId) touch = null;
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);

    const scaled = (dx, dy, dead, full) => {
      const d = Math.hypot(dx, dy);
      if (d < dead) return null;
      const strength = Math.min(1, d / full);
      return { x: (dx / d) * strength, y: (dy / d) * strength };
    };

    return {
      vector() {
        if (pressed.size > 0) {
          let x = 0;
          let y = 0;
          pressed.forEach((code) => {
            const [dx, dy] = KEYS.get(code);
            x += dx;
            y += dy;
          });
          return scaled(Math.sign(x), Math.sign(y), 0.5, 1);
        }
        if (touch) return scaled(touch.x - touch.baseX, touch.y - touch.baseY, 6, 40);
        if (mouse) return scaled(mouse.x - window.innerWidth / 2, mouse.y - window.innerHeight / 2, 12, 90);
        return null;
      },
      /** タッチ中のつまみを描く */
      draw(ctx) {
        if (!touch) return;
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.beginPath();
        ctx.arc(touch.baseX, touch.baseY, 60, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.beginPath();
        ctx.arc(touch.x, touch.y, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      },
    };
  }

  /** 1/60 秒刻みで step を呼び、毎フレーム draw を呼ぶ。別タブから戻ったときに時間が飛ばないよう上限をつける */
  function startLoop(step, draw) {
    let last = null;
    let rest = 0;
    const frame = (now) => {
      const elapsed = last === null ? 0 : Math.min(0.1, (now - last) / 1000);
      last = now;
      rest += elapsed;
      while (rest >= STEP) {
        step(STEP);
        rest -= STEP;
      }
      draw(elapsed);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  /** 絵文字を一度だけ画像にして使い回す（毎フレーム文字を描くと遅いため） */
  const sprites = new Map();
  function sprite(emoji) {
    if (!sprites.has(emoji)) {
      const image = document.createElement('canvas');
      image.width = 192;
      image.height = 192;
      const ctx = image.getContext('2d');
      ctx.font = '150px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(emoji, 96, 104);
      sprites.set(emoji, image);
    }
    return sprites.get(emoji);
  }
  const drawEmoji = (ctx, emoji, x, y, size) => ctx.drawImage(sprite(emoji), x - size / 2, y - size / 2, size, size);

  /** 短い効果音。ブラウザの決まりで、最初の操作のあとでしか鳴らせない */
  function createSound(button) {
    let on = device.get('arenaSound') !== 'off';
    let audio = null;
    const show = () => {
      button.textContent = on ? '🔊' : '🔇';
      button.setAttribute('aria-pressed', String(on));
    };
    button.addEventListener('click', () => {
      on = !on;
      device.set('arenaSound', on ? 'on' : 'off');
      show();
      button.blur();
    });
    show();
    return (from, to = from, seconds = 0.08) => {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!on || !Context) return;
      audio = audio || new Context();
      if (audio.state === 'suspended') audio.resume();
      const t = audio.currentTime;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.frequency.setValueAtTime(from, t);
      osc.frequency.exponentialRampToValueAtTime(to, t + seconds);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + seconds);
    };
  }

  /** 記録を更新したら true */
  function saveBest(key, value) {
    if (value <= readBest(key)) return false;
    records.set(key, String(value));
    return true;
  }
  const readBest = (key) => Number(records.get(key)) || 0;

  /** 順位表。上位 max 件と、圏外なら自分の行を出す */
  function showRanking(list, entries, max) {
    const rows = entries.map((e, i) => ({ ...e, rank: i + 1 })).filter((e) => e.rank <= max || e.isPlayer);
    list.replaceChildren(...rows.map((e) => {
      const row = document.createElement('li');
      row.classList.toggle('me', Boolean(e.isPlayer));
      row.textContent = `${e.rank}. ${e.emoji} ${e.value}`;
      return row;
    }));
  }

  /**
   * 開始画面・難易度・ホームボタンのまとまり。start(level) は開始ボタンで呼ばれる。
   * 翻訳は用意できてから当てるので、読み込みに失敗しても遊べる。
   */
  function setupMenu(start) {
    let level = 'easy';
    const buttons = [...document.querySelectorAll('.difficulty-btn')];
    buttons.forEach((button) => button.addEventListener('click', () => {
      level = button.dataset.level;
      buttons.forEach((b) => {
        b.classList.toggle('active', b === button);
        b.setAttribute('aria-pressed', String(b === button));
      });
    }));
    document.getElementById('start-button').addEventListener('click', (e) => {
      e.currentTarget.blur();
      document.body.classList.add('playing');
      start(level);
    });
    document.getElementById('homeButton').addEventListener('click', () => {
      window.location.href = '../../index.html';
    });
    window.i18n.init();
  }

  return { fitCanvas, createInput, startLoop, drawEmoji, createSound, saveBest, readBest, showRanking, setupMenu };
})();

window.Arena = Arena;
