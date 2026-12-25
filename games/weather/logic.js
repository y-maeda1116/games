/**
 * おてんきしらべの きまり（DOM に依存しない）: よほうづくり、グラフを読む もんだい、みつけたもの、まいにちの記録、保存。
 *
 * よほうは、かならず「いちばん多い」が1つ、「いちばん少ない」を きく むずかしさでは それも1つになる。
 * どの おてんきも 1日は ある。日付は 'YYYY-MM-DD' の文字列で受け取る。
 */
const WeatherLogic = (() => {
  // item は その おてんきの日に 1つずつ使うもの（絵・なまえ・どうする・どうした）、ride は その おてんきに ぴったりの のりもの
  const KINDS = [
    { id: 'sun', name: 'はれ', item: ['🍦', 'アイス', 'たべる', 'たべた'], ride: ['🚗', 'くるま'] },
    { id: 'cloud', name: 'くもり', item: ['🍙', 'おにぎり', 'たべる', 'たべた'], ride: ['🎈', 'ききゅう'] },
    { id: 'rain', name: 'あめ', item: ['☂️', 'かさ', 'つかう', 'つかった'], ride: ['🚢', 'ふね'] },
    { id: 'snow', name: 'ゆき', item: ['☕', 'ココア', 'のむ', 'のんだ'], ride: ['🛷', 'そり'] },
    { id: 'wind', name: 'かぜ', item: ['🪁', 'たこ', 'つかう', 'つかった'], ride: ['⛵', 'ヨット'] },
  ];
  const LUNCH = ['🍱', 'おべんとう', 'たべる', 'たべた'];
  const FIREWORK = ['🎆', 'はなび'];

  // finds は おてんきごとに 2つ。その おてんきの日に 会える
  const PLACES = [
    { id: 'field', icon: '🌼', name: 'はらっぱ', finds: {
      sun: [['🦋', 'ちょうちょ'], ['🐝', 'みつばち']], cloud: [['🐞', 'てんとうむし'], ['🐇', 'うさぎ']],
      rain: [['🐌', 'かたつむり'], ['🐸', 'かえる']], wind: [['🍃', 'とんでいく はっぱ'], ['🎏', 'こいのぼり']],
    } },
    { id: 'sea', icon: '🏖️', name: 'うみ', finds: {
      sun: [['🐬', 'いるか'], ['🦀', 'かに']], cloud: [['🐚', 'かいがら'], ['🐢', 'うみがめ']],
      rain: [['🐟', 'さかな'], ['🦑', 'いか']], wind: [['🌊', 'おおきな なみ'], ['🏄', 'サーフィンの ひと']],
    } },
    { id: 'forest', icon: '🌲', name: 'もり', finds: {
      sun: [['🐿️', 'りす'], ['🐦', 'ことり']], cloud: [['🦌', 'しか'], ['🦊', 'きつね']],
      rain: [['🍄', 'きのこ'], ['🦎', 'とかげ']], wind: [['🌰', 'おちてきた くり'], ['🍁', 'もみじの はっぱ']],
    } },
    { id: 'mountain', icon: '🏔️', name: 'ゆきやま', finds: {
      snow: [['⛄', 'ゆきだるま'], ['❄️', 'ゆきの けっしょう']], sun: [['🎿', 'スキー'], ['🏂', 'スノーボードの ひと']],
      cloud: [['🦉', 'ふくろう'], ['🐺', 'おおかみ']], wind: [['🧣', 'とばされた マフラー'], ['🦅', 'わし']],
    } },
    { id: 'town', icon: '🏙️', name: 'まち', finds: {
      sun: [['🐕', 'さんぽの いぬ'], ['🚲', 'じてんしゃ']], cloud: [['🎪', 'サーカス'], ['🚒', 'しょうぼうしゃ']],
      rain: [['🚌', 'バス'], ['🌈', 'にじ']], snow: [['🎄', 'ツリー'], ['🎁', 'プレゼント']],
    } },
    { id: 'sky', icon: '🏰', name: 'くもの くに', finds: {
      sun: [['🦄', 'ユニコーン'], ['👑', 'おうさまの かんむり']], rain: [['🐉', 'りゅう'], ['🐳', 'そらとぶ くじら']],
      snow: [['🧚', 'ようせい'], ['💎', 'こおりの ほうせき']], wind: [['🛸', 'ユーフォー'], ['🎠', 'そらの もくば']],
    } },
  ].map((place) => ({
    ...place,
    kinds: Object.keys(place.finds),
    finds: Object.entries(place.finds).flatMap(([kind, list]) => list.map(([emoji, name], i) => ({ id: `${place.id}.${kind}.${i}`, kind, emoji, name }))),
  }));
  const FINDS = PLACES.flatMap((place) => place.finds);

  // build: グラフを 1日ずつ のせるか（step）、じぶんで 数えて つくるか（free）。look: えグラフ か ぼうグラフ
  const LEVELS = [
    { id: 'easy', icon: '🐣', name: 'かんたん', note: '絵グラフ・6日くらい', kinds: 3, days: [5, 7], rows: 5, build: 'step', look: 'picture' },
    { id: 'medium', icon: '🐰', name: 'ふつう', note: '自分で数える絵グラフ・9日くらい', kinds: 4, days: [8, 10], rows: 5, build: 'free', look: 'picture' },
    { id: 'hard', icon: '🦁', name: 'むずかしい', note: '棒グラフと表・12日くらい', kinds: 4, days: [11, 12], rows: 6, build: 'free', look: 'bar' },
  ];
  const FIRST_PLACES = 2; // はじめから 行ける ばしょ
  const TRIPS_PER_PLACE = 2; // これだけ たびをすると、つぎの ばしょに 行ける
  const CLEAN_TO_SUGGEST = 3; // つづけて これだけ できたら、つぎの むずかしさを すすめる
  const KEEP_DIARY = 62;

  const kindOf = (id) => KINDS.find((kind) => kind.id === id);
  const placeOf = (id) => PLACES.find((place) => place.id === id);
  const levelOf = (id) => LEVELS.find((level) => level.id === id);
  const pick = (list, random) => list.at(Math.floor(random() * list.length));
  function shuffle(list, random) {
    const rest = [...list];
    return list.map(() => rest.splice(Math.floor(random() * rest.length), 1)[0]);
  }
  const countOf = (days, kind) => days.filter((day) => day === kind).length;

  /** 日数の わけ方を ぜんぶ ならべる。いちばん多いものは いつも1つ、かんたん のほかは いちばん少ないものも1つ */
  function splitsOf({ kinds, days: [min, max], rows, id }) {
    let all = [[]];
    for (let i = 0; i < kinds; i++) all = all.flatMap((head) => Array.from({ length: rows }, (_, n) => [...head, n + 1]));
    const only = (list, value) => list.filter((n) => n === value).length === 1;
    return all.filter((list) => {
      const total = list.reduce((a, b) => a + b, 0);
      return total >= min && total <= max && only(list, Math.max(...list)) && (id === 'easy' || only(list, Math.min(...list)));
    });
  }

  /** よほう。日の ならびと、グラフの 列の順 */
  function createForecast(place, level, random = Math.random) {
    const chosen = new Set(shuffle(place.kinds, random).slice(0, level.kinds));
    const kinds = KINDS.map((kind) => kind.id).filter((id) => chosen.has(id));
    const split = pick(splitsOf(level), random);
    const days = shuffle(kinds.flatMap((id, i) => Array.from({ length: split.at(i) }, () => id)), random);
    return { kinds, days };
  }

  /** じゅんびの もんだい。view は 見せるもの（graph か table）、kinds は 使う おてんき */
  function createTasks({ kinds, days }, level, random = Math.random) {
    const count = (kind) => countOf(days, kind);
    const pack = { type: 'pack', kinds: [pick(kinds, random)], view: 'graph' };
    const most = { type: 'most', kinds: [], view: 'graph' };
    if (level.id === 'easy') return [pack, most];

    const pairs = kinds.flatMap((a) => kinds.filter((b) => count(a) > count(b)).map((b) => [a, b]));
    const [more, less] = pick(pairs, random);
    const edge = random() < 0.5 ? most : { ...most, type: 'least' };
    if (level.id === 'medium') return [pack, edge, { type: 'diff', kinds: [more, less], view: 'graph' }];

    const diff = random() < 0.5 ? { type: 'diff', kinds: [more, less] } : { type: 'less', kinds: [less, more] };
    const views = shuffle(['table', 'graph'], random);
    const two = new Set(shuffle(kinds, random).slice(0, 2));
    return [{ type: 'sum', kinds: kinds.filter((id) => two.has(id)), view: views.at(0) }, edge, { ...diff, view: views.at(1) }];
  }

  const isChoice = (task) => task.type === 'most' || task.type === 'least';

  /** こたえ。most と least は おてんきの id、ほかは 数 */
  function answerOf(task, { kinds, days }) {
    const count = (kind) => countOf(days, kind);
    if (isChoice(task)) {
      const sorted = [...kinds].sort((a, b) => count(b) - count(a));
      return sorted.at(task.type === 'most' ? 0 : -1);
    }
    const [a, b] = task.kinds;
    if (task.type === 'pack') return count(a);
    return task.type === 'sum' ? count(a) + count(b) : Math.abs(count(a) - count(b));
  }

  /** もんだいで つかう もの（絵・なまえ・どうする・どうした） */
  function thingOf(task) {
    if (task.type === 'pack') return kindOf(task.kinds.at(0)).item;
    return task.type === 'sum' ? LUNCH : FIREWORK;
  }

  function textOf(task) {
    const [a, b] = task.kinds.map((id) => kindOf(id).name);
    const [, thing, verb] = isChoice(task) ? [] : thingOf(task);
    switch (task.type) {
      case 'pack': return `${a}の ひは ${thing}を 1つ ${verb}よ。ぜんぶで いくつ いるかな？`;
      case 'sum': return `${a}の ひと ${b}の ひは ${thing}を 1つ ${verb}よ。あわせて いくつ いるかな？`;
      case 'diff': return `${a}は ${b}より なんにち おおい？ その かずだけ ${thing}を あげるよ！`;
      case 'less': return `${a}は ${b}より なんにち すくない？ その かずだけ ${thing}を あげるよ！`;
      case 'most': return 'いちばん おおい おてんきに あう のりもので いくよ。どれかな？';
      default: return 'いちばん すくない おてんきの ひに しゃしんを とるよ。どの おてんきかな？';
    }
  }

  /** ちがったときの ことば。2回めからは、数も いっしょに 見せる */
  function hintOf(task, value, forecast, misses) {
    const days = (kind) => `${kindOf(kind).name}は ${countOf(forecast.days, kind)}にち`;
    if (isChoice(task)) {
      return `${days(value)}だね。もっと ${task.type === 'most' ? 'おおい' : 'すくない'} おてんきが あるよ`;
    }
    if (misses > 1) {
      const end = { pack: 'その かずだけ いれてね', sum: 'あわせると いくつかな？' }[task.type] ?? 'ちがいは いくつかな？';
      return `${task.kinds.map(days).join('、')}。${end}`;
    }
    if (task.type === 'diff' || task.type === 'less') return 'おしい！ はみだして いる ところを かぞえてみよう';
    return value < answerOf(task, forecast) ? 'おしい！ まだ たりない ひが あるよ' : 'おしい！ すこし あまっちゃうみたい';
  }

  // ---- 保存と すすみぐあい ----

  const createState = () => ({ v: 1, level: 'easy', trips: 0, clean: 0, finds: [], diary: {} });
  const isCount = (n) => Number.isInteger(n) && n >= 0;
  const isDay = (d) => /^\d{4}-\d\d-\d\d$/.test(d);

  /** 保存した文字列から戻す。こわれている所だけ はじめの形にする */
  function restore(text) {
    const state = createState();
    let saved;
    try { saved = JSON.parse(text); } catch { return state; }
    if (!saved || typeof saved !== 'object' || saved.v !== 1) return state;
    if (levelOf(saved.level)) state.level = saved.level;
    if (isCount(saved.trips)) state.trips = saved.trips;
    if (isCount(saved.clean)) state.clean = saved.clean;
    if (Array.isArray(saved.finds)) state.finds = FINDS.map((find) => find.id).filter((id) => saved.finds.includes(id));
    if (saved.diary && typeof saved.diary === 'object') {
      state.diary = Object.fromEntries(Object.entries(saved.diary).filter(([day, kind]) => isDay(day) && kindOf(kind)));
    }
    return state;
  }

  /** その ばしょに 行けるまでの たびの数。0 なら もう行ける */
  function tripsToOpen(state, place) {
    const index = PLACES.findIndex((p) => p.id === place.id);
    return index < FIRST_PLACES ? 0 : Math.max(0, (index - FIRST_PLACES + 1) * TRIPS_PER_PLACE - state.trips);
  }

  /** たびで 会えるもの。その おてんきの はじめの日に1つ。まだ 会っていないものを先に出す */
  function findsOf(state, place, days) {
    return days.map((kind, i) => {
      if (days.indexOf(kind) !== i) return null;
      const list = place.finds.filter((find) => find.kind === kind);
      const fresh = list.find((find) => !state.finds.includes(find.id));
      return { ...(fresh ?? list.at(state.trips % list.length)), isNew: Boolean(fresh) };
    });
  }

  function createTrip(state, placeId, random = Math.random) {
    const place = placeOf(placeId);
    const level = levelOf(state.level);
    const forecast = createForecast(place, level, random);
    return { place, level, ...forecast, tasks: createTasks(forecast, level, random), finds: findsOf(state, place, forecast.days) };
  }

  /** たびが おわったとき。opened は あたらしく 行ける ばしょ、next は すすめたい むずかしさ */
  function endTrip(state, trip, isClean) {
    const before = PLACES.filter((place) => tripsToOpen(state, place) === 0).length;
    state.finds.push(...trip.finds.filter((find) => find?.isNew).map((find) => find.id));
    state.trips += 1;
    state.clean = isClean ? state.clean + 1 : 0;
    let next = null;
    if (state.clean >= CLEAN_TO_SUGGEST) {
      next = LEVELS.at(LEVELS.indexOf(trip.level) + 1) ?? null;
      state.clean = 0;
    }
    return { opened: PLACES.filter((place) => tripsToOpen(state, place) === 0).at(before) ?? null, next };
  }

  /** きょうの そとの おてんきを 記録する。同じ日なら かきかえる */
  function writeDiary(state, day, kind) {
    const rows = Object.entries({ ...state.diary, [day]: kind }).sort(([a], [b]) => (a < b ? -1 : 1));
    state.diary = Object.fromEntries(rows.slice(-KEEP_DIARY));
  }
  /** その月の日にち（1〜）→ おてんき */
  const monthOf = (state, day) => new Map(Object.entries(state.diary)
    .filter(([d]) => d.slice(0, 7) === day.slice(0, 7)).map(([d, kind]) => [Number(d.slice(8)), kind]));

  return {
    KINDS, PLACES, FINDS, LEVELS, kindOf, placeOf, levelOf, countOf, splitsOf, createForecast, createTasks, isChoice, answerOf, thingOf, textOf, hintOf,
    createState, restore, tripsToOpen, createTrip, endTrip, writeDiary, monthOf,
  };
})();

// CommonJS export for Jest
if (typeof module !== 'undefined' && module.exports) module.exports = WeatherLogic;
else window.WeatherLogic = WeatherLogic;
