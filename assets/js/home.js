/* トップページ: スタンプ、きょうの ぼうけん、たからの ちず。きまりは adventure.js */
(() => {
  const Adventure = window.Adventure;
  const $ = (id) => document.getElementById(id);
  const t = (key, params) => window.i18n.t(`adventure.${key}`, params);
  const cards = [...document.querySelectorAll('.game-card')];
  const hrefOf = (game) => `games/${game}/`;

  let ready = false; // 翻訳を読み終わったか
  let state = Adventure.load();

  function add(parent, tag, className, text = '') {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = text;
    parent.append(element);
    return element;
  }

  // ---- スタンプ ----

  function showStamps() {
    const stamps = Adventure.readStamps();
    const done = cards.filter((card) => stamps.has(card.getAttribute('href')));
    cards.forEach((card) => card.classList.toggle('played', done.includes(card)));
    $('stamp-count').textContent = `${done.length} / ${cards.length}`;
    $('all-stamps').hidden = done.length < cards.length;
  }

  // ---- きょうの ぼうけん ----

  /** 下にならぶカードと同じ絵と なまえで、きょうの3つを出す */
  function showGames() {
    $('adventure-games').replaceChildren(...state.games.map((game) => {
      const card = cards.find((c) => c.getAttribute('href') === hrefOf(game));
      const link = document.createElement('a');
      link.href = hrefOf(game);
      link.className = 'adventure-card';
      link.classList.toggle('played', state.done.includes(game));
      link.style.cssText = card.style.cssText;
      link.append(...['.game-icon', '.game-title'].map((part) => card.querySelector(part).cloneNode(true)));
      return link;
    }));
  }

  function message() {
    const left = state.games.length - state.done.length;
    if (state.chests > 0) return t('ready');
    if (left === 0) return t('tomorrow');
    return state.done.length === 0 ? t('start') : t('left', { count: left });
  }

  function showAdventure() {
    showGames();
    const chest = $('chest');
    chest.classList.toggle('ready', state.chests > 0);
    chest.classList.toggle('open', state.chests === 0 && Adventure.isComplete(state));
    if (!ready) return;
    $('adventure-message').textContent = message();
    chest.setAttribute('aria-label', `${t('chest')} ${message()}`);
  }

  function refresh() {
    state = Adventure.load();
    showStamps();
    showAdventure();
  }

  // ---- たからばこと ちず ----

  function openDialog(className) {
    const dialog = document.createElement('dialog');
    dialog.className = `treasure-dialog ${className}`;
    dialog.addEventListener('close', () => dialog.remove());
    document.body.append(dialog);
    return dialog;
  }

  const textOf = (id, part) => t(`treasures.${id}.${part}`);

  function openChest() {
    state = Adventure.load();
    const treasure = Adventure.openChest(state);
    if (!treasure) {
      // まだ あかないときは、箱をゆらして あといくつかを もう一度見せる
      showAdventure();
      if ($('chest').classList.contains('open')) return;
      $('chest').classList.remove('shake');
      requestAnimationFrame(() => $('chest').classList.add('shake'));
      return;
    }
    Adventure.save(state);
    showAdventure();
    const dialog = openDialog('found');
    const place = t(`places.${treasure.place}`);
    add(dialog, 'p', 'found-lead', treasure.shiny ? t('foundShiny') : t('found'));
    add(dialog, 'div', `found-emoji${treasure.shiny ? ' shiny' : ''}`, treasure.emoji).setAttribute('aria-hidden', 'true');
    add(dialog, 'h2', '', textOf(treasure.id, 'name'));
    add(dialog, 'p', '', textOf(treasure.id, 'text'));
    if (treasure.last) add(dialog, 'p', 'found-place', t('placeDone', { place }));
    add(dialog, 'button', 'treasure-button', t('toMap')).addEventListener('click', () => {
      dialog.close();
      openMap(treasure.id);
    });
    dialog.showModal();
  }

  /** たからの ちず。latest は、いま見つけた たからの id */
  function openMap(latest = null) {
    const dialog = openDialog('map');
    add(dialog, 'h2', '', `🗺️ ${t('map')}`);
    const note = add(dialog, 'p', 'map-note', t('mapHint'));
    note.setAttribute('role', 'status');
    const list = add(dialog, 'div', 'map-places');
    let reached = true; // つぎに行く ばしょまで なまえを見せる
    let focus = null;
    for (const place of Adventure.mapOf(state.treasures)) {
      const found = place.treasures.filter((treasure) => treasure.found > 0).length;
      const section = add(list, 'section', `map-place ${reached ? place.id : 'locked'}`);
      add(section, 'h3', '', reached ? `${place.icon} ${t(`places.${place.id}`)} ${found} / ${place.treasures.length}` : `🔒 ${t('locked')}`);
      if (reached) {
        const row = add(section, 'div', 'map-row');
        for (const treasure of place.treasures) {
          const slot = add(row, 'button', 'map-slot', treasure.found ? treasure.emoji : '？');
          slot.disabled = !treasure.found;
          slot.setAttribute('aria-label', treasure.found ? textOf(treasure.id, 'name') : t('hidden'));
          slot.classList.toggle('shiny', treasure.found === 2);
          const tell = () => {
            list.querySelectorAll('.chosen').forEach((other) => other.classList.remove('chosen'));
            slot.classList.add('chosen');
            note.textContent = `${treasure.emoji} ${textOf(treasure.id, 'name')}\n${textOf(treasure.id, 'text')}`;
          };
          slot.addEventListener('click', tell);
          if (treasure.id === latest) {
            tell();
            slot.classList.add('new');
            focus = slot;
          }
        }
      }
      reached = reached && found === place.treasures.length;
    }
    add(dialog, 'button', 'treasure-button', t('close')).addEventListener('click', () => dialog.close());
    dialog.showModal();
    if (focus) focus.scrollIntoView({ block: 'center' });
  }

  $('chest').addEventListener('click', openChest);
  $('map-button').addEventListener('click', () => { if (ready) openMap(); });
  window.addEventListener('pageshow', refresh); // もどるボタンで帰ってきたときも
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); }); // 開いたまま つぎの日になったときも
  window.addEventListener('languageChanged', refresh);
  window.addEventListener('playerChanged', refresh);
  document.addEventListener('DOMContentLoaded', async () => {
    showGames(); // 翻訳される前に ならべておく
    await window.i18n.init();
    ready = true;
    refresh();
    window.PlayerPicker.start();
  });
})();
