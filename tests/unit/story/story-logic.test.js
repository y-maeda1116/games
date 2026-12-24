/**
 * @jest-environment node
 */
'use strict';

const Logic = require('../../../games/story/logic');
const { NOUNS, VERBS, PLACES, wordOf } = require('../../../games/story/words');
const { seededRng } = require('../helpers/seeded-rng');

const base = (verb = 'eat') => ({ place: 'field', nouns: ['cat', 'fish'], marks: ['が', verb === 'ride' ? 'に' : 'を'], verb });
const read = (sentence) => Logic.textOf(sentence).split(' ').slice(1).join(' ');
const all = () => Object.assign(Logic.createState(), { rounds: 99 });

describe('ことば', () => {
  test('子供に見せる ことばに 漢字も英語も ない', () => {
    [...NOUNS, ...VERBS, ...PLACES].forEach(({ name }) => expect(name).toMatch(/^[ぁ-んァ-ヶー]+$/));
    VERBS.forEach(({ marks, line }) => {
      marks.forEach(([, , note]) => expect(note).toMatch(/^[ぁ-んァ-ヶー ]+$/));
      expect(line({ agent: 'ねこ', object: 'さかな', goal: 'ぞう' })).not.toMatch(/[一-龠A-Za-z]/);
    });
  });
});

describe('文を よむ', () => {
  test('字を 入れかえると、する ほうと される ほうが 入れかわる', () => {
    expect(Logic.eventOf(base())).toEqual({ verb: 'eat', agent: 'cat', object: 'fish' });
    const swapped = Logic.setMark(base(), 0, 'を');
    expect(read(swapped)).toBe('ねこを さかなが たべる');
    expect(Logic.eventOf(swapped)).toEqual({ verb: 'eat', agent: 'fish', object: 'cat' });
  });

  test('順番だけ かえても 意味は おなじ。「は」と「が」も おなじ できごと', () => {
    const turned = { ...base(), nouns: ['fish', 'cat'], marks: ['を', 'は'] };
    expect(read(turned)).toBe('さかなを ねこは たべる');
    expect(Logic.keyOf(Logic.eventOf(turned))).toBe(Logic.keyOf(Logic.eventOf(base())));
  });

  test('つかっている ことばを えらぶと、場所が 入れかわる', () => {
    expect(Logic.setNoun(base(), 0, 'fish').nouns).toEqual(['fish', 'cat']);
    expect(Logic.setNoun(base(), 1, 'elephant').nouns).toEqual(['cat', 'elephant']);
  });

  test('うごきを かえても、する ひとは かわらない', () => {
    const swapped = Logic.setMark(base(), 0, 'を');
    expect(read(Logic.setVerb(swapped, 'ride'))).toBe('ねこに さかなが のる');
    const give = Logic.setVerb(base(), 'give');
    expect(read(give)).toBe('ねこが さかなを ぞうに あげる');
    expect(read(Logic.setVerb(give, 'ride'))).toBe('ねこが さかなに のる');
    expect(read(Logic.setVerb(Logic.setVerb(base('ride'), 'give'), 'eat'))).toBe('ねこが さかなを たべる');
  });

  test('どんな順に カードを えらんでも、いつも 意味の わかる文に なる', () => {
    const rng = seededRng(7);
    const state = all();
    const pick = (list) => list[Math.floor(rng() * list.length)];
    let sentence = base();
    for (let i = 0; i < 5000; i++) {
      const at = Math.floor(rng() * sentence.nouns.length);
      sentence = pick([
        () => Logic.setNoun(sentence, at, pick(NOUNS).id),
        () => Logic.setMark(sentence, at, pick(Logic.marksOf(sentence.verb))),
        () => Logic.setVerb(sentence, pick(VERBS).id, Logic.openWords(state).nouns),
      ])();
      const marks = sentence.marks.map((m) => (m === 'は' ? 'が' : m)).sort();
      const expected = { give: ['が', 'に', 'を'], ride: ['が', 'に'], become: ['が', 'に'] }[sentence.verb] || ['が', 'を'];
      expect(marks).toEqual(expected);
      expect(new Set(sentence.nouns).size).toBe(expected.length);
    }
  });
});

describe('おだい', () => {
  /** のこりの ？を、えらべる カードだけで うめる すべての 文 */
  function everyAnswer({ sentence, choices }) {
    const nouns = sentence.nouns.includes(null)
      ? choices.nouns.flatMap((a) => choices.nouns.filter((b) => b !== a).flatMap((b) => (
        sentence.nouns.length === 2 ? [[a, b]] : choices.nouns.filter((c) => c !== a && c !== b).map((c) => [a, b, c]))))
      : [sentence.nouns];
    const verbs = sentence.verb ? [sentence.verb] : choices.verbs;
    return nouns.flatMap((n) => verbs.flatMap((verb) => {
      const [one, two] = wordOf(verb).marks.map(([k]) => k);
      const orders = two ? [['A', one, two], ['A', two, one], [one, 'A', two], [two, 'A', one], [one, two, 'A'], [two, one, 'A']] : [['A', one], [one, 'A']];
      return orders.flatMap((marks) => ['が', 'は'].map((agent) => ({ ...sentence, verb, nouns: n, marks: marks.map((m) => (m === 'A' ? agent : m)) })));
    }));
  }

  test('かならず 答えられて、意味が おなじ文は ぜんぶ 正解に なる。似た絵の うごきは いっしょに 出ない', () => {
    const rng = seededRng(3);
    for (const state of [Logic.createState(), all()]) {
      let last = null;
      for (let i = 0; i < 300; i++) {
        const question = Logic.createQuestion(state, i % Logic.QUESTIONS, rng, last);
        expect(question.event.verb).not.toBe(last?.verb);
        last = question.event;
        const right = everyAnswer(question).filter((s) => Logic.compare(Logic.eventOf(s), question.event) === 'same');
        expect(right.length).toBeGreaterThanOrEqual(2);
        right.forEach((s) => {
          s.nouns.forEach((noun, n) => {
            const mark = s.marks[n];
            const role = 'がは'.includes(mark) ? 'agent' : mark === 'を' ? 'object' : 'goal';
            expect(question.event[role]).toBe(noun);
          });
        });
        const verbs = question.choices.verbs;
        if (verbs.includes('ride')) expect(question.event.verb === 'ride' && verbs.includes('lift')).toBe(false);
        if (['lift', 'throw', 'ride'].includes(question.event.verb)) {
          expect(verbs.filter((v) => ['lift', 'throw', 'ride'].includes(v))).toEqual([question.event.verb]);
        }
      }
    }
  });

  test('ちがう ところを 1つだけ 教える', () => {
    const target = { verb: 'eat', agent: 'cat', object: 'fish' };
    expect(Logic.compare({ verb: 'eat', agent: 'fish', object: 'cat' }, target)).toBe('mark');
    expect(Logic.compare({ verb: 'eat', agent: 'cat', object: 'ant' }, target)).toBe('noun');
    expect(Logic.compare({ verb: 'ride', agent: 'cat', goal: 'fish' }, target)).toBe('verb');
  });
});

describe('ふえる ことばと 保存', () => {
  test('あたらしい おはなし 3つで 1つ ふえる。おなじ おはなしでは ふえない', () => {
    const state = Logic.createState();
    const tell = (agent, object) => Logic.record(state, { verb: 'eat', agent, object }).words;
    expect(Logic.openWords(state).verbs).toHaveLength(4);
    expect([tell('cat', 'fish'), tell('cat', 'fish'), tell('fish', 'cat')]).toEqual([[], [], []]);
    expect(Logic.untilNext(state)).toBe(1);
    expect(tell('ant', 'cat')).toEqual(['tickle']);
    expect(Logic.openWords(state).verbs).toContain('tickle');
    expect(Logic.pageCount(state)).toBe(3);
    expect(Logic.storyBy(state, 'eat', 'cat')).toEqual({ verb: 'eat', agent: 'cat', object: 'fish' });
    expect(Logic.storyBy(state, 'eat', 'ghost')).toBeNull();
  });

  test('さいごには ぜんぶの ことばが つかえる', () => {
    const open = Logic.openWords(all());
    expect([open.nouns.length, open.verbs.length, open.places.length]).toEqual([NOUNS.length, VERBS.length, PLACES.length]);
    expect(Logic.untilNext(all())).toBe(0);
  });

  test('保存して もどせる。こわれていても はじめから 遊べる', () => {
    const state = Logic.createState();
    Logic.record(state, { verb: 'ride', agent: 'elephant', goal: 'ant' });
    state.sentence = Logic.setMark(state.sentence, 0, 'を');
    expect(Logic.restore(Logic.serialize(state))).toEqual(state);
    [null, '', '{}', '{"stories":["x.y.z"],"sentence":{}}', '{"stories":["eat.cat.cat.","ride.cat.fish."],"rounds":-1}'].forEach((text) => {
      expect(Logic.restore(text)).toEqual(Logic.createState());
    });
    const locked = { ...state, sentence: { ...state.sentence, nouns: ['cake', 'cat'] } };
    expect(Logic.restore(Logic.serialize(locked)).sentence).toEqual(Logic.createState().sentence);
  });
});
