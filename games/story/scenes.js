/**
 * できごと（だれが なにを する）を、動く絵の「時間ごとの 場所」に する（DOM に依存しない）。
 * どの組み合わせも ここで決まるので、文と 起きることが 合っているかを テストで ぜんぶ 確かめられる。
 *
 * build(event, order) → { length, actors, cues }
 * at(scene, time)     → その時刻の actors の { x, up（地面からの高さ）, s, r, o, face, arms, ribbon }
 * order は 文の ことばの順番。左から この順に立つ。
 */
const StoryScenes = (() => {
  const isNode = typeof module !== 'undefined' && module.exports;
  const { wordOf } = isNode ? require('./words') : window.StoryWords;

  const WIDTH = 360;
  const MIDDLE = WIDTH / 2;
  const GROUND = 222;
  /** 頭の てっぺんの高さ。上に のせるときに つかう */
  const heightOf = (id, scale) => wordOf(id).top * scale;
  const START = { x: MIDDLE, up: 0, s: 1, r: 0, o: 1, hop: 0, face: 'smile', arms: 'down', ribbon: false };

  /** frames は [時刻, かわる ところだけ]。書いていない ところは 前のまま */
  function actor(id, kind, art, frames, color = null) {
    let last = START;
    const full = frames.map(([t, change]) => {
      last = { ...last, hop: 0, ...change, t };
      return last;
    });
    return { id, kind, art, color, frames: full };
  }
  const prop = (art, frames) => actor(art, 'prop', art, frames);
  const word = (text, t, x, up, r = -8) => actor(`word-${t}`, 'word', text, [
    [0, { x, up, r, s: 0.3, o: 0 }], [t, {}], [t + 180, { s: 1.15, o: 1 }], [t + 300, { s: 1 }], [t + 1000, {}], [t + 1250, { o: 0 }],
  ]);
  /** from から to まで、every ミリ秒ごとに 2つの形を くりかえす */
  const repeat = (from, to, every, one, two) => {
    const frames = [];
    for (let t = from, i = 0; t <= to; t += every, i++) frames.push([t, i % 2 ? two : one]);
    return frames;
  };

  const SCENES = new Map([
    ['eat', ({ a, o, dir }) => {
      const big = Math.max(a.s, 0.95);
      const end = 1.3;
      const mouth = { x: o.x - dir * 62, up: wordOf(a.id).mouth * big - 8 };
      // おなかの まど。口が ひくい絵では、口に かさならないように よこへ ずらす
      const belly = { x: MIDDLE - (wordOf(a.id).mouth < 34 ? 27 : 0), up: 20 };
      return {
        length: 3000,
        actors: [
          actor('agent', 'noun', a.id, [
            [0, { x: a.x, s: a.s }], [500, { face: 'big', arms: 'up', s: big }], [1000, { x: mouth.x, hop: 16 }], [1450, {}],
            [1550, { face: 'smile', arms: 'down' }], ...repeat(1650, 2100, 150, { s: big * 1.08 }, { s: big }),
            [2500, { x: MIDDLE, s: end }], [2600, { face: 'happy' }], [2800, { s: end * 1.05 }], [3000, { s: end }],
          ]),
          prop('belly', [[0, { ...belly, o: 0 }], [2400, {}], [2600, { o: 1 }], [3000, {}]]),
          actor('object', 'noun', o.id, [
            [0, { x: o.x, s: o.s }], [600, { face: 'wow', arms: 'up' }], [1000, {}], [1440, { ...mouth, s: 0.12, r: dir * 360 }], [1441, { o: 0 }],
            [2400, { x: belly.x, up: belly.up - 11, s: 0.24, r: 0, face: 'smile', arms: 'down' }], [2600, { o: 1 }], [3000, {}],
          ]),
          word('ぱくっ！', 1350, MIDDLE, 170),
        ],
        cues: [[1000, 300, 500, 0.15], [1430, 500, 140, 0.25], [2600, 180, 120, 0.3]],
      };
    }],

    ['lift', ({ a, o, dir }) => {
      const top = heightOf(a.id, a.s) + 4;
      const heavy = o.s > a.s;
      return {
        length: 3000,
        actors: [
          actor('object', 'noun', o.id, [
            [0, { x: o.x, s: o.s }], [600, { x: MIDDLE + dir * 78 }], [900, { face: 'wow', arms: 'up' }], [1500, { x: MIDDLE, up: top }],
            [1900, { up: top + 8, face: 'happy' }], [2200, { up: top }], [2600, { up: top + 8 }], [3000, { up: top }],
          ]),
          actor('agent', 'noun', a.id, [
            [0, { x: a.x, s: a.s }], [600, { x: MIDDLE }], [700, { arms: 'front' }], [1000, { arms: 'up', face: 'strain' }], [1500, {}],
            [1900, { face: heavy ? 'strain' : 'happy' }], ...repeat(2100, 3000, 150, { r: heavy ? 2 : 0 }, { r: heavy ? -2 : 0 }), [3001, { r: 0 }],
          ]),
          ...(heavy ? [prop('sweat', [[0, { x: MIDDLE + 46, up: 74, o: 0 }], [1600, { o: 1 }], [2300, { up: 40, x: MIDDLE + 56 }], [2400, { o: 0 }]])] : []),
          word('よいしょ！', 1000, MIDDLE - dir * 100, 120),
        ],
        cues: [[1000, 200, 440, 0.4], [1500, 660, 660, 0.12]],
      };
    }],

    ['throw', ({ a, o, dir }) => {
      const top = heightOf(a.id, a.s) + 4;
      const from = MIDDLE - dir * 60;
      const far = { x: MIDDLE + dir * 130, up: 178 };
      return {
        length: 3000,
        actors: [
          prop('star', [[0, { ...far, s: 0.1, o: 0 }], [2280, {}], [2500, { s: 1.5, o: 1, r: 120 }], [3000, { s: 1.1, r: 160 }]]),
          actor('object', 'noun', o.id, [
            [0, { x: o.x, s: o.s }], [600, { face: 'wow', arms: 'up' }], [1000, { x: from, up: top }], [1250, { x: from - dir * 12 }], [1400, { x: from + dir * 16 }],
            [2300, { ...far, up: far.up - 8, s: 0.16, r: dir * 720, hop: 10 }], [3000, {}],
          ]),
          actor('agent', 'noun', a.id, [
            [0, { x: a.x, s: a.s }], [600, { x: from }], [700, { arms: 'up', face: 'strain' }], [1000, {}], [1250, { r: -dir * 12 }], [1400, { r: dir * 14 }],
            [1500, { arms: 'front' }], [1800, { r: 0, face: 'happy' }], [2300, { arms: 'up' }], [2550, { hop: 24 }], [3000, {}],
          ]),
          word('ぽーい！', 1400, from + dir * 70, 100),
        ],
        cues: [[600, 260, 330, 0.2], [1400, 300, 1100, 0.6], [2350, 1500, 1500, 0.15]],
      };
    }],

    ['chase', ({ a, o, dir }) => {
      const away = 250;
      const run = (from, to, x0, x1, more = {}) => {
        const steps = Math.round((to - from) / 150);
        return Array.from({ length: steps }, (_, i) => [from + (i + 1) * 150, { x: x0 + ((x1 - x0) * (i + 1)) / steps, hop: 14, r: dir * (i % 2 ? 9 : 3), ...more }]);
      };
      const back = MIDDLE - dir * away;
      return {
        length: 3200,
        actors: [
          actor('object', 'noun', o.id, [
            [0, { x: o.x, s: o.s }], [350, { face: 'wow', arms: 'up', hop: 24 }], ...run(350, 1100, o.x, MIDDLE + dir * away),
            [1101, { x: back }], [1400, {}], ...run(1400, 3200, back, MIDDLE + dir * 88),
          ]),
          actor('agent', 'noun', a.id, [
            [0, { x: a.x, s: a.s }], [350, { face: 'happy', arms: 'front' }], [500, {}], ...run(500, 1550, a.x, MIDDLE + dir * away),
            [1551, { x: back }], [1700, {}], ...run(1700, 3200, back, MIDDLE - dir * 78),
          ]),
          word('まてまてー！', 700, MIDDLE, 160, 0),
        ],
        cues: [[350, 700, 900, 0.1], ...[600, 900, 1200, 1800, 2100, 2400, 2700, 3000].map((t, i) => [t, i % 2 ? 440 : 520, i % 2 ? 440 : 520, 0.08])],
      };
    }],

    ['tickle', ({ a, o, dir }) => {
      const near = o.x - dir * 98;
      return {
        length: 3000,
        actors: [
          actor('object', 'noun', o.id, [
            [0, { x: o.x, s: o.s }], [800, {}], [850, { face: 'laugh', arms: 'up' }], ...repeat(950, 2800, 130, { r: 9, up: 0 }, { r: -9, up: 5 }), [3000, { r: 0, up: 0 }],
          ]),
          actor('agent', 'noun', a.id, [[0, { x: a.x, s: a.s }], [600, { x: near, hop: 10 }], [700, { arms: 'front', face: 'happy' }], [3000, {}]]),
          prop('feather', [
            [0, { x: a.x + dir * 40, up: 34, o: 0 }], [600, { x: near + dir * 48 }], [700, { o: 1 }],
            ...repeat(800, 2900, 120, { x: near + dir * 58, r: 25 }, { x: near + dir * 48, r: -25 }), [3000, {}],
          ]),
          word('こちょこちょ', 750, near, 128),
          word('あはは！', 1500, o.x, 138, 8),
        ],
        cues: [900, 1200, 1500, 1800, 2100, 2400].map((t, i) => [t, i % 2 ? 880 : 700, i % 2 ? 980 : 800, 0.1]),
      };
    }],

    ['inflate', ({ a, o, dir }) => {
      const at = a.x + dir * 12;
      const step = (1.5 - o.s) / 3;
      const puff = (t, n) => [[t, { r: -dir * 5 }], [t + 200, { r: dir * 5, s: o.s + step * n * 1.08 }], [t + 330, { s: o.s + step * n }]];
      return {
        length: 3400,
        actors: [
          prop('tube', [[0, { x: (at + o.x) / 2, up: 34, s: Math.abs(o.x - at) / 100, o: 0 }], [450, {}], [600, { o: 1 }], [1950, {}], [2100, { o: 0 }]]),
          actor('object', 'noun', o.id, [
            [0, { x: o.x, s: o.s }], [600, { face: 'wow' }], ...puff(800, 1), ...puff(1200, 2), ...puff(1600, 3),
            [2000, { r: 0, arms: 'front' }], [2600, { up: 42, face: 'happy' }], [3000, { r: 6, up: 36 }], [3400, { r: -4, up: 42 }],
          ]),
          actor('agent', 'noun', a.id, [
            [0, { x: a.x, s: a.s }], [500, { x: at }], [600, { face: 'blow', arms: 'front' }], ...repeat(700, 1900, 200, { s: a.s * 1.08 }, { s: a.s * 0.97 }),
            [2100, { s: a.s, face: 'happy', arms: 'up' }], [2600, { hop: 18 }], [3400, {}],
          ]),
          word('ぷうーっ！', 800, a.x, 138),
        ],
        cues: [[800, 200, 300, 0.25], [1200, 280, 400, 0.25], [1600, 380, 560, 0.25], [2300, 600, 900, 0.3]],
      };
    }],

    ['ride', ({ a, g, dir }) => {
      const top = heightOf(g.id, g.s);
      const heavy = a.s > g.s;
      const ways = [[1700, dir * 40], [2050, 0], [2400, -dir * 40], [2750, 0]];
      return {
        length: 3000,
        actors: [
          actor('goal', 'noun', g.id, [
            [0, { x: g.x, s: g.s }], [600, { x: MIDDLE }], [1250, {}], [1300, { face: heavy ? 'strain' : 'happy', r: 4 }], [1400, { r: 0 }],
            ...ways.map(([t, x]) => [t, { x: MIDDLE + x, hop: 12 }]), [3000, {}],
          ]),
          actor('agent', 'noun', a.id, [
            [0, { x: a.x, s: a.s }], [600, {}], [700, { arms: 'up' }], [1300, { x: MIDDLE, up: top, hop: 50 }], [1400, { face: 'happy', arms: 'front' }],
            ...ways.map(([t, x]) => [t, { x: MIDDLE + x, hop: 12 }]), [2900, { arms: 'up' }], [3000, {}],
          ]),
          word('ぴょん！', 900, a.x, 150),
        ],
        cues: [[700, 400, 900, 0.3], ...ways.map(([t]) => [t, 520, 620, 0.1])],
      };
    }],

    ['become', ({ a, g }) => ({
      length: 3000,
      actors: [
        prop('dream', [[0, { x: g.x, up: 74, s: 1 }], [1000, {}], [1300, { o: 0, s: 1.3 }]]),
        actor('dream-goal', 'noun', g.id, [[0, { x: g.x, up: 48, s: 0.5 }], [1000, {}], [1300, { o: 0 }]]),
        actor('agent', 'noun', a.id, [
          [0, { x: a.x, s: a.s }], [600, { x: MIDDLE }], [800, { arms: 'up', face: 'happy' }], [1400, { r: 720 }], [1500, {}], [1501, { o: 0 }],
        ]),
        actor('changed', 'noun', g.id, [
          [0, { x: MIDDLE, s: g.s, o: 0 }], [1500, {}], [1501, { o: 1, face: 'wow', arms: 'up' }], [2200, {}], [2300, { face: 'happy' }], [2600, { hop: 30 }], [3000, { arms: 'down' }],
        ], a.id),
        prop('smoke', [[0, { up: 46, s: 0.4, o: 0 }], [1200, {}], [1450, { o: 1, s: 1.5 }], [1700, { s: 1.7 }], [2200, { s: 2.2, o: 0 }]]),
        word('どろん！', 1450, MIDDLE, 168),
      ],
      cues: [[800, 400, 1000, 0.6], [1450, 160, 90, 0.35], [2300, 784, 1047, 0.2]],
    })],

    ['give', ({ a, o, g }) => {
      const side = Math.sign(g.x - a.x);
      const near = g.x - side * 72;
      // 小さい ありでも かくれないように、プレゼントは 頭の上で もつ
      const over = (who) => ({ x: who.x, up: heightOf(who.id, who.s) + 3 });
      return {
        length: 3200,
        actors: [
          actor('goal', 'noun', g.id, [
            [0, { x: g.x, s: g.s }], [1300, { face: 'wow' }], [2000, { arms: 'up' }], [2300, { face: 'happy' }], [2600, { hop: 18 }], [2900, { hop: 12 }], [3200, {}],
          ]),
          actor('agent', 'noun', a.id, [[0, { x: a.x, s: a.s }], [600, { arms: 'up' }], [1000, {}], [1700, { x: near, hop: 8 }], [2300, { face: 'happy' }], [2500, { arms: 'down' }], [3200, {}]]),
          actor('object', 'noun', o.id, [
            [0, { x: o.x, s: o.s }], [250, {}], [251, { ribbon: true }], [800, { ...over(a), s: 0.42, hop: 40 }], [1000, {}], [1700, { x: near, hop: 8 }], [1800, {}], [2250, { ...over(g), hop: 20 }],
            [2300, { face: 'happy' }], [2600, { hop: 18 }], [2900, { hop: 12 }], [3200, {}],
          ]),
          prop('heart', [[0, { x: g.x, up: 140, s: 0.3, o: 0 }], [2300, {}], [2600, { o: 1, s: 1, up: 165 }], [3200, { up: 172 }]]),
          word('どうぞ！', 1100, MIDDLE, 170),
        ],
        cues: [[800, 500, 700, 0.15], [2250, 784, 784, 0.12], [2400, 1047, 1047, 0.2]],
      };
    }],
  ]);

  const PLACES_X = new Map([[2, [88, 272]], [3, [62, 180, 298]]]);

  function build(event, order) {
    const small = order.length > 2 ? 0.86 : 1;
    const stand = (id) => id && { id, x: PLACES_X.get(order.length).at(order.indexOf(id)), s: wordOf(id).size * small };
    const a = stand(event.agent);
    const o = stand(event.object);
    const g = stand(event.goal);
    return SCENES.get(event.verb)({ a, o, g, dir: Math.sign((o || g).x - a.x) });
  }

  /** まだ 文が できていないときの、ならんで立っているだけの絵 */
  function standing(order) {
    const small = order.length > 2 ? 0.86 : 1;
    const actors = order.map((id, i) => id && actor(`stand-${i}`, 'noun', id, [
      [0, { x: PLACES_X.get(order.length).at(i), s: wordOf(id).size * small }]])).filter(Boolean);
    return { length: 0, actors, cues: [] };
  }

  const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k));
  function poseAt(frames, time) {
    const next = frames.findIndex((f) => f.t > time);
    if (next < 0) return frames.at(-1);
    const from = frames.at(Math.max(0, next - 1));
    const to = frames.at(next);
    const k = ease((time - from.t) / (to.t - from.t));
    const mix = (p, q) => p + (q - p) * k;
    return {
      ...from,
      x: mix(from.x, to.x), s: mix(from.s, to.s), r: mix(from.r, to.r), o: mix(from.o, to.o),
      up: mix(from.up, to.up) + to.hop * 4 * k * (1 - k),
    };
  }
  const at = (scene, time) => scene.actors.map(({ frames, ...who }) => ({ ...who, ...poseAt(frames, time) }));

  return { WIDTH, GROUND, heightOf, build, standing, at };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = StoryScenes;
else window.StoryScenes = StoryScenes;
