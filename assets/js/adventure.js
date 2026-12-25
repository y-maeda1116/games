/**
 * きょうの ぼうけん: 毎日の3つのゲームと、ごほうびの たから（DOM に依存しない）。
 *
 * 3つは GROUPS の それぞれから1つずつ、日付だけで決まる。1まわりする間に、どのゲームも1回ずつ出る。
 * 3つ遊ぶと たからばこが1つ もらえる。あけるまで何日でも待ち、休んでも へるものはない。
 * まいにち たまごクイズは、それだけで毎日のお楽しみがあるので入れない。
 * 新しいゲームを足したら GROUPS のどれかに入れる（入れ忘れると adventure.test.js が落ちる）。
 * 保存は players.js を通し、子供ごとに分かれる。
 * 日付は 'YYYY-MM-DD' の文字列で受け取る。
 */
const Adventure = (() => {
  const SAVE_KEY = 'adventure';
  const STAMP_KEY = 'playedGames';
  const GROUPS = [
    // ことば・かず・ちずなど、しることが ふえる
    ['word_train', 'shop', 'story', 'japan_map', 'shape_puzzle', 'animal_explorer', 'weather'],
    // じっくり かんがえる
    ['robot', 'puzzle', 'othello', 'spot_the_difference', 'shogi', 'matching', 'measure'],
    // つくる・おと・うごき
    ['drawing', 'whack_a_mole', 'rhythm', 'hole', 'dress_up', 'snake'],
  ];
  // なまえと せつめいは assets/lang/*.json の adventure.places と adventure.treasures
  const PLACES = [
    { id: 'sea', icon: '🌊', treasures: [['shell', '🐚'], ['yacht', '⛵'], ['anchor', '⚓'], ['compass', '🧭'], ['telescope', '🔭'], ['key', '🗝️']] },
    { id: 'forest', icon: '🌲', treasures: [['chestnut', '🌰'], ['maple', '🍁'], ['clover', '🍀'], ['honey', '🍯'], ['flashlight', '🔦'], ['bell', '🔔']] },
    { id: 'ancient', icon: '🏜️', treasures: [['bone', '🦴'], ['pot', '🏺'], ['scroll', '📜'], ['hourglass', '⏳'], ['crystal', '🔮'], ['crown', '👑']] },
    { id: 'snow', icon: '🏔️', treasures: [['snowflake', '❄️'], ['scarf', '🧣'], ['gloves', '🧤'], ['skates', '⛸️'], ['sled', '🛷'], ['diamond', '💎']] },
    { id: 'space', icon: '🌌', treasures: [['cloud', '☁️'], ['kite', '🪁'], ['moon', '🌙'], ['comet', '☄️'], ['saturn', '🪐'], ['rocket', '🚀']] },
  ].map((place) => ({ ...place, treasures: place.treasures.map(([id, emoji]) => ({ id, emoji })) }));
  const TREASURES = PLACES.flatMap((place) => place.treasures.map((treasure) => ({ ...treasure, place: place.id })));

  /** その土地の日付。夜中の0時で つぎの日になる */
  const dayOf = (date) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  const isDay = (d) => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d);

  /** 同じ seed なら いつも同じ順になる まぜ方 */
  function shuffled(items, seed) {
    let s = seed >>> 0;
    const random = () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let n = Math.imul(s ^ (s >>> 15), s | 1);
      n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
      return ((n ^ (n >>> 14)) >>> 0) / 2 ** 32;
    };
    const rest = [...items];
    return items.map(() => rest.splice(Math.floor(random() * rest.length), 1)[0]);
  }

  /** その日の3つ。つぎの まわりに入っても、2日続けて同じゲームにはならない */
  function pickGames(day) {
    const number = Math.floor(Date.parse(`${day}T00:00:00Z`) / 86400000);
    return GROUPS.map((group, g) => {
      const round = Math.floor(number / group.length);
      const orderOf = (r) => shuffled(group, r * GROUPS.length + g);
      const order = orderOf(round);
      if (order[0] === orderOf(round - 1).at(-1)) order.splice(0, 2, order[1], order[0]);
      return order.at(number - round * group.length);
    });
  }

  const newDay = (day) => ({ day, games: pickGames(day), done: [] });
  const isCount = (n) => Number.isInteger(n) && n >= 0;

  /**
   * 保存した文字列から戻し、日付が変わっていれば きょうの3つにする。
   * 3つは保存しておく。その日のうちにゲームが増えても、えらんだ3つが変わらないようにするため。
   */
  function restore(text, today) {
    const state = { v: 1, ...newDay(today), chests: 0, treasures: 0 };
    let saved;
    try { saved = JSON.parse(text); } catch { return state; }
    if (!saved || typeof saved !== 'object' || saved.v !== 1) return state;
    if (isCount(saved.chests)) state.chests = saved.chests;
    if (isCount(saved.treasures)) state.treasures = saved.treasures;
    const { games, done } = saved;
    const known = Array.isArray(games) && games.length === GROUPS.length && new Set(games).size === games.length
      && games.every((id) => GROUPS.flat().includes(id));
    if (isDay(saved.day) && saved.day === today && known) {
      state.games = [...games];
      state.done = Array.isArray(done) ? games.filter((id) => done.includes(id)) : [];
    }
    return state;
  }

  const isComplete = (state) => state.done.length === state.games.length;

  /** ゲームを遊んだとき。きょうの3つの どれかで、はじめてなら true */
  function play(state, game) {
    if (!state.games.includes(game) || state.done.includes(game)) return false;
    state.done.push(game);
    if (isComplete(state)) state.chests += 1;
    return true;
  }

  /** たからばこを あける。30こ そろったら、2まわりめからは きらきらの たからになる */
  function openChest(state) {
    if (state.chests === 0) return null;
    const index = state.treasures % TREASURES.length;
    const shiny = state.treasures >= TREASURES.length;
    state.chests -= 1;
    state.treasures += 1;
    return { ...TREASURES.at(index), shiny, last: (index + 1) % PLACES[0].treasures.length === 0 };
  }

  /** ちずに ならべる たから。found は 0（まだ）、1（みつけた）、2（きらきら） */
  function mapOf(count) {
    const total = TREASURES.length;
    const foundAt = (index) => Math.min(2, Math.floor(count / total) + (count % total > index ? 1 : 0));
    return PLACES.map((place) => ({
      ...place,
      treasures: place.treasures.map((treasure) => ({
        ...treasure, found: foundAt(TREASURES.findIndex((other) => other.id === treasure.id)),
      })),
    }));
  }

  const read = (key) => { try { return window.Players.getItem(key); } catch { return null; } };
  const write = (key, value) => { try { window.Players.setItem(key, JSON.stringify(value)); } catch { /* 保存できなくても遊べる */ } };

  const load = () => restore(read(SAVE_KEY), dayOf(new Date()));
  const save = (state) => write(SAVE_KEY, state);

  /** あそんだゲームのスタンプ（トップページのカードの href と同じ形で残す） */
  function readStamps() {
    try {
      const list = JSON.parse(read(STAMP_KEY));
      return new Set(Array.isArray(list) ? list : []);
    } catch { return new Set(); }
  }
  /** スタンプをおす。はじめてなら true */
  function addStamp(game) {
    const stamps = readStamps();
    const href = `games/${game}/`;
    if (stamps.has(href)) return false;
    write(STAMP_KEY, [...stamps, href]);
    return true;
  }

  return {
    GROUPS, PLACES, TREASURES, dayOf, pickGames, restore, isComplete, play, openChest, mapOf, load, save, readStamps, addStamp,
  };
})();

// CommonJS export for Jest
if (typeof module !== 'undefined' && module.exports) {
  module.exports = Adventure;
} else {
  window.Adventure = Adventure;
}
