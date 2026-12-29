/**
 * だれが あそぶ？: 同じ端末で遊ぶ子供ごとに、記録を分けて残す。ゲームの記録は localStorage ではなく、ここを通すこと。
 *
 * さいしょの1人（p1）は、いままでと同じ名前（例: 'shopSave'）をそのまま使う。
 * 記録を写したり動かしたりしないので、引きつぎの途中で消えることがない。
 * 2人めからは、名前の前に 'player:p2:' を付ける（例: 'player:p2:shopSave'）。
 *
 * だれがいるかは 'players' に残す: { v: 1, current: 'p1', at: さいごに遊んだ時刻, list: [{ id, animal, name, resting }] }
 * 1人だけで使っている間は 'players' を作らない。記録を消す操作は用意せず、使わない子は resting（おやすみ）にする。
 * 音と言葉の設定（arenaSound・gameLanguage）は端末のものなので、分けない。
 */
const Players = (() => {
  const LIST_KEY = 'players';
  const FIRST = 'p1';
  const MAX = 6; // いっしょに えらべる人数
  const NAME_LENGTH = 8;
  const ASK_AFTER = 30 * 60 * 1000; // これより長く あいたら、だれが遊ぶか もう一度きく（ミリ秒）
  const ANIMALS = [
    ['rabbit', '🐰', 'うさぎ', 'Rabbit'], ['dog', '🐶', 'いぬ', 'Dog'], ['cat', '🐱', 'ねこ', 'Cat'],
    ['bear', '🐻', 'くま', 'Bear'], ['panda', '🐼', 'パンダ', 'Panda'], ['fox', '🦊', 'きつね', 'Fox'],
    ['frog', '🐸', 'かえる', 'Frog'], ['penguin', '🐧', 'ペンギン', 'Penguin'], ['koala', '🐨', 'コアラ', 'Koala'],
    ['lion', '🦁', 'ライオン', 'Lion'], ['pig', '🐷', 'ぶた', 'Pig'], ['chick', '🐥', 'ひよこ', 'Chick'],
  ].map(([id, emoji, ja, en]) => ({ id, emoji, ja, en }));

  const animalOf = (player) => ANIMALS.find((animal) => animal.id === player.animal);
  const cleanName = (name) => (typeof name === 'string' ? [...name.trim()].slice(0, NAME_LENGTH).join('') : '');
  /** 英語で見ているか。翻訳される前のページは lang が 'en' のことがあるので、i18n.js があれば そちらにきく */
  const isEnglish = () => (window.i18n?.getCurrentLanguage() ?? document.documentElement.lang) === 'en';
  /** あだ名がなければ どうぶつの なまえ */
  const nameOf = (player) => player.name || (isEnglish() ? animalOf(player).en : animalOf(player).ja);
  const labelOf = (player) => `${animalOf(player).emoji} ${nameOf(player)}`;

  const keyFor = (id, key) => (id === FIRST ? key : `player:${id}:${key}`);

  /** 一覧にない子の記録が残っていたら、その子も出す（一覧だけが こわれても、記録を見失わないように） */
  function idsWithRecords() {
    const ids = Object.keys(localStorage).map((key) => key.match(/^player:(p[1-9]\d*):/)?.[1]);
    return ids.filter(Boolean);
  }

  /** 保存した一覧。読めない所は直して返す。まだ1人だけなら p1 だけの一覧になる */
  function read() {
    let saved = null;
    let ids = [];
    try {
      ids = idsWithRecords();
      saved = JSON.parse(localStorage.getItem(LIST_KEY));
    } catch { /* 読めなければ、残っている記録から作り直す */ }
    const rows = saved && Array.isArray(saved.list) ? saved.list.filter((row) => row && /^p[1-9]\d*$/.test(row.id)) : [];
    const list = [];
    for (const id of new Set([FIRST, ...rows.map((row) => row.id), ...ids])) {
      const row = rows.find((r) => r.id === id) || {};
      const animal = ANIMALS.find((a) => a.id === row.animal) || ANIMALS.find((a) => !list.some((p) => p.animal === a.id)) || ANIMALS[0];
      list.push({ id, animal: animal.id, name: cleanName(row.name), resting: row.resting === true });
    }
    if (list.every((player) => player.resting)) list[0].resting = false;
    const awake = list.filter((player) => !player.resting);
    const current = (awake.find((player) => player.id === saved?.current) || awake[0]).id;
    return { v: 1, current, at: Number(saved?.at) || 0, list };
  }

  /** 保存できたら true */
  function write(state) {
    try {
      localStorage.setItem(LIST_KEY, JSON.stringify(state));
      return true;
    } catch { return false; }
  }

  // このページで遊んでいる子。ほかのタブで替わっても、このページの記録は この子のものとして残す
  let playing = read().current;

  const all = () => read().list;
  const active = () => all().filter((player) => !player.resting);
  const current = () => all().find((player) => player.id === playing);
  const isStale = (at) => Math.abs(Date.now() - at) > ASK_AFTER;

  let asked = !isStale(read().at); // だれが遊ぶか、さいきん えらんだか
  const needsChoice = () => active().length > 1 && !asked;

  function choose(id) {
    const state = read();
    if (!state.list.some((player) => player.id === id && !player.resting)) return false;
    playing = id;
    asked = true;
    return write({ ...state, current: id, at: Date.now() });
  }

  const profile = ({ animal, name }) => ({ animal, name: cleanName(name) });

  /** 子供を足す。はじめて足すときは、いままでの記録の子（first）も いっしょに決める */
  function add(player, first = null) {
    const state = read();
    if (state.list.filter((p) => !p.resting).length >= MAX) return false;
    if (first) Object.assign(state.list.find((p) => p.id === FIRST), profile(first));
    const next = Math.max(...state.list.map((p) => Number(p.id.slice(1)))) + 1;
    state.list.push({ id: `p${next}`, ...profile(player), resting: false });
    return write(state);
  }

  function edit(id, player) {
    const state = read();
    Object.assign(state.list.find((p) => p.id === id), profile(player));
    return write(state);
  }

  /** おやすみ（えらぶ画面に出さない）と、もどす。記録は どちらでも残る */
  function rest(id, resting) {
    const state = read();
    const awake = state.list.filter((p) => !p.resting).length;
    if (resting ? awake <= 1 : awake >= MAX) return false;
    state.list.find((p) => p.id === id).resting = resting;
    if (!write(state)) return false;
    playing = read().current;
    return true;
  }

  const getItem = (key) => localStorage.getItem(keyFor(playing, key));
  const setItem = (key, value) => localStorage.setItem(keyFor(playing, key), value);

  // 保存できない設定（プライベートモードなど）でも そのまま遊べるように、ゲームでは この2つを使う
  /** 記録の文字列。なければ（読めなくても）null */
  function load(key) {
    try { return getItem(key); } catch { return null; }
  }
  /** 記録を残す。残せなくても続ける */
  function save(key, text) {
    try { setItem(key, text); } catch { /* 保存できなくても遊べる */ }
  }

  /** ページに もどってきたとき。ほかのページで子供が替わっていたら、その子の記録で開き直す */
  function onReturn() {
    const state = read();
    if (state.current !== playing) window.location.reload();
    else if (state.list.length > 1) asked = !isStale(state.at);
  }
  function onLeave() {
    const state = read();
    if (asked && state.list.length > 1 && state.current === playing) write({ ...state, at: Date.now() });
  }
  window.addEventListener('pageshow', (e) => { if (e.persisted) onReturn(); });
  window.addEventListener('pagehide', onLeave);
  document.addEventListener('visibilitychange', () => (document.hidden ? onLeave() : onReturn()));

  return {
    ANIMALS, MAX, NAME_LENGTH, isEnglish, animalOf, nameOf, labelOf, keyFor, all, active, current, needsChoice, choose, add, edit, rest, getItem, setItem, load, save,
  };
})();

window.Players = Players;

// CommonJS export for Jest
if (typeof module !== 'undefined' && module.exports) module.exports = Players;
