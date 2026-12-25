/* おてんきしらべ: 画面。きまりは logic.js、絵は art.js、たびを する ともだちは きせかえの art.js */
document.addEventListener('DOMContentLoaded', () => {
  const Logic = window.WeatherLogic;
  const Art = window.WeatherArt;
  const Dress = window.DressArt;
  const { sound, tune } = window.Kids.setup();
  const SAVE_KEY = 'weatherSave';
  const MAX_THINGS = 12;
  const NOTES = new Map([['easy', '1にちずつ'], ['medium', 'かぞえて つくる'], ['hard', 'ぼうグラフ']]);

  const $ = (id) => document.getElementById(id);
  const pick = (list) => list.at(Math.floor(Math.random() * list.length));
  const nameOf = (kind) => Logic.kindOf(kind).name;

  function load() {
    try { return window.Players.getItem(SAVE_KEY); } catch { return null; }
  }
  function save() {
    try { window.Players.setItem(SAVE_KEY, JSON.stringify(state)); } catch { /* 保存できなくても続ける */ }
  }

  const state = Logic.restore(load());
  let trip = null; // Logic.createTrip に、friend（ともだち）と clean（1回でできたか）を足したもの
  let build = null; // グラフづくり { counts, next, misses, checked, look, done }
  let quiz = null; // もんだい { index, value, misses, view, solved, wrong }
  let timers = [];
  let said = '';

  const show = (name) => {
    window.speechSynthesis?.cancel();
    document.body.dataset.screen = name;
    window.scrollTo(0, 0);
  };
  function make(tag, className, html = '') {
    const element = document.createElement(tag);
    element.className = className;
    element.innerHTML = html;
    return element;
  }
  function button(className, html, label, onTap) {
    const element = make('button', className, html);
    element.type = 'button';
    if (label) element.setAttribute('aria-label', label);
    element.addEventListener('click', onTap);
    return element;
  }
  function say(text) {
    said = text;
    $('speech').textContent = text;
  }

  // ---- グラフと ひょう ----

  /**
   * グラフ。counts は Map(おてんき → 日数)。
   * marks: もってきた ものを くらべて見せる Map(おてんき → [絵, こ])、from: はみだした所を 見せる Map(おてんき → 何こめから)
   */
  function graph({ kinds, counts, rows, look, numbers = false, focus = [], marks = new Map(), from = new Map(), onAdd, onRemove }) {
    const box = make('div', `graph ${look}`);
    box.style.setProperty('--rows', rows);
    if (look === 'bar') {
      const step = rows > 10 ? 5 : rows > 6 ? 2 : 1;
      box.append(make('div', 'axis', Array.from({ length: rows }, (_, i) => `<span>${(i + 1) % step === 0 ? i + 1 : ''}</span>`).join('')));
    }
    box.append(...kinds.map((kind) => {
      const count = counts.get(kind);
      const [thing, matched] = marks.get(kind) ?? ['', null];
      const cells = Array.from({ length: count }, (_, i) => {
        const cell = make('span', 'cell', look === 'picture' ? Art.icon(kind) : '');
        if (matched !== null) {
          cell.classList.add(i < matched ? 'matched' : 'lonely');
          if (i < matched) cell.append(make('i', '', thing));
        }
        if (from.has(kind)) cell.classList.toggle('extra', i >= from.get(kind));
        return cell;
      });
      const column = onAdd ? button('column', '', `${nameOf(kind)} ${count}にち`, () => onAdd(kind)) : make('div', 'column');
      if (!onAdd) {
        column.setAttribute('role', 'img');
        column.setAttribute('aria-label', `${nameOf(kind)} ${count}にち`);
      }
      column.dataset.kind = kind;
      column.classList.toggle('focus', focus.includes(kind));
      const plot = make('span', 'plot');
      plot.append(...cells);
      column.append(plot, make('span', 'foot', `${Art.icon(kind)}<b>${nameOf(kind)}</b>`));
      if (numbers) column.append(make('span', 'number', String(count)));
      const wrap = make('div', 'column-wrap');
      wrap.append(column);
      if (onRemove) {
        const minus = button('minus', '−', `${nameOf(kind)}を 1つ へらす`, () => onRemove(kind));
        minus.disabled = count === 0;
        wrap.append(minus);
      }
      return wrap;
    }));
    return box;
  }

  const table = ({ kinds, counts }) => make('table', 'table', `<caption>おてんきの ひょう</caption>
    <tr><th>おてんき</th>${kinds.map((kind) => `<th>${Art.icon(kind)}<b>${nameOf(kind)}</b></th>`).join('')}</tr>
    <tr><th>なんにち</th>${kinds.map((kind) => `<td data-kind="${kind}">${counts.get(kind)}</td>`).join('')}</tr>`);

  const realCounts = () => new Map(trip.kinds.map((kind) => [kind, Logic.countOf(trip.days, kind)]));

  // ---- はじめの画面 ----

  const today = () => window.Adventure.dayOf(new Date());

  function showHome() {
    timers.forEach(clearTimeout);
    timers = [];
    drawHome();
    show('home');
  }

  function drawHome() {
    const now = state.diary[today()];
    $('todayText').textContent = now ? `きょうの そとは ${nameOf(now)}！ きろく したよ` : 'まどの そとを みてね。きょうの おてんきは？';
    $('todayButtons').replaceChildren(...Logic.KINDS.map(({ id, name }) => {
      const element = button('today-kind', `${Art.icon(id)}<b>${name}</b>`, '', () => {
        Logic.writeDiary(state, today(), id);
        save();
        tune(659, 880);
        drawHome();
      });
      element.setAttribute('aria-pressed', String(now === id));
      return element;
    }));
    $('levels').replaceChildren(...Logic.LEVELS.map(({ id, icon, name }) => {
      const element = button('choice', `${icon} ${name}<small>${NOTES.get(id)}</small>`, '', () => {
        if (state.level !== id) state.clean = 0;
        state.level = id;
        save();
        sound(520, 780, 0.12);
        drawHome();
      });
      element.setAttribute('aria-pressed', String(state.level === id));
      return element;
    }));
    $('places').replaceChildren(...Logic.PLACES.map((place) => {
      const left = Logic.tripsToOpen(state, place);
      const found = place.finds.map((find) => (state.finds.includes(find.id) ? `<i title="${find.name}">${find.emoji}</i>` : '<i class="hidden">？</i>')).join('');
      const card = button('place', left > 0
        ? `<span class="place-icon">🔒</span><b>？？？</b><small>あと ${left}かい たびを すると いけるよ</small>`
        : `<span class="place-icon">${place.icon}</span><b>${place.name}</b><span class="found">${found}</span>`, '', () => startTrip(place.id));
      card.disabled = left > 0;
      return card;
    }));
  }

  function showDiary() {
    const day = today();
    const month = Logic.monthOf(state, day);
    const counts = new Map(Logic.KINDS.map(({ id }) => [id, [...month.values()].filter((kind) => kind === id).length]));
    const most = Math.max(...counts.values());
    const top = [...counts].filter(([, count]) => count === most).map(([kind]) => nameOf(kind));
    $('diary-title').textContent = `📊 ${Number(day.slice(5, 7))}がつの おてんき`;
    if (month.size === 0) $('diary-text').textContent = 'まいにち きろくすると、ここに グラフが できるよ';
    else $('diary-text').textContent = `${month.size}にち きろく したよ。いちばん おおいのは ${top.join('と ')}！`;
    $('diary-graph').replaceChildren(graph({ kinds: [...counts.keys()], counts, rows: Math.max(5, most), look: 'bar', numbers: true }));
    $('diary-days').replaceChildren(...[...month].map(([date, kind]) => make('span', '', `<small>${date}にち</small>${Art.icon(kind)}`)));
    $('diary').showModal();
  }

  // ---- 1: グラフを つくる ----

  function startTrip(placeId) {
    trip = { ...Logic.createTrip(state, placeId), friend: pick(Dress.FRIENDS).id, clean: true };
    build = { counts: new Map(trip.kinds.map((kind) => [kind, 0])), next: 0, misses: 0, checked: new Set(), look: [], hint: false, done: false };
    quiz = null;
    $('friend').innerHTML = Dress.drawFriend(trip.friend, new Map([['hat', { item: 'cap', color: 'red' }], ['back', { item: 'cape', color: 'blue' }]]));
    tune(523, 784);
    say(trip.level.build === 'step'
      ? `${trip.place.name}の よほうだよ。1にちめの おてんきは どれ？ グラフを タッチしてね`
      : 'よほうを かぞえて、グラフを つくってね。グラフを タッチすると ふえるよ');
    drawBuild();
    show('play');
  }

  function drawBuild() {
    const isStep = trip.level.build === 'step';
    $('play').dataset.phase = 'build';
    $('calendar').replaceChildren(...trip.days.map((kind, i) => {
      const html = `<small>${i + 1}にち</small>${Art.icon(kind)}`;
      if (isStep || build.done) {
        const cell = make('span', 'day', html);
        cell.classList.toggle('now', isStep && i === build.next);
        cell.classList.toggle('checked', isStep && i < build.next);
        return cell;
      }
      // かぞえた しるしを つけられる
      const cell = button('day', html, `${i + 1}にち ${nameOf(kind)}`, () => {
        if (build.checked.has(i)) build.checked.delete(i);
        else build.checked.add(i);
        sound(700, 760, 0.05);
        drawBuild();
      });
      cell.classList.toggle('checked', build.checked.has(i));
      cell.setAttribute('aria-pressed', String(build.checked.has(i)));
      cell.classList.toggle('now', build.hint && build.look.includes(kind));
      return cell;
    }));
    $('board').replaceChildren(graph({
      kinds: trip.kinds, counts: build.counts, rows: trip.level.rows, look: trip.level.look, numbers: isStep, focus: build.look,
      onAdd: build.done ? undefined : (isStep ? putDay : addOne), onRemove: build.done || isStep ? undefined : removeOne,
    }));
    if (build.done) $('panel').replaceChildren(button('kids-button', '🎒 たびの じゅんび', '', () => startQuiz(0)));
    else if (isStep) $('panel').replaceChildren(make('p', 'left', `あと ${trip.days.length - build.next}にち`));
    else $('panel').replaceChildren(button('kids-button', 'グラフが できた！', '', checkGraph));
  }

  /** かんたん: 光っている日の おてんきを、グラフの おなじ所に のせる */
  function putDay(kind) {
    const right = trip.days.at(build.next);
    if (kind !== right) {
      build.misses += 1;
      build.look = [right];
      sound(392, 440, 0.15);
      say(`${build.next + 1}にちめは ${nameOf(right)}だよ。「${nameOf(right)}」を タッチしてね`);
      drawBuild();
      return;
    }
    build.look = [];
    build.counts.set(kind, build.counts.get(kind) + 1);
    build.next += 1;
    sound(520 + build.next * 50, 700 + build.next * 50, 0.1);
    if (build.next === trip.days.length) finishGraph();
    else {
      say(`${nameOf(kind)}に 1つ！ ${build.next + 1}にちめは どれかな？`);
      drawBuild();
    }
  }

  function addOne(kind) {
    const count = build.counts.get(kind);
    if (count >= trip.level.rows) return;
    build.counts.set(kind, count + 1);
    build.look = [];
    sound(520 + count * 60, 700 + count * 60, 0.08);
    drawBuild();
  }
  function removeOne(kind) {
    build.counts.set(kind, build.counts.get(kind) - 1);
    build.look = [];
    sound(660, 520, 0.08);
    drawBuild();
  }

  function checkGraph() {
    const wrong = trip.kinds.filter((kind) => build.counts.get(kind) !== Logic.countOf(trip.days, kind));
    if (wrong.length === 0) {
      finishGraph();
      return;
    }
    build.misses += 1;
    build.look = [wrong.at(0)];
    build.hint = build.misses > 1; // 2回めからは、かぞえる日も 光らせる
    sound(392, 440, 0.15);
    const name = nameOf(wrong.at(0));
    say(build.hint ? `${name}の ひを ひからせたよ。いっしょに かぞえてみよう` : `あと すこし！ ${name}の ひを もういちど かぞえてみよう`);
    drawBuild();
  }

  function finishGraph() {
    build.done = true;
    build.look = [];
    if (build.misses > 0) trip.clean = false;
    window.PlayLog?.answer('weather.record', build.misses === 0);
    tune(523, 659, 784);
    say('グラフが できた！ これで たびの じゅんびが できるね');
    drawBuild();
  }

  // ---- 2: グラフを よんで じゅんびする ----

  function startQuiz(index) {
    quiz = { index, task: trip.tasks.at(index), value: 0, misses: 0, view: trip.tasks.at(index).view, solved: false, wrong: null };
    say(Logic.textOf(quiz.task));
    drawQuiz();
  }

  /** ちがったとき・できたときに、グラフの上で くらべて 見せるもの */
  function compared() {
    const { task, value, solved, wrong } = quiz;
    if (!solved && wrong === null) return {};
    const counts = realCounts();
    if (Logic.isChoice(task)) return { focus: [solved ? value : wrong] };
    if (task.type === 'diff' || task.type === 'less') {
      const [more, less] = task.type === 'diff' ? task.kinds : [...task.kinds].reverse();
      return { from: new Map([[more, counts.get(less)]]), focus: [more, less] };
    }
    let rest = solved ? value : wrong;
    const emoji = Logic.thingOf(task).at(0);
    return { marks: new Map(task.kinds.map((kind) => {
      const used = Math.min(rest, counts.get(kind));
      rest -= used;
      return [kind, [emoji, used]];
    })) };
  }

  function drawQuiz() {
    const { task, value, misses, view, solved } = quiz;
    $('play').dataset.phase = 'quiz';
    const data = { kinds: trip.kinds, counts: realCounts() };
    $('board').replaceChildren(view === 'table' ? table(data) : graph({
      ...data, rows: trip.level.rows, look: trip.level.look, numbers: trip.level.id === 'easy' || misses > 1 || solved, ...compared(),
    }));
    if (Logic.isChoice(task)) {
      const cards = trip.kinds.map((kind) => {
        const { name, ride: [emoji, rideName] } = Logic.kindOf(kind);
        const isRide = task.type === 'most';
        const card = button('answer', isRide ? `<span>${emoji}</span><b>${rideName}</b><small>${Art.icon(kind)}${name}</small>` : `<span>${Art.icon(kind)}</span><b>${name}</b>`,
          isRide ? `${name}の ${rideName}` : name, () => check(kind));
        card.dataset.kind = kind;
        card.disabled = solved;
        card.classList.toggle('right', solved && value === kind);
        return card;
      });
      const row = make('div', 'answers');
      row.append(...cards);
      $('panel').replaceChildren(row);
      return;
    }
    const [emoji, thing] = Logic.thingOf(task);
    const change = (step) => () => {
      quiz.value += step;
      quiz.wrong = null;
      sound(step > 0 ? 780 : 620, step > 0 ? 940 : 500, 0.07);
      drawQuiz();
    };
    const less = button('step', '−', `${thing}を へらす`, change(-1));
    const more = button('step', '＋', `${thing}を ふやす`, change(1));
    less.disabled = solved || value === 0;
    more.disabled = solved || value >= MAX_THINGS;
    const bag = make('div', 'bag', value ? `<span>${emoji}</span>`.repeat(value) : `<em>＋で ${thing}を いれてね</em>`);
    bag.setAttribute('role', 'img');
    bag.setAttribute('aria-label', `${thing} ${value}`);
    const row = make('div', 'stepper');
    row.append(less, bag, more);
    const done = button('kids-button', solved ? 'ぴったり！' : 'これで いいよ！', '', () => check(quiz.value));
    done.disabled = solved || value === 0;
    $('panel').replaceChildren(row, done);
  }

  function check(value) {
    const { task } = quiz;
    if (quiz.solved) return;
    if (value !== Logic.answerOf(task, trip)) {
      quiz.misses += 1;
      quiz.wrong = value;
      quiz.view = 'graph'; // ひょうで まよったら、グラフで くらべられるように する
      sound(392, 440, 0.15);
      say(Logic.hintOf(task, value, trip, quiz.misses));
      drawQuiz();
      return;
    }
    quiz.solved = true;
    quiz.value = value;
    if (quiz.misses > 0) trip.clean = false;
    window.PlayLog?.answer(`weather.${task.type}`, quiz.misses === 0);
    tune(784, 988, 1175);
    say(praise(task, value));
    drawQuiz();
    later(1900, () => (quiz.index + 1 < trip.tasks.length ? startQuiz(quiz.index + 1) : depart()));
  }

  function praise(task, value) {
    if (task.type === 'most') return `せいかい！ ${Logic.kindOf(value).ride.at(1)}で しゅっぱつ しよう！`;
    if (task.type === 'least') return `せいかい！ ${nameOf(value)}の ひが たのしみだね！`;
    if (task.type === 'sum' || task.type === 'pack') return `ぴったり ${value}！ じゅんび ばっちり！`;
    return `せいかい！ ちがいは ${value}。はなびが たのしみだね！`;
  }

  function later(ms, action) {
    timers.push(setTimeout(action, ms));
  }

  // ---- 3: たび。よほうの とおりの おてんきに なり、じゅんびした ものを つかう ----

  function depart() {
    const result = Logic.endTrip(state, trip, trip.clean);
    save(); // たびの とちゅうで とじても、みつけたものは のこる
    const task = (...types) => trip.tasks.find((t) => types.includes(t.type));
    const pack = task('pack', 'sum');
    const most = task('most') ? Logic.answerOf(task('most'), trip) : null;
    const photo = task('least') ? Logic.answerOf(task('least'), trip) : null;
    const firework = task('diff', 'less');
    let left = Logic.answerOf(pack, trip);

    $('ride').textContent = most ? Logic.kindOf(most).ride.at(0) : '🎒';
    $('strip').replaceChildren(...trip.days.map((kind) => make('span', '', Art.icon(kind))));
    show('trip');

    function outfitOf(kind) {
      const wear = { sun: ['hat', 'cap', 'yellow'], cloud: ['hat', 'cap', 'green'], rain: ['hand', 'umbrella', 'red'], snow: ['hat', 'knit', 'red'], wind: ['back', 'cape', 'orange'] }[kind];
      return new Map([['top', { item: 'tshirt', color: 'blue' }], [wear[0], { item: wear[1], color: wear[2] }]]);
    }

    function playDay(index) {
      if (index === trip.days.length) {
        if (firework) fireworks(Logic.answerOf(firework, trip));
        else later(500, finish);
        return;
      }
      const kind = trip.days.at(index);
      const find = trip.finds.at(index);
      const uses = pack.kinds.includes(kind);
      if (uses) left -= 1;
      $('sky').innerHTML = Art.scene(trip.place.id, kind);
      $('traveler').innerHTML = Dress.drawFriend(trip.friend, outfitOf(kind));
      $('traveler').className = index % 2 ? 'hop' : 'hop again';
      const [emoji, thing, , did] = Logic.thingOf(pack);
      $('used').textContent = uses && thing !== 'かさ' ? emoji : ''; // かさは ともだちが さしている
      $('met').innerHTML = find ? `<span>${find.emoji}</span>${find.isNew ? '<b>はじめて！</b>' : ''}` : '';
      const isPhoto = kind === photo && find;
      $('flash').className = isPhoto ? 'on' : '';
      const event = isPhoto ? `📷 ${find.name}を パシャッ！` : `${find?.name}に あったよ`;
      const used = uses ? `${thing}を 1つ ${did}よ` : 'てくてく…';
      $('tripText').textContent = `${index + 1}にちめは ${nameOf(kind)}！ のこりの ${thing} ${left}\n${find ? event : used}`;
      [...$('strip').children].forEach((dot, i) => {
        dot.className = i === index ? 'now' : i < index ? 'past' : '';
      });
      if (find?.isNew) tune(784, 988);
      else sound(600, 700, 0.06);
      later(find ? 2100 : 1000, () => playDay(index + 1));
    }

    function fireworks(count) {
      $('sky').innerHTML = Art.scene(trip.place.id, 'night');
      $('used').textContent = '';
      $('met').innerHTML = '';
      $('flash').className = '';
      [...$('strip').children].forEach((dot) => { dot.className = 'past'; });
      $('tripText').textContent = 'さいごの よるだよ。\nはなびを あげよう！';
      for (let i = 1; i <= count; i++) {
        later(900 * i, () => {
          const burst = make('span', 'burst');
          burst.style.left = `${[24, 72, 48, 14, 84][(i - 1) % 5]}%`;
          burst.style.top = `${[22, 30, 12, 46, 50][(i - 1) % 5]}%`;
          burst.style.setProperty('--hue', i * 70);
          $('sky').append(burst);
          $('tripText').textContent = `はなび！\n${Array.from({ length: i }, (_, n) => n + 1).join('、')}！`;
          sound(300, 1200, 0.25);
        });
      }
      later(900 * count + 1500, finish);
    }

    function finish() {
      timers.forEach(clearTimeout);
      timers = [];
      const fresh = trip.finds.filter((find) => find?.isNew);
      const place = trip.place;
      const got = place.finds.filter((find) => state.finds.includes(find.id)).length;
      tune(523, 659, 784, 1047);
      window.Kids.celebrate({
        emoji: place.icon,
        title: 'たび だいせいこう！',
        text: `${fresh.length ? `はじめて あったよ！\n${fresh.map((find) => `${find.emoji} ${find.name}`).join('\n')}` : 'また みんなに あえたね！'}\n${place.name} ${got} / ${place.finds.length}`,
        button: 'つぎへ ▶',
        onNext: () => showNews(result),
      });
    }

    $('skipButton').onclick = finish;
    playDay(0);
  }

  /** あたらしい ばしょや、つぎの むずかしさの おしらせ */
  function showNews({ opened, next }) {
    showHome();
    const lines = [];
    if (opened) lines.push(`「${opened.name}」に いけるように なったよ！`);
    if (next) lines.push(`グラフ めいじん！ ${next.icon}「${next.name}」も やってみてね`);
    if (lines.length === 0) return;
    tune(659, 784, 988, 1319);
    window.Kids.celebrate({
      emoji: opened ? opened.icon : next.icon, title: opened ? 'あたらしい ばしょ！' : 'すごいね！', text: lines.join('\n'), button: 'みてみる ▶', onNext: () => {},
    });
  }

  $('diaryButton').addEventListener('click', showDiary);
  $('closeDiary').addEventListener('click', () => $('diary').close());

  // 読み上げ（ブラウザについている機能だけを使う。日本語の声がない端末ではボタンを出さない）
  const speech = window.speechSynthesis;
  const japanese = () => speech?.getVoices().find((v) => v.lang.replace('_', '-').startsWith('ja'));
  const updateSpeak = () => { $('speakButton').hidden = !japanese(); };
  updateSpeak();
  speech?.addEventListener?.('voiceschanged', updateSpeak);
  $('speakButton').addEventListener('click', () => {
    speech.cancel();
    const words = new SpeechSynthesisUtterance(said);
    words.lang = 'ja-JP';
    words.voice = japanese();
    words.rate = 0.85;
    speech.speak(words);
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && document.body.dataset.screen === 'home') drawHome(); // つぎの日に なったとき
  });

  showHome();
});
