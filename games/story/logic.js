/**
 * おはなしづくりの ルール（DOM に依存しない）。
 * 文 { place, nouns, marks, verb } を よんで、だれが なにを するか（できごと）に かえる。
 * やくわりは ことばの順番ではなく、うしろに つく字（が・は・を・に）だけで きまる。
 *
 * 字は、えらんだ字を もっていた ことばと 入れかわる。だから「をを」のような 文にならない文は 作れず、
 * どう えらんでも、なにかが 起きる文に なる。
 */
const StoryLogic = (() => {
  const isNode = typeof module !== 'undefined' && module.exports;
  const { NOUNS, VERBS, PLACES, wordOf } = isNode ? require('./words') : window.StoryWords;

  const ids = (words) => words.map((w) => w.id);
  const STORIES_PER_WORD = 3; // あたらしい おはなし いくつで ことばが 1つ ふえるか
  const QUESTIONS = 5;
  const START = { nouns: 6, verbs: 4, places: 1 };

  const roleOf = (verb, mark) => {
    if (mark === 'が' || mark === 'は') return 'agent';
    return wordOf(verb).marks.find(([kana]) => kana === mark)?.[1] ?? null;
  };
  /** その うごきで つかう字。「が」と「は」は どちらも する ほうに つく */
  const marksOf = (verb) => ['が', 'は', ...wordOf(verb).marks.map(([kana]) => kana)];
  const countOf = (verb) => wordOf(verb).marks.length + 1;
  const put = (list, index, value) => list.map((old, i) => (i === index ? value : old));

  function pick(list, rng) {
    return list.at(Math.floor(rng() * list.length));
  }
  function shuffle(list, rng) {
    return list.map((value) => ({ value, key: rng() })).sort((a, b) => a.key - b.key).map(({ value }) => value);
  }

  // ---- 文を かえる ----

  /** ことばを 入れる。ほかの所で つかっている ことばなら、場所を 入れかえる */
  function setNoun(sentence, index, id) {
    const old = sentence.nouns.at(index);
    return { ...sentence, nouns: sentence.nouns.map((n, i) => (i === index ? id : n === id ? old : n)) };
  }

  /** のこりが 1つだけなら、のこった字を 入れる */
  function fillLastMark(verb, marks) {
    if (marks.filter((m) => !m).length !== 1) return marks;
    const used = marks.filter(Boolean).map((m) => roleOf(verb, m));
    const left = marksOf(verb).find((m) => !used.includes(roleOf(verb, m)));
    return marks.map((m) => m || left);
  }

  function setMark(sentence, index, mark) {
    const { verb, marks } = sentence;
    const old = marks.at(index);
    const role = roleOf(verb, mark);
    const other = marks.findIndex((m, i) => i !== index && m && roleOf(verb, m) === role);
    const swapped = other < 0 ? marks : put(marks, other, old);
    return { ...sentence, marks: fillLastMark(verb, put(swapped, index, mark)) };
  }

  /** うごきを かえる。する ひとは そのまま。つかう字や ことばの数が ちがうときは 合わせる */
  function setVerb(sentence, verb, nouns = ids(NOUNS)) {
    let words = sentence.nouns.map((noun, i) => ({ noun, mark: sentence.marks.at(i) }));
    const others = wordOf(verb).marks.map(([kana]) => kana);
    const isAgent = ({ mark }) => mark === 'が' || mark === 'は';
    if (words.length > countOf(verb)) {
      words = words.filter((w) => isAgent(w) || w.mark === 'を');
    }
    if (others.length === 1) words = words.map((w) => (isAgent(w) || !w.mark ? w : { ...w, mark: others[0] }));
    if (words.length < countOf(verb)) {
      words = words.map((w) => (isAgent(w) ? w : { ...w, mark: 'を' }));
      words.push({ noun: nouns.find((n) => !sentence.nouns.includes(n)), mark: 'に' });
    }
    return { ...sentence, verb, nouns: words.map((w) => w.noun), marks: words.map((w) => w.mark) };
  }

  const isComplete = ({ nouns, marks, verb }) => Boolean(verb) && [...nouns, ...marks].every(Boolean);

  // ---- 文を よむ ----

  /** できごと: { verb, agent, object?, goal? } */
  function eventOf(sentence) {
    const event = { verb: sentence.verb };
    sentence.nouns.forEach((noun, i) => Object.assign(event, { [roleOf(sentence.verb, sentence.marks.at(i))]: noun }));
    return event;
  }
  const keyOf = ({ verb, agent, object = '', goal = '' }) => [verb, agent, object, goal].join('.');
  const eventOfKey = (key) => {
    const [verb, agent, object, goal] = key.split('.');
    return { verb, agent, ...(object && { object }), ...(goal && { goal }) };
  };

  const textOf = (sentence, part = 'name') => [
    `${wordOf(sentence.place)[part]}で`,
    ...sentence.nouns.map((n, i) => `${wordOf(n)[part]}${sentence.marks.at(i)}`),
    wordOf(sentence.verb)[part],
  ].join(part === 'name' ? ' ' : '');

  /** 起きたことを 言う ひとこと */
  function lineOf(event) {
    const { verb, ...roles } = event;
    return wordOf(verb).line(Object.fromEntries(Object.entries(roles).map(([role, id]) => [role, wordOf(id).name])));
  }

  /** できごとを 文に する。order は ことばの順番（はじめは「だれが だれを」の順） */
  function sentenceOf(event, place = 'field') {
    const { verb } = event;
    const others = [...wordOf(verb).marks];
    return {
      place, verb,
      nouns: [event.agent, ...others.map(([, role]) => (role === 'object' ? event.object : event.goal))],
      marks: ['が', ...others.map(([kana]) => kana)],
    };
  }

  // ---- ふえていく ことば ----

  /** 名前・うごき・名前・ばしょ… の順に ふえる */
  const UNLOCKS = (() => {
    const rest = { nouns: ids(NOUNS).slice(START.nouns), verbs: ids(VERBS).slice(START.verbs), places: ids(PLACES).slice(START.places) };
    const list = [];
    while (rest.nouns.length + rest.verbs.length + rest.places.length) {
      list.push(...rest.verbs.splice(0, 1), ...rest.nouns.splice(0, 1), ...rest.places.splice(0, 1));
    }
    return list;
  })();
  const unlockedCount = (state) => Math.min(UNLOCKS.length, Math.floor(state.stories.length / STORIES_PER_WORD) + state.rounds);
  function openWords(state) {
    const opened = UNLOCKS.slice(0, unlockedCount(state));
    const open = (words, start) => ids(words).filter((id, i) => i < start || opened.includes(id));
    return { nouns: open(NOUNS, START.nouns), verbs: open(VERBS, START.verbs), places: open(PLACES, START.places) };
  }
  /** つぎの ことばまで あと いくつ。ぜんぶ あつめたら 0 */
  const untilNext = (state) => (unlockedCount(state) >= UNLOCKS.length ? 0 : STORIES_PER_WORD - (state.stories.length % STORIES_PER_WORD));

  /** おはなしを ずかんに 入れる。ふえた ことばを 返す */
  function record(state, event) {
    const before = unlockedCount(state);
    const key = keyOf(event);
    const isNew = !state.stories.includes(key);
    if (isNew) state.stories.push(key);
    return { isNew, words: UNLOCKS.slice(before, unlockedCount(state)) };
  }
  function finishRound(state) {
    const before = unlockedCount(state);
    state.rounds += 1;
    return UNLOCKS.slice(before, unlockedCount(state));
  }

  /** ずかんの 1ます: だれが その うごきを したか。いちばん あとに 作った おはなしを 返す */
  const storyBy = (state, verb, agent) => {
    const key = state.stories.findLast((k) => k.startsWith(`${verb}.${agent}.`));
    return key ? eventOfKey(key) : null;
  };
  const pageCount = (state) => new Set(state.stories.map((k) => k.split('.').slice(0, 2).join('.'))).size;
  const PAGES = VERBS.length * NOUNS.length;

  // ---- おまかせ と おなじ えを つくろう ----

  function randomSentence(state, rng = Math.random) {
    const open = openWords(state);
    const verb = pick(open.verbs, rng);
    const [agent, one, two] = shuffle(open.nouns, rng);
    const roles = wordOf(verb).marks.map(([, role]) => role);
    const event = { verb, agent, ...Object.fromEntries(roles.map((role, i) => [role, i ? two : one])) };
    return sentenceOf(event, pick(open.places, rng));
  }

  /**
   * もんだい。0・1もんめは 字だけ、2・3もんめは うごきも、4もんめは ことばも えらぶ。
   * verbs に、おてほんと 絵が にている うごきは 入れない。
   */
  function createQuestion(state, number, rng = Math.random, last = null) {
    const open = openWords(state);
    let answer;
    do answer = randomSentence(state, rng); while (last && last.verb === answer.verb);
    const event = eventOf(answer);
    const order = shuffle(answer.nouns, rng);
    const rivals = open.verbs.filter((v) => v !== answer.verb && countOf(v) === countOf(answer.verb) && !wordOf(answer.verb).looks.includes(v));
    const verbs = shuffle([answer.verb, ...shuffle(rivals, rng).slice(0, 2)], rng);
    const extra = shuffle(open.nouns.filter((n) => !order.includes(n)), rng).slice(0, 4 - order.length);
    return {
      event, order, place: answer.place,
      choices: { verbs, nouns: shuffle([...order, ...extra], rng) },
      sentence: {
        place: answer.place,
        nouns: number >= 4 ? order.map(() => null) : order,
        marks: order.map(() => null),
        verb: number >= 2 && verbs.length > 1 ? null : answer.verb,
      },
    };
  }

  /** おてほんと くらべる。だいじな ちがいを 1つだけ 返す */
  function compare(event, target) {
    if (keyOf(event) === keyOf(target)) return 'same';
    if (event.verb !== target.verb) return 'verb';
    const people = (e) => [e.agent, e.object, e.goal].filter(Boolean).sort().join();
    return people(event) === people(target) ? 'mark' : 'noun';
  }

  // ---- 保存 ----

  const createState = () => ({ stories: [], rounds: 0, swapped: false, sentence: sentenceOf({ verb: 'eat', agent: 'cat', object: 'fish' }) });
  const serialize = ({ stories, rounds, swapped, sentence }) => JSON.stringify({ stories, rounds, swapped, sentence });

  function isEvent(event) {
    if (!ids(VERBS).includes(event.verb)) return false;
    const roles = ['agent', ...wordOf(event.verb).marks.map(([, role]) => role)];
    const people = Object.entries(event).filter(([key]) => key !== 'verb');
    return people.length === roles.length && people.every(([role, id]) => roles.includes(role) && ids(NOUNS).includes(id))
      && new Set(people.map(([, id]) => id)).size === people.length;
  }

  /** 保存がない・こわれているときは、はじめから */
  function restore(text) {
    const state = createState();
    try {
      const saved = JSON.parse(text);
      state.stories = [...new Set(saved.stories)].filter((key) => isEvent(eventOfKey(key)));
      state.rounds = Number.isInteger(saved.rounds) && saved.rounds > 0 ? saved.rounds : 0;
      state.swapped = saved.swapped === true;
      const { place, nouns, marks, verb } = saved.sentence;
      const open = openWords(state);
      const sentence = { place, nouns, marks, verb };
      if (open.places.includes(place) && open.verbs.includes(verb) && isComplete(sentence) && nouns.length === countOf(verb)
        && marks.length === nouns.length && nouns.every((n) => open.nouns.includes(n)) && isEvent(eventOf(sentence))) state.sentence = sentence;
      return state;
    } catch {
      return state;
    }
  }

  return {
    QUESTIONS, PAGES, UNLOCKS, marksOf, roleOf, setNoun, setMark, setVerb, isComplete, eventOf, keyOf, textOf, lineOf, sentenceOf,
    openWords, untilNext, record, finishRound, storyBy, pageCount, randomSentence, createQuestion, compare, createState, serialize, restore,
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = StoryLogic;
else window.StoryLogic = StoryLogic;
