/* かたちパズル: 画面。ルールは logic.js、えは pictures.js */
document.addEventListener('DOMContentLoaded', () => {
  const Logic = window.ShapeLogic;
  const { BOXES, face } = window.ShapePictures;
  const { sound, tune } = window.Kids.setup();
  const { KINDS, turnOf, turns, covered } = Logic;

  const COLORS = 7;
  const LIFT = 56; // 指でかくれないように、ピースを指より上に出す（画面の px）
  const REACH = 0.8; // これより近くで はなせば はまる（ますの数）
  const TAP = 10; // 指が これより動いたら「はこぶ」、動かなければ「まわす」（画面の px）
  const QUICK = { px: 26, ms: 280 }; // すばやく トンとしたときは、指が すこし すべっても「まわす」
  const ALBUM = 12; // のこしておく「なぞの いきもの」の数
  const NAMES = ['モコ', 'ポポ', 'ピノ', 'トト', 'ルル', 'ガブ', 'ニョロ', 'プク', 'ボン', 'チチ', 'ムー', 'ズン'];

  const $ = (id) => document.getElementById(id);
  const board = $('board');
  const name = (kind) => KINDS.get(kind).name;

  /* ---------- この端末の中だけに のこす記録 ---------- */

  const read = (key) => {
    try {
      const value = JSON.parse(window.Players.getItem(key));
      return Array.isArray(value) ? value : [];
    } catch { return []; }
  };
  const write = (key, values) => {
    try { window.Players.setItem(key, JSON.stringify(values)); } catch { /* 保存できなくても遊べる */ }
  };
  const cleared = new Set(read('shapePuzzleCleared')); // 'heart:easy' のような文字
  const recipes = new Set(read('shapePuzzleRecipes')); // 'small+small+square' のような文字
  let creatures = read('shapePuzzleCreatures'); // { name, model }

  let level = read('shapePuzzleLevel').includes('hard') ? 'hard' : 'easy';

  /* ---------- えの したく ---------- */

  const colorOf = new Map();
  /** おなじ形でも、なん番めの ピースかで いろを かえる */
  const paint = (model, kinds) => {
    const free = kinds.map((kind, i) => ({ kind, i }));
    return model.map((piece) => {
      const found = free.splice(free.findIndex((f) => f.kind === piece.kind), 1)[0];
      return { ...piece, color: found.i % COLORS };
    });
  };
  const pictures = BOXES.flatMap((box) => box.pictures.map((picture) => {
    const cells = Logic.cellsOf(...picture.points);
    const model = Logic.solve(new Set(cells), box.kinds);
    colorOf.set(picture.id, paint(model, box.kinds));
    return { ...picture, box, cells, model, kinds: box.kinds };
  }));
  const allRecipes = Logic.recipes();
  const isDone = (picture) => cleared.has(`${picture.id}:easy`) || cleared.has(`${picture.id}:hard`);

  let game = null; // { picture, pieces, misses, won }。pieces は { kind, turn, x, y, on, color }
  let drag = null;

  /* ---------- 絵をかく部品 ---------- */

  const shapePath = ({ kind, turn, color }, className = '') => {
    const d = turnOf(kind, turn).points.map((p) => p.join()).join('L');
    return `<path class="shape c${color} ${className}" d="M${d}Z"/>`;
  };
  const placedPath = (piece) => `<g transform="translate(${piece.x} ${piece.y})">${shapePath(piece)}</g>`;
  const svg = (box, margin, content) => (
    `<svg viewBox="${box.x - margin} ${box.y - margin} ${box.w + margin * 2} ${box.h + margin * 2}" aria-hidden="true">${content}</svg>`);
  const modelSvg = (model, extra = '') => svg(Logic.boxOf(model.flatMap(covered)), 0.4, model.map(placedPath).join('') + extra);
  const recipeSvg = (recipe) => modelSvg(Logic.split(recipe).map((p, i) => ({ ...p, color: i })));
  const recipeText = ({ a, b, result }, space = ' ') => (
    `${a === b ? `${name(a)} 2まいで` : `${name(a)}と ${name(b)}で`}${space}${name(result)}！`);

  /** なぞの いきものの かお。まるごと うまっている ますの、いちばん上に つける */
  function creatureFace(model) {
    const cells = new Set(model.flatMap(covered));
    const full = [...cells].filter((c) => c % 4 === 0 && [1, 2, 3].every((part) => cells.has(c + part)));
    const { x, y } = Logic.boxOf([full.length > 0 ? Math.min(...full) : Math.min(...cells)]);
    return face(x + 0.5, y + 0.42, 0.2);
  }

  function element(tag, className, html = '') {
    const node = document.createElement(tag);
    node.className = className;
    node.innerHTML = html; // 中身は すべて このゲームの中で作った文字
    return node;
  }

  function show(screen) {
    document.body.dataset.screen = screen;
    window.scrollTo(0, 0);
  }
  const say = (text) => { $('message').textContent = text; };

  /* ---------- えらぶ画面 ---------- */

  /** まだ できていない えを、after の つぎから さがす */
  function nextPicture(after = null) {
    const start = after ? pictures.indexOf(after) + 1 : 0;
    const list = [...pictures.slice(start), ...pictures.slice(0, start)];
    return list.find((p) => !isDone(p)) || list.find((p) => !cleared.has(`${p.id}:${level}`)) || list[0];
  }

  function pictureCard(picture, isNext) {
    const done = isDone(picture);
    const card = element('button', `picture${done ? ' done' : ''}${isNext ? ' next' : ''}`);
    card.dataset.picture = picture.id;
    card.innerHTML = done
      ? modelSvg(colorOf.get(picture.id), picture.art)
      : svg(Logic.boxOf(picture.cells), 0.4, `<path class="shadow" d="${Logic.outline(picture.cells)}"/>`);
    card.append(element('span', '', picture.name));
    if (done) card.append(element('span', 'mark', cleared.has(`${picture.id}:hard`) ? '👑' : '⭐'));
    card.addEventListener('click', () => start(picture));
    return card;
  }

  function openMenu() {
    endDrag();
    game = null;
    show('menu');
    const next = nextPicture();
    const count = pictures.filter(isDone).length;
    $('continueButton').textContent = count > 0 ? 'つづき ▶' : 'スタート ▶';
    $('bookCount').textContent = `${allRecipes.filter((r) => recipes.has(r.id)).length} / ${allRecipes.length}`;
    $('randomCount').textContent = creatures.length > 0 ? 'また つくろう！' : 'なにが でるかな？';
    document.querySelectorAll('[data-level]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.level === level)));
    $('boxes').replaceChildren(...BOXES.flatMap((box) => {
      // よこに ならべて、おおきさの ちがいも 見えるようにする
      let width = 0;
      const row = box.kinds.map((kind, color) => {
        const { w, h } = sizeOf(kind);
        width += w + 0.3;
        return placedPath({ kind, turn: 0, color, x: width - w - 0.3, y: 2 - h });
      }).join('');
      const icons = svg({ x: 0, y: 0, w: width - 0.3, h: 2 }, 0.05, row);
      const grid = element('div', 'pictures');
      grid.append(...pictures.filter((p) => p.box === box).map((p) => pictureCard(p, p === next)));
      return [element('h2', '', icons), grid];
    }));
  }
  const sizeOf = (kind) => ({ w: turnOf(kind, 0).w, h: turnOf(kind, 0).h });

  /* ---------- ずかん ---------- */

  function openBook() {
    show('book');
    $('recipes').replaceChildren(...allRecipes.map((recipe) => (recipes.has(recipe.id)
      ? element('div', 'recipe', `${recipeSvg(recipe)}<span>${recipe.a === recipe.b ? `${name(recipe.a)} 2まい` : `${name(recipe.a)}と ${name(recipe.b)}`}</span><b>${name(recipe.result)}</b>`)
      : element('div', 'recipe unknown', '？'))));
    $('creatureNote').textContent = creatures.length > 0
      ? 'さいきん うまれた いきものたち' : '「なぞの いきもの」で あそぶと、ここに あつまるよ。';
    $('creatures').replaceChildren(...creatures.map((c) => {
      const card = element('div', 'picture done', modelSvg(c.model, creatureFace(c.model)));
      card.append(element('span', '', c.name));
      return card;
    }));
  }

  /* ---------- あそぶ ---------- */

  function startRandom() {
    // はじめは 3まい。なれてきたら ふやす
    const count = Math.min(5, 3 + Math.floor(creatures.length / 3));
    start({ ...Logic.randomPicture(count), random: true, move: 'hop', name: NAMES.at(Math.floor(Math.random() * NAMES.length)) });
  }

  function start(picture) {
    endDrag();
    const pieces = picture.kinds.map((kind, color) => (
      { kind, turn: Math.floor(Math.random() * turns(kind).length), x: 0, y: 0, on: false, color: color % COLORS }));
    game = { picture, pieces, misses: 0, won: false, found: [], target: new Set(picture.cells) };
    show('play');
    board.classList.remove('won');
    $('win').hidden = true;
    $('tray').hidden = false;
    $('hintButton').hidden = false;
    drawBoard();
    drawTray();
    render();
    say(pictures.some(isDone)
      ? (picture.random ? 'なにが うまれるかな？\nぴったり うめてみよう！' : `${picture.name}に へんしん できるかな？`)
      : 'トンと さわると くるっと まわるよ。\nゆびで はこんで はめよう！');
  }

  function drawBoard() {
    const { cells, model } = game.picture;
    const box = Logic.boxOf(cells);
    // ちいさい えが 大きくなりすぎないように、まわりを あける
    const w = Math.max(box.w + 1, 3.2);
    const h = Math.max(box.h + 1.1, 2.8);
    board.setAttribute('viewBox', `${box.w / 2 - w / 2} ${box.h / 2 - h / 2} ${w} ${h}`);
    const guides = level === 'easy' ? model.map((p) => `<path class="guide" d="${Logic.outline(covered(p))}"/>`).join('') : '';
    board.innerHTML = `<g class="act"><path class="target" d="${Logic.outline(cells)}"/>${guides}<g id="pieces"></g></g><g id="marks"></g>`;
    game.pieces.forEach((piece) => {
      piece.node = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      piece.node.setAttribute('class', 'piece');
      piece.node.setAttribute('role', 'button');
      piece.node.setAttribute('aria-label', name(piece.kind));
      listen(piece.node, piece);
    });
  }

  function drawTray() {
    const count = game.pieces.length;
    $('tray').style.setProperty('--columns', count > 4 ? 4 : count);
    const largest = Math.max(...game.pieces.flatMap(({ kind }) => [sizeOf(kind).w, sizeOf(kind).h]));
    $('tray').replaceChildren(...game.pieces.map((piece) => {
      piece.slot = element('button', 'slot', svg({ x: 0, y: 0, w: largest, h: largest }, 0.12, ''));
      piece.slot.setAttribute('aria-label', name(piece.kind));
      piece.largest = largest;
      listen(piece.slot, piece);
      return piece.slot;
    }));
  }

  /** ピースの いまの場所と むきを 画面に出す */
  function render() {
    game.pieces.forEach((piece) => {
      const { w, h } = turnOf(piece.kind, piece.turn);
      const middle = `translate(${(piece.largest - w) / 2} ${(piece.largest - h) / 2})`;
      piece.slot.firstChild.innerHTML = `<g transform="${middle}">${shapePath(piece)}</g>`;
      piece.slot.classList.toggle('used', piece.on);
      piece.slot.classList.remove('away', 'glow');
      piece.slot.tabIndex = piece.on ? -1 : 0;
      piece.node.classList.remove('away', 'move');
      piece.node.setAttribute('tabindex', '0');
      if (piece.on) {
        piece.node.innerHTML = placedPath(piece);
        if (!piece.node.parentNode) $('pieces').append(piece.node);
      } else piece.node.remove();
    });
  }

  const mark = (className, cells) => {
    $('marks').innerHTML = cells ? `<path class="${className}" d="${Logic.outline(cells)}"/>` : '';
  };
  const others = (piece) => game.pieces.filter((p) => p.on && p !== piece);
  const freeFor = (piece) => Logic.freeCells(game.target, others(piece));

  function animate(piece, className) {
    const path = (piece.on ? piece.node : piece.slot).querySelector('.shape');
    path.classList.add(className);
  }

  /** くるっと まわす。おいてある ピースは、その場で はまる むきまで まわす */
  function rotate(piece) {
    const count = turns(piece.kind).length;
    mark();
    $('hintButton').classList.remove('glow');
    if (count === 1) {
      render();
      animate(piece, 'same');
      sound(520, 520);
      say(`${name(piece.kind)}は まわしても\nおなじ かたちだね！`);
      return;
    }
    if (piece.on) {
      const free = freeFor(piece);
      const before = turnOf(piece.kind, piece.turn);
      const middle = [piece.x + before.w / 2, piece.y + before.h / 2];
      for (let i = 1; i < count; i++) {
        const turn = (piece.turn + i) % count;
        const { w, h } = turnOf(piece.kind, turn);
        const spot = Logic.snap(free, piece.kind, turn, middle[0] - w / 2, middle[1] - h / 2, REACH);
        if (spot) {
          Object.assign(piece, spot, { turn });
          landed(piece, 'spin');
          return;
        }
      }
      piece.on = false;
      say('まわすと はみだすから、したに もどしたよ。');
    } else say(`${name(piece.kind)}が くるっ！`);
    piece.turn = (piece.turn + 1) % count;
    render();
    animate(piece, 'spin');
    sound(440, 660);
  }

  /** ピースが はまったとき。がったいや かんせいを しらべる */
  function landed(piece, className = '') {
    piece.on = true;
    game.misses = 0;
    render();
    if (className) animate(piece, className);
    sound(660, 880);
    const placed = game.pieces.filter((p) => p.on);
    let text = 'ぴったり！';
    others(piece).forEach((other) => {
      const recipe = Logic.combine(piece, other);
      if (!recipe) return;
      const isNew = !recipes.has(recipe.id);
      recipes.add(recipe.id);
      write('shapePuzzleRecipes', [...recipes]);
      if (!game.found.some((r) => r.id === recipe.id)) game.found.push({ ...recipe, isNew });
      mark('union', [...covered(piece), ...covered(other)]);
      text = `${isNew ? '📖 ' : ''}${recipeText(recipe, '\n')}`;
      tune(660, 990);
    });
    say(text);
    if (Logic.freeCells(game.target, placed).size === 0) win();
  }

  function missed(piece, x, y) {
    const { kind, turn } = piece;
    const { w, h } = turnOf(kind, turn);
    const free = freeFor(piece);
    piece.on = false;
    game.misses += 1;
    render();
    sound(330, 300);
    const canTurn = turns(kind).some((t, i) => i !== turn && Logic.snap(free, kind, i, x + w / 2 - t.w / 2, y + h / 2 - t.h / 2, REACH));
    say(canTurn ? 'おしい！ くるっと まわすと\nはいりそうだよ。' : 'ここは ちょっと ちがうみたい。\nほかの ところも ためしてみよう！');
    if (game.misses >= 3) $('hintButton').classList.add('glow');
  }

  function hint() {
    $('hintButton').classList.remove('glow');
    render();
    mark();
    const placed = game.pieces.filter((p) => p.on);
    const { place, remove } = Logic.hint(game.target, game.picture.kinds, placed, game.picture.model);
    if (remove) {
      remove.forEach((piece) => piece.node.classList.add('move'));
      say('ひかっている ピースを\nべつの ところに うごかしてみよう！');
      return;
    }
    const waiting = game.pieces.filter((p) => !p.on && p.kind === place.kind);
    const piece = waiting.find((p) => p.turn === place.turn) || waiting[0];
    piece.slot.classList.add('glow');
    mark('show', covered(place));
    say(piece.turn === place.turn ? 'ひかっている ところに\nはこんでみよう！' : 'トンと まわして むきを あわせて、\nひかっている ところに はこぼう！');
  }

  function win() {
    const { picture } = game;
    game.won = true;
    board.classList.add('won');
    game.pieces.forEach((p) => p.node.setAttribute('tabindex', '-1'));
    const act = board.querySelector('.act');
    act.insertAdjacentHTML('beforeend', `<g class="art">${picture.random ? creatureFace(game.pieces) : picture.art}</g>`);
    act.classList.add(picture.move);
    tune(523, 659, 784, 1047);
    say(picture.random ? `なぞの いきもの\n「${picture.name}」が うまれたよ！` : `やったね！\n${picture.name}に へんしん！`);
    $('tray').hidden = true;
    $('hintButton').hidden = true;
    $('win').hidden = false;
    $('winRecipes').replaceChildren(...game.found.slice(-2).map((r) => element('span', '', `${r.isNew ? '📖 ' : ''}${recipeText(r)}`)));

    let boxDone = false;
    if (picture.random) {
      const model = game.pieces.map(({ kind, turn, x, y, color }) => ({ kind, turn, x, y, color }));
      creatures = [{ name: picture.name, model }, ...creatures].slice(0, ALBUM);
      write('shapePuzzleCreatures', creatures);
      $('nextButton').textContent = 'つぎの いきもの ▶';
    } else {
      const mine = pictures.filter((p) => p.box === picture.box);
      const before = mine.every(isDone);
      cleared.add(`${picture.id}:${level}`);
      write('shapePuzzleCleared', [...cleared]);
      boxDone = !before && mine.every(isDone);
      const same = !boxDone && nextPicture(picture).box === picture.box;
      $('nextButton').textContent = same ? 'おなじ ピースで つぎへ ▶' : 'つぎへ ▶';
    }
    $('nextButton').onclick = () => {
      if (picture.random) startRandom();
      else if (boxDone) praise(picture);
      else start(nextPicture(picture));
    };
    $('nextButton').focus({ preventScroll: true });
  }

  /** おなじ ピースの えが ぜんぶ できたとき */
  function praise(picture) {
    const count = pictures.filter((p) => p.box === picture.box).length;
    const all = pictures.every(isDone);
    window.Kids.celebrate({
      emoji: all ? '🏆' : '🎉',
      title: all ? 'ぜんぶ できた！' : 'すごい！',
      text: all ? `${pictures.length}この へんしんを ぜんぶ みつけたよ！` : `おなじ ピースで ${count}この ものに\nへんしん できたね！`,
      button: all ? 'やったー！' : 'つぎの ピースへ ▶',
      onNext: () => (all ? openMenu() : start(nextPicture(picture))),
    });
  }

  /* ---------- 指の動き ---------- */

  /** 指を おいた時は まだ きめない。動いたら「はこぶ」、動かずに はなしたら「まわす」 */
  function listen(node, piece) {
    node.addEventListener('pointerdown', (e) => {
      if (drag || !game || game.won || e.button > 0 || (node === piece.slot && piece.on)) return;
      drag = { piece, id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, far: 0, carrying: false, spot: null, lift: e.pointerType === 'mouse' ? 0 : LIFT };
    });
    node.addEventListener('keydown', (e) => {
      if (!game || game.won || (node === piece.slot && piece.on)) return;
      const step = new Map([['ArrowRight', 1], ['ArrowDown', 1], ['ArrowLeft', -1], ['ArrowUp', -1]]).get(e.key);
      if (e.key === 'Enter' || e.key === ' ') rotate(piece);
      else if (step) walk(piece, step);
      else return;
      e.preventDefault();
      if (!game.won) (piece.on ? piece.node : piece.slot).focus();
    });
  }

  /** キーボード: いまの むきで はまる所を じゅんばんに まわる */
  function walk(piece, step) {
    const free = freeFor(piece);
    const { w, h } = Logic.boxOf(game.picture.cells);
    const spots = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) if (Logic.fits(free, { ...piece, x, y })) spots.push({ x, y });
    }
    if (spots.length === 0) {
      say('この むきで\nはいる ところが ないよ。まわしてみよう！');
      return;
    }
    const now = piece.on ? spots.findIndex((s) => s.x === piece.x && s.y === piece.y) : (step > 0 ? -1 : 0);
    Object.assign(piece, spots.at((now + step) % spots.length));
    mark();
    landed(piece);
  }

  const unitPx = () => board.getScreenCTM().a;

  /** 指の場所から、ピースの左上の場所（ます）を もとめる */
  function pieceAt(x, y) {
    const { w, h } = turnOf(drag.piece.kind, drag.piece.turn);
    const point = new DOMPoint(x, y - drag.lift).matrixTransform(board.getScreenCTM().inverse());
    return [point.x - w / 2, point.y - h / 2];
  }

  function beginCarry() {
    const { piece } = drag;
    drag.carrying = true;
    drag.free = freeFor(piece);
    mark();
    $('hintButton').classList.remove('glow');
    piece.slot.classList.add('away');
    piece.slot.classList.remove('glow');
    piece.node.classList.add('away');
    const { w, h } = turnOf(piece.kind, piece.turn);
    const ghost = $('ghost');
    ghost.setAttribute('viewBox', `0 0 ${w} ${h}`);
    ghost.style.width = `${w * unitPx()}px`;
    ghost.style.height = `${h * unitPx()}px`;
    ghost.innerHTML = shapePath(piece);
    ghost.removeAttribute('hidden');
  }

  function carry(x, y) {
    const { piece } = drag;
    const { w, h } = turnOf(piece.kind, piece.turn);
    const unit = unitPx();
    $('ghost').style.transform = `translate(${x - (w * unit) / 2}px, ${y - drag.lift - (h * unit) / 2}px)`;
    drag.spotAt = pieceAt(x, y);
    drag.spot = Logic.snap(drag.free, piece.kind, piece.turn, ...drag.spotAt, REACH);
    mark('snap', drag.spot && covered({ ...piece, ...drag.spot }));
  }

  window.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    drag.far = Math.max(drag.far, Math.hypot(e.clientX - drag.x, e.clientY - drag.y));
    if (!drag.carrying && drag.far > TAP) beginCarry();
    if (drag.carrying) carry(e.clientX, e.clientY);
  });

  function endDrag() {
    const last = drag;
    drag = null;
    $('ghost').setAttribute('hidden', '');
    if (last && last.carrying) mark();
    return last;
  }

  window.addEventListener('pointerup', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const { piece, far, carrying, spot, at, spotAt } = endDrag();
    if (!carrying || (far < QUICK.px && e.timeStamp - at < QUICK.ms)) {
      rotate(piece);
    } else if (spot) {
      Object.assign(piece, spot);
      landed(piece);
    } else if (nearPicture(piece, spotAt)) {
      missed(piece, ...spotAt);
    } else {
      // えから はなれた所で はなしたら、したに もどすだけ
      piece.on = false;
      render();
    }
  });
  window.addEventListener('pointercancel', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    endDrag();
    render();
  });

  function nearPicture({ kind, turn }, [x, y]) {
    const { w, h } = turnOf(kind, turn);
    const box = Logic.boxOf(game.picture.cells);
    return x + w > 0 && y + h > 0 && x < box.w && y < box.h;
  }

  // はらうように はなすと、ブラウザが スクロールの いきおいだと思って つぎの タッチを 1回 のみこむ。それを ふせぐ
  [board, $('tray')].forEach((area) => area.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false }));

  /* ---------- ボタン ---------- */

  document.querySelectorAll('[data-level]').forEach((b) => b.addEventListener('click', () => {
    level = b.dataset.level;
    write('shapePuzzleLevel', [level]);
    openMenu();
  }));
  $('continueButton').addEventListener('click', () => start(nextPicture()));
  $('randomButton').addEventListener('click', startRandom);
  $('bookButton').addEventListener('click', openBook);
  $('backButton').addEventListener('click', openMenu);
  $('hintButton').addEventListener('click', hint);

  openMenu();
});
