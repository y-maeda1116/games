/* リズムで えんそう: 画面。きょくと ルールは logic.js */
document.addEventListener('DOMContentLoaded', () => {
  const Logic = window.RhythmLogic;
  const { startLoop, saveBest, readBest } = window.Arena;
  const { sound } = window.Kids.setup();

  const LINE = 0.82; // 合わせる せんの高さ（style.css の .pad と同じ）
  const ANIMALS = [['🐱', '#ffd166'], ['🐶', '#7be0ad'], ['🐰', '#ff9ecb'], ['🐸', '#7cc8ff']];
  const KEYS = ['KeyD', 'KeyF', 'KeyJ', 'KeyK'];
  const PRAISE = ['いいね！', 'じょうず！', 'きれいな おと！', 'のってるね！'];

  const $ = (id) => document.getElementById(id);
  const levels = [...document.querySelectorAll('.choice')];
  let level = 'easy';
  let song = null;
  let play = null;      // えんそう中だけ入る
  let elements = [];    // 音符と、その要素
  let laneHeight = 0;
  let nextBeat = 0;

  const bestKey = (id) => `rhythmStars-${id}`;
  const starText = (n) => '⭐'.repeat(n) + '☆'.repeat(3 - n);

  function showMenu() {
    play = null;
    document.body.dataset.screen = 'menu';
    $('songs').replaceChildren(...Logic.SONGS.map((s) => {
      const button = document.createElement('button');
      button.className = 'song';
      const part = (className, text) => {
        const span = document.createElement('span');
        span.className = className;
        span.textContent = text;
        return span;
      };
      const stars = part('song-stars', starText(readBest(bestKey(s.id))));
      stars.setAttribute('aria-label', `ほし ${readBest(bestKey(s.id))}こ`);
      button.append(part('song-icon', s.icon), part('song-name', s.name), stars);
      button.addEventListener('click', () => start(s));
      return button;
    }));
  }

  function start(chosen) {
    sound(523, 784, 0.2); // ボタンを押したときに一度鳴らしておかないと、iOS では このあとの音が出ない
    song = chosen;
    play = Logic.createPlay(song, level);
    nextBeat = 0;
    document.body.dataset.screen = 'play';
    $('message').textContent = `${song.icon} ${song.name}`;
    $('lanes').replaceChildren(...ANIMALS.slice(0, play.level.lanes).map(([animal, color], i) => {
      const lane = document.createElement('button');
      lane.className = 'lane';
      lane.style.setProperty('--color', color);
      lane.setAttribute('aria-label', `${i + 1}ばんめ`);
      const pad = document.createElement('span');
      pad.className = 'pad';
      pad.textContent = animal;
      lane.append(pad);
      lane.addEventListener('pointerdown', () => tap(i));
      return lane;
    }));
    elements = play.notes.filter((n) => n.state === 'wait').map((note) => {
      const element = document.createElement('span');
      element.className = 'note';
      element.textContent = note.label;
      element.hidden = true;
      return { note, element };
    });
    elements.forEach(({ note, element }) => $('lanes').children.item(note.lane).append(element));
    measure();
  }

  function measure() {
    laneHeight = $('lanes').clientHeight;
  }

  function flash(lane, name) {
    lane.classList.remove(name);
    void lane.offsetWidth; // アニメーションを はじめから やりなおす
    lane.classList.add(name);
    setTimeout(() => lane.classList.remove(name), 300);
  }

  function tap(index) {
    if (!play || index >= play.level.lanes) return;
    const lane = $('lanes').children.item(index);
    const note = Logic.hit(play, index);
    flash(lane, note ? 'good' : 'on');
    if (!note) return;
    ring(note);
    elements.find((e) => e.note === note).element.classList.add('hit');
    const { hits } = Logic.result(play);
    if (hits % 5 === 0) $('message').textContent = PRAISE.at((hits / 5) % PRAISE.length);
  }

  const ring = (note) => sound(note.hz * 2, note.hz * 2, Math.max(0.35, note.seconds));

  function finish() {
    const { hits, total, stars } = Logic.result(play);
    const isNew = saveBest(bestKey(song.id), stars);
    play = null;
    window.Kids.celebrate({
      emoji: song.icon,
      title: ['さいごまで できた！', 'じょうずに ひけた！', 'だいえんそうかい！'].at(stars - 1),
      text: `${starText(stars)}\n${total}この うち ${hits}こ ひけたよ！${isNew ? '\nしんきろく！ 🎊' : ''}`,
      button: 'きょくを えらぶ ▶',
      onNext: showMenu,
    });
  }

  function step(dt) {
    if (!play) return;
    const { played, passed } = Logic.advance(play, dt);
    played.forEach(ring);
    passed.forEach((note) => elements.find((e) => e.note === note).element.classList.add('passed'));
    // ひくい音で 拍をきざむ
    if (play.now >= nextBeat * play.beat + (play.notes.at(0).time % play.beat)) {
      sound(130, 60, 0.08);
      nextBeat += 1;
    }
    if (Logic.isOver(play)) finish();
  }

  function draw() {
    if (!play) return;
    elements.forEach(({ note, element }) => {
      const progress = 1 - (note.time - play.now) / play.level.fall;
      const visible = progress >= 0 && progress < 1.4;
      element.hidden = !visible;
      // うまく合った音符は、その場で はじける
      if (visible && note.state !== 'hit') element.style.transform = `translateY(${progress * LINE * laneHeight}px)`;
    });
  }

  levels.forEach((button) => button.addEventListener('click', () => {
    level = button.dataset.level;
    levels.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
  }));
  $('stopButton').addEventListener('click', showMenu);
  window.addEventListener('resize', measure);
  document.addEventListener('keydown', (e) => {
    if (!e.repeat && KEYS.includes(e.code)) tap(KEYS.indexOf(e.code));
  });

  showMenu();
  startLoop(step, draw);
});
