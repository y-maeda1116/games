/**
 * おみせやさんの ルール（DOM に依存しない）。
 *
 * 1日のながれ: お客さんが 5人 くる → 注文を読んで しなものを とる → お金を ちょうど もらうか、おつりを わたす。
 * お客さんが 1人 帰るたびに うりあげの ふくろ（💰）が 1つ ふえ、たまると お店が大きくなる。
 * まちがえても へるものは ない。1日ごとに、できぐあいで つぎの日の むずかしさが 少しだけ かわる。
 */
const ShopLogic = (() => {
  const CUSTOMERS = 5;               // 1日の お客さん
  const STAGES = [                   // sales は、その大きさになるのに いる 💰
    { name: 'やたい', sales: 0 }, { name: 'ちいさな おみせ', sales: 5 }, { name: 'まちの おみせ', sales: 15 },
    { name: '2かいだての おみせ', sales: 30 }, { name: 'デパート', sales: 50 }, { name: 'おしろの デパート', sales: 80 },
  ];

  // stage は、お店が その大きさに なったら ならぶ しるし
  const GOODS = [
    ['🍎', 'りんご', 1], ['🍌', 'バナナ', 1], ['🍊', 'みかん', 1], ['🍓', 'いちご', 1], ['🍇', 'ぶどう', 1], ['🍑', 'もも', 1],
    ['🍞', 'パン', 2], ['🍩', 'ドーナツ', 2], ['🍪', 'クッキー', 2], ['🍮', 'プリン', 2],
    ['🍰', 'ケーキ', 3], ['🍦', 'アイス', 3], ['🧃', 'ジュース', 3], ['🍙', 'おにぎり', 3],
    ['🎈', 'ふうせん', 4], ['⚽', 'ボール', 4], ['🧸', 'ぬいぐるみ', 4], ['🎺', 'ラッパ', 4],
    ['🎩', 'ぼうし', 5], ['👜', 'かばん', 5], ['👓', 'めがね', 5], ['⏰', 'とけい', 5],
    ['🚀', 'ロケット', 6], ['💎', 'ほうせき', 6], ['👑', 'かんむり', 6], ['🤖', 'ロボット', 6],
  ].map(([emoji, name, stage]) => ({ emoji, name, stage }));

  const DECORATIONS = [
    '🌷', '🎈', '🌳', '🪑', '⛲', '🌈', '🐕', '🚲', '🌻', '🎪', '⭐', '🐈', '🎠', '🍄', '🦋', '🚗', '⛄', '🎁', '🕊️', '🌵', '🎡', '🦆', '🚀', '🎵',
  ];

  const tens = (from, to) => range(from / 10, to / 10).map((n) => n * 10);
  function range(from, to) { return Array.from({ length: to - from + 1 }, (_, i) => from + i); }

  /**
   * shapes は 注文の形（[2, 1] は、ひとつめの しなものを 2こと、ふたつめを 1こ）、max は 合計の上限、
   * pays は お客さんが 出す お金（おつりの あるとき）、change は おつりに なる わりあい。
   */
  const LEVELS = [
    { note: '1えんを かぞえる', prices: range(1, 5), shapes: [[1]], max: 5, coins: [1], pays: [], change: 0 },
    { note: '5えんも つかう', prices: range(3, 10), shapes: [[1]], max: 10, coins: [1, 5], pays: [], change: 0 },
    { note: 'たしざん', prices: range(1, 6), shapes: [[1, 1], [2]], max: 10, coins: [1, 5], pays: [], change: 0 },
    { note: '10えんで おつり', prices: range(2, 9), shapes: [[1]], max: 9, coins: [1, 5], pays: [10], change: 0.8 },
    { note: '10えんと 50えん', prices: tens(10, 60), shapes: [[1], [1, 1], [2]], max: 90, coins: [10, 50], pays: [50, 100], change: 0.6 },
    { note: '100えんの おかいもの', prices: range(11, 48), shapes: [[1], [1, 1], [2]], max: 99, coins: [1, 5, 10, 50], pays: [50, 100], change: 0.7 },
    { note: '1000えんの おかいもの', prices: tens(60, 300), shapes: [[1, 1], [2], [2, 1], [1, 1, 1]], max: 990, coins: [10, 50, 100, 500], pays: [500, 1000], change: 0.7 },
    { note: 'おみせの めいじん', prices: range(101, 400), shapes: [[1], [1, 1], [2]], max: 999, coins: [1, 5, 10, 50, 100, 500], pays: [500, 1000], change: 0.7 },
  ];
  const STARTS = [{ id: 'easy', from: 1, to: 3 }, { id: 'medium', from: 4, to: 5 }, { id: 'hard', from: 6, to: 8 }];

  const pick = (list, rng) => list.at(Math.floor(rng() * list.length));
  function sample(list, count, rng) {
    const rest = [...list];
    return Array.from({ length: Math.min(count, rest.length) }, () => rest.splice(Math.floor(rng() * rest.length), 1)[0]);
  }
  const sum = (numbers) => numbers.reduce((a, b) => a + b, 0);

  // ---- 進みぐあい ----

  const createState = () => ({ v: 1, level: null, sales: 0, stage: 1, decorations: [], gifts: [] });
  const stageFor = (sales) => STAGES.filter((s) => sales >= s.sales).length;
  const needForNext = (state) => (state.stage < STAGES.length ? Math.max(0, STAGES.at(state.stage).sales - state.sales) : null);
  const rangeOf = (level) => STARTS.find((s) => level >= s.from && level <= s.to);

  /** 同じ むずかしさを えらびなおしたときは、進んだ分を そのままにする */
  function choose(state, id) {
    const start = STARTS.find((s) => s.id === id);
    if (state.level === null || rangeOf(state.level) !== start) state.level = start.from;
  }

  /** お店が大きくなったら、あたらしい段階を返す。ならなければ null */
  function grow(state) {
    if (stageFor(state.sales) <= state.stage) return null;
    state.stage += 1;
    return { ...STAGES.at(state.stage - 1), goods: GOODS.filter((g) => g.stage === state.stage) };
  }

  /** 1日の おわり。clean は、いちども なおさずに できた お客さんの数 */
  function endDay(state, clean, rng = Math.random) {
    const before = state.level;
    if (clean >= CUSTOMERS - 1) state.level = Math.min(LEVELS.length, state.level + 1);
    else if (clean <= 1) state.level = Math.max(1, state.level - 1);
    state.gifts = sample(DECORATIONS.filter((d) => !state.decorations.includes(d)), 3, rng);
    return { levelUp: state.level > before };
  }

  function takeGift(state, gift) {
    if (!state.gifts.includes(gift)) return;
    state.decorations.push(gift);
    state.gifts = [];
  }

  /** 保存がない・こわれているときは、だいじょうぶな所だけ のこす */
  function restore(text) {
    const state = createState();
    let saved;
    try { saved = JSON.parse(text); } catch { return state; }
    if (!saved || saved.v !== 1) return state;
    const known = (list) => (Array.isArray(list) ? [...new Set(list)].filter((d) => DECORATIONS.includes(d)) : []);
    if (Number.isInteger(saved.level) && saved.level >= 1 && saved.level <= LEVELS.length) state.level = saved.level;
    if (Number.isInteger(saved.sales) && saved.sales >= 0) state.sales = saved.sales;
    if (Number.isInteger(saved.stage) && saved.stage >= 1) state.stage = Math.min(saved.stage, stageFor(state.sales));
    state.decorations = known(saved.decorations);
    state.gifts = known(saved.gifts).filter((d) => !state.decorations.includes(d));
    return state;
  }

  // ---- お買いもの ----

  /** きょうの たな。あたらしい しなものを 多めに ならべる */
  function createShelf(state, rng) {
    const fresh = sample(GOODS.filter((g) => g.stage === state.stage), 3, rng);
    const others = sample(GOODS.filter((g) => g.stage <= state.stage && !fresh.includes(g)), 6 - fresh.length, rng);
    const { prices } = LEVELS.at(state.level - 1);
    const tags = [...sample(prices, 6, rng), pick(prices, rng)].slice(0, 6); // 5しゅるいしか ない段階では、1つだけ同じ ねだん
    return sample([...fresh, ...others], 6, rng).map((good, i) => ({ ...good, price: tags.at(i) }));
  }

  /** たなの しなもので できる注文を ぜんぶ */
  function possibleLines(shelf, shape) {
    if (shape.length === 0) return [[]];
    const [count, ...rest] = shape;
    return shelf.flatMap((good) => possibleLines(shelf.filter((g) => g !== good), rest).map((lines) => [{ ...good, count }, ...lines]));
  }

  const totalOf = (lines) => sum(lines.map((l) => l.price * l.count));

  /** なるべく大きい お金で はらう */
  function coinsFor(amount, coins) {
    let left = amount;
    return [...coins].reverse().flatMap((coin) => {
      const count = Math.floor(left / coin);
      left -= count * coin;
      return Array(count).fill(coin);
    });
  }

  /** お客さんの さいふ。ちょうど はらえる分に、つかわない お金を まぜる */
  function createPurse(total, level, rng) {
    let own = coinsFor(total, level.coins);
    const big = own.find((c) => level.coins.includes(c / 5));
    if (big && own.length <= 6 && rng() < 0.4) { // 5えんを 1えん5こに するなど、べつの出し方に
      own = [...own.slice(0, own.indexOf(big)), ...own.slice(own.indexOf(big) + 1), ...Array(5).fill(big / 5)];
    }
    const extra = Array.from({ length: 2 + Math.floor(rng() * 3) }, () => pick(level.coins, rng));
    return [...own, ...extra].sort((a, b) => b - a);
  }

  function createOrder(state, shelf, previous, rng) {
    const level = LEVELS.at(state.level - 1);
    const key = (lines) => lines.map((l) => l.name).join();
    const choices = level.shapes
      .map((shape) => possibleLines(shelf, shape).filter((lines) => totalOf(lines) <= level.max && !(previous && key(lines) === key(previous.lines))))
      .filter((list) => list.length > 0);
    const lines = pick(pick(choices, rng), rng);
    const total = totalOf(lines);
    if (rng() < level.change) {
      const paid = level.pays.find((p) => p > total);
      return { kind: 'change', lines, total, paid, target: paid - total, coins: level.coins };
    }
    return { kind: 'exact', lines, total, target: total, coins: createPurse(total, level, rng) };
  }

  function createDay(state, rng = Math.random) {
    const shelf = createShelf(state, rng);
    const orders = [];
    for (let i = 0; i < CUSTOMERS; i++) orders.push(createOrder(state, shelf, orders.at(-1), rng));
    return { shelf, orders };
  }

  // ---- ことば ----

  const COUNT_WORDS = ['ひとつ', 'ふたつ', 'みっつ'];
  const orderText = (order) => `${order.lines.map((l) => `${l.name}を ${COUNT_WORDS.at(l.count - 1)}`).join('と、 ')} ください`;
  const yen = (n) => `${n}えん`;

  /** おつりの かぞえ方。[[たす数, たした あと], …] を、きりのいい数に よりながら paid まで */
  function countUp(from, to) {
    const steps = [];
    let now = from;
    for (const unit of [10, 100, 1000]) {
      const next = Math.min(to, Math.ceil(now / unit) * unit);
      if (next > now) steps.push([next - now, next]);
      now = next;
    }
    return steps;
  }

  /** ちがっていたときの ことば。2回めからは、もっと くわしく */
  function hintText(order, given, misses) {
    const more = given < order.target;
    const gap = Math.abs(order.target - given);
    if (misses < 2) return `おしい！ いま ${yen(given)}。${more ? 'もう すこし いるみたい' : 'すこし おおいみたい'}`;
if (order.kind === 'exact' || misses > 3) return `だいじょうぶ！ ${more ? `あと ${yen(gap)} たしてみよう` : `${yen(gap)} へらしてみよう`}`;
    return 'だいじょうぶ！ じゅんばんに たしてみよう';
  }

  return {
    CUSTOMERS, STAGES, GOODS, DECORATIONS, LEVELS, STARTS, createState, needForNext, rangeOf, choose, grow, endDay, takeGift, restore,
    createDay, orderText, countUp, hintText, sum,
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = ShopLogic;
else window.ShopLogic = ShopLogic;
