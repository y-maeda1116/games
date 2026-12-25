/* おはなしづくり: 画面。ことばは words.js、文の きまりは logic.js、動きは scenes.js、絵は art.js */
document.addEventListener('DOMContentLoaded', () => {
  const Logic = window.StoryLogic;
  const Scenes = window.StoryScenes;
  const Art = window.StoryArt;
  const { NOUNS, VERBS, wordOf } = window.StoryWords;
  const { sound, tune } = window.Kids.setup();
  const SAVE_KEY = 'storySave';
  const CHECK_WAIT = 1500; // 動いたあと、つぎの ことばを 言うまで
  const EXAMPLE_WAIT = 1500; // おてほんを くりかえす 間

  const $ = (id) => document.getElementById(id);
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const load = () => {
    try { return window.Players.getItem(SAVE_KEY); } catch { return null; }
  };
  const save = () => {
    try { window.Players.setItem(SAVE_KEY, Logic.serialize(state)); } catch { /* 保存できなくても続ける */ }
  };

  const state = Logic.restore(load());
  let match = null; // 「おなじ えを つくろう」の とちゅう: { number, question, sentence }
  let slot = { kind: 'noun', index: 0 }; // いま えらんでいる 文の ばしょ
  let timers = [];
  let frame = 0;

  const sentence = () => (match ? match.sentence : state.sentence);
  const tell = (text) => { $('message').textContent = text; };

  function make(tag, className, content = '') {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = content;
    return element;
  }

  /** つくった文を 声で読む（日本語の声がある端末だけ。音を消しているときは読まない） */
  function say(text) {
    const speech = window.speechSynthesis;
    const voice = speech?.getVoices().find((v) => v.lang.startsWith('ja'));
    if (!voice || $('soundButton').getAttribute('aria-pressed') !== 'true') return;
    speech.cancel();
    const words = new SpeechSynthesisUtterance(text);
    words.lang = 'ja-JP';
    words.voice = voice;
    words.rate = 0.85;
    speech.speak(words);
  }

  // ---- ぶたい ----

  const SVG = 'http://www.w3.org/2000/svg';
  function pictureOf({ kind, art, face, arms, color, ribbon }) {
    if (kind === 'noun') return Art.noun(art, { face, arms, color, ribbon });
    return kind === 'word' ? Art.word(art) : Art.prop(art);
  }

  function draw(scene, time) {
    const group = $('actors');
    Scenes.at(scene, time).forEach((pose, i) => {
      const element = group.children.item(i);
      const key = [pose.face, pose.arms, pose.ribbon].join();
      if (element.dataset.look !== key) {
        element.innerHTML = pictureOf(pose);
        element.dataset.look = key;
      }
      const turn = pose.kind === 'noun' ? `rotate(${pose.r} 0 -45)` : `rotate(${pose.r})`;
      element.setAttribute('transform', `translate(${pose.x} ${Scenes.GROUND - pose.up}) scale(${pose.s}) ${turn}`);
      element.setAttribute('opacity', pose.o);
    });
  }

  function stop() {
    cancelAnimationFrame(frame);
    timers.forEach(clearTimeout);
    timers = [];
    document.body.classList.remove('playing');
  }
  /** つぎへ すすむまでの みじかい間は、カードを おせなくする */
  const goOn = (next) => {
    $('controls').inert = true;
    later(() => {
      $('controls').inert = false;
      next();
    }, CHECK_WAIT);
  };
  const later = (run, wait) => timers.push(setTimeout(run, wait));

  function setStage(scene, place, label = '') {
    stop();
    if ($('place').dataset.id !== place) {
      $('place').innerHTML = Art.place(place);
      $('place').dataset.id = place;
    }
    $('label').textContent = label;
    $('actors').replaceChildren(...scene.actors.map((a) => {
      const element = document.createElementNS(SVG, 'g');
      element.dataset.actor = a.id;
      element.dataset.art = a.art;
      return element;
    }));
    draw(scene, 0);
  }

  /** 動かす。うごきを へらす設定の端末では、とちゅうを 1まいずつの絵で見せる */
  function run(scene, { quiet = false, onEnd }) {
    if (!quiet) scene.cues.forEach(([t, from, to, length]) => later(() => sound(from, to, length), t));
    document.body.classList.add('playing');
    let start = null;
    const step = (now) => {
      start ??= now;
      const time = now - start;
      draw(scene, calm.matches ? Math.min(scene.length, Math.floor(time / 750) * 750) : Math.min(time, scene.length));
      if (time < scene.length) {
        frame = requestAnimationFrame(step);
        return;
      }
      document.body.classList.remove('playing');
      onEnd();
    };
    frame = requestAnimationFrame(step);
  }

  /** いまの文の はじまりの絵。おてほんがあるときは、おてほんを くりかえし見せる */
  function showStart() {
    if (match) {
      showExample();
      return;
    }
    const { nouns, place } = state.sentence;
    setStage(Scenes.build(Logic.eventOf(state.sentence), nouns), place);
  }

  function showExample(quiet = true) {
    const { event, order, place } = match.question;
    const scene = Scenes.build(event, order);
    const again = (hush) => {
      setStage(scene, place, 'おてほん');
      later(() => run(scene, { quiet: hush, onEnd: () => later(() => again(true), EXAMPLE_WAIT) }), 500);
    };
    again(quiet);
  }

  // ---- 文と カード ----

  function slotButton(kind, index, content) {
    const button = make('button', `slot ${kind}`, content || '？');
    const selected = slot.kind === kind && slot.index === index;
    button.classList.toggle('blank', !content);
    button.setAttribute('aria-pressed', String(selected));
    button.setAttribute('aria-label', content || 'まだ えらんでいない カード');
    button.addEventListener('click', () => {
      slot = { kind, index };
      sound(440, 520, 0.06);
      showSentence();
      showPalette();
    });
    return button;
  }

  /** おだいで えらばなくてよい ところ */
  function isFixed(kind) {
    if (!match) return false;
    const { sentence: first } = match.question;
    if (kind === 'noun') return first.nouns.every(Boolean);
    return kind === 'verb' ? Boolean(first.verb) : kind === 'place';
  }

  function showSentence() {
    const now = sentence();
    const part = (kind, index, content) => {
      const button = slotButton(kind, index, content);
      if (isFixed(kind)) {
        button.classList.add('fixed');
        button.disabled = true;
      }
      return button;
    };
    const unit = (...parts) => {
      const element = make('div', 'unit');
      element.append(...parts);
      return element;
    };
    const name = (id) => id && wordOf(id).name;
    const units = [
      ...now.nouns.map((n, i) => unit(part('noun', i, name(n)), part('mark', i, now.marks.at(i)))),
      unit(part('verb', 0, name(now.verb))),
    ];
    if (units.length % 2) units.at(-1).classList.add('wide');
    $('placeSlot').replaceChildren(part('place', 0, `${name(now.place)}で`));
    $('sentence').replaceChildren(...units);
    $('playButton').disabled = !Logic.isComplete(now);
    $('playButton').classList.toggle('glow', Boolean(match) && Logic.isComplete(now));
    if (hinting) document.querySelectorAll('.slot.mark').forEach((b) => b.classList.add('glow'));
  }
  let hinting = false;

  function card(kind, id, label, picture) {
    const button = make('button', `card ${kind}`);
    if (picture) button.append(picture);
    button.append(label);
    button.dataset.id = id;
    button.classList.toggle('long', label.length > 5);
    button.addEventListener('click', () => choose(kind, id));
    return button;
  }

  function showPalette() {
    const now = sentence();
    const open = Logic.openWords(state);
    const { kind, index } = slot;
    const emoji = (id) => make('span', 'emoji', wordOf(id).emoji);
    const lists = {
      noun: () => (match ? match.question.choices.nouns : open.nouns).map((id) => {
        const picture = make('span', 'picture');
        picture.innerHTML = Art.icon(id);
        return card('noun', id, wordOf(id).name, picture.firstChild);
      }),
      verb: () => (match ? match.question.choices.verbs : open.verbs).map((id) => card('verb', id, wordOf(id).name, emoji(id))),
      place: () => open.places.map((id) => card('place', id, `${wordOf(id).name}で`, emoji(id))),
      mark: () => (now.verb ? Logic.marksOf(now.verb) : []).map((kana) => {
        const note = { が: 'する ほう', は: 'する ほう\n（わ と よむ）' }[kana]
          || wordOf(now.verb).marks.find(([k]) => k === kana)[2] + (kana === 'を' ? '\n（お と よむ）' : '');
        return card('mark', kana, make('span', '', note), make('b', '', kana));
      }),
    };
    const chosen = { noun: now.nouns.at(index), mark: now.marks.at(index), verb: now.verb, place: now.place }[kind];
    $('palette').replaceChildren(...lists[kind]());
    $('palette').querySelectorAll('.card').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === chosen)));
  }

  /** おだいで、まだ えらんでいない ところへ すすむ。字は、うごきが きまってから */
  function nextBlank() {
    const { nouns, marks, verb } = match.sentence;
    if (nouns.includes(null)) slot = { kind: 'noun', index: nouns.indexOf(null) };
    else if (!verb) slot = { kind: 'verb', index: 0 };
    else if (marks.includes(null)) slot = { kind: 'mark', index: marks.indexOf(null) };
  }

  function choose(kind, id) {
    const now = sentence();
    const change = {
      noun: () => Logic.setNoun(now, slot.index, id),
      mark: () => Logic.setMark(now, slot.index, id),
      verb: () => Logic.setVerb(now, id, Logic.openWords(state).nouns),
      place: () => ({ ...now, place: id }),
    }[kind]();
    sound(520, 660, 0.08);
    if (match) {
      match.sentence = change;
      nextBlank();
      if ($('label').textContent !== 'おてほん') showExample();
      ask();
    } else {
      if (kind === 'mark' && Logic.keyOf(Logic.eventOf(change)) !== Logic.keyOf(Logic.eventOf(now))) {
        state.swapped = true;
        hinting = false;
      }
      state.sentence = change;
      save();
      showStart();
      tell('「うごかす」を おすと、おはなしが はじまるよ！');
    }
    showSentence();
    showPalette();
  }

  // ---- うごかす ----

  function play() {
    const now = sentence();
    const event = Logic.eventOf(now);
    const scene = Scenes.build(event, now.nouns);
    setStage(scene, now.place, match ? 'きみの おはなし' : '');
    tell(Logic.textOf(now));
    say(Logic.textOf(now, 'yomi'));
    run(scene, { onEnd: () => (match ? checkAnswer(event) : finishStory(event)) });
  }

  /** ふえた ことばを 見せる。なければ そのまま つぎへ */
  function showNewWords(words, onNext) {
    if (!words.length) {
      onNext();
      return;
    }
    tune(523, 659, 784, 1047);
    window.Kids.celebrate({
      emoji: words.map((id) => wordOf(id).emoji).join(''),
      title: 'あたらしい ことば！',
      text: `${words.map((id) => `「${wordOf(id).name}」`).join('と ')}が\nつかえるように なったよ！`,
      button: 'やったー！',
      onNext,
    });
  }

  function finishStory(event) {
    const { isNew, words } = Logic.record(state, event);
    save();
    showBookCount();
    const line = Logic.lineOf(event);
    const left = Logic.untilNext(state);
    if (!state.swapped) {
      const [one, two] = sentence().marks;
      hinting = true;
      tell(`${line}\n「${one}」と「${two}」を いれかえると どうなるかな？`);
      slot = { kind: 'mark', index: 0 };
      showSentence();
      showPalette();
    } else if (isNew && left && !words.length) tell(`${line}\nあと ${left}つで あたらしい ことばが ふえるよ！`);
    else tell(line);
    if (words.length) {
      goOn(() => showNewWords(words, () => {
        const kind = VERBS.some((v) => words.includes(v.id)) ? 'verb' : NOUNS.some((n) => words.includes(n.id)) ? 'noun' : 'place';
        slot = { kind, index: 0 };
        showSentence();
        showPalette();
      }));
    }
  }

  // ---- おなじ えを つくろう ----

  function ask() {
    const place = `${match.number + 1}もんめ`;
    if (Logic.isComplete(match.sentence)) tell(`${place}： できたら「うごかす」を おしてね！`);
    else if (slot.kind === 'noun') tell(`${place}： おてほんには だれが でてくるかな？`);
    else if (slot.kind === 'verb') tell(`${place}： おてほんは なにを しているかな？`);
    else tell(`${place}： おてほんと おなじ おはなしに しよう！\n「？」に はいる じは どれかな？`);
  }

  function startQuestion(number, last = null) {
    const question = Logic.createQuestion(state, number, Math.random, last);
    match = { number, question, sentence: question.sentence };
    nextBlank();
    showExample(false);
    ask();
    showSentence();
    showPalette();
  }

  function checkAnswer(event) {
    const { question, number } = match;
    const result = Logic.compare(event, question.event);
    if (!match.checked) window.PlayLog?.answer('story.match', result === 'same');
    match.checked = true;
    if (result === 'same') {
      const { words } = Logic.record(state, event);
      const last = number + 1 === Logic.QUESTIONS;
      if (last) words.push(...Logic.finishRound(state));
      save();
      showBookCount();
      tune(659, 784, 1047);
      tell(`💮 おてほんと おなじ！\n${Logic.lineOf(event)}`);
      goOn(() => showNewWords(words, () => {
        if (!last) {
          startQuestion(number + 1, question.event);
          return;
        }
        window.Kids.celebrate({
          emoji: '🎬',
          title: 'ぜんぶ できた！',
          text: `${Logic.QUESTIONS}つの おはなしを つくれたね！\nぶんづくりの めいじんだよ！`,
          button: 'もっと あそぶ ▶',
          onNext: () => startQuestion(0, question.event),
        });
      }));
      return;
    }
    sound(440, 392, 0.2);
    const tips = {
      mark: '「が」や「は」は、する ほうに つくよ。',
      verb: 'おてほんは なにを しているかな？',
      noun: 'おてほんには だれが でてくるかな？',
    };
    tell(`おもしろい おはなし！ でも おてほんと ちがうね。\n${tips[result]}`);
    slot = { kind: result, index: 0 };
    showSentence();
    showPalette();
    later(showExample, CHECK_WAIT);
  }

  function showMode() {
    document.body.dataset.mode = match ? 'match' : 'free';
    $('modeButton').innerHTML = match ? '✏️<span>じゆう</span>' : '🎯<span>おだい</span>';
  }

  function startFree() {
    match = null;
    slot = { kind: 'noun', index: 0 };
    showStart();
    showSentence();
    showPalette();
    showMode();
    tell('カードを かえて、すきな おはなしを つくろう！');
  }

  $('modeButton').addEventListener('click', () => {
    sound(440, 660, 0.12);
    if (match) {
      startFree();
      return;
    }
    hinting = false;
    startQuestion(0);
    showMode();
  });

  $('playButton').addEventListener('click', play);
  $('exampleButton').addEventListener('click', () => showExample(false));
  $('diceButton').addEventListener('click', () => {
    state.sentence = Logic.randomSentence(state);
    save();
    showSentence();
    showPalette();
    play();
  });

  // ---- ずかん ----

  const showBookCount = () => $('bookButton').setAttribute('aria-label', `ずかん ${Logic.pageCount(state)}まい`);

  $('bookButton').addEventListener('click', () => {
    if (!match) showStart();
    const open = Logic.openWords(state);
    $('book-note').textContent = `${Logic.pageCount(state)} / ${Logic.PAGES}まい。 えを おすと もういちど みられるよ！`;
    $('book-pages').replaceChildren(...open.verbs.flatMap((verb) => {
      const pages = make('div', 'pages');
      pages.append(...NOUNS.map(({ id, name }) => {
        const event = Logic.storyBy(state, verb, id);
        const page = make('button', 'page', event ? '' : '？');
        page.disabled = !event;
        page.setAttribute('aria-label', event ? `${name}が ${wordOf(verb).name}` : 'まだ みていない おはなし');
        if (event) {
          page.innerHTML = Art.icon(id);
          page.addEventListener('click', () => {
            $('book').close();
            const { place } = state.sentence;
            state.sentence = Logic.sentenceOf(event, place);
            save();
            startFree();
            play();
          });
        }
        return page;
      }));
      return [make('h3', '', `${wordOf(verb).emoji} だれが ${wordOf(verb).name}？`), pages];
    }));
    $('book').showModal();
    $('book').scrollTop = 0;
  });
  $('closeBook').addEventListener('click', () => $('book').close());

  showBookCount();
  startFree();
  tell('「うごかす」を おすと、おはなしが はじまるよ！');
});
