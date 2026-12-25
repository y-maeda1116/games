/**
 * トップページの「だれが あそぶ？」の画面。記録の分け方は players.js。
 *
 * 2人以上いるときだけ、えらぶ画面と いまの子のボタンを出す。
 * 子供を足す・直す・おやすみにするのは、かけざんに答えた おとなだけ。どれも記録は消えない。
 * 子供が替わると 'playerChanged' を window に送る。
 */
(() => {
  const Players = window.Players;
  const $ = (id) => document.getElementById(id);
  const t = (key, params) => window.i18n.t(`players.${key}`, params);

  function add(parent, tag, className, text = '') {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = text;
    parent.append(element);
    return element;
  }
  function button(parent, className, text, onClick) {
    const element = add(parent, 'button', className, text);
    element.type = 'button';
    element.addEventListener('click', onClick);
    return element;
  }

  /** 画面を1つ出す。前の画面は消す */
  let dialog = null;
  function open(className, title) {
    dialog?.remove();
    dialog = document.createElement('dialog');
    dialog.className = `treasure-dialog players-dialog ${className}`;
    dialog.addEventListener('close', (e) => {
      e.target.remove();
      if (dialog === e.target) dialog = null;
    });
    add(dialog, 'h2', '', title);
    document.body.append(dialog);
    dialog.showModal();
    return dialog;
  }
  const close = () => dialog?.close();

  function showCurrent() {
    const chip = $('player-button');
    chip.hidden = Players.active().length < 2;
    $('player-name').textContent = Players.labelOf(Players.current());
  }
  function changed() {
    showCurrent();
    window.dispatchEvent(new Event('playerChanged'));
  }

  // ---- だれが あそぶ？ ----

  function openPicker() {
    const box = open('pick', t('who'));
    const list = add(box, 'div', 'player-list');
    for (const player of Players.active()) {
      const card = button(list, 'player-card', '', () => {
        Players.choose(player.id);
        close();
        changed();
        window.scrollTo(0, 0); // えらんだ子の なまえと ぼうけんが見えるように
      });
      add(card, 'span', 'player-emoji', Players.animalOf(player).emoji).setAttribute('aria-hidden', 'true');
      add(card, 'span', '', Players.nameOf(player));
      if (player.id === Players.current().id) card.setAttribute('aria-current', 'true');
    }
  }

  // ---- おとなの ひと ----

  /** かけざんに答えたら onPass へ */
  function openGate(onPass) {
    const box = open('gate', t('adult'));
    const a = 12 + Math.floor(Math.random() * 8);
    const b = 6 + Math.floor(Math.random() * 4);
    const form = add(box, 'form', '');
    const label = add(form, 'label', '', t('gate'));
    add(label, 'span', 'gate-question', `${a} × ${b} =`);
    const input = add(label, 'input', 'player-input');
    input.inputMode = 'numeric';
    input.autocomplete = 'off';
    const note = add(form, 'p', 'player-note');
    note.setAttribute('role', 'status');
    add(form, 'button', 'treasure-button', t('next'));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      // 全角の数字でも答えられるようにする
      if (Number(input.value.normalize('NFKC')) === a * b) {
        onPass();
        return;
      }
      input.value = '';
      note.textContent = t('gateAgain');
    });
    button(box, 'player-back', t('back'), close);
  }

  /** どうぶつと あだ名を きめる。taken は ほかの子が使っている どうぶつ */
  function openForm({ title, lead, player, taken, onSave, onBack }) {
    const box = open('edit', title);
    if (lead) add(box, 'p', '', lead);
    const form = add(box, 'form', '');
    let animal = player?.animal || Players.ANIMALS.find(({ id }) => !taken.includes(id)).id;
    const choices = add(form, 'div', 'animal-list');
    for (const { id, emoji } of Players.ANIMALS) {
      const choice = button(choices, 'animal', emoji, () => {
        animal = id;
        [...choices.children].forEach((other) => other.setAttribute('aria-pressed', String(other === choice)));
      });
      choice.setAttribute('aria-label', Players.nameOf({ animal: id }));
      choice.setAttribute('aria-pressed', String(id === animal));
      choice.disabled = taken.includes(id);
    }
    const label = add(form, 'label', '', t('nickname'));
    const input = add(label, 'input', 'player-input');
    input.maxLength = Players.NAME_LENGTH;
    input.autocomplete = 'off';
    input.value = player?.name || '';
    add(form, 'p', 'player-note', t('nicknameNote'));
    const error = add(form, 'p', 'player-error');
    error.setAttribute('role', 'alert');
    add(form, 'button', 'treasure-button', t('ok'));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (onSave({ animal, name: input.value }) === false) error.textContent = t('saveError');
    });
    button(box, 'player-back', t('back'), onBack);
  }

  /** ほかの子が使っている どうぶつ。足りなくなったら、おやすみの子の どうぶつは また えらべる */
  function animalsExcept(id) {
    const taken = (players) => players.filter((player) => player.id !== id).map((player) => player.animal);
    const every = taken(Players.all());
    return new Set(every).size < Players.ANIMALS.length ? every : taken(Players.active());
  }

  /** はじめて足すとき: いままでの記録が だれのものかを先に決める。さいごまで決めるまで 何も変えない */
  function openFirst(first = null) {
    openForm({
      title: t('firstTitle'),
      lead: t('firstLead'),
      player: first,
      taken: [],
      onBack: close,
      onSave: (player) => openAdd(player),
    });
  }

  function openAdd(first = null) {
    openForm({
      title: t('addTitle'),
      lead: t('addLead'),
      player: null,
      taken: first ? [first.animal] : animalsExcept(null),
      onBack: () => (first ? openFirst(first) : openManage()),
      onSave(player) {
        if (!Players.add(player, first)) return false;
        showCurrent();
        openManage();
        return true;
      },
    });
  }

  function openManage() {
    if (Players.all().length === 1) {
      openFirst();
      return;
    }
    const box = open('manage', t('manage'));
    const list = add(box, 'div', 'manage-list');
    const awake = Players.active().length;
    for (const player of Players.all()) {
      const row = add(list, 'div', `manage-row${player.resting ? ' resting' : ''}`);
      add(row, 'span', 'manage-name', Players.labelOf(player));
      const action = (key, onClick) => {
        const element = button(row, 'manage-button', t(key), onClick);
        element.setAttribute('aria-label', `${Players.nameOf(player)} ${t(key)}`);
        return element;
      };
      const rest = (resting) => {
        const before = Players.current().id;
        if (!Players.rest(player.id, resting)) return;
        showCurrent();
        if (Players.current().id !== before) changed();
        openManage();
      };
      if (player.resting) {
        action('wake', () => rest(false)).disabled = awake >= Players.MAX;
        continue;
      }
      action('edit', () => openForm({
        title: t('edit'),
        player,
        taken: animalsExcept(player.id),
        onBack: openManage,
        onSave(next) {
          if (!Players.edit(player.id, next)) return false;
          showCurrent();
          openManage();
          return true;
        },
      }));
      action('rest', () => rest(true)).disabled = awake <= 1;
    }
    button(box, 'manage-button', `＋ ${t('add')}`, () => openAdd()).disabled = awake >= Players.MAX;
    add(box, 'p', 'player-note', t('manageNote'));
    button(box, 'treasure-button', t('close'), () => (Players.active().length > 1 ? openPicker() : close()));
  }

  function askIfNeeded() {
    if (!dialog && Players.needsChoice()) openPicker();
  }

  showCurrent();
  $('player-button').addEventListener('click', openPicker);
  $('players-setup').addEventListener('click', () => openGate(openManage));
  $('parents-button').addEventListener('click', () => openGate(() => {
    close(); // もどってきたときに、計算の画面が のこらないように
    window.location.href = 'parents/';
  }));
  window.addEventListener('languageChanged', showCurrent);
  // 翻訳の用意ができたら home.js が呼ぶ。そのあとは もどってきたときにも たしかめる
  window.PlayerPicker = {
    start() {
      showCurrent();
      askIfNeeded();
      window.addEventListener('pageshow', askIfNeeded);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) askIfNeeded(); });
    },
  };
})();
