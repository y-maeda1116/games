/* はかりやさん: 画面。絵は art.js、ルールは logic.js、カードは cards.js、お客さんは きせかえの art.js */
document.addEventListener('DOMContentLoaded', () => {
  const Logic = window.MeasureLogic;
  const Art = window.MeasureArt;
  const Cards = window.MeasureCards;
  const Dress = window.DressArt;
  const { sound, tune } = window.Kids.setup();
  const SAVE_KEY = 'measureSave';
  const THANKS_TIME = 2400;
  const ZERO_RANGE = [-20, 95]; // ものさしの 0 を うごかせる はんい（mm）
  const LEVEL_CARDS = new Map([
    ['easy', ['🐣', 'かんたん', 'てんびんで くらべる・つみきで かぞえる']],
    ['medium', ['🐰', 'ふつう', 'ものさしの センチと グラムの はかり']],
    ['hard', ['🦁', 'むずかしい', 'ミリや こまかい めもりを よむ']],
  ]);

  const $ = (id) => document.getElementById(id);
  const pick = (list) => list.at(Math.floor(Math.random() * list.length));
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  function load() {
    try { return window.Players.getItem(SAVE_KEY); } catch { return null; }
  }
  function save() {
    try { window.Players.setItem(SAVE_KEY, JSON.stringify(state)); } catch { /* 保存できなくても続ける */ }
  }

  const state = Logic.restore(load());
  let day = null; // { orders, index, clean, friend }
  /**
   * いまの たのみごと。phase は touch（さわって はかる）→ answer（こたえる）→ thanks。
   * on は てんびんに のせた ものの番号 [ひだり, みぎ]、weighed は くらべた くみあわせ、
   * pieces は のせた つみきや おもり、zero は ものさしの 0 の場所、amount は いれた こなの量
   */
  let turn = null;
  let said = '';

  const show = (name) => {
    window.speechSynthesis?.cancel();
    stopPouring();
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
    if (label) element.setAttribute('aria-label', label);
    if (onTap) element.addEventListener('click', onTap);
    return element;
  }

  // ---- はじめ・ずかん ----

  function showStart() {
    const now = state.level && Logic.rangeOf(state.level).id;
    $('levels').replaceChildren(...[...LEVEL_CARDS].map(([id, [icon, name, note]]) => {
      const card = button('level-card', `<span>${icon}</span><b>${name}</b><small>${note}</small>`, '', () => {
        Logic.choose(state, id);
        save();
        sound(520, 780, 0.12);
        showRoom();
      });
      card.setAttribute('aria-pressed', String(id === now));
      return card;
    }));
    show('start');
  }

  /** カードを 何まい もっているか。15まい そろったら、2まわりめは きらきらに なる */
  const ownedOf = (index) => Math.floor(state.cards / Cards.length) + (state.cards % Cards.length > index ? 1 : 0);

  function showRoom() {
    day = null;
    if (state.level === null) return showStart();
    $('found').textContent = `${Math.min(state.cards, Cards.length)} / ${Cards.length}`;
    $('served').textContent = state.served ? `はかった かず ${state.served}` : 'はかって カードを あつめよう！';
    $('book').replaceChildren(...Cards.map((card, i) => {
      const owned = ownedOf(i);
      if (!owned) return make('span', 'card unknown', '？');
      const face = button('card', `<span>${card.emoji}</span><small>${card.name}</small>`, '', () => readCard(card));
      face.classList.toggle('shiny', owned > 1);
      return face;
    }));
    show('room');
    return undefined;
  }

  function readCard(card) {
    sound(660, 880, 0.1);
    const dialog = make('dialog', 'celebrate', `<div class="celebrate-emoji">${card.emoji}</div><h2>${card.name}</h2><p><b class="card-size">${card.size}</b>\n${card.text}</p>`);
    dialog.append(button('kids-button', 'とじる', '', () => dialog.close()));
    dialog.addEventListener('close', () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
  }

  // ---- お客さん ----

  function randomOutfit() {
    const slots = [['top', 1], ['bottom', 0.5], ['hat', 0.6], ['face', 0.3]];
    return new Map(slots.filter(([, chance]) => Math.random() < chance).map(([slot]) => [slot, {
      item: pick(Dress.ITEMS.filter((i) => i.slot === slot)).id, color: pick(Dress.COLORS).id,
    }]));
  }

  function openShop() {
    day = { orders: Logic.createDay(state), index: 0, clean: 0, friend: null };
    tune(784, 659);
    show('play');
    next();
  }

  function next() {
    const bonus = day.index >= Logic.CUSTOMERS;
    const order = bonus ? Logic.createBonus() : day.orders.at(day.index);
    const answering = order.kind === 'ruler' || order.kind === 'dial';
    turn = { order, phase: answering ? 'answer' : 'touch', on: [null, null], last: 1, weighed: new Set(), pieces: [], zero: order.zero, amount: 0, misses: 0, wrong: new Set() };
    if (!bonus) {
      day.friend = pick(Dress.FRIENDS.filter((f) => f.id !== day.friend)).id;
      $('customer').innerHTML = Dress.drawFriend(day.friend, randomOutfit());
    }
    $('customer').className = 'walk-in';
    say(bonus ? 'いちばん おもい はこに、おれいの プレゼントが あるよ！' : Logic.askText(order));
    moving.now = 0;
    draw();
    aim();
  }

  function say(text) {
    said = text;
    $('speech').textContent = text;
    $('speech').classList.toggle('long', text.length > 24); // ふきだしから はみ出さないように
  }
  function hop(className = 'hop') {
    $('customer').className = '';
    void $('customer').offsetWidth; // アニメーションを はじめから やりなおす
    $('customer').className = className;
  }

  // ---- てんびんと はりの うごき ----

  const moving = { now: 0, goal: 0, speed: 0, frame: 0 };
  const isBalance = (order) => ['compare', 'blocks', 'weights'].includes(order.kind);
  const isDial = (order) => ['dial', 'pour'].includes(order.kind);

  function applyMove() {
    const svg = $('scene').querySelector('svg');
    if (!svg || !turn) return;
    if (isBalance(turn.order)) Art.setTilt(svg, moving.now);
    else if (isDial(turn.order)) Art.setNeedle(svg, moving.now);
  }
  /** ゆらゆら しながら goal に とまる */
  function step() {
    moving.speed = (moving.speed + (moving.goal - moving.now) * 0.05) * 0.84;
    moving.now += moving.speed;
    if (Math.abs(moving.speed) < 0.02 && Math.abs(moving.goal - moving.now) < 0.05) {
      moving.now = moving.goal;
      moving.speed = 0;
      moving.frame = 0;
    } else {
      moving.frame = requestAnimationFrame(step);
    }
    applyMove();
  }
  function moveTo(goal) {
    moving.goal = goal;
    if (calm.matches) {
      moving.now = goal;
      applyMove();
    } else if (!moving.frame) {
      moving.frame = requestAnimationFrame(step);
    }
  }

  const loads = () => {
    const { order, on, pieces } = turn;
    if (order.kind === 'compare') return on.map((i) => (i === null ? 0 : order.things.at(i).weight));
    return [order.target, Logic.sum(pieces)];
  };
  function aim() {
    const { order } = turn;
    if (isBalance(order)) moveTo(Logic.tilt(...loads()));
    else if (isDial(order)) moveTo(Logic.angleOf(order.dial, order.kind === 'dial' ? order.target : turn.amount));
  }

  // ---- さわって はかる ----

  function placeThing(index) {
    if (turn.phase !== 'touch') return;
    const { on, order } = turn;
    const at = on.indexOf(index);
    if (at >= 0) {
      on.splice(at, 1, null);
      sound(660, 520, 0.07);
    } else {
      const free = on.indexOf(null);
      const side = free >= 0 ? free : 1 - turn.last; // いっぱいなら、さきに のせたほうと とりかえる
      on.splice(side, 1, index);
      turn.last = side;
      sound(520, 420, 0.1);
      if (!on.includes(null)) {
        turn.weighed.add([...on].sort().join());
        if (order.things.length === 2) turn.phase = 'answer';
      }
    }
    draw();
    aim();
  }

  function addPiece(value) {
    const limit = turn.order.kind === 'weights' ? 12 : turn.order.target + (turn.order.kind === 'line' ? 1 : 2);
    const heavy = turn.order.kind === 'weights' && Logic.sum(turn.pieces) > turn.order.target; // さきに 1つ とってもらう
    if (turn.phase !== 'touch' || heavy || turn.pieces.length >= limit) return;
    turn.pieces.push(value);
    sound(520, 420, 0.08);
    checkMatch();
  }
  function takePiece(index = turn.pieces.length - 1) {
    if (turn.phase !== 'touch' || !turn.pieces.length) return;
    turn.pieces.splice(index, 1);
    sound(660, 520, 0.07);
    checkMatch();
  }
  function checkMatch() {
    if (Logic.sum(turn.pieces) === turn.order.target) {
      turn.phase = 'answer';
      tune(784, 1047);
    }
    draw();
    aim();
  }

  // こなは、ボタンを おしている あいだ ふえる（へる）
  let pouring = 0;
  function pour(direction) {
    if (turn?.phase !== 'touch' || turn.order.kind !== 'pour') return stopPouring();
    const { dial, stuff } = turn.order;
    const amount = Math.max(0, Math.min(dial.max - dial.tick, turn.amount + direction * dial.tick));
    if (amount === turn.amount) return undefined;
    turn.amount = amount;
    sound(300 + (400 * amount) / dial.max, 320 + (400 * amount) / dial.max, 0.05);
    $('scene').querySelector('[data-load]').innerHTML = Art.bowl(amount / dial.max, Art.stuffColor(stuff));
    $('doneButton').disabled = amount === 0;
    aim();
    return undefined;
  }
  function stopPouring() {
    clearInterval(pouring);
    pouring = 0;
    $('scene').classList.remove('pouring');
  }
  function pourButton(className, html, direction) {
    const element = button(className, html);
    element.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      stopPouring();
      pour(direction);
      $('scene').classList.toggle('pouring', direction > 0);
      let wait = 2; // 1回だけ タッチしたときは 1目もりで とまる
      pouring = setInterval(() => {
        wait -= 1;
        if (wait < 0) pour(direction);
      }, 170);
    });
    element.addEventListener('click', (e) => { if (e.detail === 0) pour(direction); }); // キーボード
    element.addEventListener('contextmenu', (e) => e.preventDefault());
    return element;
  }
  ['pointerup', 'pointercancel', 'blur'].forEach((type) => window.addEventListener(type, stopPouring));

  // ものさしを ゆびで うごかす
  let drag = null;
  const canSlide = () => turn?.order.kind === 'ruler' && turn.phase === 'answer';
  function slideTo(zero) {
    turn.zero = Math.max(ZERO_RANGE[0], Math.min(ZERO_RANGE[1], zero));
    Art.setZero($('scene').querySelector('svg'), turn.order, turn.zero);
  }
  function letGo() {
    const before = turn.zero;
    slideTo(Logic.snapZero(turn.zero, turn.order.start));
    if (turn.zero !== turn.order.start) return;
    if (before !== turn.zero || !turn.aligned) tune(784, 988);
    turn.aligned = true;
    $('guide').textContent = '0が ぴったり！ みぎの はしの めもりは いくつ？';
  }
  $('scene').addEventListener('pointerdown', (e) => {
    if (!canSlide() || drag) return;
    drag = { id: e.pointerId, x: e.clientX, zero: turn.zero, turn };
    $('scene').setPointerCapture(e.pointerId);
  });
  $('scene').addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId || drag.turn !== turn || !canSlide()) return;
    const zoom = $('scene').querySelector('svg').getScreenCTM().a;
    slideTo(drag.zero + ((e.clientX - drag.x) / zoom / turn.order.scale) * 10);
  });
  ['pointerup', 'pointercancel'].forEach((type) => $('scene').addEventListener(type, (e) => {
    if (drag?.id !== e.pointerId) return;
    if (drag.turn === turn && canSlide()) letGo();
    drag = null;
  }));
  $('scene').addEventListener('keydown', (e) => {
    const way = new Map([['ArrowLeft', -5], ['ArrowRight', 5]]).get(e.key);
    if (!way || !canSlide()) return;
    e.preventDefault();
    slideTo(turn.zero + way);
    letGo();
  });
  $('scene').addEventListener('click', (e) => {
    if (turn?.phase !== 'touch') return;
    const weight = e.target.closest('[data-weight]');
    const pan = e.target.closest('[data-pan]');
    if (weight) takePiece(Number(weight.dataset.weight));
    else if (pan && turn.order.kind === 'compare') {
      const index = turn.on.at(pan.dataset.pan === 'left' ? 0 : 1);
      if (index !== null) placeThing(index);
    } else if (pan?.dataset.pan === 'right' && turn.order.kind === 'blocks') takePiece();
  });

  // ---- こたえる ----

  function reply(value) {
    const { order } = turn;
    if (turn.phase === 'thanks' || turn.wrong.has(value)) return;
    const answer = order.kind === 'compare' ? order.answer : order.target;
    if (value === answer) {
      solved();
      return;
    }
    turn.misses += 1;
    if (order.kind !== 'pour') turn.wrong.add(value);
    sound(392, 440, 0.15);
    hop('nod');
    if (order.bonus) say(`${order.things.at(value).name}は からっぽ！ もういちど くらべて みよう`);
    else say(Logic.hintText(order, turn.misses, { given: turn.amount, aligned: turn.zero === order.start }));
    if (order.kind === 'compare' && order.things.length > 2) turn.phase = 'touch';
    draw();
  }

  function solved() {
    const { order, misses } = turn;
    turn.phase = 'thanks';
    const now = day;
    if (order.bonus) {
      draw();
      closeShop();
      return;
    }
    if (misses === 0) day.clean += 1;
    window.PlayLog?.answer(`measure.${order.skill}`, misses === 0);
    day.index += 1;
    state.served += 1;
    save();
    tune(784, 988, 1175);
    const praise = pick(['ありがとう！', 'わーい！', 'さすが はかりやさん！', 'すごい！']);
    const { things, answer, thing, stuff, target } = order;
    say(`${praise} ${things ? `${things.at(answer).name}が ${order.ask === 'heavy' ? 'おもい' : 'かるい'}んだね` : `${thing?.name ?? stuff}は ${Logic.valueText(order, target)}だね`}`);
    hop();
    draw();
    setTimeout(() => { if (now === day) next(); }, THANKS_TIME);
  }

  function closeShop() {
    const index = state.cards % Cards.length;
    const shiny = state.cards >= Cards.length;
    const { levelUp } = Logic.endDay(state, day.clean);
    save();
    tune(523, 659, 784, 1047, 1319);
    const card = Cards.at(index);
    window.Kids.celebrate({
      emoji: card.emoji,
      title: `${shiny ? '✨きらきら✨ ' : ''}${card.name}`,
      text: `${card.size}\n${card.text}${index === Cards.length - 1 ? '\n🎊 カードが ぜんぶ そろったよ！' : ''}${levelUp ? '\n⭐ つぎは すこし むずかしいよ' : ''}`,
      button: 'ずかんに いれる ▶',
      onNext: () => {
        showRoom();
        $('book').children.item(index).classList.add('new');
      },
    });
  }

  // ---- えがく ----

  function draw() {
    const { order, phase, misses } = turn;
    $('play').dataset.phase = phase;
    $('play').dataset.kind = order.kind;
    $('queue').textContent = [...Array.from({ length: Logic.CUSTOMERS }, (_, i) => (i < day.index ? '💮' : '🙂')), '🎁'].join(' ');
    $('queue').setAttribute('aria-label', `${Logic.CUSTOMERS}にんの うち ${day.index}にん おわったよ`);
    drawScene(order, misses);
    drawPanel(order, phase);
  }

  function drawScene(order, misses) {
    const { on, pieces } = turn;
    const at = (index) => (index === null ? '' : Art.thing(order.things.at(index), 0, 0, 66));
    const toy = () => Art.thing({ ...order.thing, size: 1 }, 0, 0, 66);
    const scenes = new Map([
      ['compare', () => Art.balance(...on.map(at))],
      ['blocks', () => Art.balance(toy(), Art.blockPile(pieces.length, misses > 0))],
      ['weights', () => Art.balance(toy(), Art.weightPile(pieces))],
      ['line', () => Art.lineUp(order, pieces.length, misses > 0)],
      ['ruler', () => Art.ruler(order)],
      ['dial', () => Art.dialScale(order.dial, Art.dialThing(order.thing), Logic.angleOf, misses > 1)],
      ['pour', () => Art.dialScale(order.dial, Art.bowl(turn.amount / order.dial.max, Art.stuffColor(order.stuff)), Logic.angleOf, misses > 1)],
    ]);
    $('scene').innerHTML = scenes.get(order.kind)();
    if (order.kind === 'ruler') {
      Art.setZero($('scene').querySelector('svg'), order, turn.zero);
      $('scene').tabIndex = 0;
    } else {
      $('scene').removeAttribute('tabindex');
    }
    applyMove();
  }

  function guideText(order, phase) {
    if (phase === 'thanks') return '';
    const [left, right] = loads();
    switch (order.kind) {
      case 'compare':
        if (phase === 'answer') return order.things.length === 2 ? 'てんびんを みて、タッチして こたえてね' : 'こたえを タッチしてね';
        return order.things.length === 2 ? 'タッチして てんびんに のせてみよう' : 'タッチすると のるよ。くらべて みよう';
      case 'ruler': return turn.zero === order.start ? '0が ぴったり！ みぎの はしの めもりは いくつ？' : 'ものさしを うごかして、0を はしに あわせよう';
      case 'dial': return 'はりの さきの めもりを よんでね';
      case 'pour': return 'おしている あいだ、どんどん はいるよ';
      case 'line':
        if (phase === 'answer') return 'ぴったり おなじ ながさ！ つみきは なんこ？';
        return right > left ? 'はみだしたよ。ひとつ とってみよう' : 'はしから つみきを ならべよう';
      default:
        if (phase === 'answer') return order.kind === 'blocks' ? 'つりあった！ つみきは なんこ？' : 'つりあった！ ぜんぶで なんグラム？';
        if (right > left) return 'おもすぎるみたい。ひとつ とってみよう';
        return right === 0 ? 'たいらに なるまで のせてみよう' : 'まだ ひだりが おもいよ。もっと のせよう';
    }
  }

  function drawPanel(order, phase) {
    const done = $('doneButton');
    $('guide').textContent = guideText(order, phase);
    const choices = $('choices');
    choices.className = `${phase === 'touch' ? 'tools' : 'answers'} ${order.kind}`;
    done.hidden = true;
    done.disabled = false;
    if (phase === 'thanks') return;

    if (order.kind === 'compare') {
      const many = order.things.length > 2;
      choices.replaceChildren(...order.things.map((item, i) => {
        const card = button('thing', `${Art.icon(item)}<em>${item.name}</em>`, '', () => (turn.phase === 'touch' ? placeThing(i) : reply(i)));
        card.classList.toggle('on', phase === 'touch' && turn.on.includes(i));
        card.classList.toggle('empty', turn.wrong.has(i));
        card.disabled = phase === 'answer' && turn.wrong.has(i);
        return card;
      }));
      if (many) {
        done.hidden = false;
        done.textContent = phase === 'touch' ? 'わかった！' : '⚖️ もういちど くらべる';
        done.disabled = phase === 'touch' && turn.weighed.size < order.things.length - 1;
      }
      return;
    }
    if (order.kind === 'pour') {
      choices.replaceChildren(pourButton('tool back', '➖<em>もどす</em>', -1), pourButton('tool add', `➕<em>${order.stuff}</em>`, 1));
      done.hidden = false;
      done.textContent = 'これで いいよ！';
      done.disabled = turn.amount === 0;
      return;
    }
    if (phase === 'touch') {
      const back = button('tool back', '➖<em>とる</em>', '', () => takePiece());
      back.disabled = !turn.pieces.length;
      const adds = order.kind === 'weights'
        ? order.coins.map((value) => button('tool coin', Art.weightIcon(value), `${value}グラムの おもり`, () => addPiece(value)))
        : [button('tool add', '➕<em>つみき</em>', '', () => addPiece(1))];
      if (order.kind === 'weights') adds.forEach((add) => { add.disabled = Logic.sum(turn.pieces) > order.target; });
      choices.replaceChildren(back, ...adds);
      return;
    }
    choices.replaceChildren(...order.choices.map((value) => {
      const card = button('answer', Logic.valueText(order, value), '', () => reply(value));
      card.disabled = turn.wrong.has(value);
      return card;
    }));
  }

  $('doneButton').addEventListener('click', () => {
    if (turn.order.kind === 'pour') {
      reply(turn.amount);
      return;
    }
    turn.phase = turn.phase === 'touch' ? 'answer' : 'touch';
    draw();
  });
  $('openButton').addEventListener('click', openShop);
  $('levelButton').addEventListener('click', showStart);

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

  showRoom();
});
