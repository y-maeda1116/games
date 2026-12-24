/**
 * @jest-environment node
 */
'use strict';

/**
 * 作れる すべての文で、文の意味と 画面で起きることが 合っているかを 確かめる。
 * 期待は 文の文字（「ねこが さかなを たべる」）から このテストの中で読みとり、logic.js の読みとりには たよらない。
 */
const Logic = require('../../../games/story/logic');
const Scenes = require('../../../games/story/scenes');
const Art = require('../../../games/story/art');
const { NOUNS, VERBS } = require('../../../games/story/words');

const MARKS = { のる: ['に'], へんしんする: ['に'], あげる: ['に', 'を'] };
const idOf = new Map([...NOUNS, ...VERBS].map((w) => [w.name, w.id]));
const wordsOf = (name) => NOUNS.find((n) => n.id === name);

const arrange = (list) => (list.length < 2 ? [list] : list.flatMap((x, i) => arrange(list.filter((_, j) => j !== i)).map((rest) => [x, ...rest])));
function sentencesOf(verb) {
  const marks = MARKS[verb.name] || ['を'];
  const groups = NOUNS.flatMap((a) => NOUNS.filter((b) => b !== a).flatMap((b) => (
    marks.length < 2 ? [[a, b]] : NOUNS.filter((c) => c !== a && c !== b).map((c) => [a, b, c]))));
  return groups.flatMap((nouns) => ['が', 'は'].flatMap((agent) => arrange([agent, ...marks]).map((m) => ({
    place: 'field', verb: verb.id, nouns: nouns.map((n) => n.id), marks: m,
  }))));
}

/** 文の文字だけから、「が・は」「を」「に」の ついた ことばを 読む */
function readText(text) {
  const words = text.split(' ').slice(1, -1);
  const withMark = (...marks) => idOf.get(words.find((w) => marks.includes(w.at(-1)))?.slice(0, -1));
  return { who: withMark('が', 'は'), wo: withMark('を'), ni: withMark('に') };
}

const box = ({ art, x, up, s }) => ({ left: x - 40 * s, right: x + 40 * s, bottom: up, top: up + wordsOf(art).top * s });
const at = (scene, time) => (art, seen = true) => {
  const found = Scenes.at(scene, time).filter((p) => p.kind === 'noun' && p.art === art && (p.o > 0.5) === seen);
  return found.at(-1);
};

const HAPPENS = {
  たべる(scene, { who, wo }) {
    const mouth = at(scene, 1000)(who);
    expect(mouth.face).toBe('big');
    expect(at(scene, 1000)(wo).face).toBe('wow');
    expect(at(scene, 1600)(wo)).toBeUndefined(); // 口の中に きえた
    const end = at(scene, scene.length);
    const [eater, food] = [box(end(who)), box(end(wo))]; // おなかの中に 見える
    expect(food.left).toBeGreaterThanOrEqual(eater.left);
    expect(food.right).toBeLessThanOrEqual(eater.right);
    expect(food.top).toBeLessThan(eater.top);
    expect(end(wo).s).toBeLessThan(end(who).s / 3);
  },
  もちあげる(scene, { who, wo }) {
    const end = at(scene, scene.length);
    expect(end(who).up).toBe(0);
    expect(end(who).arms).toBe('up');
    expect(end(wo).x).toBe(end(who).x);
    expect(box(end(wo)).bottom).toBeGreaterThanOrEqual(box(end(who)).top);
  },
  のる(scene, { who, ni }) {
    const end = at(scene, scene.length);
    expect(end(ni).up).toBe(0);
    expect(end(who).x).toBe(end(ni).x);
    expect(end(who).up).toBeCloseTo(box(end(ni)).top);
    expect(at(scene, 1700)(who).x).toBe(at(scene, 1700)(ni).x); // いっしょに 動く
    expect(at(scene, 1700)(ni).x).not.toBe(end(ni).x);
  },
  ふくらます(scene, { who, wo }) {
    const [start, end] = [at(scene, 0), at(scene, scene.length)];
    expect(end(wo).s).toBeCloseTo(1.5);
    expect(end(wo).s).toBeGreaterThan(start(wo).s * 1.3);
    expect(end(wo).up).toBeGreaterThan(20);
    expect(end(who).s).toBe(start(who).s);
    expect(at(scene, 900)(who).face).toBe('blow');
  },
  くすぐる(scene, { who, wo }) {
    expect(at(scene, 1500)(wo).face).toBe('laugh');
    expect(at(scene, 1500)(who).face).not.toBe('laugh');
    const feather = Scenes.at(scene, 1500).find((p) => p.art === 'feather');
    const [a, o] = [at(scene, 1500)(who), at(scene, 1500)(wo)];
    expect(feather.o).toBe(1);
    expect(Math.sign(feather.x - a.x)).toBe(Math.sign(o.x - feather.x)); // 羽は 2人の あいだ
  },
  へんしんする(scene, { who, ni }) {
    expect(at(scene, 0)(who).x).not.toBe(at(scene, 0)(ni).x);
    expect(at(scene, scene.length)(who)).toBeUndefined();
    const changed = at(scene, scene.length)(ni);
    expect(changed.color).toBe(who); // もとの ことばの 色が のこる
    expect(changed.x).toBe(at(scene, 1400)(who).x);
    expect(Scenes.at(scene, 1501).find((p) => p.art === 'smoke').o).toBe(1);
  },
  なげる(scene, { who, wo }) {
    const held = at(scene, 1000);
    expect(box(held(wo)).bottom).toBeGreaterThanOrEqual(box(held(who)).top);
    const end = at(scene, scene.length);
    expect(end(who).up).toBe(0);
    expect(end(wo).up).toBeGreaterThan(150);
    expect(end(wo).s).toBeLessThan(0.2);
    expect(Math.abs(end(wo).x - end(who).x)).toBeGreaterThan(150);
  },
  あげる(scene, { who, wo, ni }) {
    const over = (time, name) => {
      const now = at(scene, time);
      expect(now(wo).x).toBeCloseTo(now(name).x);
      expect(now(wo).up).toBeGreaterThanOrEqual(box(now(name)).top);
    };
    over(1000, who);
    over(scene.length, ni);
    expect(at(scene, scene.length)(wo).ribbon).toBe(true);
    expect(Scenes.at(scene, scene.length).find((p) => p.art === 'heart').x).toBe(at(scene, scene.length)(ni).x);
  },
  おいかける(scene, { who, wo }) {
    const [before, end] = [at(scene, scene.length - 300), at(scene, scene.length)];
    const way = Math.sign(end(wo).x - before(wo).x);
    expect(way).not.toBe(0);
    expect(Math.sign(end(who).x - before(who).x)).toBe(way); // おなじ ほうへ 走り、
    expect(Math.sign(end(wo).x - end(who).x)).toBe(way); // にげる ほうが 前に いる
    expect(end(wo).face).toBe('wow');
    expect(end(who).face).toBe('happy');
  },
};

test('うごきは ぜんぶ 確かめている', () => {
  expect(Object.keys(HAPPENS).sort()).toEqual(VERBS.map((v) => v.name).sort());
});

describe.each(VERBS)('$name', (verb) => {
  const sentences = sentencesOf(verb);

  test('作れる すべての文で、文のとおりの ことが 起きる', () => {
    expect(sentences.length).toBe(verb.id === 'give' ? 12 * 11 * 10 * 12 : 12 * 11 * 4);
    for (const sentence of sentences) {
      const text = Logic.textOf(sentence);
      const scene = Scenes.build(Logic.eventOf(sentence), sentence.nouns);
      const start = at(scene, 0);
      try {
        // はじめは、文の順に 左から ならんでいる
        const xs = sentence.nouns.map((n) => start(n).x);
        expect(xs).toEqual([...xs].sort((a, b) => a - b));
        HAPPENS[verb.name](scene, readText(text));
      } catch (error) {
        error.message = `「${text}」: ${error.message}`;
        throw error;
      }
    }
  });

  test('絵が ぶたいから はみ出さない（おいかけっこで 走りぬけるときの ほか）', () => {
    const outside = [];
    for (const sentence of sentences.filter((s) => s.marks[0] === 'が')) {
      const scene = Scenes.build(Logic.eventOf(sentence), sentence.nouns);
      const times = verb.id === 'chase' ? [0, scene.length] : Array.from({ length: 35 }, (_, i) => (scene.length * i) / 34);
      for (const time of times) {
        Scenes.at(scene, time).filter((p) => p.kind === 'noun').forEach((pose) => {
          const { left, right, top } = box(pose);
          if (left < 0 || right > Scenes.WIDTH || top > Scenes.GROUND) outside.push([Logic.textOf(sentence), time, pose.art]);
        });
      }
    }
    expect(outside).toEqual([]);
  });
});

test('つかう 顔・手・小道具の絵が、ぜんぶ ある', () => {
  const event = (verb) => ({ verb, agent: 'cat', ...(verb === 'give' ? { object: 'ant', goal: 'fish' } : MARKS[wordName(verb)] ? { goal: 'fish' } : { object: 'fish' }) });
  const wordName = (id) => VERBS.find((v) => v.id === id).name;
  VERBS.forEach(({ id }) => {
    Scenes.build(event(id), id === 'give' ? ['cat', 'ant', 'fish'] : ['cat', 'fish']).actors.forEach((actor) => {
      if (actor.kind === 'prop') expect(Art.prop(actor.art)).toMatch(/^</);
      if (actor.kind === 'noun') actor.frames.forEach((f) => expect(Art.noun(actor.art, f)).not.toMatch(/undefined|NaN/));
    });
  });
});
