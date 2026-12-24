/* もぐらたたき: 画面。ルールは logic.js */
document.addEventListener('DOMContentLoaded', () => {
  const Logic = window.MoleLogic;
  const { startLoop, saveBest, readBest } = window.Arena;
  const { sound, tune } = window.Kids.setup();

  const MOLE = `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMax meet"><g stroke="#5b4636" stroke-width="3">
    <path class="fur" d="M14 100 V52 Q14 10 50 10 Q86 10 86 52 V100 Z"/><ellipse cx="50" cy="50" rx="17" ry="12" fill="#f7dcc4"/>
    <ellipse cx="50" cy="44" rx="8" ry="6" fill="#ff8fa3"/></g><circle cx="33" cy="34" r="5" fill="#332b2b"/><circle cx="67" cy="34" r="5" fill="#332b2b"/>
    <circle cx="35" cy="32" r="2" fill="#fff"/><circle cx="69" cy="32" r="2" fill="#fff"/><path d="M42 54 Q50 62 58 54" fill="none" stroke="#5b4636" stroke-width="3" stroke-linecap="round"/></svg>`;
  const HOW_TO = new Map([
    ['moles', 'もぐらが でたら タッチ！ きんいろは 3てん！'],
    ['letters', 'よばれた もじの もぐらを タッチ！'],
    ['sums', 'こたえの もぐらを タッチ！'],
  ]);

  const $ = (id) => document.getElementById(id);
  const choices = [...document.querySelectorAll('.choice')];
  let mode = 'moles';
  let level = 'easy';
  let game = null; // あそんでいる間だけ入る

  const bestKey = () => `moleBest-${mode}-${level}`;

  const holes = Array.from({ length: Logic.HOLES }, (_, i) => {
    const hole = document.createElement('button');
    hole.className = 'hole';
    hole.setAttribute('aria-label', `${i + 1}ばんめの あな`);
    const mole = document.createElement('span');
    mole.className = 'mole';
    mole.innerHTML = MOLE;
    const sign = document.createElement('span');
    sign.className = 'sign';
    mole.append(sign);
    hole.append(mole);
    // 指が ふれた しゅんかんに たたく。キーボードでは click だけが来る
    hole.addEventListener('pointerdown', () => tap(i));
    hole.addEventListener('click', (e) => { if (e.detail === 0) tap(i); });
    return { hole, mole, sign };
  });
  $('game-board').append(...holes.map((h) => h.hole));

  function showMenu() {
    choices.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.mode === mode || c.dataset.level === level)));
    $('message').textContent = HOW_TO.get(mode);
    $('best').textContent = readBest(bestKey());
  }

  function showQuestion() {
    $('message').textContent = game.question ? game.question.text : 'でてこい もぐら！';
  }

  function start() {
    sound(523, 784, 0.2);
    game = Logic.createGame(mode, level);
    document.body.classList.add('playing');
    $('score').textContent = '0';
    showQuestion();
  }

  function tap(index) {
    if (!game) return;
    const { hole } = holes.at(index);
    const { kind, points, label } = Logic.whack(game, index);
    if (kind === 'empty') return;
    if (kind === 'other') {
      sound(330, 300, 0.1);
      $('message').textContent = `それは「${label}」だよ。${game.question.text}`;
      hole.classList.remove('other');
      void hole.offsetWidth; // アニメーションを はじめから やりなおす
      hole.classList.add('other');
      return;
    }
    tune(660, points > 1 ? 1320 : 880);
    const text = document.createElement('span');
    text.className = 'points';
    text.textContent = `+${points}`;
    hole.append(text);
    setTimeout(() => text.remove(), 700);
    $('score').textContent = game.score;
    showQuestion();
  }

  function finish() {
    const { score } = game;
    game = null;
    const isRecord = saveBest(bestKey(), score);
    tune(523, 659, 784);
    window.Kids.celebrate({
      emoji: '🔨',
      title: 'おしまい！ がんばったね！',
      text: `${score}てん とったよ！${isRecord ? '\nしんきろく！ 🎊' : ''}`,
      button: 'もういちど ▶',
      onNext: () => {
        document.body.classList.remove('playing');
        showMenu();
      },
    });
  }

  function step(dt) {
    if (!game) return;
    Logic.advance(game, dt);
    if (Logic.isOver(game)) finish();
  }

  function draw() {
    const moles = game ? game.moles : Array(Logic.HOLES).fill(null);
    holes.forEach(({ mole, sign }, i) => {
      const now = moles.at(i);
      mole.classList.toggle('up', Boolean(now));
      if (!now) return; // 下がる間は、ふだを そのまま見せる
      mole.classList.toggle('gold', now.gold);
      if (sign.textContent !== now.label) sign.textContent = now.label;
    });
    if (game) $('time-left').textContent = Math.ceil(game.rest);
  }

  choices.forEach((choice) => choice.addEventListener('click', () => {
    mode = choice.dataset.mode || mode;
    level = choice.dataset.level || level;
    showMenu();
  }));
  $('start-button').addEventListener('click', start);

  showMenu();
  startLoop(step, draw);
});
