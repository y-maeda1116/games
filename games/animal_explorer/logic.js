/**
 * いきものたんけんの ルール（DOM に依存しない）。
 * 場所を えらぶと 3びきを さがす。まだ見つけていない いきものから 先に出る。
 * 見つけるたびに クイズが1つ出て、ずかんの 文が ふえる。なんども見つけた いきものほど、うまく かくれる。
 */
const ExplorerLogic = (() => {
  const isNode = typeof module !== 'undefined' && module.exports;
  const { ANIMALS, PRINT_NAMES, animalOf, animalsIn } = isNode ? require('./animals') : window.ExplorerAnimals;

  const WIDTH = 400;
  const HEIGHT = 440;
  const FINDS = 3; // 1かいの たんけんで さがす数
  const MAX_LEVEL = 2;
  const RANKS = [
    { need: 0, icon: '🎒', name: 'たんけんか みならい' },
    { need: 6, icon: '🥾', name: 'わくわく たんけんか' },
    { need: 15, icon: '🔍', name: 'すごうで たんけんか' },
    { need: 30, icon: '🧭', name: 'めいじん たんけんか' },
    { need: 45, icon: '🏅', name: 'いきもの はかせ' },
    { need: 60, icon: '👑', name: 'いきもの だいはかせ' },
  ];

  function shuffle(list, rng) {
    const result = [...list];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const [taken] = result.splice(i, 1, result.at(j));
      result.splice(j, 1, taken);
    }
    return result;
  }
  const between = (rng, from, to) => from + rng() * (to - from);

  // ---- きろく ----
  const createState = () => ({ finds: new Map(), known: new Map() });
  const findsOf = (state, id) => state.finds.get(id) ?? 0;
  const knownOf = (state, id) => state.known.get(id) ?? [];
  const foundCount = (state) => state.finds.size;
  /** 見つけた いきもの ＋ わかったこと。ぜんぶで 60 */
  const stars = (state) => foundCount(state) + [...state.known.values()].flat().length;
  const rankOf = (state) => RANKS.findLast((rank) => rank.need <= stars(state));
  const nextRank = (state) => RANKS.find((rank) => rank.need > stars(state)) ?? null;

  const serialize = (state) => JSON.stringify({ finds: [...state.finds], known: [...state.known] });

  /** 保存がない・こわれているときは、はじめから */
  function restore(text) {
    const state = createState();
    try {
      const saved = JSON.parse(text);
      const finds = new Map(saved.finds);
      const known = new Map(saved.known);
      for (const { id, facts } of ANIMALS) {
        const count = finds.get(id);
        if (!Number.isInteger(count) || count < 1) continue;
        state.finds.set(id, count);
        const list = facts.map((_, i) => i).filter((i) => Array.isArray(known.get(id)) && known.get(id).includes(i));
        if (list.length) state.known.set(id, list);
      }
      return state;
    } catch {
      return createState();
    }
  }

  /** 見つけた。はじめてなら true */
  function find(state, id) {
    const first = !state.finds.has(id);
    state.finds.set(id, findsOf(state, id) + 1);
    return first;
  }

  // ---- たんけん ----
  /** さがす じゅんばん。見つけた回数が すくない いきものから */
  function planOuting(state, place, rng = Math.random) {
    return shuffle(animalsIn(place), rng)
      .sort((a, b) => findsOf(state, a.id) - findsOf(state, b.id))
      .slice(0, FINDS)
      .map((a) => a.id);
  }

  const levelOf = (state, id) => Math.min(findsOf(state, id), MAX_LEVEL);

  /** 重ならないように、ますめの上に すこしずらして ならべる */
  function scatter(rng, cols, rows, count, top, bottom, wobble) {
    const cells = Array.from({ length: cols * rows }, (_, i) => ({
      x: ((i % cols) + 0.5) * (WIDTH / cols),
      y: top + Math.floor(i / cols) * ((bottom - top) / (rows - 1)),
    }));
    return shuffle(cells, rng).slice(0, count).map(({ x, y }) => ({
      x: x + between(rng, -wobble, wobble),
      y: y + between(rng, -wobble, wobble),
    }));
  }

  const curve = (points, t) => {
    const [a, b, c, d] = points;
    const u = 1 - t;
    return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
  };

  /** 下から かくれ場所まで つづく あと。間かくを そろえて、すすむ向きも つける */
  function walk(from, to, rng) {
    const xs = [from.x, from.x + between(rng, -50, 50), to.x + between(rng, -50, 50), to.x];
    const ys = [from.y, 320, 260, to.y];
    const prints = [];
    let last = { x: xs[0], y: ys[0] };
    for (let t = 0.01; t <= 1; t += 0.01) {
      const x = curve(xs, t);
      const y = curve(ys, t);
      const step = Math.hypot(x - last.x, y - last.y);
      if (step < 36) continue;
      prints.push({ x, y, angle: Math.atan2(x - last.x, last.y - y) * (180 / Math.PI) });
      last = { x, y };
    }
    return prints;
  }

  function trackRound(animal, level, rng) {
    const count = level === 0 ? 3 : 4;
    // からすは、みずかきの ない とりの足あととして かるがもと くらべられる
    const others = [...PRINT_NAMES.keys()].filter((p) => p !== animal.print);
    const kinds = animal.print === 'karugamo'
      ? ['karasu', ...shuffle(others.filter((p) => p !== 'karasu'), rng)]
      : shuffle(others, rng);
    const width = WIDTH / count;
    const at = (i) => (i + 0.5) * width;
    const order = shuffle(Array.from({ length: count }, (_, i) => i), rng);
    const spots = shuffle([animal.print, ...kinds.slice(0, count - 1)], rng).map((print, i) => ({
      kind: animal.spot,
      print,
      target: print === animal.print,
      x: at(i),
      y: between(rng, 112, 138),
    }));
    // さがす あとを 先に決め、ほかの あとは その上に重ならないようにする
    const used = [];
    for (const spot of [...spots].sort((a, b) => b.target - a.target)) {
      const from = { x: at(order.at(spots.indexOf(spot))), y: 455 };
      const path = walk(from, { x: spot.x, y: spot.y + 52 }, rng);
      spot.prints = path.filter((p) => p.y < 425 && used.every((q) => Math.hypot(p.x - q.x, p.y - q.y) > 30));
      used.push(...spot.prints);
    }
    return { spots };
  }

  function listenRound(animal, level, rng) {
    const spots = scatter(rng, 3, 3, 6 + level, 140, 375, 10)
      .map((p, i) => ({ ...p, kind: animal.spot, target: i === 0 }));
    return { spots };
  }

  /** こえの 大きさ（0〜1）。近いほど 大きい */
  function loudness(round, { x, y }) {
    const { x: tx, y: ty } = round.spots.find((s) => s.target);
    return Math.max(0, 1 - Math.hypot(x - tx, y - ty) / 380);
  }

  function camoRound(animal, level, rng) {
    const size = level === 0 ? 4 : 5; // ならべる ますの数
    const spots = scatter(rng, size, size, [10, 17, 23].at(level), 100, 395, level === 0 ? 9 : 5).map((p, i) => ({
      ...p,
      kind: animal.decoy,
      target: i === 0,
      flip: rng() < 0.5,
      turn: between(rng, -14, 14),
    }));
    return { spots };
  }

  const PROPS = ['cone', 'mushroom', 'leaves', 'cone', 'mushroom'];
  function lightRound(animal, level, rng) {
    const others = animalsIn(animal.place).filter((a) => a !== animal);
    const kinds = [animal.id, ...others.map((a) => a.id), ...PROPS];
    const spots = scatter(rng, 3, 3, 7 + level, 100, 365, 8).map((p, i) => ({
      ...p,
      kind: kinds.at(i),
      animal: i <= others.length ? kinds.at(i) : null,
      target: i === 0,
    }));
    return { spots, radius: [88, 74, 62].at(level) };
  }

  const MAKERS = { track: trackRound, listen: listenRound, camo: camoRound, light: lightRound };

  /** 1ぴきぶんの 場面。target が true の場所は かならず1つ */
  function createRound(state, id, rng = Math.random) {
    const animal = animalOf(id);
    const level = levelOf(state, id);
    const round = MAKERS[animal.way](animal, level, rng);
    return { id, way: animal.way, level, ...round, spots: shuffle(round.spots, rng) };
  }

  // ---- クイズ ----
  /** まだ わかっていない ことから きく。ぜんぶ わかっていたら どれか1つ */
  function ask(state, id, rng = Math.random) {
    const { facts } = animalOf(id);
    const known = knownOf(state, id);
    const fresh = facts.map((_, i) => i).filter((i) => !known.includes(i));
    const index = fresh.length ? fresh[0] : Math.floor(rng() * facts.length);
    const fact = facts.at(index);
    const options = shuffle([fact.a, ...fact.wrong], rng).map((option) => ({
      icon: option[0], label: option[1], right: option === fact.a,
    }));
    return { id, index, q: fact.q, say: fact.say, options };
  }

  /** こたえが わかった。ずかんに 新しく のったら true */
  function learn(state, { id, index }) {
    const known = knownOf(state, id);
    if (known.includes(index)) return false;
    state.known.set(id, [...known, index].sort((a, b) => a - b));
    return true;
  }

  return {
    WIDTH, HEIGHT, RANKS, createState, serialize, restore, find, findsOf, knownOf, foundCount, stars, rankOf, nextRank,
    planOuting, createRound, loudness, ask, learn,
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = ExplorerLogic;
else window.ExplorerLogic = ExplorerLogic;
