/* きせかえ: 画面。絵は art.js、ルールは logic.js */
document.addEventListener('DOMContentLoaded', () => {
  const Art = window.DressArt;
  const Logic = window.DressLogic;
  const { sound, tune } = window.Kids.setup();
  const SAVE_KEY = 'dressUpSave';

  // things は [絵, 左から%, 上から%]
  const PLACES = [
    { name: 'にわ', sky: '#cdeeff', land: '#a9dc8f', things: [['☀️', 6, 6], ['🌳', 3, 48], ['🌷', 14, 82], ['🌻', 70, 80]] },
    { name: 'うみ', sky: '#aee3ff', land: '#ffe6a8', things: [['⛅', 6, 8], ['🌴', 3, 46], ['🐚', 12, 84], ['🦀', 72, 84]] },
    { name: 'ゆきの まち', sky: '#cdd8f5', land: '#ffffff', things: [['❄️', 8, 10], ['🎄', 3, 46], ['⛄', 70, 74], ['❄️', 20, 28]] },
    { name: 'よぞら', sky: '#4a4d91', land: '#7a7cc0', things: [['🌙', 6, 8], ['⭐', 22, 26], ['🚀', 4, 50], ['✨', 72, 82]] },
    { name: 'おしろ', sky: '#ffdcec', land: '#f7b7cf', things: [['🏰', 3, 40], ['🌈', 5, 8], ['🎀', 14, 82], ['💎', 72, 82]] },
  ];

  const $ = (id) => document.getElementById(id);
  const load = () => {
    try { return window.Players.getItem(SAVE_KEY); } catch { return null; }
  };
  const save = () => {
    try { window.Players.setItem(SAVE_KEY, Logic.serialize(state)); } catch { /* 保存できなくても続ける */ }
  };

  const state = Logic.restore(load());
  let slot = 'hat';
  let color = 'red';
  let party = false; // おいわいの とちゅう

  function button(label, pressed, html, onTap) {
    const element = document.createElement('button');
    element.setAttribute('aria-label', label);
    element.setAttribute('aria-pressed', String(pressed));
    element.innerHTML = html;
    element.addEventListener('click', onTap);
    return element;
  }

  function showStage() {
    const place = PLACES.at(state.place % PLACES.length);
    $('stage').style.setProperty('--sky', place.sky);
    $('stage').style.setProperty('--land', place.land);
    $('scenery').replaceChildren(...place.things.map(([emoji, left, top]) => {
      const span = document.createElement('span');
      span.textContent = emoji;
      span.style.left = `${left}%`;
      span.style.top = `${top}%`;
      return span;
    }));
    $('friend').innerHTML = Art.drawFriend(state.friend, state.outfit);
  }

  function showWish() {
    const words = Logic.wishWords(state.wish);
    const parts = words.flatMap((word, i) => {
      const b = document.createElement('b');
      b.textContent = word;
      b.classList.toggle('done', Logic.isDone(state, state.wish.at(i)));
      return i < words.length - 1 ? [b, 'と'] : [b, 'が いいな！'];
    });
    $('wish').replaceChildren('💭', ...parts);
    $('stars').textContent = `⭐${state.stars}`;
  }

  function showCloset() {
    const worn = state.outfit.get(slot);
    $('tabs').replaceChildren(...Art.SLOTS.map((s) => button(s.name, s.id === slot, s.icon, () => {
      slot = s.id;
      showCloset();
    })));
    $('items').replaceChildren(...Art.ITEMS.filter((i) => i.slot === slot).map((item) => {
      const open = Logic.isOpen(state, item);
      const element = button(open ? item.name : 'おねがいを かなえると もらえるよ', worn?.item === item.id,
        open ? Art.drawItem(item.id, color) : '🎁', () => wear(item.id));
      element.disabled = !open;
      return element;
    }));
    $('colors').replaceChildren(...Art.COLORS.map((c) => {
      const element = button(c.word, c.id === color, '', () => paint(c.id));
      element.style.setProperty('--color', c.code);
      return element;
    }));
  }

  function changed() {
    save();
    showStage();
    showWish();
    showCloset();
  }

  function hop() {
    $('friend').classList.remove('jump');
    void $('friend').offsetWidth; // アニメーションを はじめから やりなおす
    $('friend').classList.add('jump');
  }

  function wear(id) {
    if (party) return;
    Logic.wear(state, id, color);
    sound(520, 780, 0.12);
    hop();
    checkWish();
  }

  /** 色をえらぶ。いま着ているものが あれば、その色もかわる */
  function paint(id) {
    if (party) return;
    color = id;
    const worn = state.outfit.get(slot);
    if (worn && worn.color !== id) Logic.wear(state, worn.item, id);
    sound(620, 700, 0.08);
    checkWish();
  }

  function checkWish() {
    changed();
    if (!Logic.isGranted(state)) return;
    party = true;
    hop();
    tune(523, 659, 784, 1047);
    const { name } = Art.FRIENDS.find((f) => f.id === state.friend);
    const gift = Logic.grant(state);
    save();
    setTimeout(() => window.Kids.celebrate({
      emoji: gift ? '🎁' : '💖',
      title: 'ありがとう！',
      text: `${name}さん おおよろこび！\n${gift ? `「${gift.name}」を もらったよ！` : `ほしが ${state.stars}こに なったよ！`}`,
      button: 'つぎの おねがい ▶',
      onNext: () => {
        party = false;
        changed();
      },
    }), 900);
  }

  $('friendButton').addEventListener('click', () => {
    const next = Art.FRIENDS.findIndex((f) => f.id === state.friend) + 1;
    state.friend = Art.FRIENDS.at(next % Art.FRIENDS.length).id;
    sound(440, 660, 0.12);
    save();
    showStage();
    hop();
  });
  $('placeButton').addEventListener('click', () => {
    state.place = (state.place + 1) % PLACES.length;
    sound(440, 550, 0.12);
    save();
    showStage();
  });
  $('resetButton').addEventListener('click', () => {
    if (party) return;
    state.outfit.clear();
    changed();
  });

  changed();
});
