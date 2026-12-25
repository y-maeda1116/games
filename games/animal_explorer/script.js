/** いきものたんけんの 画面。ルールは logic.js、いきものは animals.js、絵は art.js */
document.addEventListener('DOMContentLoaded', () => {
  const Logic = window.ExplorerLogic;
  const Art = window.ExplorerArt;
  const { PLACES, ANIMALS, PRINT_NAMES, animalOf, animalsIn } = window.ExplorerAnimals;
  const { sound, tune } = window.Kids.setup();
  const $ = (id) => document.getElementById(id);

  const SAVE_KEY = 'animalExplorer';
  const TAP_MOVE = 14; // これより動いたら なぞったとみなし、タッチにしない
  const SLOW = 1100; // こえの くりかえし。近いほど はやくなる
  const FAST = 750;
  const WAY_ICONS = new Map([['listen', '👂'], ['camo', '👀'], ['light', '🔦']]);
  const NOTHING = new Map(Object.entries({
    twig: 'これは ほんものの えだだよ。', blade: 'これは くさだよ。', leaf: 'これは はっぱだよ。', pad: 'はっぱの うえは からっぽ。',
    stick: 'これは ほんものの えだだよ。', sand: 'これは すなの もようだよ。', stone: 'これは ほんものの いわだよ。',
    cone: 'まつぼっくりを みつけたよ。', mushroom: 'きのこを みつけたよ。', leaves: 'おちばが あったよ。',
  }));

  let state = Logic.createState();
  try { state = Logic.restore(window.Players.getItem(SAVE_KEY)); } catch { /* 読めなければ はじめから */ }
  function store() {
    try { window.Players.setItem(SAVE_KEY, Logic.serialize(state)); } catch { /* 保存できなくても遊べる */ }
  }

  const element = (tag, className, html = '') => {
    const e = document.createElement(tag);
    e.className = className;
    e.innerHTML = html;
    return e;
  };
  let timers = [];
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  function stopTimers() {
    timers.forEach(clearTimeout);
    timers = [];
    hush();
  }
  function show(screen, title) {
    document.body.dataset.screen = screen;
    $('title').textContent = title;
    window.scrollTo(0, 0);
  }

  /** 1ぴき・2ひき・3びき */
  const heads = (n) => `${n}${{ 1: 'ぴき', 3: 'びき' }[n] ?? 'ひき'}`;

  // ---- 場所を えらぶ ----
  function showMenu() {
    stopTimers();
    show('menu', 'いきものたんけん');
    $('places').replaceChildren(...PLACES.map((place) => {
      const animals = animalsIn(place.id);
      const found = animals.filter((a) => Logic.findsOf(state, a.id));
      const button = element('button', 'place', `<span class="view">${Art.background(Art.SCENE_OF.get(place.id))}</span>
        <span class="place-name">${place.icon} ${place.name}</span>
        <span class="who">${animals.map((a) => `<span class="${found.includes(a) ? '' : 'shadow'}">${Art.animal(a.id)}</span>`).join('')}</span>`);
      button.dataset.place = place.id;
      button.setAttribute('aria-label', `${place.name} ${heads(animals.length)}の うち ${heads(found.length)} みつけた`);
      button.addEventListener('click', () => startOuting(place));
      return button;
    }));
    const rank = Logic.rankOf(state);
    const next = Logic.nextRank(state);
    $('rankName').textContent = `${rank.icon} ${rank.name}`;
    $('rankNext').textContent = next ? `⭐ ${Logic.stars(state)} ・ あと ${next.need - Logic.stars(state)}で ${next.icon}` : 'ぜんぶ わかったよ！ すごい！';
    $('bookCount').textContent = `${Logic.foundCount(state)} / ${ANIMALS.length}`;
  }

  // ---- さがす ----
  let outing = null; // { place, plan, step, fresh, rank }
  let round = null;
  let animal = null;
  let busy = false; // 見つけたあとの うごきの あいだ
  let misses = 0;

  function startOuting(place) {
    outing = { place, plan: Logic.planOuting(state, place.id), step: 0, fresh: [], rank: Logic.rankOf(state) };
    sound(500, 800, 0.12);
    startRound();
  }

  function startRound() {
    stopTimers();
    const id = outing.plan.at(outing.step);
    animal = animalOf(id);
    round = Logic.createRound(state, id);
    busy = false;
    misses = 0;
    show('play', `${outing.place.icon} ${outing.place.name}`);
    $('message').textContent = animal.clue;
    $('clueIcon').innerHTML = round.way === 'track' ? Art.print(animal.print) : WAY_ICONS.get(round.way);
    $('progress').textContent = outing.plan.map((_, i) => (i < outing.step ? '⭐' : '⚪')).join('');
    $('scene').dataset.way = round.way;
    $('scene').dataset.level = round.level;
    $('background').innerHTML = Art.backgroundFor(animal);
    $('prints').replaceChildren(...round.spots.flatMap((spot) => (spot.prints ?? []).map((mark) => {
      const e = element('span', `print ${spot.print}`, Art.print(spot.print));
      e.style.rotate = `${mark.angle}deg`;
      spot.marks = [...(spot.marks ?? []), e];
      mark.element = e;
      return at(e, mark);
    })));
    $('spots').replaceChildren(...round.spots.map((spot) => {
      const button = element('button', 'spot', picture(spot));
      button.setAttribute('aria-label', 'ここを しらべる');
      if (spot.turn !== undefined) button.firstChild.style.transform = `scaleX(${spot.flip ? -1 : 1}) rotate(${spot.turn}deg)`;
      spot.element = button;
      button.addEventListener('click', (e) => tap(spot, e.detail === 0));
      button.addEventListener('focus', () => { if (button.matches(':focus-visible')) sense(spot); });
      return at(button, spot);
    }));
    $('voice').hidden = true;
    $('voice').textContent = animal.call ?? '';
    if (round.way === 'light') {
      $('dark').style.setProperty('--radius', `${(round.radius / Logic.WIDTH) * 100}cqw`);
      shine({ x: Logic.WIDTH / 2, y: 405 });
    }
  }

  function at(e, { x, y }) {
    e.style.left = `${(x / Logic.WIDTH) * 100}%`;
    e.style.top = `${(y / Logic.HEIGHT) * 100}%`;
    return e;
  }

  function picture(spot) {
    if (spot.animal) return Art.perched(spot.animal);
    if (round.way === 'camo' && spot.target) return Art.hidden(animal.id, animal.decoy, round.level);
    return Art.prop(spot.kind);
  }

  // ---- 指で なぞる ----
  let light = { x: 0, y: 0 };
  let press = null;
  const pointOf = (e) => {
    const box = $('scene').getBoundingClientRect();
    return { x: ((e.clientX - box.left) / box.width) * Logic.WIDTH, y: ((e.clientY - box.top) / box.height) * Logic.HEIGHT };
  };
  const near = (a, b, distance) => Math.hypot(a.x - b.x, a.y - b.y) < distance;
  const lit = (spot) => near(spot, light, round.radius);

  function shine(point) {
    light = point;
    $('dark').style.setProperty('--x', `${(point.x / Logic.WIDTH) * 100}%`);
    $('dark').style.setProperty('--y', `${(point.y / Logic.HEIGHT) * 100}%`);
  }

  /** ゆびの ばしょで わかること: こえの大きさ、ライト、あしあと */
  function sense(point) {
    if (busy || !round) return;
    if (round.way === 'light') shine(point);
    if (round.way === 'listen') listen(point);
    if (round.way === 'track') follow(point);
  }

  let pressed = 0;
  function follow(point) {
    for (const spot of round.spots) {
      for (const mark of spot.prints) {
        if (!near(mark, point, 24) || mark.element.classList.contains('pressed')) continue;
        mark.element.classList.add('pressed');
        pressed = (pressed + 1) % 8;
        sound(320 + pressed * 40, 360 + pressed * 40, 0.06);
      }
    }
  }

  let singing = null;
  let ear = null;
  function listen(point) {
    ear = point;
    const size = Logic.loudness(round, point);
    const voice = $('voice');
    voice.hidden = false;
    voice.dataset.loud = size.toFixed(2);
    voice.style.fontSize = `${3 + size * size * 8}cqw`;
    voice.style.opacity = 0.45 + size * 0.55;
    // はしでも 文字が きれないように、よこの いちを すこし 中へ よせる
    at(voice, { x: Math.min(Math.max(point.x, 40 + size * 75), Logic.WIDTH - 40 - size * 75), y: Math.max(point.y - 62, 26) });
    if (singing === null) sing();
  }
  function sing() {
    const size = Logic.loudness(round, ear);
    animal.notes.forEach(([from, to, seconds, wait]) => later(() => sound(from, to, seconds), wait));
    singing = setTimeout(() => {
      singing = null;
      if (press) sing();
    }, SLOW - (SLOW - FAST) * size);
  }
  function hush() {
    clearTimeout(singing);
    singing = null;
  }

  $('scene').addEventListener('pointerdown', (e) => {
    const point = pointOf(e);
    // くらくて 見えない所の タッチは、まず てらすだけ
    press = { x: e.clientX, y: e.clientY, moved: false, seen: round?.way === 'light' ? round.spots.filter(lit) : null };
    sense(point);
  });
  $('scene').addEventListener('pointermove', (e) => {
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > TAP_MOVE) press.moved = true;
    if (press || (e.pointerType === 'mouse' && round?.way === 'light')) sense(pointOf(e));
  });
  let lastPress = null;
  const release = () => {
    lastPress = press;
    press = null;
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);

  // ---- しらべる ----
  function tap(spot, byKey) {
    if (busy) return;
    if (!byKey && (lastPress?.moved || (lastPress?.seen && !lastPress.seen.includes(spot)))) return;
    if (byKey) sense(spot);
    if (spot.target) {
      discover(spot);
      return;
    }
    misses++;
    spot.element.classList.remove('shake');
    void spot.element.offsetWidth; // つづけて おしても、もういちど ゆらす
    spot.element.classList.add('shake', 'checked');
    sound(330, 300, 0.1);
    $('message').textContent = `${missText(spot)}${misses >= 2 ? '\n「ヒント」も つかえるよ' : '\nほかも みてみよう'}`;
  }

  function missText(spot) {
    if (round.way === 'track') {
      spot.marks?.forEach((mark) => mark.classList.add('faded'));
      return `これは ${PRINT_NAMES.get(spot.print)}の あしあとだったよ。`;
    }
    if (round.way === 'listen') return Logic.loudness(round, spot) > 0.62 ? 'おしい！ すぐ ちかくに いるよ。' : 'まだ とおいみたい。';
    if (spot.animal) return `${animalOf(spot.animal).name}だね！ さがすのは べつの こだよ。`;
    return NOTHING.get(spot.kind);
  }

  function hint() {
    if (busy) return;
    const spot = round.spots.find((s) => s.target);
    if (round.way === 'light') shine(spot);
    if (round.way === 'listen') listen(spot);
    [spot.element, ...(spot.marks ?? [])].forEach((e) => e.classList.add('glow'));
    $('message').textContent = 'ひかっている ところを\nみてごらん！';
    sound(700, 900, 0.15);
  }

  function discover(spot) {
    busy = true;
    hush();
    $('voice').hidden = true;
    $('scene').classList.add('open');
    const pop = at(element('div', 'pop', Art.animal(animal.id)), { x: Math.min(Math.max(spot.x, 84), Logic.WIDTH - 84), y: Math.min(spot.y, Logic.HEIGHT - 84) });
    $('spots').append(pop);
    spot.element.classList.add('gone');
    $('message').textContent = 'みつけた！';
    tune(523, 784, 1047);
    later(() => {
      $('scene').classList.remove('open');
      showFound();
    }, 1000);
  }

  // ---- 見つけた ----
  function showFound() {
    const first = Logic.find(state, animal.id);
    if (first) outing.fresh.push(animal);
    store();
    const quiz = Logic.ask(state, animal.id);
    show('found', 'みつけた！');
    $('portrait').innerHTML = Art.animal(animal.id);
    $('foundName').textContent = `${first ? '✨ ' : ''}${animal.name}`;
    $('question').textContent = quiz.q;
    $('question').hidden = false;
    $('options').hidden = false;
    $('answer').hidden = true;
    $('options').replaceChildren(...quiz.options.map((option) => {
      const button = element('button', 'option', `<span aria-hidden="true">${option.icon}</span><b>${option.label}</b>`);
      button.addEventListener('click', () => {
        if (!option.right) {
          button.disabled = true;
          sound(330, 300, 0.1);
          $('foundName').textContent = 'おしい！ ほかは どうかな？';
          return;
        }
        const added = Logic.learn(state, quiz);
        store();
        tune(660, 880);
        $('question').hidden = true;
        $('options').hidden = true;
        $('foundName').textContent = `⭕ ${animal.name}`;
        $('fact').textContent = `${quiz.say}${added ? '\n📖 ずかんに かいたよ！' : ''}`;
        $('answer').hidden = false;
      });
      return button;
    }));
  }

  function next() {
    outing.step++;
    if (outing.step < outing.plan.length) startRound();
    else finish();
  }

  function finish() {
    const { fresh, plan, place } = outing;
    const rank = Logic.rankOf(state);
    const left = animalsIn(place.id).filter((a) => !Logic.findsOf(state, a.id)).length;
    const lines = [fresh.length ? `あたらしく ${heads(fresh.length)} みつけたよ！` : 'かくれんぼめいじんだね！'];
    if (rank !== outing.rank) lines.push(`${rank.icon} ${rank.name}に なったよ！`);
    if (left) lines.push(`${place.name}には あと ${heads(left)} いるよ`);
    tune(523, 659, 784, 1047);
    window.Kids.celebrate({
      emoji: '', title: 'たんけん せいこう！', text: lines.join('\n'), button: 'つぎの たんけんへ', onNext: showMenu,
    });
    document.querySelector('.celebrate-emoji').innerHTML = plan.map((id) => Art.animal(id)).join('');
  }

  // ---- ずかん ----
  function openBook() {
    $('pages').replaceChildren(...ANIMALS.map((a) => {
      const found = Logic.findsOf(state, a.id);
      const button = element('button', 'tile', `<span class="${found ? '' : 'shadow'}">${Art.animal(a.id)}</span>`);
      button.setAttribute('aria-label', found ? a.name : 'まだ ひみつ');
      button.classList.toggle('complete', Logic.knownOf(state, a.id).length === a.facts.length);
      button.addEventListener('click', () => {
        sound(500, 560, 0.06);
        openPage(a, button);
      });
      return button;
    }));
    const start = Math.max(0, ANIMALS.findIndex((a) => Logic.findsOf(state, a.id)));
    openPage(ANIMALS.at(start), $('pages').children.item(start));
    $('book').showModal();
  }

  function openPage(a, tile) {
    [...$('pages').children].forEach((e) => e.setAttribute('aria-pressed', String(e === tile)));
    const found = Logic.findsOf(state, a.id);
    const known = Logic.knownOf(state, a.id);
    const place = PLACES.find((p) => p.id === a.place);
    const lines = found
      ? a.facts.map((fact, i) => (known.includes(i) ? `⭐ ${fact.say}` : '❔ また みつけると わかるよ'))
      : [`${place.icon} ${place.name}に かくれているよ`];
    $('page').innerHTML = `<span class="${found ? '' : 'shadow'}">${Art.animal(a.id)}</span>
      <div><h3>${found ? a.name : '？？？'}</h3>${lines.map((line) => `<p>${line}</p>`).join('')}</div>`;
  }

  $('hintButton').addEventListener('click', hint);
  $('nextButton').addEventListener('click', next);
  $('backButton').addEventListener('click', showMenu);
  $('bookButton').addEventListener('click', openBook);
  $('closeBook').addEventListener('click', () => $('book').close());

  showMenu();
});
