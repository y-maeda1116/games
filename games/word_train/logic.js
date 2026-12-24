/**
 * ことばつなぎの ルール（DOM に依存しない）。
 * えきに つくまで しりとりを つなげる。まちがえても 列車は へらず、何度でも えらびなおせる。
 *
 * しりとりの きまり: まえの ことばの さいごの文字と、おなじ文字で はじまる ことばだけが つながる。
 * 「ご」のつぎに「こ」のように、つなげてよいか 人によって ちがう絵は、いっしょに出さない。
 */
const TrainLogic = (() => {
  const isNode = typeof module !== 'undefined' && module.exports;
  const { WORDS, END_WORDS, wordOf } = isNode ? require('./words') : window.TrainWords;

  const LEVELS = {
    easy: { cards: 4, trap: false },
    hard: { cards: 6, trap: true }, // trap: 「ん」で おわる絵も まざる
  };
  const DRIVERS = ['🐻', '🐰', '🐼', '🦁', '🐸', '🐧', '🐯', '🦄', '🐙', '🦖', '🤖', '👽'];
  const MAX_GOAL = 20;
  const SEARCH_LIMIT = 3000;
  const ROUTE_TRIES = 20;

  const NAMES = WORDS.map((w) => w.name);
  const headOf = (name) => name.at(0);
  const tailOf = (name) => name.at(-1);
  /** 濁点・半濁点をとった文字。「が」と「か」を おなじと みる */
  const plain = (kana) => kana.normalize('NFD').at(0);
  const looksLinked = (tail, name) => plain(tail) === plain(headOf(name));

  function shuffle(list, rng) {
    const result = [...list];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const [taken] = result.splice(i, 1, result.at(j));
      result.splice(j, 1, taken);
    }
    return result;
  }

  /** 走るたびに 1りょうずつ 長くなる */
  const goalOf = (trips) => Math.min(5 + trips, MAX_GOAL);
  /** もらった うんてんしゅの数。1かい走るたびに 1人ふえる */
  const driversOf = (state) => DRIVERS.slice(0, state.trips + 1);

  const byHead = new Map();
  NAMES.forEach((n) => byHead.set(headOf(n), [...(byHead.get(headOf(n)) || []), n]));
  const nextWords = (tail, used) => (byHead.get(tail) || []).filter((n) => !used.has(n));

  /** last のあとに count 個つなげられる道を1つ返す（まだ ずかんにない ことばを さきに ためす）。見つからなければ null */
  function findRoute(state, last, used, count, rng) {
    let steps = 0;
    const seen = new Set(used);
    const visit = (name, left) => {
      if (left === 0) return [];
      steps += 1;
      if (steps > SEARCH_LIMIT) return null;
      for (const next of freshFirst(state, nextWords(tailOf(name), seen), rng)) {
        seen.add(next);
        const rest = visit(next, left - 1);
        if (rest) return [next, ...rest];
        seen.delete(next);
      }
      return null;
    };
    return visit(last, count);
  }

  /** いくつか道をさがして、まだ ずかんにない ことばが いちばん多い道をえらぶ */
  function bestRoute(state, last, used, count, rng) {
    const fresh = (route) => route.filter((n) => !state.found.includes(n)).length;
    let best = findRoute(state, last, used, count, rng);
    const complete = state.found.length === NAMES.length;
    // あたらしい ことばが 1つもない道なら、もうすこし さがす（ずかんの のこり少しが うまるように）
    for (let i = 1; best && !complete && i < (fresh(best) ? ROUTE_TRIES : ROUTE_TRIES * 5); i++) {
      const route = findRoute(state, last, used, count, rng);
      if (route && fresh(route) > fresh(best)) best = route;
    }
    return best;
  }

  /** まだ ずかんにない ことばを さきに出す */
  const freshFirst = (state, names, rng) => {
    const list = shuffle(names, rng);
    return [...list.filter((n) => !state.found.includes(n)), ...list.filter((n) => state.found.includes(n))];
  };

  /**
   * つぎの絵をならべる。つながる絵は、えらんでも かならず えきまで行ける ものだけにする。
   * route は すでに見つけてある道なので、行き止まりには ならない。
   */
  function deal(state, rng) {
    const last = state.train.at(-1);
    const used = new Set(state.train);
    const left = state.goal - state.train.length - 1;
    const { cards, trap } = LEVELS[state.level];
    const routes = new Map();
    routes.set(state.route[0], state.route.slice(1));
    for (const name of freshFirst(state, nextWords(tailOf(last), used), rng)) {
      if (routes.size === 2) break;
      if (routes.has(name)) continue;
      const route = bestRoute(state, name, new Set([...used, name]), left, rng);
      if (route) routes.set(name, route);
    }
    const traps = trap ? END_WORDS.map((w) => w.name).filter((n) => headOf(n) === tailOf(last)) : [];
    const others = NAMES.filter((n) => !used.has(n) && !looksLinked(tailOf(last), n));
    const linked = [...routes.keys(), ...shuffle(traps, rng).slice(0, 1)];
    state.routes = routes;
    state.cards = shuffle([...linked, ...shuffle(others, rng).slice(0, cards - linked.length)], rng);
  }

  /** あたらしい列車。さいしょの1りょうは もう つながっている */
  function depart(state, rng = Math.random) {
    state.goal = goalOf(state.trips);
    for (const name of freshFirst(state, NAMES, rng)) {
      const route = bestRoute(state, name, new Set([name]), state.goal - 1, rng);
      if (!route) continue;
      state.train = [name];
      state.route = route;
      break;
    }
    collect(state, state.train[0]);
    deal(state, rng);
  }

  function collect(state, name) {
    if (!state.found.includes(name)) state.found.push(name);
  }

  function createState(rng = Math.random) {
    const state = { level: 'easy', trips: 0, best: 0, driver: 0, found: [], train: [], route: [], goal: 0 };
    depart(state, rng);
    return state;
  }

  const isArrived = (state) => state.train.length >= state.goal;

  /** 絵をえらぶ。'ok'（つながった） / 'end'（「ん」で おわる） / 'miss'（文字がちがう） */
  function choose(state, name, rng = Math.random) {
    if (!state.routes.has(name)) {
      state.cards = state.cards.filter((n) => n !== name);
      return headOf(name) === tailOf(state.train.at(-1)) ? 'end' : 'miss';
    }
    state.route = state.routes.get(name);
    state.train.push(name);
    collect(state, name);
    if (isArrived(state)) {
      state.cards = [];
      state.routes = new Map();
    } else deal(state, rng);
    return 'ok';
  }

  /** えきに ついた。きろくをつけて、つぎの列車を よういする。あたらしい うんてんしゅ（いなければ null）を返す */
  function arrive(state, rng = Math.random) {
    state.best = Math.max(state.best, state.train.length);
    state.trips += 1;
    const friend = DRIVERS.at(state.trips) && state.trips < DRIVERS.length ? DRIVERS.at(state.trips) : null;
    if (friend) state.driver = state.trips;
    depart(state, rng);
    return friend;
  }

  function setLevel(state, level, rng = Math.random) {
    state.level = level;
    deal(state, rng);
  }

  const serialize = ({ level, trips, best, driver, found, train, route }) => (
    JSON.stringify({ level, trips, best, driver, found, train, route }));

  const isChain = (names) => new Set(names).size === names.length
    && names.every((n, i) => NAMES.includes(n) && (i === 0 || headOf(n) === tailOf(names.at(i - 1))));

  /** 保存がない・こわれているときは、はじめから */
  function restore(text, rng = Math.random) {
    const fresh = createState(rng);
    try {
      const saved = JSON.parse(text);
      const count = (n) => (Number.isInteger(n) && n >= 0 ? n : 0);
      const state = {
        ...fresh,
        level: Object.hasOwn(LEVELS, saved.level) ? saved.level : 'easy',
        trips: count(saved.trips),
        best: count(saved.best),
        found: NAMES.filter((n) => saved.found.includes(n)),
      };
      state.driver = Math.min(count(saved.driver), driversOf(state).length - 1);
      state.goal = goalOf(state.trips);
      const whole = [...saved.train, ...saved.route];
      if (saved.train.length && saved.route.length && whole.length === state.goal && isChain(whole)) {
        state.train = saved.train;
        state.route = saved.route;
        deal(state, rng);
      } else depart(state, rng);
      return state;
    } catch {
      return fresh;
    }
  }

  return {
    DRIVERS, wordOf, tailOf, headOf, driversOf, createState, choose, isArrived, arrive, setLevel, serialize, restore,
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = TrainLogic;
else window.TrainLogic = TrainLogic;
