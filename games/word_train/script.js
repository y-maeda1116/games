/* ことばつなぎ: 画面。ことばと絵は words.js、しりとりの きまりは logic.js */
document.addEventListener('DOMContentLoaded', () => {
  const Logic = window.TrainLogic;
  const { WORDS } = window.TrainWords;
  const { makeText, speakUnlessMuted } = window.Kids;
  const { sound, tune } = window.Kids.setup();
  const SAVE_KEY = 'wordTrainSave';

  const PLACES = [
    { name: 'はらっぱ', sky: '#cdeeff', land: '#a9dc8f', things: ['🌳', '🌼', '🏡', '🐄', '🌳', '🌷', '⛰️', '🌳'] },
    { name: 'うみ', sky: '#aee3ff', land: '#ffe6a8', things: ['🌴', '🐚', '⛵', '🦀', '🌴', '🏖️', '🐚', '🌴'] },
    { name: 'まち', sky: '#ffe3cf', land: '#c9c4d6', things: ['🏢', '🏫', '🚦', '🏪', '🏢', '🌳', '🏬', '🏢'] },
    { name: 'ゆき', sky: '#cdd8f5', land: '#ffffff', things: ['🎄', '⛄', '🏔️', '🎄', '❄️', '🏠', '🎄', '⛄'] },
    { name: 'よぞら', sky: '#4a4d91', land: '#7a7cc0', things: ['🌙', '⭐', '🏰', '🌟', '🌲', '⭐', '🎡', '🌲'] },
  ];
  const CAR_COLORS = ['#ef6f6c', '#f7a440', '#e8c02f', '#58b368', '#4a9fd8', '#8f73d6', '#e87fb0'];

  const $ = (id) => document.getElementById(id);
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const save = () => window.Players.save(SAVE_KEY, Logic.serialize(state));

  const state = Logic.restore(window.Players.load(SAVE_KEY));
  let missed = false; // いまの ことばの つぎを、まちがえたか
  let running = false; // えきに ついて 走っている とちゅう

  function picture(name) {
    const element = makeText('span', 'picture');
    element.innerHTML = Logic.wordOf(name).picture;
    element.setAttribute('aria-hidden', 'true');
    return element;
  }

  const place = () => PLACES.at(state.trips % PLACES.length);

  /** 文の中の 「」を、目立つ文字にして出す */
  function tell(text, hint = false) {
    $('ask').replaceChildren(...text.split(/(「.」)/).map((part) => (
      /^「.」$/.test(part) ? makeText('b', '', part.at(1)) : part)));
    $('ask').classList.toggle('hint', hint);
  }

  function ask() {
    const last = state.train.at(-1);
    if (state.level === 'easy') tell(`「${Logic.tailOf(last)}」で はじまる えは どれかな？`);
    else tell(`『${last}』の つぎは どれかな？`);
  }

  function car(name, index) {
    const element = makeText('div', 'car');
    element.style.setProperty('--color', CAR_COLORS.at(index % CAR_COLORS.length));
    const label = makeText('span', 'word', name.slice(0, -1));
    label.append(makeText('b', '', Logic.tailOf(name)));
    element.append(picture(name), label);
    return element;
  }

  function engine() {
    const element = makeText('button', 'engine');
    element.setAttribute('aria-label', 'うんてんしゅを かえる');
    element.append(makeText('span', 'smoke', '💨'), makeText('span', 'driver', Logic.DRIVERS.at(state.driver)));
    element.addEventListener('click', () => {
      if (running) return;
      state.driver = (state.driver + 1) % Logic.driversOf(state).length;
      element.querySelector('.driver').textContent = Logic.DRIVERS.at(state.driver);
      whistle();
      save();
    });
    return element;
  }

  const whistle = () => {
    sound(740, 740, 0.15);
    setTimeout(() => sound(740, 700, 0.4), 200);
  };

  function showTrain() {
    $('train').replaceChildren(engine(), ...state.train.map(car));
    $('rails').scrollLeft = $('rails').scrollWidth;
  }

  function showScene() {
    const { sky, land, things } = place();
    $('scene').style.setProperty('--sky', sky);
    $('scene').style.setProperty('--land', land);
    $('scenery').replaceChildren(makeText('span', 'station', '🚉'), ...things.map((t) => makeText('span', '', t)));
  }

  function showProgress() {
    const left = state.goal - state.train.length;
    $('scenery').style.setProperty('--left', left / state.goal);
    $('left').textContent = left ? `${place().name}えきまで あと ${left}りょう` : `${place().name}えきに とうちゃく！`;
    $('book-count').textContent = `${state.found.length} / ${WORDS.length}`;
  }

  function showCards() {
    $('cards').className = state.level;
    $('cards').replaceChildren(...state.cards.map((name) => {
      const element = makeText('button', 'card');
      element.append(picture(name), makeText('span', 'word', name));
      element.setAttribute('aria-label', name);
      element.addEventListener('click', () => tap(name, element));
      return element;
    }));
  }

  function showAll() {
    document.querySelectorAll('[data-level]').forEach((b) => (
      b.setAttribute('aria-pressed', String(b.dataset.level === state.level))));
    showScene();
    showTrain();
    showProgress();
    showCards();
    ask();
  }

  function tap(name, element) {
    if (running) return;
    const last = state.train.at(-1);
    const result = Logic.choose(state, name);
    speakUnlessMuted(name);
    if (result === 'ok') {
      window.PlayLog?.answer('train.link', !missed);
      missed = false;
      link(name);
      return;
    }
    missed = true;
    // まちがえた絵は 名前を見せて おやすみ。のこりから えらびなおせる
    element.classList.add('rest');
    element.disabled = true;
    sound(330, 290, 0.15);
    if (result === 'end') tell(`『${name}』は 「ん」で おわるから、でんしゃが とまっちゃうよ。ほかの えに しよう！`, true);
    else tell(`『${name}』は 「${Logic.headOf(name)}」だね。「${Logic.tailOf(last)}」で はじまる えを さがそう！`, true);
  }

  function link(name) {
    const added = car(name, state.train.length - 1);
    added.classList.add('added');
    $('train').append(added);
    $('rails').scrollTo({ left: $('rails').scrollWidth, behavior: calm.matches ? 'auto' : 'smooth' });
    tune(523, 784);
    showProgress();
    showCards();
    if (Logic.isArrived(state)) {
      arrive();
      return;
    }
    save();
    ask();
  }

  /** ながくなった列車が、はじめから おわりまで 目の前を 走りぬける。タッチすると とばせる */
  async function parade() {
    if (calm.matches || !$('train').animate) return;
    await new Promise((resolve) => { setTimeout(resolve, 900); });
    whistle();
    $('rails').scrollLeft = 0;
    $('rails').classList.add('running');
    const run = $('train').animate([
      { transform: `translateX(${$('rails').clientWidth}px)` },
      { transform: `translateX(-${$('train').scrollWidth}px)` },
    ], { duration: 2000 + state.train.length * 250, fill: 'forwards' });
    const skip = () => run.finish();
    $('scene').addEventListener('click', skip);
    await run.finished;
    $('scene').removeEventListener('click', skip);
    $('rails').classList.remove('running');
    run.cancel();
    $('train').replaceChildren();
  }

  async function arrive() {
    running = true;
    const station = place().name;
    const length = state.train.length;
    const record = length > state.best;
    tell(`とうちゃく！ ${length}りょうの でんしゃが できたよ！`);
    const parading = parade();
    // 走っている とちゅうで とじても、きろくは のこる
    const next = { ...state };
    const friend = Logic.arrive(next);
    window.Players.save(SAVE_KEY, Logic.serialize(next));
    await parading;
    Object.assign(state, next);
    tune(523, 659, 784, 1047);
    window.Kids.celebrate({
      emoji: friend || '🚉',
      title: record ? 'しんきろく！' : 'とうちゃく！',
      text: `${station}えきに ついたよ！\n${length}りょう つながったね！\n${friend ? 'あたらしい うんてんしゅが きたよ！' : 'また いっしょに はしろうね！'}`,
      button: 'つぎの えきへ ▶',
      onNext: () => {
        running = false;
        showAll();
      },
    });
  }

  document.querySelectorAll('[data-level]').forEach((button) => button.addEventListener('click', () => {
    if (running || state.level === button.dataset.level) return;
    Logic.setLevel(state, button.dataset.level);
    sound(440, 660, 0.12);
    save();
    showAll();
  }));

  const isKnown = ({ name }) => state.found.includes(name);
  $('bookButton').addEventListener('click', () => {
    $('record').textContent = state.best
      ? `いちばん ながい でんしゃ： ${state.best}りょう` : 'つないだ ことばが ここに たまるよ！';
    $('book-words').replaceChildren(...[...WORDS].sort((a, b) => isKnown(b) - isKnown(a)).map((word) => {
      const { name } = word;
      const known = isKnown(word);
      const element = makeText('div', known ? 'entry' : 'entry unknown');
      element.append(known ? picture(name) : makeText('span', 'picture', '？'), makeText('span', 'word', known ? name : ''));
      return element;
    }));
    $('book').showModal();
    $('book').scrollTop = 0;
  });
  $('closeBook').addEventListener('click', () => $('book').close());

  save();
  showAll();
});
