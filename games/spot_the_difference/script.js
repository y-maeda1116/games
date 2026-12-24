/* まちがいさがし: 画面。絵をつくるのは logic.js */
document.addEventListener('DOMContentLoaded', () => {
  const Logic = window.SpotLogic;
  const { readBest, saveBest } = window.Arena;
  const { sound, tune } = window.Kids.setup();
  const COUNT_KEY = 'spotPictures';

  const $ = (id) => document.getElementById(id);
  const pictures = [$('pictureA'), $('pictureB')];
  const choices = [...document.querySelectorAll('.choice')];

  let level = 'easy';
  let scene = Math.floor(Math.random() * Logic.SCENES.length);
  let picture = null;
  let found = new Set();

  const cellsAt = (index) => pictures.map((p) => p.children.item(index));

  function say(text) {
    $('message').textContent = text;
  }

  function showFound() {
    const rest = picture.count - found.size;
    $('found').textContent = '⭐'.repeat(found.size) + '⚪'.repeat(rest);
    $('found').setAttribute('aria-label', `あと ${rest}こ`);
  }

  function createCell(cell, side, index) {
    const button = document.createElement('button');
    button.className = 'cell';
    button.setAttribute('aria-label', side.emoji ? cell.name : 'なにも ない');
    const thing = document.createElement('span');
    thing.className = `thing ${side.look}`;
    thing.textContent = side.emoji;
    thing.style.setProperty('--x', cell.x);
    thing.style.setProperty('--y', cell.y);
    button.append(thing);
    button.addEventListener('click', () => tap(index));
    return button;
  }

  function start() {
    picture = Logic.createPicture(scene, level);
    found = new Set();
    pictures.forEach((element, i) => {
      element.style.setProperty('--sky', picture.sky);
      element.style.setProperty('--land', picture.land);
      element.replaceChildren(...picture.cells.map((cell, index) => createCell(cell, i === 0 ? cell.left : cell.right, index)));
    });
    choices.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.level === level)));
    say(`${picture.name}。ちがう ところを ${picture.count}こ みつけて タッチしてね！`);
    showFound();
  }

  function tap(index) {
    if (found.has(index)) return;
    const { difference } = picture.cells.at(index);
    if (!difference) {
      cellsAt(index).forEach((cell) => {
        cell.classList.remove('same');
        void cell.offsetWidth; // アニメーションを はじめから やりなおす
        cell.classList.add('same');
      });
      sound(330, 300, 0.1);
      say('ここは おなじだね。ほかも みてみよう！');
      return;
    }
    found.add(index);
    cellsAt(index).forEach((cell) => {
      cell.classList.remove('hint');
      cell.classList.add('found');
    });
    say(`みつけた！ ${difference}`);
    showFound();
    if (found.size < picture.count) tune(660, 880);
    else finish();
  }

  function finish() {
    tune(523, 659, 784, 1047);
    const total = readBest(COUNT_KEY) + 1;
    saveBest(COUNT_KEY, total);
    // さいごの まるを見てから お祝いする。待つあいだに むずかしさを変えたら、お祝いしない
    const finished = picture;
    setTimeout(() => {
      if (picture !== finished) return;
      window.Kids.celebrate({
        emoji: '🔍',
        title: 'ぜんぶ みつけた！',
        text: `いままでに ${total}まい できたよ！`,
        button: 'つぎの え ▶',
        onNext: () => {
          scene += 1;
          start();
        },
      });
    }, 1200);
  }

  $('hintButton').addEventListener('click', () => {
    const index = picture.cells.findIndex((cell, i) => cell.difference && !found.has(i));
    if (index < 0) return;
    say('ひかった ところを よく みてね！');
    cellsAt(index).forEach((cell) => {
      cell.classList.remove('hint');
      void cell.offsetWidth;
      cell.classList.add('hint');
    });
  });

  choices.forEach((choice) => choice.addEventListener('click', () => {
    level = choice.dataset.level;
    start();
  }));

  start();
});
