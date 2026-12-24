/**
 * おみせやさんの 金額と おつりが 正しいことのテスト。
 *
 * logic.js の計算をなぞると、同じ間違いを見のがす。そこで「子供が見るもの」（注文の文、たなの ねだん、出された お金）だけを読み、
 * 1えんを 1まいずつ 山に積んだり とったりして 答えを出す。そのうえで、お金の おき方を かたっぱしから ためし、
 * 正解とされる額が それと 同じことを確かめる。
 */
const Logic = require('../../../games/shop/logic');
const Art = require('../../../games/shop/art');
const { seededRng } = require('../helpers/seeded-rng');

const LEVELS = Logic.LEVELS.map((_, i) => i + 1);
const DAYS = 150;
const HOW_MANY = new Map([['ひとつ', [0]], ['ふたつ', [0, 0]], ['みっつ', [0, 0, 0]]]);

/** 1えんの山を amount まい 積む */
const pile = (amount) => Array.from({ length: amount }, () => 'えん');

/** 注文の文を読み、たなの ねだんの とおりに 1えんを 積む */
function readBill(text, shelf) {
  const [, body] = text.match(/^(.+) ください$/);
  const bill = [];
  for (const part of body.split('と、 ')) {
    const [name, count] = part.split('を ');
    const goods = shelf.filter((g) => g.name === name);
    expect(goods).toHaveLength(1);
    HOW_MANY.get(count).forEach(() => bill.push(...pile(goods.at(0).price)));
  }
  return bill;
}

/** さいふの お金の 組み合わせで 作れる額を ぜんぶ */
function reachable(purse) {
  const amounts = new Set([0]);
  for (const coin of purse) for (const a of [...amounts]) amounts.add(a + coin);
  return amounts;
}

function eachOrder(level, check) {
  for (let seed = 0; seed < DAYS; seed++) {
    const rng = seededRng(seed * 31 + level);
    const state = { ...Logic.createState(), level, stage: (seed % Logic.STAGES.length) + 1 };
    const day = Logic.createDay(state, rng);
    expect(day.orders).toHaveLength(Logic.CUSTOMERS);
    day.orders.forEach((order) => check(order, day.shelf, state));
  }
}

describe.each(LEVELS)('むずかしさ %i', (level) => {
  test('たなには ちがう しなものが 6つ ならび、お店の大きさに 合っている', () => {
    eachOrder(level, (order, shelf, state) => {
      expect(new Set(shelf.map((g) => g.name)).size).toBe(6);
      shelf.forEach((g) => {
        expect(g.stage).toBeLessThanOrEqual(state.stage);
        expect(Number.isInteger(g.price) && g.price > 0).toBe(true);
      });
    });
  });

  test('もらう額・おつりが、1えんずつ 数えた 山と 同じ', () => {
    eachOrder(level, (order, shelf) => {
      const bill = readBill(Logic.orderText(order), shelf);
      expect(order.total).toBe(bill.length);
      if (order.kind === 'exact') {
        expect(order.target).toBe(bill.length);
        return;
      }
      const rest = pile(order.paid);
      bill.forEach(() => { expect(rest.length).toBeGreaterThan(0); rest.pop(); });
      expect(rest.length).toBeGreaterThan(0);
      expect(order.target).toBe(rest.length);
    });
  });

  test('正解の額を、画面に ある お金で かならず 作れる', () => {
    eachOrder(level, (order) => {
      if (order.kind === 'exact') {
        expect(order.coins.length).toBeLessThanOrEqual(24);
        expect(reachable(order.coins).has(order.target)).toBe(true);
        return;
      }
      // レジの お金は なんまいでも つかえる。1まいずつ ふやして、24まい（おける上限）までに とどくか
      let amounts = new Set([0]);
      for (let i = 0; i < 24 && !amounts.has(order.target); i++) {
        amounts = new Set([...amounts].flatMap((a) => order.coins.map((c) => a + c)).filter((a) => a <= order.target));
      }
      expect(amounts.has(order.target)).toBe(true);
    });
  });

  test('まちがいの ヒントに 出る数が 正しい', () => {
    eachOrder(level, (order) => {
      for (const given of [1, order.target - 1, order.target + 1, order.target + 7]) {
        if (given === order.target || given < 1) continue;
        const first = Logic.hintText(order, given, 1);
        expect(first).toContain(`いま ${given}えん`);
        expect(first.includes('もう すこし')).toBe(given < order.target);
        // くわしいヒントの とおりに 足し引きすると、ぴったりに なる
        const [, amount, word] = Logic.hintText(order, given, 4).match(/(\d+)えん (たして|へらして)みよう$/);
        const money = pile(given);
        pile(Number(amount)).forEach((yen) => (word === 'たして' ? money.push(yen) : money.pop()));
        expect(money.length).toBe(order.target);
      }
      if (order.kind === 'change') {
        const money = pile(order.total);
        const added = pile(0);
        Logic.countUp(order.total, order.paid).forEach(([add, next]) => {
          pile(add).forEach((yen) => { money.push(yen); added.push(yen); });
          expect(money.length).toBe(next);
        });
        expect(money.length).toBe(order.paid);
        expect(added.length).toBe(order.target);
      }
    });
  });
});

test('お金の絵に かいてある数は、その お金の額と 同じ', () => {
  for (const value of [1, 5, 10, 50, 100, 500, 1000]) {
    expect(Art.money(value).match(/<text[^>]*>(\d+)<\/text>/)[1]).toBe(String(value));
  }
});

test('おつりの ある むずかしさでは、ちょうどと おつりの 両方が 出る', () => {
  LEVELS.filter((l) => Logic.LEVELS.at(l - 1).change).forEach((level) => {
    const kinds = new Set();
    eachOrder(level, (order) => kinds.add(order.kind));
    expect([...kinds].sort()).toEqual(['change', 'exact']);
  });
});

describe('お店の 進みぐあい', () => {
  test('毎日 あそぶと、さいしょの日から 大きくなり、さいごは いちばん大きい お店に なる', () => {
    const state = { ...Logic.createState(), level: 1 };
    const stages = [];
    for (let day = 0; day < 40; day++) {
      state.sales += Logic.CUSTOMERS;
      Logic.endDay(state, 3, seededRng(day));
      if (state.gifts.length) Logic.takeGift(state, state.gifts.at(0));
      while (Logic.grow(state));
      stages.push(state.stage);
    }
    expect(stages.at(0)).toBe(2);
    expect(stages.at(-1)).toBe(Logic.STAGES.length);
    expect(Logic.needForNext(state)).toBeNull();
    expect(new Set(state.decorations).size).toBe(Logic.DECORATIONS.length);
    expect(state.gifts).toEqual([]);
  });

  test('よくできた日の つぎは 1つ むずかしく、なおしが 多かった日の つぎは 1つ やさしい。はしは こえない', () => {
    const after = (level, clean) => {
      const state = { ...Logic.createState(), level };
      Logic.endDay(state, clean, seededRng(1));
      return state.level;
    };
    expect([after(3, 5), after(3, 4), after(3, 3), after(3, 1), after(1, 0), after(8, 5)]).toEqual([4, 4, 3, 2, 1, 8]);
  });

  test('同じ むずかしさを えらびなおしても、進んだ分は もどらない', () => {
    const state = { ...Logic.createState(), level: 2 };
    Logic.choose(state, 'easy');
    expect(state.level).toBe(2);
    Logic.choose(state, 'hard');
    expect(state.level).toBe(6);
  });

  test('保存して 戻せる。こわれていても 遊べる', () => {
    const state = { v: 1, level: 5, sales: 33, stage: 4, decorations: ['🌷'], gifts: ['🎈'] };
    expect(Logic.restore(JSON.stringify(state))).toEqual(state);
    for (const broken of [null, '', '{', '[]', '{"v":1,"level":99,"sales":-1,"stage":6,"decorations":["x"],"gifts":3}']) {
      expect(Logic.restore(broken)).toEqual(Logic.createState());
    }
  });

  test('かざりには みんな おく場所が あり、場所は かさならない', () => {
    expect([...Art.SPOTS.keys()].sort()).toEqual([...Logic.DECORATIONS].sort());
    expect(new Set([...Art.SPOTS.values()].map(String)).size).toBe(Logic.DECORATIONS.length);
  });
});
