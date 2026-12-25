/* にほんちずパズル: 画面。ルールは logic.js、絵は art.js */
document.addEventListener('DOMContentLoaded', () => {
  const Logic = window.MapLogic;
  const { picture } = window.MapArt;
  const { LAKE, INSET } = window.MapShapes;
  const { sound, tune } = window.Kids.setup();
  const { prefectures, prefecture, REGIONS } = Logic;

  const SVG = 'http://www.w3.org/2000/svg';
  const LEVELS = new Map([['easy', '🐣'], ['medium', '🐰'], ['hard', '🐆']]);
  const HOW_TO = new Map([
    ['easy', 'ひかっている ところに はめよう！'],
    ['medium', 'おなじ かたちの ところは どこかな？'],
    ['hard', 'どこに はいるかな？'],
  ]);
  const TRAY = 3; // いちどに出すピースの数
  const FINGER = 30; // 小さな県でも はまる、まん中からの近さ（画面の px）
  const LIFT = 56; // 指でかくれないように、ピースを指より上に出す（画面の px）

  const $ = (id) => document.getElementById(id);
  const screens = ['menu', 'play', 'book'].map($);

  /** この端末の中だけに残す記録（例: はめた県、できた ちほう） */
  function savedSet(key) {
    let values = [];
    try { values = JSON.parse(window.Players.getItem(key)) || []; } catch { /* 読めなくても遊べる */ }
    const set = new Set(values);
    return {
      has: (value) => set.has(value),
      size: () => set.size,
      add(value) {
        set.add(value);
        try { window.Players.setItem(key, JSON.stringify([...set])); } catch { /* 保存できなくても遊べる */ }
      },
    };
  }
  const found = savedSet('japanMapFound');
  const cleared = savedSet('japanMapCleared'); // 'shikoku:easy' のような文字

  let level = 'easy';
  let game = null; // { region, left, tray, placed, selected, misses } パズルの とちゅう
  let quiz = null; // { questions, index, missed }
  let drag = null; // { code, id, x, y, moved }

  function show(screen) {
    screens.forEach((s) => { s.hidden = s !== screen; });
    window.scrollTo(0, 0);
  }

  function element(tag, className, text = '') {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  }

  function button(className, text, onClick) {
    const node = element('button', className, text);
    node.addEventListener('click', onClick);
    return node;
  }

  /** もじと、あれば 絵を出す */
  function say(text, code = null) {
    $('message').replaceChildren(element('span', '', text));
    if (code) $('message').insertAdjacentHTML('afterbegin', picture(code));
  }

  function svgNode(tag, attributes, parent) {
    const node = document.createElementNS(SVG, tag);
    Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, value));
    parent.append(node);
    return node;
  }

  const famousText = (p) => `${p.name}は「${p.famous}」が ゆうめいだよ！`;

  /* ---------- 地図 ---------- */

  /** codes の県を なかまにした地図をかく。なかまでない県は うすい色で まわりに見せる */
  function drawMap(svg, codes, isFilled) {
    svg.replaceChildren();
    svg.setAttribute('viewBox', Logic.viewBox(codes).join(' '));
    prefectures.forEach((p) => {
      const member = codes.includes(p.code);
      const path = svgNode('path', { d: p.path, class: member ? 'pref' : 'other', 'data-code': p.code }, svg);
      if (member && isFilled(p.code)) path.classList.add('placed', `color${p.color}`);
      if (p.code === 25) svgNode('path', { d: Logic.pathFrom(LAKE), class: 'lake' }, svg);
    });
    const [x, y, width, height] = INSET;
    svgNode('rect', { x, y, width, height, class: 'inset' }, svg);
  }

  const shapeOf = (code) => $('map').querySelector(`[data-code="${code}"]`);
  const pixelsPerUnit = () => $('map').getScreenCTM().a;

  /** 画面の場所を 地図の場所に直す */
  function toMap(x, y) {
    const point = new DOMPoint(x, y).matrixTransform($('map').getScreenCTM().inverse());
    return [point.x, point.y];
  }

  /** はまった県の上に、ゆうめいな ものの絵を のせる */
  function putPicture(code) {
    const { center: [x, y], main } = prefecture(code);
    const size = Math.min(44 / pixelsPerUnit(), Math.max(main.w, main.h) * 0.62);
    $('map').insertAdjacentHTML('beforeend',
      picture(code, `class="mark" x="${x - size / 2}" y="${y - size / 2}" width="${size}" height="${size}"`));
  }

  function glow(code) {
    const shape = shapeOf(code);
    shape.classList.remove('glow');
    void shape.getBoundingClientRect(); // アニメーションを はじめから やりなおす
    shape.classList.add('glow');
  }
  const stopGlow = () => $('map').querySelectorAll('.glow, .target').forEach((s) => s.classList.remove('glow', 'target'));

  /* ---------- ちほうを えらぶ ---------- */

  function openMenu() {
    game = null;
    quiz = null;
    show($('menu'));
    drawMap($('japan'), prefectures.map((p) => p.code), (code) => found.has(code));
    $('collected').textContent = found.size() === prefectures.length
      ? '🎊 ぜんぶ そろったよ！'
      : `はめた けん ${found.size()} / ${prefectures.length}`;
    document.querySelectorAll('[data-level]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.level === level)));
    $('regions').replaceChildren(...REGIONS.map((region) => {
      const stamps = [...LEVELS].filter(([id]) => cleared.has(`${region.id}:${id}`)).map(([, emoji]) => emoji).join('');
      const node = button('region', '', () => startPuzzle(region));
      node.dataset.region = region.id;
      node.append(element('span', 'region-emoji', region.emoji), element('span', 'region-name', region.name),
        element('span', 'region-info', stamps || `${region.codes.length}ピース`));
      return node;
    }));
    // えらぶものが 3つ そろったら クイズが できる
    $('quizButton').hidden = found.size() < 3;
  }

  $('japan').addEventListener('click', (e) => {
    const code = Number(e.target.dataset.code);
    const region = REGIONS.find((r) => r.codes.includes(code));
    if (region) startPuzzle(region);
  });

  document.querySelectorAll('[data-level]').forEach((b) => b.addEventListener('click', () => {
    level = b.dataset.level;
    openMenu();
  }));

  /* ---------- パズル ---------- */

  function startPuzzle(region) {
    const pieces = Logic.shuffle(region.codes);
    quiz = null;
    game = { region, tray: pieces.slice(0, TRAY), left: pieces.slice(TRAY), placed: new Set(), selected: null, misses: 0 };
    show($('play'));
    drawMap($('map'), region.codes, () => false);
    $('map').classList.toggle('no-lines', level === 'hard');
    region.codes.forEach((code) => {
      const shape = shapeOf(code);
      shape.setAttribute('tabindex', '0');
      shape.setAttribute('role', 'button');
      shape.setAttribute('aria-label', 'あいている ところ');
    });
    $('hintButton').hidden = false;
    showTray();
    say(`${region.name}の パズルだよ。ピースを ゆびで はこんでね！`);
  }

  function pieceCard(code) {
    const p = prefecture(code);
    const card = button('piece', '', () => select(code));
    card.dataset.code = code;
    const { x, y, w, h } = p.box;
    const svg = svgNode('svg', { viewBox: `${x - 8} ${y - 8} ${w + 16} ${h + 16}`, 'aria-hidden': 'true' }, card);
    svgNode('path', { d: p.path, class: `placed color${p.color}` }, svg);
    card.append(element('span', '', p.name));
    card.addEventListener('pointerdown', (e) => pickUp(e, code));
    // はらうように はなすと、ブラウザが スクロールの いきおいだと思って つぎの タッチを 1回 のみこむ。それを ふせぐ
    card.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    return card;
  }

  function showTray() {
    $('tray').replaceChildren(...game.tray.map(pieceCard));
  }

  function select(code) {
    if (game.selected !== code) game.misses = 0;
    game.selected = code;
    $('tray').querySelectorAll('.piece').forEach((c) => c.setAttribute('aria-pressed', String(Number(c.dataset.code) === code)));
    stopGlow();
    if (level === 'easy') shapeOf(code).classList.add('target');
    say(`${prefecture(code).name}だね。${HOW_TO.get(level)}`);
  }

  function pickUp(e, code) {
    if (drag || e.button > 0) return;
    select(code);
    drag = { code, id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, lift: e.pointerType === 'mouse' ? 0 : LIFT };
  }

  function moveGhost(x, y) {
    const { box, center, path, color } = prefecture(drag.code);
    const scale = pixelsPerUnit();
    const ghost = $('ghost');
    ghost.setAttribute('viewBox', `${box.x} ${box.y} ${box.w} ${box.h}`);
    ghost.setAttribute('width', box.w * scale);
    ghost.setAttribute('height', box.h * scale);
    ghost.firstElementChild.setAttribute('d', path);
    ghost.firstElementChild.setAttribute('class', `placed color${color}`);
    ghost.style.transform = `translate(${x - (center[0] - box.x) * scale}px, ${y - drag.lift - (center[1] - box.y) * scale}px)`;
    ghost.toggleAttribute('hidden', false);
  }

  window.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.moved = drag.moved || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8;
    if (drag.moved) moveGhost(e.clientX, e.clientY);
  });

  function letGo(e, dropped) {
    if (!drag || e.pointerId !== drag.id) return;
    const { code, moved, lift } = drag;
    drag = null;
    $('ghost').toggleAttribute('hidden', true);
    if (dropped && moved) drop(code, e.clientX, e.clientY - lift);
  }
  window.addEventListener('pointerup', (e) => letGo(e, true));
  window.addEventListener('pointercancel', (e) => letGo(e, false));

  /** 画面の (x, y) に ピースを置く */
  function drop(code, x, y) {
    const area = $('map').getBoundingClientRect();
    if (x < area.left || x > area.right || y < area.top || y > area.bottom) {
      say('ちずの うえまで はこんでね！');
      return;
    }
    const point = toMap(x, y);
    if (Logic.fits(code, point, FINGER / pixelsPerUnit())) {
      place(code);
      return;
    }
    game.misses += 1;
    sound(330, 300, 0.1);
    say(`おしい！ ${prefecture(code).name}は もっと ${Logic.direction(code, point)}だよ`);
    if (game.misses >= 2) glow(code);
  }

  function place(code) {
    const p = prefecture(code);
    const shape = shapeOf(code);
    stopGlow();
    shape.classList.add('placed', `color${p.color}`);
    shape.setAttribute('aria-label', p.name);
    putPicture(code);
    game.placed.add(code);
    game.selected = null;
    game.misses = 0;
    found.add(code);
    say(famousText(p), code);
    const next = game.left.shift();
    game.tray = game.tray.flatMap((c) => (c === code ? next || [] : c));
    showTray();
    if (game.placed.size < game.region.codes.length) tune(660, 880);
    else finishPuzzle();
  }

  function finishPuzzle() {
    tune(523, 659, 784, 1047);
    cleared.add(`${game.region.id}:${level}`);
    $('hintButton').hidden = true;
    $('tray').replaceChildren(button('kids-button', 'できた！ クイズへ ▶', () => startQuiz(game.region.codes, 3)));
  }

  $('map').addEventListener('click', (e) => {
    if (!game) return;
    const code = Number(e.target.dataset.code);
    if (game.selected) drop(game.selected, e.clientX, e.clientY);
    else if (game.placed.has(code)) say(famousText(prefecture(code)), code);
    else say('したの ピースを えらんでね！');
  });

  // キーボードでも はめられるようにする
  $('map').addEventListener('keydown', (e) => {
    if (!game || (e.key !== 'Enter' && e.key !== ' ')) return;
    const code = Number(e.target.dataset.code);
    if (!code) return;
    e.preventDefault();
    if (game.selected === code) place(code);
    else if (game.placed.has(code)) say(famousText(prefecture(code)), code);
    else if (game.selected) say(`おしい！ ${prefecture(game.selected).name}は もっと ${Logic.direction(game.selected, prefecture(code).center)}だよ`);
  });

  $('hintButton').addEventListener('click', () => {
    const code = game.selected || game.tray[0];
    select(code);
    glow(code);
    say(`${prefecture(code).name}は、ひかった ところだよ！`);
  });

  $('backButton').addEventListener('click', openMenu);

  /* ---------- クイズ ---------- */

  function startQuiz(codes, count) {
    game = null;
    quiz = { questions: Logic.createQuiz(codes, count), index: 0 };
    show($('play'));
    drawMap($('map'), codes, () => true);
    $('map').classList.remove('no-lines');
    $('hintButton').hidden = true;
    ask();
  }

  function ask() {
    const { type, answer, choices } = quiz.questions.at(quiz.index);
    const p = prefecture(answer);
    quiz.missed = false;
    stopGlow();
    $('map').querySelectorAll('.mark').forEach((mark) => mark.remove());
    if (type === 'famous') {
      say(`「${p.famous}」で ゆうめいなのは どこ？`, answer);
    } else {
      say('ひかっている ところは どこかな？');
      shapeOf(answer).classList.add('target');
    }
    $('tray').replaceChildren(...choices.map((code) => {
      const node = button('answer', prefecture(code).name, () => reply(code, node));
      return node;
    }));
  }

  function reply(code, node) {
    const { type, answer } = quiz.questions.at(quiz.index);
    if (code !== answer) {
      quiz.missed = true;
      node.disabled = true;
      sound(330, 300, 0.1);
      const other = prefecture(code);
      if (type === 'famous') say(`${other.name}は「${other.famous}」だよ。もういちど！`, code);
      else say(`${other.name}は ${Logic.direction(code, prefecture(answer).center)}の ほうだよ。もういちど！`);
      return;
    }
    window.PlayLog?.answer(`map.${type}`, !quiz.missed);
    tune(660, 880);
    shapeOf(answer).classList.add('target');
    putPicture(answer);
    say(`せいかい！ ${famousText(prefecture(answer))}`, answer);
    const last = quiz.index + 1 === quiz.questions.length;
    $('tray').replaceChildren(button('kids-button', last ? 'できた！ 🎉' : 'つぎの もんだい ▶', () => {
      quiz.index += 1;
      if (last) finishQuiz();
      else ask();
    }));
  }

  function finishQuiz() {
    tune(523, 659, 784, 1047);
    const all = found.size() === prefectures.length;
    window.Kids.celebrate({
      emoji: all ? '🗾' : '🏅',
      title: all ? 'にほん かんせい！' : 'ちずはかせ！',
      text: all ? '47この けんを ぜんぶ はめたよ！\nすごい！' : `はめた けんは ${found.size()}こ。\nあと ${prefectures.length - found.size()}こで にほんが かんせい！`,
      button: 'にほんちずを みる ▶',
      onNext: openMenu,
    });
  }

  $('quizButton').addEventListener('click', () => {
    startQuiz(prefectures.map((p) => p.code).filter((code) => found.has(code)), 5);
  });

  /* ---------- ずかん ---------- */

  $('bookButton').addEventListener('click', () => {
    show($('book'));
    $('pages').replaceChildren(...REGIONS.flatMap((region) => [
      element('h2', '', region.name),
      ...region.codes.map((code) => {
        const p = prefecture(code);
        const card = element('div', 'entry');
        if (found.has(code)) {
          card.insertAdjacentHTML('beforeend', picture(code));
          card.append(element('strong', '', p.famous), element('span', '', p.name), element('small', '', p.kanji));
        } else {
          card.classList.add('unknown');
          card.append(element('b', '', '？'), element('span', '', p.name));
        }
        return card;
      }),
    ]));
  });
  $('closeBook').addEventListener('click', openMenu);

  openMenu();
});
