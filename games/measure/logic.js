/**
 * はかりやさんの ルール（DOM に依存しない）。
 *
 * 1日のながれ: お客さんが 5人 くる → たのまれた ものを、てんびん・ものさし・はかりで たしかめて こたえる。
 * さいごに、3つの はこから いちばん おもい はこを てんびんで さがすと、びっくりずかんの カードが 1まい もらえる。
 * まちがえても へるものは ない。1日ごとに、できぐあいで つぎの日の むずかしさが 少しだけ かわる。
 *
 * 長さは ミリ（mm）、重さは はかり（DIALS）の単位の数で もつ。
 */
const MeasureLogic = (() => {
  const CUSTOMERS = 5; // 1日の お客さん
  const SCENE_WIDTH = 360; // 長さの絵の はば。scale は 1センチの 大きさ
  const SNAP = 3; // ものさしの 0 が、ものの はしに これだけ 近ければ ぴったり合う（mm）

  // weight は どちらが重いかを くらべるための めやす（グラム）。4ばい以上 ちがうものだけを くらべる。size は 絵の大きさ
  const THINGS = [
    ['🎈', 'ふうせん', 3, 1.3], ['🍂', 'はっぱ', 1, 0.8], ['✏️', 'えんぴつ', 5, 0.8], ['🍓', 'いちご', 15, 0.6], ['🥚', 'たまご', 60, 0.65],
    ['🍎', 'りんご', 300, 0.8], ['🔨', 'かなづち', 500, 0.85], ['🍍', 'パイナップル', 1500, 1], ['🍉', 'すいか', 6000, 1.1], ['🪑', 'いす', 5000, 1.3],
    ['🚲', 'じてんしゃ', 18000, 1.4], ['🏐', 'バレーボール', 270, 0.9], ['🐘', 'ぞう', 5000000, 1.5], ['🐭', 'ねずみ', 20, 0.6], ['🐄', 'うし', 600000, 1.4], ['🐥', 'ひよこ', 40, 0.6],
  ].map(([emoji, name, weight, size]) => ({ emoji, name, weight, size }));

  const BOXES = [
    { box: 'red', name: 'あかい はこ' }, { box: 'blue', name: 'あおい はこ' }, { box: 'yellow', name: 'きいろい はこ' }, { box: 'green', name: 'みどりの はこ' },
  ];
  const TOYS = [['🧸', 'ぬいぐるみ'], ['🚗', 'くるま'], ['🍎', 'りんご'], ['🍌', 'バナナ'], ['🥕', 'にんじん'], ['🎺', 'ラッパ'], ['👟', 'くつ'], ['⚽', 'ボール'], ['🍩', 'ドーナツ'], ['🤖', 'ロボット']]
    .map(([emoji, name]) => ({ emoji, name }));
  // おもりで はかるもの。from〜to は、ほんものに ありそうな重さ（グラム）
  const LIGHTS = [
    ['🍓', 'いちご', 10, 25], ['🍪', 'クッキー', 8, 16], ['🔑', 'かぎ', 10, 30], ['🥚', 'たまご', 50, 70], ['🍊', 'みかん', 70, 99], ['🧦', 'くつした', 30, 60],
    ['🍎', 'りんご', 200, 300], ['🍌', 'バナナ', 120, 200], ['🥔', 'じゃがいも', 100, 200], ['🍅', 'トマト', 120, 220],
  ].map(([emoji, name, from, to]) => ({ emoji, name, from, to }));
  // 長さを はかるもの。絵は art.js の longThing
  const LONGS = [['pencil', 'えんぴつ'], ['snake', 'へび'], ['train', 'でんしゃ'], ['carrot', 'にんじん'], ['caterpillar', 'いもむし'], ['ribbon', 'リボン']]
    .map(([shape, name]) => ({ shape, name }));

  const goods = (rows) => rows.map(([emoji, name, from, to]) => ({ emoji, name, from, to }));
  /** はかり。tick は いちばん小さい 目もり、label は 数字を書く間かく、max で 1まわり */
  const DIALS = new Map([
    ['kilo10', { unit: 'キロ', max: 10, tick: 1, middle: 5, label: 1, stuffs: ['おこめ', 'すな', 'つち'], things: goods([
      ['🍉', 'すいか', 4, 9], ['🐱', 'ねこ', 3, 5], ['🐶', 'いぬ', 4, 9], ['🐰', 'うさぎ', 1, 3], ['🎃', 'かぼちゃ', 2, 4], ['🪑', 'いす', 3, 6], ['🎒', 'リュック', 1, 4]]) }],
    ['gram100', { unit: 'グラム', max: 100, tick: 5, middle: 10, label: 10, stuffs: ['さとう', 'しお', 'こむぎこ'], things: goods([
      ['🍊', 'みかん', 70, 95], ['🍓', 'いちご', 10, 25], ['🥚', 'たまご', 50, 70], ['🔑', 'かぎ', 10, 30], ['🧦', 'くつした', 30, 60], ['🍄', 'きのこ', 10, 30], ['🍙', 'おにぎり', 80, 95]]) }],
    ['gram1000', { unit: 'グラム', max: 1000, tick: 50, middle: 100, label: 200, stuffs: ['さとう', 'こむぎこ', 'おこめ'], things: goods([
      ['🍎', 'りんご', 200, 350], ['🥕', 'にんじん', 100, 250], ['🍞', 'しょくパン', 350, 450], ['👟', 'くつ', 200, 400], ['📕', 'ほん', 200, 900], ['🧸', 'ぬいぐるみ', 200, 800], ['🏀', 'バスケットボール', 600, 650]]) }],
    ['gram4000', { unit: 'グラム', max: 4000, tick: 100, middle: 500, label: 1000, stuffs: ['おこめ', 'こむぎこ', 'すな'], things: goods([
      ['🍍', 'パイナップル', 1000, 2500], ['🍈', 'メロン', 1000, 2000], ['🎃', 'かぼちゃ', 1200, 3500], ['🐰', 'うさぎ', 1200, 3500], ['🥬', 'はくさい', 1000, 2800], ['🎒', 'リュック', 1000, 3500]]) }],
  ]);

  /**
   * kinds は その日の お客さんの たのみごと。compare は くらべる数、blocks は つみきの数、weights は おもり、
   * ruler の step は 長さの きざみ（mm）、scale は 1センチの大きさ、dial は はかりの種類。
   */
  const LEVELS = [
    { note: 'くらべる・つみきで かぞえる', kinds: ['compare', 'blocks', 'compare', 'line', 'line'], compare: 2, blocks: [2, 5] },
    { note: 'つみきと キロの はかり', kinds: ['compare', 'blocks', 'line', 'dial', 'pour'], compare: 2, blocks: [4, 8], dial: 'kilo10' },
    { note: 'ものさしで なんセンチ', kinds: ['compare', 'ruler', 'ruler', 'dial', 'pour'], compare: 3, blocks: [5, 9], ruler: { step: 10, from: 30, to: 90, scale: 32 }, dial: 'kilo10' },
    { note: 'グラムの おもりと はかり', kinds: ['compare', 'weights', 'ruler', 'dial', 'pour'], compare: 3, weights: { coins: [10, 5, 1], max: 30 }, ruler: { step: 10, from: 30, to: 90, scale: 32 }, dial: 'gram100' },
    { note: 'めもりの あいだを よむ', kinds: ['compare', 'weights', 'ruler', 'dial', 'pour'], compare: 4, weights: { coins: [50, 10, 5, 1], max: 99 }, ruler: { step: 5, from: 25, to: 85, scale: 36 }, dial: 'gram1000' },
    { note: 'ミリと 1キロ なんグラム', kinds: ['weights', 'ruler', 'ruler', 'dial', 'pour'], weights: { coins: [100, 50, 10, 5, 1], max: 300 }, ruler: { step: 1, from: 31, to: 78, scale: 40 }, dial: 'gram4000' },
  ];
  const STARTS = [{ id: 'easy', from: 1, to: 2 }, { id: 'medium', from: 3, to: 4 }, { id: 'hard', from: 5, to: 6 }];
  const MAX_WEIGHTS = 7; // 1つの たのみごとで つかう おもりの数

  const pick = (list, rng) => list.at(Math.floor(rng() * list.length));
  function sample(list, count, rng) {
    const rest = [...list];
    return Array.from({ length: Math.min(count, rest.length) }, () => rest.splice(Math.floor(rng() * rest.length), 1)[0]);
  }
  const range = (from, to, step = 1) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
  const sum = (numbers) => numbers.reduce((a, b) => a + b, 0);

  // ---- 進みぐあい ----

  const createState = () => ({ v: 1, level: null, served: 0, cards: 0 });
  const rangeOf = (level) => STARTS.find((s) => level >= s.from && level <= s.to);

  /** 同じ むずかしさを えらびなおしたときは、進んだ分を そのままにする */
  function choose(state, id) {
    const start = STARTS.find((s) => s.id === id);
    if (state.level === null || rangeOf(state.level) !== start) state.level = start.from;
  }

  /** 1日の おわり。clean は、1回で できた お客さんの数 */
  function endDay(state, clean) {
    const before = state.level;
    if (clean >= CUSTOMERS - 1) state.level = Math.min(LEVELS.length, state.level + 1);
    else if (clean <= 1) state.level = Math.max(1, state.level - 1);
    state.cards += 1;
    return { levelUp: state.level > before };
  }

  /** 保存がない・こわれているときは、だいじょうぶな所だけ のこす */
  function restore(text) {
    const state = createState();
    let saved;
    try { saved = JSON.parse(text); } catch { return state; }
    if (!saved || saved.v !== 1) return state;
    const count = (n) => (Number.isInteger(n) && n >= 0 ? n : 0);
    if (Number.isInteger(saved.level) && saved.level >= 1 && saved.level <= LEVELS.length) state.level = saved.level;
    state.served = count(saved.served);
    state.cards = count(saved.cards);
    return state;
  }

  // ---- ことば ----

  const lengthText = (mm) => [mm >= 10 ? `${Math.floor(mm / 10)}センチ` : '', mm % 10 ? `${mm % 10}ミリ` : ''].filter(Boolean).join(' ');
  function weightText(value, unit = 'グラム') {
    if (unit !== 'グラム' || value < 1000) return `${value}${unit}`;
    return [`${Math.floor(value / 1000)}キロ`, value % 1000 ? `${value % 1000}グラム` : ''].filter(Boolean).join(' ');
  }
  /** こたえの えらびかたに 書くことば */
  function valueText(order, value) {
    if (order.kind === 'ruler') return lengthText(value);
    if (order.kind === 'weights') return weightText(value);
    if (order.dial) return weightText(value, order.dial.unit);
    return `${value}こ`;
  }
  function askText(order) {
    switch (order.kind) {
      case 'compare': {
        const word = order.ask === 'heavy' ? 'おもい' : 'かるい';
        return order.things.length === 2 ? `${word}のは どっちかな？` : `いちばん ${word} はこは どれかな？`;
      }
      case 'blocks': return `${order.thing.name}の おもさは、つみき なんこぶん？`;
      case 'line': return `${order.thing.name}の ながさは、つみき なんこぶん？`;
      case 'ruler': return order.step === 10 ? `${order.thing.name}の ながさは なんセンチ？` : `${order.thing.name}の ながさは どれくらい？`;
      case 'weights': return `${order.thing.name}の おもさは なんグラム？`;
      case 'dial': return `${order.thing.name}の おもさは ${order.dial.max > 1000 ? 'どれくらい' : `なん${order.dial.unit}`}？`;
      default: return `${order.stuff}を ${valueText(order, order.target)} ください`;
    }
  }

  // ---- たのみごと ----

  /** こたえと、まぎらわしい数を 小さい順に ならべる。first は 先に まぜたい数 */
  function createChoices(target, near, count, rng, first = []) {
    const ok = (n) => n > 0 && n !== target;
    const special = [...new Set(first)].filter(ok).slice(0, 1);
    const others = sample([...new Set(near)].filter((n) => ok(n) && !special.includes(n)), count - 1 - special.length, rng);
    return [target, ...special, ...others].sort((a, b) => a - b);
  }

  function createCompare(level, rng) {
    const ask = rng() < 0.6 ? 'heavy' : 'light';
    let things;
    if (level.compare === 2) {
      const first = pick(THINGS, rng);
      const far = THINGS.filter((t) => Math.max(t.weight, first.weight) >= 4 * Math.min(t.weight, first.weight));
      things = sample([first, pick(far, rng)], 2, rng);
    } else {
      things = createBoxes(level.compare, rng);
    }
    return { kind: 'compare', skill: 'compare', ask, things, answer: extreme(things, ask) };
  }
  function createBoxes(count, rng) {
    const weights = sample(range(1, 9), count, rng);
    return sample(BOXES, count, rng).map((box, i) => ({ ...box, size: 1, weight: weights.at(i) }));
  }
  function extreme(things, ask) {
    const weights = things.map((t) => t.weight);
    return weights.indexOf(ask === 'heavy' ? Math.max(...weights) : Math.min(...weights));
  }

  /** なるべく大きい おもりで つくる */
  function weightsFor(amount, coins) {
    let left = amount;
    return coins.flatMap((coin) => {
      const count = Math.floor(left / coin);
      left -= count * coin;
      return Array(count).fill(coin);
    });
  }

  function createWeights(level, rng) {
    const { coins, max } = level.weights;
    const options = LIGHTS.map((thing) => ({
      thing, values: range(thing.from, Math.min(max, thing.to)).filter((n) => n > max / 10 && weightsFor(n, coins).length <= MAX_WEIGHTS),
    })).filter((o) => o.values.length > 0 && (max < 200 || o.thing.from >= 100));
    const { thing, values } = pick(options, rng);
    const target = pick(values, rng);
    const near = [-10, -5, -2, -1, 1, 2, 5, 10].map((d) => target + d);
    return { kind: 'weights', skill: 'weights', thing, target, coins, choices: createChoices(target, near, 4, rng) };
  }

  function createRuler(level, rng) {
    const { step, from, to, scale } = level.ruler;
    const target = pick(range(from, to, step), rng);
    const room = Math.floor((SCENE_WIDTH / scale) * 10) - 5;
    const start = pick(range(5, room - target), rng);
    // はじめは 0 が ずれている。ずれたまま 読んだ数も、まちがいの えらびかたに 入れる
    const zero = pick([-20, -10, 10, 20].map((d) => start + d).filter((z) => z >= 4 && z <= room - 20), rng);
    const near = step === 10 ? [-20, -10, 10, 20] : [-10, -5, 5, 10];
    if (step === 1) near.push(-3, 3);
    return {
      kind: 'ruler', skill: 'ruler', thing: pick(LONGS, rng), target, start, zero, step, scale,
      choices: createChoices(target, near.map((d) => target + d), 4, rng, [start + target - zero]),
    };
  }

  function createDial(level, rng) {
    const dial = DIALS.get(level.dial);
    const thing = pick(dial.things, rng);
    const target = pick(range(thing.from, thing.to, dial.tick), rng);
    const near = [-3, -2, -1, 1, 2, 3].map((d) => target + d * dial.tick).filter((n) => n < dial.max);
    // 数字の よみまちがい（1キロ 300 を 300 など）も まぜる
    const wrongLabel = rng() < 0.5 ? target + dial.label : target - dial.label;
    return { kind: 'dial', skill: 'dial', dial, thing, target, choices: createChoices(target, near, 4, rng, wrongLabel < dial.max ? [wrongLabel] : []) };
  }
  function createPour(level, rng) {
    const dial = DIALS.get(level.dial);
    const steps = dial.max / dial.tick;
    return { kind: 'pour', skill: 'pour', dial, stuff: pick(dial.stuffs, rng), target: dial.tick * pick(range(Math.ceil(steps * 0.2), Math.floor(steps * 0.9)), rng) };
  }

  function createOrder(kind, level, rng) {
    if (kind === 'compare') return createCompare(level, rng);
    if (kind === 'weights') return createWeights(level, rng);
    if (kind === 'ruler') return createRuler(level, rng);
    if (kind === 'dial') return createDial(level, rng);
    if (kind === 'pour') return createPour(level, rng);
    const [from, to] = level.blocks;
    const target = pick(range(from, to), rng);
    const near = [-2, -1, 1, 2].map((d) => target + d);
    return { kind, skill: 'count', thing: pick(kind === 'blocks' ? TOYS : LONGS, rng), target, choices: createChoices(target, near, 3, rng) };
  }

  function createDay(state, rng = Math.random) {
    const level = LEVELS.at(state.level - 1);
    const orders = [];
    for (const kind of sample(level.kinds, CUSTOMERS, rng)) {
      const before = orders.at(-1);
      let order = createOrder(kind, level, rng);
      // 2回 つづけて まったく同じ たのみごとには しない
      for (let i = 0; i < 20 && before && askText(before) === askText(order) && before.target === order.target; i++) order = createOrder(kind, level, rng);
      orders.push(order);
    }
    return orders;
  }

  /** 1日の さいごの、いちばん おもい はこ さがし */
  function createBonus(rng = Math.random) {
    const things = createBoxes(3, rng);
    return { kind: 'compare', bonus: true, ask: 'heavy', things, answer: extreme(things, 'heavy') };
  }

  // ---- はかる ----

  /** てんびんの かたむき（度）。みぎが重いと プラス。ちがいが 1つでも、目で見て わかる角度にする */
  function tilt(left, right) {
    if (left === right) return 0;
    const part = Math.abs(right - left) / Math.max(left, right);
    return Math.sign(right - left) * (4 + 12 * part);
  }
  const angleOf = (dial, value) => (Math.min(value, dial.max) / dial.max) * 360;
  /** ものさしを うごかしたあとの 0 の場所。ものの はしに 近ければ ぴったり合わせる */
  const snapZero = (zero, start) => (Math.abs(zero - start) <= SNAP ? start : Math.round(zero));

  /** まちがえたときの ことば。2回めからは もっと くわしく */
  function hintText(order, misses, { given = 0, aligned = true } = {}) {
    switch (order.kind) {
      case 'compare': return `だいじょうぶ！ ${order.ask === 'heavy' ? 'おもい ほうが したに さがるよ' : 'かるい ほうが うえに あがるよ'}${order.things.length > 2 ? '。もういちど のせて みよう' : ''}`;
      case 'blocks':
      case 'line': return 'おしい！ つみきに すうじを つけたよ。いっしょに かぞえよう';
      case 'weights': return misses < 2 ? 'おしい！ おもりの すうじを ぜんぶ たしてみよう' : `だいじょうぶ！ ${weightsFor(order.target, order.coins).join('＋')} は いくつかな？`;
      case 'ruler':
        if (!aligned) return 'おしい！ ものさしの 0を、ひだりの はしに あわせてみよう';
        return misses < 2 ? 'おしい！ みぎの はしの めもりを よんでみよう' : `だいじょうぶ！ ${Math.floor(order.target / 10)}の めもりの ${order.target % 10 ? 'すこし みぎだよ' : 'ところだよ'}`;
      case 'dial': return misses < 2 ? 'おしい！ はりの さきを よく みてね' : `だいじょうぶ！ ちいさい めもり 1つで ${weightText(order.dial.tick, order.dial.unit)}だよ`;
      default: {
        const more = given < order.target;
        if (misses < 2) return more ? 'おしい！ もう すこし いれてね' : 'おしい！ すこし おおいみたい';
        return `だいじょうぶ！ あと ${weightText(Math.abs(order.target - given), order.dial.unit)} ${more ? 'いれてみよう' : 'へらしてみよう'}`;
      }
    }
  }

  return {
    CUSTOMERS, SCENE_WIDTH, THINGS, BOXES, DIALS, LEVELS, STARTS, MAX_WEIGHTS, createState, rangeOf, choose, endDay, restore, valueText, askText, lengthText, weightText,
    createOrder, createDay, createBonus, weightsFor, tilt, angleOf, snapZero, hintText, sum,
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = MeasureLogic;
else window.MeasureLogic = MeasureLogic;
