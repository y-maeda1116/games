/**
 * まいにち たまごクイズの進みぐあい（DOM に依存しない）。
 *
 * 毎日のながれ: たんけん（8もん）→ たまごを1つえらぶ → つぎの日に うまれる。
 * 休んでも へるもの・なくなるものはない（たまごは待っていてくれる）。
 * 日付は 'YYYY-MM-DD' の文字列で受け取る。
 */
const QuizLogic = (() => {
  const isNode = typeof module !== 'undefined' && module.exports;
  const Questions = isNode ? require('./questions') : window.QuizQuestions;

  const KIND_COUNT = 30;            // ともだちの種類。みんな そろったら、きらきらの子（+30）が出る
  const ROUND = 8;
  const DAILY_MIX = ['kotoba', 'kazu', 'tokei', 'kotoba', 'kazu', 'kotoba', 'tokei', 'kazu'];
  const GARDEN_MAX = 6;
  const REVIEW_MAX = 10;
  const REVIEW_PER_ROUND = 2;
  const UP = 4;                     // 続けて分かったら、つぎのレベルへ
  const DOWN = -3;
  const GROW = [6, 16];             // 大きくなるのに いる ごはんの数
  const REST_AFTER = 3;             // 1日にこれだけ遊んだら、休むようにすすめる
  const START_LEVELS = new Map([['easy', 1], ['medium', 3], ['hard', 5]]);
  const DECORATIONS = [
    [5, '🌷'], [12, '🌳'], [20, '🍄'], [30, '⛲'], [42, '🏡'], [55, '🎈'], [70, '🎠'], [85, '🌻'], [100, '🎡'],
    [120, '⛺'], [140, '🏰'], [165, '🚂'], [190, '⛄'], [220, '🎪'], [260, '🗼'], [300, '🌈'],
  ];

  function createState() {
    return {
      v: 1,
      start: null,        // えらんだ むずかしさ
      skills: { kotoba: { level: 1, up: 0 }, kazu: { level: 1, up: 0 }, tokei: { level: 1, up: 0 } },
      friends: [],        // [{ id, food }] うまれた じゅん
      garden: [],         // にわに いる id
      egg: null,          // { id, day }。day が null なら、つぎの たんけんの あとに うまれる（さいしょの1こ）
      eggChoice: null,    // えらぶ とちゅうの たまご
      lastDaily: null,    // さいごに たまごを見つけた日
      played: { day: null, rounds: 0, total: 0 }, // total は 遊んだ日の数
      food: 0,
      stars: 0,
      review: [],         // まちがえた問題 { area, level, seed }
      spots: {},          // にわで うごかした場所 { なまえ: [x, y] }（0〜1）
    };
  }

  const isCount = (n) => Number.isInteger(n) && n >= 0;
  const isId = (n) => isCount(n) && n < KIND_COUNT * 2;
  const isDay = (d) => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d);

  /** 保存した文字列から戻す。こわれている所だけ初めの値にして、集めた ともだちは なるべく残す */
  function restore(text) {
    const state = createState();
    let saved;
    try { saved = JSON.parse(text); } catch { return state; }
    if (!saved || typeof saved !== 'object' || saved.v !== 1) return state;
    if (START_LEVELS.has(saved.start)) state.start = saved.start;
    const isLevel = (n) => isCount(n) && n >= 1 && n <= Questions.MAX_LEVEL;
    for (const [area, skill] of Object.entries(state.skills)) {
      const old = Object.entries(saved.skills || {}).find(([name]) => name === area)?.[1];
      if (old && isLevel(old.level)) Object.assign(skill, { level: old.level, up: Number.isInteger(old.up) ? old.up : 0 });
    }
    const list = (value) => (Array.isArray(value) ? value : []);
    const seen = new Set();
    for (const f of list(saved.friends)) {
      if (!f || !isId(f.id) || seen.has(f.id)) continue;
      seen.add(f.id);
      state.friends.push({ id: f.id, food: isCount(f.food) ? f.food : 0 });
    }
    state.garden = [...new Set(list(saved.garden))].filter((id) => seen.has(id)).slice(0, GARDEN_MAX);
    if (state.garden.length === 0) state.garden = state.friends.slice(-GARDEN_MAX).map((f) => f.id);
    if (saved.egg && isId(saved.egg.id) && !seen.has(saved.egg.id) && (saved.egg.day === null || isDay(saved.egg.day))) {
      state.egg = { id: saved.egg.id, day: saved.egg.day };
    }
    const choice = [...new Set(list(saved.eggChoice))].filter((id) => isId(id) && !seen.has(id));
    if (choice.length > 0 && !state.egg) state.eggChoice = choice;
    if (isDay(saved.lastDaily)) state.lastDaily = saved.lastDaily;
    if (saved.played && isDay(saved.played.day) && isCount(saved.played.rounds) && isCount(saved.played.total)) {
      state.played = { day: saved.played.day, rounds: saved.played.rounds, total: saved.played.total };
    }
    if (isCount(saved.food)) state.food = saved.food;
    if (isCount(saved.stars)) state.stars = saved.stars;
    state.review = list(saved.review)
      .filter((r) => r && Questions.AREAS.includes(r.area) && isLevel(r.level) && isCount(r.seed))
      .map(({ area, level, seed }) => ({ area, level, seed })).slice(-REVIEW_MAX);
    const inside = (n) => typeof n === 'number' && n >= 0 && n <= 1;
    state.spots = Object.fromEntries(Object.entries(saved.spots || {})
      .filter(([, p]) => Array.isArray(p) && p.length === 2 && p.every(inside)));
    // とちゅうで こわれて たまごも ともだちも ない ときは、さいしょの たまごから
    if (state.friends.length === 0 && !state.egg && !state.eggChoice) state.start = null;
    return state;
  }

  const newSeed = (rng) => Math.floor(rng() * 2 ** 31);
  const skillOf = (state, area) => Object.entries(state.skills).find(([name]) => name === area)[1];

  /** まだ いない子の たまごを 3つまで。30しゅるい そろうまで きらきらの子は出ない */
  function eggOptions(state, rng) {
    const owned = new Set(state.friends.map((f) => f.id));
    const range = (from) => Array.from({ length: KIND_COUNT }, (_, i) => from + i).filter((id) => !owned.has(id));
    const normal = range(0);
    return Questions.shuffle(rng, normal.length > 0 ? normal : range(KIND_COUNT)).slice(0, 3);
  }

  /** むずかしさを えらぶ。さいしょは、つづけて たまごも えらぶ */
  function chooseStart(state, start, rng) {
    state.start = start;
    for (const skill of Object.values(state.skills)) Object.assign(skill, { level: START_LEVELS.get(start), up: 0 });
    if (state.friends.length === 0 && !state.egg) state.eggChoice = eggOptions(state, rng);
  }

  function chooseEgg(state, id, today) {
    if (!state.eggChoice?.includes(id)) return;
    const first = state.friends.length === 0;
    state.egg = { id, day: first ? null : today };
    state.eggChoice = null;
    if (!first) state.lastDaily = today;
  }

  const canHatch = (state, today) => Boolean(state.egg && state.egg.day !== null && state.egg.day !== today);

  function addToGarden(state, id) {
    state.garden = [...state.garden.filter((g) => g !== id), id].slice(-GARDEN_MAX);
  }

  function hatch(state) {
    const { id } = state.egg;
    state.egg = null;
    state.friends.push({ id, food: 0 });
    addToGarden(state, id);
    return id;
  }

  /** きょうの たんけん（たまごが もらえる）が、まだ のこっているか */
  const dailyReady = (state, today) => state.lastDaily !== today && (!state.egg || state.egg.day === null);

  /** 1回分の問題。area を省くと まぜこぜ。前に まちがえた問題も 2つまで まぜる */
  function createRound(state, area, rng) {
    const reviews = state.review.filter((r) => !area || r.area === area).slice(0, REVIEW_PER_ROUND);
    const keys = new Set();
    let lastKind = '';
    const plan = area ? Array(ROUND).fill(area) : DAILY_MIX;
    return plan.map((slotArea) => {
      const again = reviews.findIndex((r) => r.area === slotArea);
      let source = again >= 0 ? { ...reviews.splice(again, 1)[0], review: true } : null;
      let question = source && Questions.make(source.area, source.level, source.seed);
      if (!question || keys.has(question.key)) {
        const { level } = skillOf(state, slotArea);
        // 同じ問題は出さない。同じ形の問題も、なるべく続けない
        for (let i = 0; i < 60; i++) {
          source = { area: slotArea, level, seed: newSeed(rng) };
          question = Questions.make(slotArea, level, source.seed);
          if (!keys.has(question.key) && (i > 30 || question.kind !== lastKind)) break;
        }
      }
      keys.add(question.key);
      lastKind = question.kind;
      return { source, question };
    });
  }

  /**
   * 1もん できたとき。まちがえても、できれば ごはんは もらえる。1回で できたら ほしも もらえる。
   * 返り値の levelUp は、レベルが上がったら true。
   */
  function solve(state, { area, level, seed, review = false }, firstTry) {
    state.food += 1;
    state.review = state.review.filter((r) => r.seed !== seed || r.area !== area || r.level !== level);
    if (firstTry) state.stars += 1;
    else state.review = [...state.review, { area, level, seed }].slice(-REVIEW_MAX);
    if (review) return { levelUp: false };
    const skill = skillOf(state, area);
    skill.up = firstTry ? Math.max(0, skill.up) + 1 : Math.min(0, skill.up) - 1;
    if (skill.up >= UP && skill.level < Questions.MAX_LEVEL) {
      Object.assign(skill, { level: skill.level + 1, up: 0 });
      return { levelUp: true };
    }
    if (skill.up <= DOWN && skill.level > 1) Object.assign(skill, { level: skill.level - 1, up: 0 });
    return { levelUp: false };
  }

  /** たんけんが おわったとき */
  function finishRound(state, today, rng) {
    if (state.played.day === today) state.played.rounds += 1;
    else state.played = { day: today, rounds: 1, total: state.played.total + 1 };
    const daily = dailyReady(state, today);
    let allFound = false;
    if (daily) {
      // さいしょの たまごは、その日のうちに うまれる
      const pending = state.egg;
      if (pending) hatch(state);
      const eggs = eggOptions(state, rng);
      if (eggs.length > 0) {
        state.eggChoice = eggs;
      } else {
        allFound = true;
        state.lastDaily = today;
      }
      return { born: pending ? pending.id : null, foundEgg: eggs.length > 0, allFound, rest: false };
    }
    return { born: null, foundEgg: false, allFound, rest: state.played.rounds >= REST_AFTER };
  }

  const stageOf = (food) => 1 + GROW.filter((g) => food >= g).length;

  /** ごはんを1つ あげる。おなかいっぱい（おとな）なら あげない */
  function feed(state, id) {
    const friend = state.friends.find((f) => f.id === id);
    if (!friend || state.food === 0 || friend.food >= GROW.at(-1)) return { ate: false, grew: false };
    const before = stageOf(friend.food);
    state.food -= 1;
    friend.food += 1;
    return { ate: true, grew: stageOf(friend.food) > before };
  }

  const decorations = (stars) => DECORATIONS.filter(([need]) => stars >= need).map(([, emoji]) => emoji);
  function nextDecoration(stars) {
    const at = DECORATIONS.findIndex(([need]) => stars < need);
    if (at < 0) return null;
    const [need, emoji] = DECORATIONS.at(at);
    const from = at === 0 ? 0 : DECORATIONS.at(at - 1)[0];
    return { emoji, left: need - stars, progress: (stars - from) / (need - from) };
  }

  /** その土地の日付。夜中の0時で つぎの日になる */
  const dayOf = (date) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');

  return {
    KIND_COUNT, ROUND, GARDEN_MAX, REVIEW_MAX, DECORATIONS,
    createState, restore, eggOptions, chooseStart, chooseEgg, canHatch, addToGarden, hatch, dailyReady, createRound, solve, finishRound,
    stageOf, feed, decorations, nextDecoration, dayOf, skillOf,
  };
})();

// CommonJS export for Jest
if (typeof module !== 'undefined' && module.exports) {
  module.exports = QuizLogic;
}

// Browser global
if (typeof window !== 'undefined') {
  window.QuizLogic = QuizLogic;
}
