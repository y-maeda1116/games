/**
 * はかりやさんの こたえが 正しいことのテスト。
 *
 * こたえの計算をなぞると、同じ間違いを見のがす。そこで「子供が見る絵」（目もりの場所、はりの向き、つみきの はし、おもりの数字）だけから
 * 答えを読みとり、正解とされる えらびかたと同じことを確かめる。
 */
const Logic = require('../../../games/measure/logic');
const Art = require('../../../games/measure/art');
const Cards = require('../../../games/measure/cards');
const { seededRng } = require('../helpers/seeded-rng');

const LEVELS = Logic.LEVELS.map((_, i) => i + 1);
const svgOf = (html) => {
  const box = document.createElement('div');
  box.innerHTML = html;
  return box.firstElementChild;
};
const all = (svg, selector) => [...svg.querySelectorAll(selector)];
const numbersIn = (text) => text.match(/-?[\d.]+/g).map(Number);

/** たのみごとを たくさん作って 1つずつ調べる */
function eachOrder(kinds, check) {
  let count = 0;
  for (const level of LEVELS) {
    for (let seed = 0; seed < 150; seed++) {
      const orders = Logic.createDay({ ...Logic.createState(), level }, seededRng(seed * 31 + level));
      expect(orders).toHaveLength(Logic.CUSTOMERS);
      orders.filter((o) => kinds.includes(o.kind)).forEach((order) => { count += 1; check(order, level); });
    }
  }
  expect(count).toBeGreaterThan(100);
}
/** 「1キロ 300グラム」「7センチ 5ミリ」を、小さいほうの単位の数に */
function readText(text) {
  const units = new Map([['キロ', text.includes('グラム') ? 1000 : 1], ['グラム', 1], ['センチ', 10], ['ミリ', 1], ['こ', 1]]);
  return [...text.matchAll(/(\d+)(キロ|グラム|センチ|ミリ|こ)/g)].reduce((total, [, n, unit]) => total + n * units.get(unit), 0);
}

describe('えらびかた', () => {
  test('正解が ちょうど1つ入り、同じことばや 0以下は ない。小さい順に ならぶ', () => {
    eachOrder(['blocks', 'line', 'weights', 'ruler', 'dial'], (order) => {
      expect(order.choices.filter((c) => c === order.target)).toHaveLength(1);
      expect(order.choices).toHaveLength(['blocks', 'line'].includes(order.kind) ? 3 : 4);
      expect(new Set(order.choices.map((c) => Logic.valueText(order, c))).size).toBe(order.choices.length);
      expect(Math.min(...order.choices)).toBeGreaterThan(0);
      expect(order.choices).toEqual([...order.choices].sort((a, b) => a - b));
    });
  });

  test('えらびかたの ことばは、その量を 正しく あらわす', () => {
    eachOrder(['weights', 'ruler', 'dial'], (order) => order.choices.forEach((c) => {
      const text = Logic.valueText(order, c);
      const scale = order.dial?.max === 4000 && !text.includes('グラム') ? 1000 : 1;
      expect(readText(text) * scale).toBe(c);
    }));
  });
});

describe('てんびん', () => {
  /** さらの たかさ。大きいほど 下 */
  function panHeights(angle) {
    const svg = svgOf(Art.balance('', ''));
    Art.setTilt(svg, angle);
    return ['left', 'right'].map((name) => numbersIn(svg.querySelector(`[data-pan="${name}"]`).getAttribute('transform')).at(1));
  }

  test('おもい ほうが 目で見て わかるだけ 下がり、同じなら たいらに なる', () => {
    for (let left = 0; left <= 12; left++) {
      for (let right = 0; right <= 12; right++) {
        const [l, r] = panHeights(Logic.tilt(left, right));
        if (left === right) expect(l).toBe(r);
        else if (left > right) expect(l - r).toBeGreaterThan(12);
        else expect(r - l).toBeGreaterThan(12);
      }
    }
    const [l, r] = panHeights(Logic.tilt(287, 286));
    expect(l - r).toBeGreaterThan(12);
  });

  test('くらべる ものは みんな ちがう重さで、1つずつ くらべて のこったものが 正解', () => {
    eachOrder(['compare'], (order) => {
      const { things, ask, answer } = order;
      expect(new Set(things.map((t) => t.name)).size).toBe(things.length);
      expect(new Set(things.map((t) => t.weight)).size).toBe(things.length);
      let best = 0;
      things.forEach((thing, i) => {
        if (i === 0) return;
        const [l, r] = panHeights(Logic.tilt(things.at(best).weight, thing.weight));
        if (ask === 'heavy' ? r > l : r < l) best = i;
      });
      expect(answer).toBe(best);
      expect(Logic.askText(order)).toContain(ask === 'heavy' ? 'おもい' : 'かるい');
    });
  });

  test('ほんものを くらべるときは、4ばい以上 ちがうものだけ', () => {
    eachOrder(['compare'], ({ things }) => {
      if (things.some((t) => t.box)) return;
      const [a, b] = things.map((t) => t.weight).sort((x, y) => x - y);
      expect(b / a).toBeGreaterThanOrEqual(4);
    });
  });

  test('さいごの はこは、いちばん おもいものが 1つだけ', () => {
    for (let seed = 0; seed < 200; seed++) {
      const { things, answer } = Logic.createBonus(seededRng(seed));
      things.forEach((t, i) => { if (i !== answer) expect(t.weight).toBeLessThan(things.at(answer).weight); });
    }
  });

  test('おもりは 7こまでで つりあい、絵の おもりの数字を たすと 正解', () => {
    eachOrder(['weights'], (order) => {
      // 大きい おもりから のせて、下がりすぎたら もどす
      const pieces = [];
      for (const coin of order.coins) {
        while (Logic.tilt(order.target, Logic.sum(pieces) + coin) <= 0) pieces.push(coin);
      }
      expect(pieces.length).toBeLessThanOrEqual(Logic.MAX_WEIGHTS);
      expect(Logic.tilt(order.target, Logic.sum(pieces))).toBe(0);
      const shown = all(svgOf(`<svg>${Art.weightPile(pieces)}</svg>`), 'text').map((t) => Number(t.textContent));
      expect(shown.reduce((a, b) => a + b, 0)).toBe(order.target);
      expect(order.target).toBeGreaterThanOrEqual(order.thing.from);
      expect(order.target).toBeLessThanOrEqual(order.thing.to);
    });
  });
});

describe('ながさ', () => {
  test('つみきを ならべて はしが そろう数が 正解', () => {
    eachOrder(['line'], (order) => {
      const svg = svgOf(Art.lineUp(order, order.target, true));
      const long = svg.querySelector('[data-long]');
      const blocks = all(svg, '[data-block] rect').map((r) => [Number(r.getAttribute('x')), Number(r.getAttribute('width'))]);
      expect(blocks.at(0)[0]).toBe(Number(long.dataset.left));
      blocks.slice(1).forEach(([x], i) => expect(x).toBe(blocks.at(i)[0] + blocks.at(i)[1]));
      expect(blocks.at(-1)[0] + blocks.at(-1)[1]).toBe(Number(long.dataset.right));
      expect(all(svg, '[data-block] text').at(-1).textContent).toBe(String(order.target));
      expect(Number(long.dataset.right) + 32).toBeLessThanOrEqual(360);
    });
  });

  test('0を はしに 合わせると、もう1つの はしに ある目もりが 正解。はじめは ずれている', () => {
    eachOrder(['ruler'], (order) => {
      const svg = svgOf(Art.ruler(order));
      const long = svg.querySelector('[data-long]').dataset;
      const ticks = all(svg, '[data-tick]').map((t) => numbersIn(t.getAttribute('d'))[0]);
      const labels = all(svg, '[data-cm]').map((t) => [Number(t.getAttribute('x')), Number(t.textContent)]);
      const cm = labels.at(1)[0] - labels.at(0)[0];
      const shiftOf = (zero) => {
        Art.setZero(svg, order, zero);
        return numbersIn(svg.querySelector('[data-ruler]').getAttribute('transform'))[0];
      };
      const wrong = shiftOf(order.zero);
      expect(Math.abs(wrong - long.left)).toBeGreaterThan(cm / 2);
      expect(wrong).toBeGreaterThan(0);

      const shift = shiftOf(Logic.snapZero(order.start + 2, order.start));
      expect(shift + labels.at(0)[0]).toBeCloseTo(Number(long.left), 1);
      const end = Number(long.right) - shift;
      expect(Math.min(...ticks.map((t) => Math.abs(t - end)))).toBeLessThan(0.05); // ちょうど 目もりの上
      const before = labels.filter(([x]) => x <= end + 0.05).at(-1);
      const small = Math.round(((end - before[0]) / cm) * 10);
      expect(order.choices.filter((c) => readText(Logic.valueText(order, c)) === before[1] * 10 + small)).toEqual([order.target]);
      expect(Number(long.right)).toBeLessThanOrEqual(360);
    });
  });
});

describe('はかり', () => {
  const angleAt = (x, y) => ((Math.atan2(x - 180, 206 - y) * 180) / Math.PI + 360) % 360;

  test('数字の 向きと 目もりの かずから 読んだ値が、正解と 同じ', () => {
    eachOrder(['dial', 'pour'], (order) => {
      const svg = svgOf(Art.dialScale(order.dial, '', Logic.angleOf, true));
      Art.setNeedle(svg, Logic.angleOf(order.dial, order.target));
      const needle = numbersIn(svg.querySelector('[data-needle]').getAttribute('transform'))[0];
      const labels = all(svg, '[data-label]').map((t) => {
        const y = Number(t.getAttribute('y')) - 6;
        const text = t.textContent;
        return { angle: angleAt(Number(t.getAttribute('x')), y), value: text.includes('キロ') ? parseInt(text, 10) * 1000 : Number(text) };
      }).sort((a, b) => a.value - b.value);
      const ticks = all(svg, '[data-tick]').map((t) => angleAt(...numbersIn(t.getAttribute('d')))).sort((a, b) => a - b);
      // はりの てまえの 数字から、となりの 数字までを、目もりの かずで わって すすむ
      const at = labels.filter((l) => l.angle <= needle + 0.2).at(-1);
      const gap = labels.at(1).value / ticks.filter((t) => t > 0.2 && t <= labels.at(1).angle + 0.2).length;
      const passed = ticks.filter((t) => t > at.angle + 0.2 && t <= needle + 0.2).length;
      expect(Math.min(...ticks.map((t) => Math.abs(t - needle)))).toBeLessThan(0.1);
      expect(at.value + passed * gap).toBe(order.target);
      expect(order.target).toBeGreaterThan(0);
      expect(order.target).toBeLessThan(order.dial.max);
    });
  });

  test('のせるものは、ほんものに ありそうな重さ', () => {
    eachOrder(['dial'], ({ thing, target }) => {
      expect(target).toBeGreaterThanOrEqual(thing.from);
      expect(target).toBeLessThanOrEqual(thing.to);
    });
  });
});

describe('進みぐあい', () => {
  test('できぐあいで 1つだけ 上がり下がりし、はじと はじで とまる。カードは いつも もらえる', () => {
    const after = (level, clean) => {
      const state = { ...Logic.createState(), level };
      Logic.endDay(state, clean);
      expect(state.cards).toBe(1);
      return state.level;
    };
    expect([after(1, 5), after(1, 0), after(3, 3), after(3, 1), after(6, 5)]).toEqual([2, 1, 3, 2, 6]);
  });

  test('同じ むずかしさを えらびなおしても、進んだ分は のこる', () => {
    const state = { ...Logic.createState(), level: 4 };
    Logic.choose(state, 'medium');
    expect(state.level).toBe(4);
    Logic.choose(state, 'hard');
    expect(state.level).toBe(5);
  });

  test('こわれた保存は、だいじょうぶな所だけ のこす', () => {
    for (const text of [null, '', '{', 'null', '[]', '{"v":2,"cards":3}']) expect(Logic.restore(text)).toEqual(Logic.createState());
    expect(Logic.restore('{"v":1,"level":9,"served":-1,"cards":4}')).toEqual({ v: 1, level: null, served: 0, cards: 4 });
    const state = { v: 1, level: 3, served: 7, cards: 2 };
    expect(Logic.restore(JSON.stringify(state))).toEqual(state);
  });
});

describe('ことば', () => {
  test('子供が読む文に 漢字がなく、まちがえても せめない', () => {
    const texts = Cards.flatMap((c) => [c.name, c.size, c.text]);
    eachOrder(['compare', 'blocks', 'line', 'weights', 'ruler', 'dial', 'pour'], (order) => {
      texts.push(Logic.askText(order));
      for (const misses of [1, 2]) for (const aligned of [true, false]) texts.push(Logic.hintText(order, misses, { given: 0, aligned }));
    });
    expect(texts.join('')).not.toMatch(/[一-龠]|undefined|NaN|だめ|まちがい/);
    expect(new Set(Cards.map((c) => c.name)).size).toBe(Cards.length);
  });
});
