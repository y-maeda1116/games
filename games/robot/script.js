/** めいれいロボットの 画面。ルールは logic.js、面は stages.js、絵は art.js */
document.addEventListener('DOMContentLoaded', () => {
  const Logic = window.RobotLogic;
  const Art = window.RobotArt;
  const { WORLDS } = window.RobotStages;
  const { sound, tune } = window.Kids.setup();
  const $ = (id) => document.getElementById(id);

  const SAVE_KEY = 'robotGame';
  const STEP_MS = 520;
  const HINT_AFTER = 2; // この回数 うまくいかなかったら ヒントを出せる
  const TILES = new Map([['#', '🌳'], ['G', '🏠'], ['a', '🍎']]);
  const CARD_SOUNDS = new Map([['go', [520, 660]], ['jump', [440, 880]], ['right', [600, 720]], ['left', [600, 500]]]);
  const SORRY = new Map(Object.entries({
    edge: 'おっとっと！ みちは ここまで。\nひかっている ふだを なおそう',
    tree: 'こつん！ きが あったね。\nひかっている ふだを なおそう',
    water: 'いけの まえで とまったよ。\nひかっている ふだを なおそう',
    apple: 'おうちに ついた！ でも りんごが\nまだ あるよ。とりに いこう',
    short: 'いいところまで きたよ！\nつづきの ふだを たそう',
  }));

  // どの面を何まいで解いたか。この端末の中だけに残る
  const STAGES = WORLDS.flatMap((world) => world.stages.map((source, i) => ({
    id: `${world.id}-${i + 1}`, world, number: i + 1, source: { cards: world.cards, say: world.say, ...source },
  })));
  const count = (value) => (Number.isInteger(value) && value > 0 ? value : 0);
  function load() {
    let data = null;
    try { data = JSON.parse(window.Players.getItem(SAVE_KEY)); } catch { /* 読めなければ はじめから */ }
    const cleared = new Map(Object.entries(data?.cleared ?? {}).filter(([, n]) => count(n)));
    return { cleared, random: count(data?.random), look: count(data?.look) };
  }
  const save = load();
  function store() {
    const data = { ...save, cleared: Object.fromEntries(save.cleared) };
    try { window.Players.setItem(SAVE_KEY, JSON.stringify(data)); } catch { /* 保存できなくても遊べる */ }
  }
  const points = () => STAGES.filter((s) => save.cleared.has(s.id)).length + save.random;
  const look = () => {
    const chosen = Art.LOOKS.at(save.look);
    return chosen && chosen.need <= points() ? chosen : Art.LOOKS[0];
  };

  const element = (tag, className, html = '') => {
    const e = document.createElement(tag);
    e.className = className;
    e.innerHTML = html;
    return e;
  };

  // ---- えらぶ画面 ----
  const nextStage = () => STAGES.find((s) => !save.cleared.has(s.id));

  function showMenu() {
    stop();
    document.body.dataset.screen = 'menu';
    $('title').textContent = 'めいれいロボット';
    $('heroRobot').innerHTML = Art.robot(look());
    $('continueButton').textContent = points() ? 'つづき ▶' : 'スタート ▶';
    $('randomCount').textContent = save.random ? ` ${save.random}かい できた！` : '';

    $('looks').replaceChildren(...Art.LOOKS.map((item, i) => {
      const open = item.need <= points();
      const button = element('button', 'look', open ? Art.robot(item) : '❔');
      button.disabled = !open;
      button.setAttribute('aria-label', open ? item.name : 'まだ ひみつ');
      button.setAttribute('aria-pressed', String(item === look()));
      button.addEventListener('click', () => {
        save.look = i;
        store();
        sound(500, 800, 0.12);
        showMenu();
        $('looks').children.item(i).focus();
      });
      return button;
    }));
    const coming = Art.LOOKS.find((item) => item.need > points());
    $('nextLook').textContent = coming ? `あと ${coming.need - points()}かいで なかまが ふえるよ！` : 'なかまが ぜんぶ そろったよ！';

    const next = nextStage();
    $('worlds').replaceChildren(...WORLDS.map((world) => {
      const section = element('section', 'world', `<h2>${world.icon} ${world.name}</h2>`);
      const row = element('div', 'stages');
      row.append(...STAGES.filter((s) => s.world === world).map((item) => {
        const used = save.cleared.get(item.id);
        const mark = used ? (used <= Logic.createStage(item.source).best ? '👑' : '⭐') : '';
        const button = element('button', 'stage', `${item.number}<span class="mark">${mark}</span>`);
        button.dataset.stage = item.id;
        button.classList.toggle('next', item === next);
        button.classList.toggle('cleared', Boolean(used));
        button.addEventListener('click', () => open(item));
        return button;
      }));
      section.append(row);
      return section;
    }));
  }

  // ---- あそぶ画面 ----
  let current = null; // いまの面（STAGES の1つか、おまかせ）
  let stage = null;
  let cards = [];
  let cursor = 0; // つぎの札が入る場所。ひとつ前の札が えらばれている
  let fails = 0;
  let timers = [];
  let running = false;
  let robot = null;
  let angle = 0; // 回りすぎて もどる動きに見えないよう、たし算で持つ
  let moved = false;

  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  function stop() {
    timers.forEach(clearTimeout);
    timers = [];
    setRunning(false);
  }
  /** うごいているあいだは、札を さわれなくする */
  function setRunning(on) {
    running = on;
    document.querySelectorAll('#palette button, #eraseButton, #hintButton').forEach((button) => { button.disabled = on; });
    $('goButton').textContent = on ? '⏹ とめる' : '▶ うごけ！';
  }

  function openRandom() {
    open({ id: 'random', source: null, stage: Logic.randomStage(save.random) });
  }

  function open(item) {
    stop();
    current = item;
    stage = item.stage ?? Logic.createStage(item.source);
    cards = [];
    cursor = 0;
    fails = 0;
    document.body.dataset.screen = 'play';
    $('title').textContent = item.world ? `${item.world.icon} ${item.world.name} ${item.number}` : '🎲 おまかせ';
    $('times').hidden = stage.times === 1;
    $('times').textContent = `🔁 ならべた ふだを ${stage.times}かい くりかえすよ`;
    showHint(false);
    $('palette').replaceChildren(...stage.cards.map((card) => {
      const button = cardButton(card);
      // 小さい子は 指をすべらせて はなしがちなので、ふれた時に入れる
      button.addEventListener('pointerdown', (e) => { if (e.button === 0) add(card); });
      button.addEventListener('click', (e) => { if (e.detail === 0) add(card); }); // キーボード
      return button;
    }));
    drawBoard();
    drawSlots();
    say(stage.say);
    window.scrollTo(0, 0);
  }

  function showHint(on) {
    $('hintButton').hidden = !on;
    $('actions').classList.toggle('with-hint', on);
  }

  const say = (text) => { $('message').textContent = text; };

  function cardButton(card) {
    const { label, icon } = Art.CARDS.get(card);
    const button = element('button', `card ${card}`, `${icon}<b>${label}</b>`);
    button.dataset.card = card;
    return button;
  }

  function drawBoard() {
    const board = $('board');
    board.style.setProperty('--cols', stage.cols);
    board.style.setProperty('--rows', stage.rows);
    board.setAttribute('aria-label', 'ロボットと おうちの ちず');
    board.replaceChildren(...stage.tiles.flatMap((row, y) => row.map((tile, x) => {
      const cell = element('div', 'cell', TILES.get(tile) ?? '');
      cell.classList.toggle('water', tile === '~');
      cell.classList.toggle('home', tile === 'G');
      cell.dataset.at = `${x},${y}`;
      return cell;
    })));
    robot = element('div', 'robot', `<div class="body"><i class="beam"></i>${Art.robot(look())}</div>`);
    board.append(robot);
    angle = stage.start.dir * 90;
    place(stage.start);
    moved = false;
  }

  const cellAt = ({ x, y }) => $('board').querySelector(`[data-at="${x},${y}"]`);

  function place({ x, y, dir }) {
    const turn = ((dir * 90 - angle) % 360 + 540) % 360 - 180;
    angle += turn;
    robot.style.translate = `${x * 100}% ${y * 100}%`;
    robot.dataset.at = `${x},${y}`;
    robot.dataset.dir = dir;
    robot.querySelector('.body').style.rotate = `${angle}deg`;
  }

  /** ロボットと りんごを はじめの場所へ。足あとは、なおす手がかりに のこす */
  function rewind() {
    if (!moved) return;
    moved = false;
    robot.className = 'robot';
    $('board').querySelectorAll('.taken').forEach((cell) => cell.classList.remove('taken'));
    place(stage.start);
  }

  function drawSlots(stuck = -1) {
    const flag = element('button', 'flag', '🚩');
    flag.setAttribute('aria-label', 'はじめ');
    flag.classList.toggle('picked', cursor === 0);
    flag.addEventListener('click', () => pick(0));
    const placed = cards.map((card, i) => {
      const button = cardButton(card);
      button.classList.toggle('picked', cursor === i + 1);
      button.classList.toggle('stuck', stuck === i);
      button.addEventListener('click', () => pick(i + 1));
      return button;
    });
    const empty = Array.from({ length: stage.slots - cards.length }, () => element('span', 'empty'));
    $('slots').replaceChildren(flag, ...placed, ...empty);
    $('eraseButton').disabled = cursor === 0;
    $('goButton').disabled = cards.length === 0;
    clearHint();
  }

  const clearHint = () => document.querySelectorAll('.glow').forEach((e) => e.classList.remove('glow'));

  function pick(at) {
    if (running) return;
    cursor = at;
    rewind();
    sound(500, 560, 0.06);
    drawSlots();
  }

  function add(card) {
    if (running) return;
    rewind();
    if (cards.length >= stage.slots) {
      say('ふだは ここまで。\nいらない ふだを「けす」で けそう');
      sound(330, 300, 0.1);
      return;
    }
    cards.splice(cursor, 0, card);
    cursor++;
    sound(...CARD_SOUNDS.get(card), 0.1);
    drawSlots();
  }

  function erase() {
    if (running || cursor === 0) return;
    rewind();
    cards.splice(cursor - 1, 1);
    cursor--;
    sound(420, 320, 0.1);
    drawSlots();
  }

  function go() {
    if (running) { // とちゅうで とめる
      stop();
      moved = true;
      rewind();
      drawSlots();
      say(stage.say);
      return;
    }
    if (!cards.length) return;
    rewind();
    clearHint();
    $('board').querySelectorAll('.step').forEach((cell) => cell.classList.remove('step'));
    setRunning(true);
    moved = true;
    say('いってきまーす！');
    const { steps, result } = Logic.run(stage, cards);
    steps.forEach((item, i) => later(() => show(item), 250 + i * STEP_MS));
    later(() => finish(result, steps.at(-1)), 250 + steps.length * STEP_MS);
  }

  function show({ index, round, card, state, blocked }) {
    [...$('slots').querySelectorAll('.card')].forEach((e, i) => {
      e.classList.remove('picked');
      e.classList.toggle('now', i === index);
    });
    if (stage.times > 1) say(`${round + 1}かいめ！`);
    if (blocked) {
      robot.classList.add('bump');
      sound(260, 200, 0.18);
      return;
    }
    robot.classList.remove('hop');
    if (card === 'go' || card === 'jump') {
      if (card === 'jump') {
        void robot.offsetWidth; // つづけて とんでも、もういちど動かす
        robot.classList.add('hop');
      }
      const cell = cellAt(state);
      cell.classList.add('step');
      later(() => {
        if (cell.textContent !== '🍎' || cell.classList.contains('taken')) return;
        cell.classList.add('taken');
        tune(784, 1047);
      }, STEP_MS * 0.6);
    }
    place(state);
    if (card === 'jump') sound(400, 900, 0.2);
    else sound(card === 'go' ? 440 : 600, card === 'go' ? 520 : 640, 0.08);
  }

  function finish(result, last) {
    stop();
    if (result === 'home') {
      win();
      return;
    }
    fails++;
    showHint(fails >= HINT_AFTER);
    const blocked = Boolean(last.blocked);
    cursor = blocked ? last.index + 1 : cards.length;
    drawSlots(blocked ? last.index : -1);
    if (!blocked) tune(440, 494);
    say(stage.times > 1 && !blocked ? 'いいところまで きたよ！\nくりかえす ふだを かえてみよう' : SORRY.get(result));
  }

  function win() {
    setRunning(true); // お祝いのあいだは さわれない
    $('goButton').disabled = true;
    const before = points();
    const used = cards.length;
    if (current.id === 'random') save.random++;
    else save.cleared.set(current.id, Math.min(used, save.cleared.get(current.id) ?? Infinity));
    store();
    const friend = Art.LOOKS.find((item) => item.need > before && item.need <= points());
    robot.classList.add('happy');
    say('おかえり！');
    tune(523, 659, 784, 1047);
    const crown = used <= stage.best;
    const lines = [crown ? `${used}まい！ いちばん すくないよ！` : `${used}まいで できたよ！\n${stage.best}まいでも いけるかな？`];
    if (friend) lines.push(`あたらしい なかま「${friend.name}」が きたよ！`);
    later(() => {
      let again = false;
      window.Kids.celebrate({
        emoji: crown ? '👑' : '⭐',
        title: 'おうちに ついた！',
        text: lines.join('\n'),
        button: 'つぎへ ▶',
        onNext: () => {
          setRunning(false);
          if (again) retry();
          else advance();
        },
      });
      const dialog = document.querySelector('.celebrate');
      if (friend) dialog.querySelector('.celebrate-emoji').innerHTML = `<span class="friend">${Art.robot(friend)}</span>`;
      if (!crown) {
        const button = element('button', 'choice again', '👑 もういちど');
        button.addEventListener('click', () => {
          again = true;
          dialog.close();
        });
        dialog.append(button);
      }
    }, 900);
  }

  /** 札を のこしたまま、もっと みじかい答えを さがせるようにする */
  function retry() {
    rewind();
    cursor = cards.length;
    drawSlots();
    say(`${stage.best}まいで いける みちは あるかな？`);
  }

  function advance() {
    if (current.id === 'random') {
      openRandom();
      return;
    }
    const next = STAGES.at(STAGES.indexOf(current) + 1);
    if (next && current !== STAGES.at(-1)) open(next);
    else showMenu();
  }

  function hint() {
    if (running) return;
    const next = Logic.hint(stage, cards);
    if (!next) return;
    rewind();
    if (next.extra) {
      cursor = next.at + 1;
      drawSlots();
      say('この ふだは なくても いいみたい。\n「けす」で けそう');
      $('eraseButton').classList.add('glow');
      sound(700, 900, 0.15);
      return;
    }
    if (!next.card) { // もう できている
      cursor = cards.length;
      drawSlots();
      say('その ならびで いけるよ！\n「うごけ！」を おしてみよう');
      $('goButton').classList.add('glow');
      return;
    }
    const full = cards.length >= stage.slots;
    cursor = full ? cards.length : next.at;
    drawSlots();
    if (full) {
      say('ふだが いっぱい。\nまず さいごの ふだを けそう');
      $('eraseButton').classList.add('glow');
    } else {
      const where = next.at === 0 ? 'はじめに' : `${next.at}まいめの つぎに`;
      say(`${where}「${Art.CARDS.get(next.card).label}」を\nいれてみよう`);
      $('palette').querySelector(`[data-card="${next.card}"]`).classList.add('glow');
    }
    sound(700, 900, 0.15);
  }

  $('continueButton').addEventListener('click', () => {
    const next = nextStage();
    if (next) open(next);
    else openRandom();
  });
  $('randomButton').addEventListener('click', openRandom);
  $('backButton').addEventListener('click', showMenu);
  $('eraseButton').addEventListener('click', erase);
  $('goButton').addEventListener('click', go);
  $('hintButton').addEventListener('click', hint);

  showMenu();
});
