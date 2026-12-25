/* おみせやさん: 画面。絵は art.js、ルールは logic.js、お客さんは きせかえの art.js */
document.addEventListener('DOMContentLoaded', () => {
  const Logic = window.ShopLogic;
  const Art = window.ShopArt;
  const Dress = window.DressArt;
  const { sound, tune } = window.Kids.setup();
  const SAVE_KEY = 'shopSave';
  const TRAY_MAX = 24;
  const LEVEL_CARDS = new Map([
    ['easy', ['🐣', 'かんたん', '1えん・5えんを かぞえる']],
    ['medium', ['🐰', 'ふつう', '10えん・100えんで おつり']],
    ['hard', ['🦁', 'むずかしい', '100えん・1000えんの けいさん']],
  ]);

  const $ = (id) => document.getElementById(id);
  const pick = (list) => list.at(Math.floor(Math.random() * list.length));
  const yen = (n) => `${n}えん`;

  function load() {
    try { return window.Players.getItem(SAVE_KEY); } catch { return null; }
  }
  function save() {
    try { window.Players.setItem(SAVE_KEY, JSON.stringify(state)); } catch { /* 保存できなくても続ける */ }
  }

  const state = Logic.restore(load());
  let day = null; // { shelf, orders, index, clean }
  let turn = null; // { order, phase, taken: Map(なまえ → こ), tray, misses, lookedFor }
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
    if (label) element.setAttribute('aria-label', label);
    element.addEventListener('click', onTap);
    return element;
  }

  // ---- はじめ・お店・プレゼント ----

  function showStart() {
    const now = state.level && Logic.rangeOf(state.level).id;
    $('levels').replaceChildren(...[...LEVEL_CARDS].map(([id, [icon, name, note]]) => {
      const card = button('level-card', `<span>${icon}</span><b>${name}</b><small>${note}</small>`, '', () => {
        Logic.choose(state, id);
        save();
        sound(520, 780, 0.12);
        showShop();
      });
      card.setAttribute('aria-pressed', String(id === now));
      return card;
    }));
    show('start');
  }

  function showShop() {
    if (state.level === null) return showStart();
    if (state.gifts.length) return showGifts();
    drawShop();
    show('shop');
    const grown = Logic.grow(state);
    if (!grown) return undefined;
    save();
    tune(523, 659, 784, 1047, 1319);
    window.Kids.celebrate({
      emoji: '🎊',
      title: 'おみせが おおきく なったよ！',
      text: `「${grown.name}」に なった！\nあたらしい しなもの\n${grown.goods.map((g) => g.emoji).join(' ')}`,
      button: 'みてみる ▶',
      onNext: () => {
        showShop();
        $('town').querySelector('svg').classList.add('pop');
      },
    });
    return undefined;
  }

  function drawShop() {
    const need = Logic.needForNext(state);
    $('stageName').textContent = Logic.STAGES.at(state.stage - 1).name;
    $('sales').textContent = `うりあげ 💰${state.sales}`;
    $('next').textContent = need === null ? 'いちばん おおきい おみせだよ！ 👑' : `あと 💰${need}で おおきく なるよ`;
    $('town').innerHTML = Art.shop(state.stage);
    $('town').append(...state.decorations.map((emoji) => {
      const [left, top] = Art.SPOTS.get(emoji);
      const item = make('span', 'decoration', emoji);
      item.setAttribute('aria-hidden', 'true');
      item.style.left = `${left}%`;
      item.style.top = `${top}%`;
      return item;
    }));
  }

  function showGifts() {
    $('gifts').replaceChildren(...state.gifts.map((gift) => button('gift-card', gift, 'これに する', () => {
      if (!state.gifts.length) return;
      Logic.takeGift(state, gift);
      save();
      tune(659, 784, 988);
      showShop();
    })));
    show('gift');
  }

  // ---- お客さん ----

  function randomOutfit() {
    const slots = [['top', 1], ['bottom', 0.5], ['hat', 0.6], ['face', 0.3]];
    return new Map(slots.filter(([, chance]) => Math.random() < chance).map(([slot]) => [slot, {
      item: pick(Dress.ITEMS.filter((i) => i.slot === slot)).id, color: pick(Dress.COLORS).id,
    }]));
  }

  function openShop() {
    day = { ...Logic.createDay(state), index: 0, clean: 0, friend: null };
    tune(784, 659);
    show('play');
    nextCustomer();
  }

  function nextCustomer() {
    if (day.index >= Logic.CUSTOMERS) return closeShop();
    turn = { order: day.orders.at(day.index), phase: 'pick', taken: new Map(), tray: [], misses: 0, lookedFor: null };
    day.friend = pick(Dress.FRIENDS.filter((f) => f.id !== day.friend)).id;
    $('customer').innerHTML = Dress.drawFriend(day.friend, randomOutfit());
    $('customer').className = 'walk-in';
    say(Logic.orderText(turn.order));
    draw();
    return undefined;
  }

  function closeShop() {
    const { levelUp } = Logic.endDay(state, day.clean);
    save();
    tune(523, 659, 784, 1047);
    window.Kids.celebrate({
      emoji: '💰',
      title: 'きょうも おつかれさま！',
      text: `${Logic.CUSTOMERS}にんの おきゃくさんが よろこんだよ！${levelUp ? '\nけいさん めいじん！ つぎは すこし むずかしいよ' : ''}`,
      button: 'つぎへ ▶',
      onNext: showShop,
    });
  }

  function say(text) {
    said = text;
    $('speech').textContent = text;
  }

  function hop(className = 'hop') {
    $('customer').className = '';
    void $('customer').offsetWidth; // アニメーションを はじめから やりなおす
    $('customer').className = className;
  }

  // ---- 1: しなものを とる ----

  function takeGood(good) {
    if (turn.phase !== 'pick') return;
    const { order, taken } = turn;
    const line = order.lines.find((l) => l.name === good.name);
    const count = taken.get(good.name) || 0;
    if (!line || count >= line.count) {
      sound(330, 300, 0.12);
      const wanted = order.lines.find((l) => (taken.get(l.name) || 0) < l.count);
      turn.lookedFor = wanted.name;
      say(line ? `${good.name}は もう だいじょうぶ！ つぎは ${wanted.name}を おねがい` : `それは ${good.name}だよ。${wanted.name}は どれかな？`);
      draw();
      return;
    }
    taken.set(good.name, count + 1);
    turn.lookedFor = null;
    sound(520, 780, 0.1);
    if (order.lines.every((l) => taken.get(l.name) === l.count)) startPaying();
    else {
      say(Logic.orderText(order));
      draw();
    }
  }

  // ---- 2: お金 ----

  function startPaying() {
    const { order } = turn;
    turn.phase = 'pay';
    say(order.kind === 'change' ? `${yen(order.paid)}で おねがいします。おつりを ください` : 'おさいふから ちょうど とってね');
    draw();
  }

  function putMoney(value, index) {
    if (turn.phase !== 'pay' || turn.tray.length >= TRAY_MAX) return;
    turn.tray.push({ value, index });
    sound(880, 1100, 0.07);
    draw();
  }
  function takeBack(place) {
    if (turn.phase !== 'pay') return;
    turn.tray.splice(place, 1);
    sound(660, 520, 0.07);
    draw();
  }

  const given = () => Logic.sum(turn.tray.map((c) => c.value));

  function finish() {
    if (turn.phase !== 'pay' || !turn.tray.length) return;
    const { order } = turn;
    if (given() !== order.target) {
      turn.misses += 1;
      sound(392, 440, 0.15);
      say(Logic.hintText(order, given(), turn.misses));
      hop('nod');
      draw();
      return;
    }
    turn.phase = 'thanks';
    if (turn.misses === 0) day.clean += 1;
    window.PlayLog?.answer(`shop.${order.kind}`, turn.misses === 0);
    day.index += 1;
    state.sales += 1;
    save();
    tune(784, 988, 1175);
    say(pick(['ありがとう！ また くるね！', 'わーい！ うれしいな！', 'ぴったり！ ありがとう！', 'すてきな おみせだね！']));
    hop();
    draw();
    const now = day;
    setTimeout(() => { if (now === day) nextCustomer(); }, 2200);
  }

  // ---- えがく ----

  function draw() {
    const { order, phase, taken, tray, misses } = turn;
    $('play').dataset.phase = phase;
    $('queue').textContent = Array.from({ length: Logic.CUSTOMERS }, (_, i) => (i < day.index ? '💰' : '🙂')).join(' ');
    $('queue').setAttribute('aria-label', `${Logic.CUSTOMERS}にんの うち ${day.index}にん おわったよ`);

    $('bag').replaceChildren(...order.lines.flatMap((l) => Array.from({ length: taken.get(l.name) || 0 }, () => make('span', 'good', `${l.emoji}<small>${yen(l.price)}</small>`))));
    if (phase === 'pick' && !taken.size) $('bag').append(make('span', 'empty', 'ここに しなものを おくよ'));
    $('receipt').innerHTML = phase === 'pick' ? '' : receiptHtml(order, phase, misses);

    $('tray').replaceChildren(...tray.map((c, i) => button('money', Art.money(c.value), `${yen(c.value)} もどす`, () => takeBack(i))));
    if (phase === 'pay' && !tray.length) $('tray').append(make('span', 'empty', order.kind === 'change' ? 'ここに おつりを おくよ' : 'ここに おかねを おくよ'));

    drawChoices();
    // お金が多いときは 小さく ならべて、ボタンが 画面から はみ出さないように する
    $('tray').classList.toggle('many', tray.length > 6);
    $('choices').classList.toggle('many', phase !== 'pick' && order.coins.length > 12);
    $('doneButton').disabled = !tray.length;
  }

  const moneyTag = (n) => `<b>${yen(n)}</b>`;

  /** 合計は、しなものが1つなら はじめから、足し算のときは こたえられなかったら 見せる */
  function receiptHtml(order, phase, misses) {
    const single = order.lines.length === 1 && order.lines.at(0).count === 1;
    const total = moneyTag(order.total);
    if (phase === 'thanks') {
      return order.kind === 'change' ? `${moneyTag(order.paid)} − ${total} ＝ おつり ${moneyTag(order.target)}` : `ぴったり ${total}！`;
    }
    const known = single || misses > 0 ? `ぜんぶで ${total}` : 'ぜんぶで いくら？';
    if (order.kind === 'exact') return known;
    const paid = `<span class="paid"><span role="img" aria-label="${yen(order.paid)}">${Art.money(order.paid)}</span>もらったよ</span>`;
    const steps = misses < 2 ? '' : `<span class="steps">${order.total}${Logic.countUp(order.total, order.paid)
      .map(([add, next]) => ` <i>＋${add}</i> → ${next}`).join('')}</span>`;
    return `${paid}<span>${known}</span>${steps}`;
  }

  function drawChoices() {
    const { order, phase, tray, misses, lookedFor } = turn;
    const guides = new Map([
      ['pick', 'よんで、タッチして とってね'],
      ['pay', order.kind === 'change' ? 'レジの おかね（なんかいでも つかえるよ）' : 'おきゃくさんの さいふ'],
      ['thanks', ''],
    ]);
    const counting = phase === 'pay' && tray.length > 0 && (state.level <= 2 || misses > 0);
    $('guide').innerHTML = counting ? `いま おいた おかね ${moneyTag(given())}` : guides.get(phase);
    $('choices').className = phase === 'pick' ? 'shelf' : 'coins';
    if (phase === 'pick') {
      $('choices').replaceChildren(...day.shelf.map((good) => {
        const card = button('shelf-good', `<span>${good.emoji}</span><em>${good.name}</em><b>${yen(good.price)}</b>`, '', () => takeGood(good));
        card.classList.toggle('look', good.name === lookedFor);
        return card;
      }));
      return;
    }
    const used = new Set(tray.map((c) => c.index));
    $('choices').replaceChildren(...order.coins.map((value, i) => {
      const coin = button('money', Art.money(value), yen(value), () => putMoney(value, order.kind === 'change' ? null : i));
      coin.disabled = phase === 'thanks' || used.has(i);
      return coin;
    }));
  }

  $('openButton').addEventListener('click', openShop);
  $('levelButton').addEventListener('click', showStart);
  $('doneButton').addEventListener('click', finish);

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

  showShop();
});
