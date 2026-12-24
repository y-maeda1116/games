/**
 * @jest-environment node
 */
'use strict';

const Logic = require('../../../games/robot/logic');
const { WORLDS } = require('../../../games/robot/stages');
const { CARDS, LOOKS } = require('../../../games/robot/art');
const { seededRng } = require('../helpers/seeded-rng');

const ALL = WORLDS.flatMap((world) => world.stages.map((source, i) => [
  `${world.name} ${i + 1}`, Logic.createStage({ cards: world.cards, ...source }), source,
]));
const make = (map, cards = ['left', 'go', 'jump', 'right'], times = 1) => Logic.createStage({ map, cards, times });

describe('すべての面', () => {
  test.each(ALL)('%s: 使える札と枚数の中で、おうちに着ける', (_, stage) => {
    const answer = Logic.solve(stage, [], stage.slots);
    expect(answer).not.toBeNull();
    expect(answer.length).toBe(stage.best);
    expect(answer.length).toBeLessThanOrEqual(stage.slots);
    answer.forEach((card) => expect(stage.cards).toContain(card));
    expect(Logic.run(stage, answer).result).toBe('home');
  });

  test.each(ALL)('%s: 地図は四角で、ロボットと おうちが1つずつ。スマホに入る大きさ', (_, stage, { map }) => {
    map.forEach((row) => expect(row).toHaveLength(map[0].length));
    expect(map.join('').match(/[\^>v<]/g)).toHaveLength(1);
    expect(map.join('').match(/G/g)).toHaveLength(1);
    expect(map.join('')).toMatch(/^[\^>v<G#~a.]+$/);
    expect(Math.max(stage.cols, stage.rows)).toBeLessThanOrEqual(5);
    stage.cards.forEach((card) => expect(CARDS.has(card)).toBe(true));
  });

  test('くりかえしの面は、くりかえさないと 枚数がたりない', () => {
    const repeats = ALL.filter(([, stage]) => stage.times > 1);
    expect(repeats).toHaveLength(6);
    repeats.forEach(([name, stage]) => expect([name, Logic.solve({ ...stage, times: 1 }, [], stage.slots)]).toEqual([name, null]));
  });

  test('とぶの面は、とばないと 着けない', () => {
    ALL.filter(([, stage]) => stage.cards.includes('jump'))
      .forEach(([name, stage]) => expect([name, Logic.solve({ ...stage, cards: ['left', 'go', 'right'] })]).toEqual([name, null]));
  });
});

describe('札のうごき', () => {
  const at = (map, card) => Logic.step(make(map), make(map).start, card);

  test('みぎ・ひだりは その場で向きだけ変わり、まえは 向いているほうへ進む', () => {
    expect(at(['...', '.v.', 'G..'], 'right').state).toMatchObject({ x: 1, y: 1, dir: 3 });
    expect(at(['...', '.v.', 'G..'], 'left').state).toMatchObject({ x: 1, y: 1, dir: 1 });
    expect(at(['...', '.v.', 'G..'], 'go').state).toMatchObject({ x: 1, y: 2, dir: 2 });
    expect(at(['...', '.^.', 'G..'], 'left').state.dir).toBe(3);
  });

  test('はし・木・池では動かず、理由が分かる', () => {
    expect(at(['<.G'], 'go')).toMatchObject({ blocked: 'edge', state: { x: 0 } });
    expect(at(['>#G'], 'go')).toMatchObject({ blocked: 'tree', state: { x: 0 } });
    expect(at(['>~G'], 'go')).toMatchObject({ blocked: 'water', state: { x: 0 } });
  });

  test('とぶは池をこえるが、木や はしは こえない。とびこえた りんごは ひろわない', () => {
    expect(at(['>~.G'], 'jump')).toMatchObject({ blocked: null, state: { x: 2 } });
    expect(at(['>#.G'], 'jump').blocked).toBe('tree');
    expect(at(['G>.'], 'jump').blocked).toBe('edge');
    expect(at(['>~~G'], 'jump').blocked).toBe('water');
    expect(at(['>a.G'], 'jump').state.got).toBe(0);
  });
});

describe('実行', () => {
  test('止まった札の番号が残る', () => {
    const { result, steps } = Logic.run(make(['>.#G']), ['go', 'go', 'right']);
    expect(result).toBe('tree');
    expect(steps).toHaveLength(2);
    expect(steps.at(-1)).toMatchObject({ index: 1, blocked: 'tree', state: { x: 1 } });
  });

  test('たりないときは short、りんごを忘れたら apple', () => {
    expect(Logic.run(make(['>..G']), ['go']).result).toBe('short');
    expect(Logic.run(make(['>G.a']), ['go']).result).toBe('apple');
    expect(Logic.run(make(['>G.a']), ['go', 'go', 'go', 'left', 'left', 'go', 'go']).result).toBe('home');
  });

  test('くりかえしは 札の列を times かい まわし、着いたら とちゅうで終わる', () => {
    const { steps, result } = Logic.run(make(['>...G'], ['go'], 3), ['go', 'go']);
    expect(result).toBe('home');
    expect(steps.map((s) => [s.round, s.index])).toEqual([[0, 0], [0, 1], [1, 0], [1, 1]]);
  });
});

describe('ヒント', () => {
  /** 画面と同じに、余った札と、いっぱいのときの最後の札を消し、そうでなければ ヒントの札を入れる */
  function follow(stage, start) {
    const cards = [...start];
    for (let i = 0; i < 60; i++) {
      const next = Logic.hint(stage, cards);
      if (next.extra) cards.splice(next.at, 1);
      else if (!next.card) return cards;
      else if (cards.length >= stage.slots) cards.pop();
      else cards.splice(next.at, 0, next.card);
    }
    return null;
  }

  test('「みぎ」が答えのときに「ひだり」を重ねる遠まわりは すすめない', () => {
    const stage = make(['...', '^.G', '...'], ['left', 'go', 'right']);
    expect(Logic.hint(stage, ['left'])).toMatchObject({ at: 0, card: 'right' });
    expect(Logic.hint(stage, ['right'])).toMatchObject({ at: 1, card: 'go' });
  });

  test.each(ALL)('%s: どんな ならびからでも、ヒントのとおりにすれば着ける', (_, stage) => {
    const random = seededRng(7);
    for (let n = 0; n < 5; n++) {
      const start = Array.from({ length: Math.floor(random() * (stage.slots + 1)) },
        () => stage.cards.at(Math.floor(random() * stage.cards.length)));
      const cards = follow(stage, start);
      expect(cards).not.toBeNull();
      expect(cards.length).toBeLessThanOrEqual(stage.slots);
      expect(Logic.run(stage, cards).result).toBe('home');
    }
  });
});

describe('おまかせの みち', () => {
  test.each([0, 3, 6, 9, 50])('%i かい解いたあとの面も、かならず解けて、むずかしさが合っている', (done) => {
    const level = Logic.RANDOM_LEVELS.at(Math.min(3, Math.floor(done / 3)));
    const random = seededRng(done + 1);
    for (let n = 0; n < 100; n++) {
      const stage = Logic.randomStage(done, random);
      expect(stage.cols).toBe(level.size);
      expect(stage.best).toBeGreaterThanOrEqual(level.min);
      expect(stage.best).toBeLessThanOrEqual(level.max);
      expect(Logic.run(stage, Logic.solve(stage)).result).toBe('home');
    }
  });
});

test('なかまは、必要な数が少ない順にならび、さいしょの1人は はじめからいる', () => {
  const needs = LOOKS.map((look) => look.need);
  expect(needs[0]).toBe(0);
  expect(needs).toEqual([...new Set(needs)].sort((a, b) => a - b));
});
