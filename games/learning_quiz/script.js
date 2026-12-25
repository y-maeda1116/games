/* まいにち たまごクイズ: 画面。問題は questions.js、絵は friends.js、進みぐあいは logic.js */
document.addEventListener('DOMContentLoaded', () => {
  const Logic = window.QuizLogic;
  const Friends = window.QuizFriends;
  const SAVE_KEY = 'eggQuizSave';

  // 曜日ごとに たんけんの場所がかわる（日曜から）
  const PLACES = [
    { name: 'おかしの くに', icon: '🍭', scenery: '🍭 🍩 🍬 🧁 🍪 🍭', sky: '#ffe4f1', ground: '#f9c6dd' },
    { name: 'もり', icon: '🌲', scenery: '🌲 🌳 🍄 🌲 🌿 🌳', sky: '#dff5e3', ground: '#a8dba0' },
    { name: 'うみの なか', icon: '🐠', scenery: '🐠 🐚 🐡 🌿 🐙 🐟', sky: '#cdeefc', ground: '#8fd0ea' },
    { name: 'ゆきの やま', icon: '⛄', scenery: '⛄ 🌲 ❄️ 🏔️ 🌲 ❄️', sky: '#e3efff', ground: '#ffffff' },
    { name: 'さばく', icon: '🌵', scenery: '🌵 🐪 🌵 ☀️ 🌴 🌵', sky: '#fff0cf', ground: '#f1cf8c' },
    { name: 'ほしの うみ', icon: '⭐', scenery: '⭐ 🌙 ✨ 🌟 🚀 ⭐', sky: '#4b4f8f', ground: '#7d7fc4' },
    { name: 'ゆうえんち', icon: '🎡', scenery: '🎡 🎈 🎠 🎪 🎈 🎢', sky: '#e8f7ff', ground: '#c6e59c' },
  ];
  const PRAISE = ['やったね！', 'すごい！', 'せいかい！', 'ばっちり！', 'そのとおり！'];
  const CHEER = ['おしい！', 'だいじょうぶ！', 'いい ちょうせん！', 'もう すこし！'];
  const AREA_NAMES = new Map([['kotoba', 'ことば'], ['kazu', 'かず'], ['tokei', 'とけい']]);
  // にわの はじめの場所（左から・上から、0〜1）
  const FRIEND_SPOTS = [[0.5, 0.62], [0.2, 0.75], [0.8, 0.78], [0.34, 0.45], [0.68, 0.42], [0.5, 0.9]];
  const DECORATION_SPOTS = [
    [0.1, 0.5], [0.9, 0.3], [0.08, 0.92], [0.5, 0.25], [0.14, 0.26], [0.72, 0.1], [0.32, 0.18], [0.92, 0.55],
    [0.9, 0.12], [0.3, 0.92], [0.12, 0.08], [0.7, 0.93], [0.05, 0.7], [0.4, 0.08], [0.95, 0.9], [0.55, 0.06],
  ];

  const $ = (id) => document.getElementById(id);
  const pick = (list) => list.at(Math.floor(Math.random() * list.length));
  const make = (tag, className, html = '') => {
    const element = document.createElement(tag);
    element.className = className;
    element.innerHTML = html;
    return element;
  };
  const sound = window.Arena.createSound($('soundButton'));
  const tune = (...notes) => notes.forEach((n, i) => setTimeout(() => sound(n, n, 0.16), i * 110));

  /** 保存できない設定（プライベートモードなど）でも、そのまま遊べるようにする */
  function load() {
    try { return Logic.restore(window.Players.getItem(SAVE_KEY)); } catch { return Logic.createState(); }
  }
  function save() {
    try { window.Players.setItem(SAVE_KEY, JSON.stringify(state)); } catch { /* 保存できなくても続ける */ }
  }

  let state = load();
  let round = null;      // { items, index, missed, stars, levelUps, area }
  let timer = null;      // つぎの問題へ すすむまでの待ち
  let hatching = null;   // { id, taps, born }

  const today = () => Logic.dayOf(new Date());
  const place = (plus = 0) => PLACES.at((new Date().getDay() + plus) % 7);

  function show(name) {
    clearTimeout(timer);
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    document.body.dataset.screen = name;
    window.scrollTo(0, 0);
  }

  /** いま見せる画面を、進みぐあいから決める */
  function route() {
    if (!state.start) show('start');
    else if (state.eggChoice) showChoose();
    else if (Logic.canHatch(state, today())) startHatch(state.egg.id, false);
    else showGarden();
  }

  // ---- にわ ----

  function gardenMessage(text) {
    $('garden-message').textContent = text;
  }

  /** 指で動かせて、タッチすると onTap を呼ぶもの。spot は にわの中の場所（0〜1） */
  function addThing(name, className, html, label, spot, onTap) {
    const thing = make('button', `thing ${className}`, html);
    thing.setAttribute('aria-label', label);
    const move = ([x, y]) => {
      thing.style.left = `${x * 100}%`;
      thing.style.top = `${y * 100}%`;
      thing.style.zIndex = String(Math.round(y * 100) + 1);
    };
    move(Object.entries(state.spots).find(([key]) => key === name)?.[1] || spot);
    let from = null;
    let dragged = null;
    thing.addEventListener('pointerdown', (e) => {
      from = { x: e.clientX, y: e.clientY };
      dragged = null;
      thing.setPointerCapture(e.pointerId);
    });
    thing.addEventListener('pointermove', (e) => {
      if (!from || (!dragged && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 10)) return;
      const box = $('garden').getBoundingClientRect();
      const limit = (n) => Math.min(0.95, Math.max(0.05, n));
      dragged = [limit((e.clientX - box.left) / box.width), limit((e.clientY - box.top) / box.height)];
      thing.classList.add('dragging');
      move(dragged);
    });
    const drop = () => {
      from = null;
      thing.classList.remove('dragging');
      if (!dragged) return;
      state.spots = { ...state.spots, [name]: dragged };
      save();
    };
    thing.addEventListener('pointerup', drop);
    thing.addEventListener('pointercancel', drop);
    thing.addEventListener('click', () => {
      if (dragged) dragged = null;
      else onTap(thing);
    });
    $('garden').append(thing);
    return thing;
  }

  function hop(element) {
    element.classList.remove('hop');
    void element.offsetWidth; // アニメーションを はじめから やりなおす
    element.classList.add('hop');
  }

  function tapFriend(friend, thing) {
    const { ate, grew } = Logic.feed(state, friend.id);
    hop(thing);
    if (!ate) {
      sound(500, 760, 0.12);
      gardenMessage(`${Friends.nameOf(friend.id)}「${Friends.kindOf(friend.id).talk}」`);
      return;
    }
    save();
    thing.append(make('span', 'bite', '🍎'));
    sound(420, 300, 0.09);
    showCounters();
    if (grew) {
      tune(523, 659, 784, 1047);
      thing.querySelector('.friend-svg').outerHTML = Friends.friendSvg(friend.id, Logic.stageOf(friend.food));
      thing.dataset.stage = Logic.stageOf(friend.food);
      gardenMessage(`${Friends.nameOf(friend.id)}が おおきく なったよ！`);
    } else {
      gardenMessage(`${Friends.nameOf(friend.id)}「もぐもぐ… おいしい！」`);
    }
  }

  function showCounters() {
    $('food').textContent = state.food;
    const next = Logic.nextDecoration(state.stars);
    $('next-decoration').innerHTML = next
      ? `⭐ あと <b>${next.left}</b>こで <span class="secret">${next.emoji}</span>`
      : `⭐ <b>${state.stars}</b>`;
  }

  function showGarden() {
    const day = today();
    const daily = Logic.dailyReady(state, day);
    const garden = $('garden');
    garden.replaceChildren();
    Logic.decorations(state.stars).forEach((emoji, i) => {
      addThing(`d${i}`, 'decoration', emoji, 'かざり', DECORATION_SPOTS.at(i), (thing) => {
        hop(thing);
        sound(700, 900, 0.08);
      });
    });
    state.garden.forEach((id, i) => {
      const friend = state.friends.find((f) => f.id === id);
      const stage = Logic.stageOf(friend.food);
      const thing = addThing(`f${id}`, 'friend', Friends.friendSvg(id, stage), Friends.nameOf(id), FRIEND_SPOTS.at(i), (el) => tapFriend(friend, el));
      thing.dataset.stage = stage;
      thing.style.setProperty('--delay', `${-i * 0.7}s`);
    });
    if (state.egg) {
      const sleeping = state.egg.day !== null;
      addThing('egg', 'egg', Friends.eggSvg(state.egg.id) + (sleeping ? '<span class="zzz">💤</span>' : ''), 'たまご', sleeping ? [0.84, 0.6] : [0.5, 0.6], (el) => {
        hop(el);
        sound(300, 420, 0.15);
        gardenMessage(sleeping ? 'たまごは ぐっすり ねて いるよ。あした うまれるよ！' : 'ことこと… たんけんに いったら うまれそう！');
      });
    }

    showCounters();
    $('daily-button').hidden = !daily;
    $('daily-button').textContent = `${place().icon} ${place().name}へ たんけん！`;
    $('area-buttons').hidden = daily;
    if (daily) {
      gardenMessage(state.friends.length === 0
        ? 'たまごを もって たんけんに いこう！ おわったら うまれるよ'
        : `きょうは ${place().name}へ いくよ。たまごを さがそう！`);
    } else {
      const next = `あしたは ${place(1).icon} ${place(1).name}へ いくよ。`;
      gardenMessage(state.egg ? `たまごは あした うまれるよ！ ${next}` : `きょうの たんけんは おしまい！ ${next}`);
    }
    show('garden');
  }

  // ---- もんだい ----

  function startRound(area) {
    round = { items: Logic.createRound(state, area, Math.random), index: 0, missed: false, stars: 0, levelUps: new Set() };
    const { scenery, sky, ground } = place();
    const trail = $('trail');
    trail.style.setProperty('--sky', sky);
    trail.style.setProperty('--ground', ground);
    $('trail-scenery').innerHTML = scenery.split(' ').map((s) => `<span>${s}</span>`).join('');
    const daily = Logic.dailyReady(state, today());
    $('trail-steps').innerHTML = `${'<span class="step"></span>'.repeat(Logic.ROUND)}<span class="goal">${daily ? '🥚' : '🎁'}</span>`;
    // さいごに うまれた子といっしょに あるく。まだ いなければ たまごが ころがる
    const buddy = state.friends.find((f) => f.id === state.garden.at(-1));
    $('walker').innerHTML = buddy ? Friends.friendSvg(buddy.id, Logic.stageOf(buddy.food)) : Friends.eggSvg(state.egg.id);
    show('quiz');
    showQuestion();
  }

  function moveWalker() {
    $('walker').style.setProperty('--at', round.index);
    [...$('trail-steps').querySelectorAll('.step')].forEach((step, i) => step.classList.toggle('done', i < round.index));
    hop($('walker'));
  }

  function feedback(text, className = '') {
    $('feedback').textContent = text;
    $('feedback').className = className;
  }

  function showQuestion() {
    const { question } = round.items.at(round.index);
    round.missed = false;
    moveWalker();
    $('question-text').textContent = question.text;
    $('question-show').innerHTML = Friends.showHtml(question.show);
    $('question-show').className = '';
    feedback('');
    const options = $('options');
    options.className = question.tiles ? 'tiles' : `choices n${question.options.length}${typeof question.options[0] === 'string' ? '' : ' clocks'}`;
    if (question.tiles) {
      let filled = 0;
      const letters = [...question.word];
      $('question-show').append(make('span', 'letters', letters.map(() => '<span class="letter hole"></span>').join('')));
      options.replaceChildren(...question.tiles.map((letter) => {
        const button = make('button', 'option', letter);
        button.addEventListener('click', () => {
          if (letter !== letters.at(filled)) {
            miss(button, false);
            return;
          }
          button.disabled = true;
          button.classList.add('used');
          const hole = $('question-show').querySelector('.hole');
          hole.textContent = letter;
          hole.classList.replace('hole', 'filled');
          filled += 1;
          if (filled === letters.length) solved();
          else sound(440 + filled * 90, 520 + filled * 90, 0.08);
        });
        return button;
      }));
      return;
    }
    options.replaceChildren(...question.options.map((option, i) => {
      const button = make('button', 'option', Friends.optionHtml(option));
      if (typeof option !== 'string') button.setAttribute('aria-label', `とけい ${i + 1}`);
      button.addEventListener('click', () => {
        if (i !== question.answer) {
          miss(button, true);
          return;
        }
        button.classList.add('correct');
        const hole = $('question-show').querySelector('.hole');
        if (hole) {
          hole.textContent = option;
          hole.classList.replace('hole', 'filled');
        }
        solved();
      });
      return button;
    }));
  }

  /** まちがえたとき。えらんだものを けして、ヒントを出し、もう一度えらんでもらう */
  function miss(button, remove) {
    const { question } = round.items.at(round.index);
    round.missed = true;
    sound(330, 280, 0.14);
    if (remove) {
      button.disabled = true;
      button.classList.add('wrong');
    } else {
      button.classList.remove('shake');
      void button.offsetWidth;
      button.classList.add('shake');
    }
    feedback(`${pick(CHEER)} ${question.hint}`, 'cheer');
    if (question.hintShow && !$('question-show').querySelector('.hint-show')) {
      $('question-show').append(make('span', 'hint-show', Friends.showHtml(question.hintShow)));
    }
  }

  function solved() {
    const { source, question } = round.items.at(round.index);
    [...$('options').children].forEach((button) => { button.disabled = true; });
    const { levelUp } = Logic.solve(state, source, !round.missed);
    if (!source.review) window.PlayLog?.answer(`quiz.${question.kind}`, !round.missed); // 出しなおした問題は 数えない
    if (levelUp) round.levelUps.add(source.area);
    if (!round.missed) round.stars += 1;
    save();
    tune(...(round.missed ? [523, 659] : [659, 784, 1047]));
    feedback(`${round.missed ? 'できたね！' : `${pick(PRAISE)} ⭐`} ${question.done}`, 'good');
    round.index += 1;
    moveWalker();
    // こたえを見なおせるように、まちがえた後は 少し長く見せる
    timer = setTimeout(round.index < round.items.length ? showQuestion : finish, round.missed ? 2300 : 1400);
  }

  function finish() {
    const before = Logic.decorations(state.stars - round.stars).length;
    const result = Logic.finishRound(state, today(), Math.random);
    save();
    const lines = [`<p class="reward"><span>🍎 × ${Logic.ROUND}</span><span>⭐ × ${round.stars}</span></p>`];
    Logic.decorations(state.stars).slice(before).forEach((emoji) => {
      lines.push(`<p class="gift"><span>${emoji}</span> にわの かざりが ふえたよ！</p>`);
    });
    round.levelUps.forEach((area) => lines.push(`<p>💪 「${AREA_NAMES.get(area)}」の レベルが あがったよ！</p>`));
    if (result.foundEgg) lines.push('<p>🥚 たまごの す を みつけたよ！</p>');
    if (result.allFound) lines.push('<p>🏆 ともだちが ぜんいん そろったよ！ すごい！</p>');
    if (result.rest) lines.push('<p>👀 たくさん がんばったね。すこし めを やすめよう</p>');
    if (!result.foundEgg) lines.push('<p>ともだちに りんごを あげよう！</p>');
    $('result-title').textContent = 'たんけん せいこう！ 🎉';
    $('result-body').innerHTML = lines.join('');
    $('result-button').onclick = () => (result.born === null ? route() : startHatch(result.born, true));
    round = null;
    tune(523, 659, 784, 1047, 1319);
    show('result');
    window.PlayLog?.finish();
  }

  // ---- たまご ----

  function showChoose() {
    const first = state.friends.length === 0;
    $('choose-title').textContent = first ? 'さいしょの たまごを えらんでね' : 'どの たまごに する？';
    $('choose-text').textContent = first ? 'どんな ともだちが うまれるかな？' : 'えらんだ たまごは、あした うまれるよ！';
    $('egg-choices').replaceChildren(...state.eggChoice.map((id, i) => {
      const button = make('button', 'egg-choice', Friends.eggSvg(id));
      button.setAttribute('aria-label', `たまご ${i + 1}`);
      button.addEventListener('click', () => {
        Logic.chooseEgg(state, id, today());
        save();
        tune(523, 784);
        route();
      });
      return button;
    }));
    show('choose');
  }

  /** born が true なら、進みぐあいの上では もう うまれている（さいしょの1こ） */
  function startHatch(id, born) {
    hatching = { id, taps: 0, born };
    $('hatch-title').textContent = 'たまごが うごいて いるよ！';
    $('hatch-text').textContent = '3かい タッチしてね';
    $('hatch-egg').innerHTML = Friends.eggSvg(id);
    $('hatch-egg').disabled = false;
    $('hatch-egg').className = 'wobble';
    $('hatch-button').hidden = true;
    show('hatch');
  }

  $('hatch-egg').addEventListener('click', () => {
    hatching.taps += 1;
    if (hatching.taps < 3) {
      $('hatch-egg').innerHTML = Friends.eggSvg(hatching.id, hatching.taps);
      $('hatch-text').textContent = `あと ${3 - hatching.taps}かい！`;
      sound(260 + hatching.taps * 80, 200, 0.12);
      return;
    }
    if (!hatching.born) Logic.hatch(state);
    save();
    $('hatch-egg').disabled = true;
    $('hatch-egg').className = 'born';
    $('hatch-egg').innerHTML = Friends.friendSvg(hatching.id, 1);
    $('hatch-title').textContent = `${Friends.nameOf(hatching.id)}が うまれたよ！`;
    $('hatch-text').textContent = `「${Friends.kindOf(hatching.id).talk}」`;
    $('hatch-button').hidden = false;
    tune(523, 659, 784, 1047, 1319);
  });
  $('hatch-button').addEventListener('click', route);

  // ---- ずかん ----

  function showBook() {
    const owned = new Map(state.friends.map((f) => [f.id, f]));
    const found = state.friends.filter((f) => !Friends.isShiny(f.id)).length;
    // きらきらの子は、30しゅるい そろってから見せる
    const total = found < Logic.KIND_COUNT ? Logic.KIND_COUNT : Logic.KIND_COUNT * 2;
    $('book-title').textContent = `ともだち ずかん ${owned.size} / ${total}`;
    $('book-detail').textContent = 'ともだちを タッチしてね';
    $('book-grid').replaceChildren(...Array.from({ length: total }, (_, id) => {
      const friend = owned.get(id);
      const button = make('button', `book-item${friend ? '' : ' unknown'}`, `${Friends.friendSvg(id, friend ? Logic.stageOf(friend.food) : 1)}<span>${friend ? Friends.nameOf(id) : '？？？'}</span>`);
      button.disabled = !friend;
      if (friend) button.addEventListener('click', () => showFriend(friend));
      return button;
    }));
    show('book');
  }

  function showFriend(friend) {
    const inGarden = state.garden.includes(friend.id);
    const stage = ['あかちゃん', 'こども', 'おとな'].at(Logic.stageOf(friend.food) - 1);
    const detail = $('book-detail');
    detail.innerHTML = `${Friends.friendSvg(friend.id, Logic.stageOf(friend.food))}<div><b>${Friends.nameOf(friend.id)}</b>（${stage}）<br>「${Friends.kindOf(friend.id).talk}」</div>`;
    const button = make('button', 'sub-button', inGarden ? 'にわに いるよ' : 'にわに よぶ');
    button.disabled = inGarden;
    button.addEventListener('click', () => {
      Logic.addToGarden(state, friend.id);
      save();
      showGarden();
    });
    detail.lastElementChild.append(document.createElement('br'), button);
    sound(500, 760, 0.12);
    detail.scrollIntoView({ block: 'nearest' });
  }

  // ---- ボタン ----

  document.querySelectorAll('.start-button').forEach((button) => button.addEventListener('click', () => {
    Logic.chooseStart(state, button.dataset.start, Math.random);
    save();
    tune(523, 659);
    route();
  }));
  $('daily-button').addEventListener('click', () => startRound(null));
  document.querySelectorAll('.area-button').forEach((button) => button.addEventListener('click', () => startRound(button.dataset.area)));
  $('book-button').addEventListener('click', showBook);
  $('level-button').addEventListener('click', () => show('start'));
  $('quit-button').addEventListener('click', route);
  $('homeButton').addEventListener('click', () => {
    window.location.href = '../../index.html';
  });

  // 読み上げ（ブラウザについている機能だけを使う。日本語の声がない端末ではボタンを出さない）
  const speech = window.speechSynthesis;
  const japanese = () => speech?.getVoices().find((v) => v.lang.replace('_', '-').startsWith('ja'));
  const updateSpeak = () => { $('speak-button').hidden = !japanese(); };
  updateSpeak();
  speech?.addEventListener?.('voiceschanged', updateSpeak);
  $('speak-button').addEventListener('click', () => {
    speech.cancel();
    const words = new SpeechSynthesisUtterance(round.items.at(Math.min(round.index, round.items.length - 1)).question.say);
    words.lang = 'ja-JP';
    words.voice = japanese();
    words.rate = 0.85;
    speech.speak(words);
  });

  // 開いたまま日がかわったら、もどってきたときに たまごが うまれるようにする
  let shownDay = today();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || shownDay === today()) return;
    shownDay = today();
    if (document.body.dataset.screen === 'garden') route();
  });

  route();
});
