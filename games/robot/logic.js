/**
 * めいれいロボットの ルール（DOM に依存しない）。
 * 「みぎ」「ひだり」は その場で 向きを変えるだけ。進むのは「まえ」と「とぶ」。
 */
const RobotLogic = (() => {
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // うえ・みぎ・した・ひだり（右まわり）
  const FACES = '^>v<';
  const MAX_SLOTS = 13;
  const MAX_REPEAT_SLOTS = 6; // くりかえしの面は、はじめの旗と あわせて1列におさめる

  /** 地図の文字から面をつくる。times は ならべた札を くりかえす回数 */
  function parse({ map, cards, times = 1, say = '' }) {
    const stage = { cols: map[0].length, rows: map.length, tiles: map.map((row) => [...row]), cards, times, say, apples: [] };
    stage.tiles.forEach((row, y) => row.forEach((tile, x) => {
      if (FACES.includes(tile)) stage.start = { x, y, dir: FACES.indexOf(tile), got: 0 };
      if (tile === 'a') stage.apples.push({ x, y });
    }));
    return stage;
  }

  const tileAt = (stage, x, y) => stage.tiles.at(y)?.at(x);
  const inside = (stage, x, y) => x >= 0 && y >= 0 && x < stage.cols && y < stage.rows;

  function blockAt(stage, x, y) {
    if (!inside(stage, x, y)) return 'edge';
    const tile = tileAt(stage, x, y);
    if (tile === '#') return 'tree';
    return tile === '~' ? 'water' : null;
  }

  const hasAllApples = (stage, state) => state.got === 2 ** stage.apples.length - 1;
  const onGoal = (stage, state) => tileAt(stage, state.x, state.y) === 'G';
  const isHome = (stage, state) => onGoal(stage, state) && hasAllApples(stage, state);

  /** 札を1まい実行する。進めないときは blocked に理由が入り、ロボットは動かない */
  function step(stage, state, card) {
    if (card === 'right') return { state: { ...state, dir: (state.dir + 1) % 4 }, blocked: null };
    if (card === 'left') return { state: { ...state, dir: (state.dir + 3) % 4 }, blocked: null };
    const [dx, dy] = DIRS.at(state.dir);
    const far = card === 'jump' ? 2 : 1;
    if (far === 2) {
      const over = blockAt(stage, state.x + dx, state.y + dy);
      if (over && over !== 'water') return { state, blocked: over }; // 木は とびこえられない
    }
    const x = state.x + dx * far;
    const y = state.y + dy * far;
    const blocked = blockAt(stage, x, y);
    if (blocked) return { state, blocked };
    const apple = stage.apples.findIndex((a) => a.x === x && a.y === y);
    return { state: { ...state, x, y, got: apple < 0 ? state.got : state.got | (1 << apple) }, blocked: null };
  }

  /**
   * ならべた札を はじめから実行する。おうちに着くか、進めなくなったら そこで止まる。
   * result は home / edge / tree / water / apple（りんごを忘れている）/ short（まだ着いていない）
   */
  function run(stage, cards) {
    const steps = [];
    let state = stage.start;
    for (let round = 0; round < stage.times; round++) {
      for (const [index, card] of cards.entries()) {
        const next = step(stage, state, card);
        state = next.state;
        steps.push({ index, round, card, ...next });
        if (next.blocked) return { steps, state, result: next.blocked };
        if (isHome(stage, state)) return { steps, state, result: 'home' };
      }
    }
    return { steps, state, result: onGoal(stage, state) ? 'apple' : 'short' };
  }

  /** state から おうちまでの いちばん短い札の列（くりかえしなし）。行けなければ null */
  function shortest(stage, from = stage.start) {
    const key = (s) => `${s.x},${s.y},${s.dir},${s.got}`;
    const seen = new Set([key(from)]);
    let edge = [{ state: from, path: [] }];
    if (isHome(stage, from)) return [];
    while (edge.length) {
      const next = [];
      for (const { state, path } of edge) {
        for (const card of stage.cards) {
          const { state: to, blocked } = step(stage, state, card);
          if (blocked || seen.has(key(to))) continue;
          if (isHome(stage, to)) return [...path, card];
          seen.add(key(to));
          next.push({ state: to, path: [...path, card] });
        }
      }
      edge = next;
    }
    return null;
  }

  /** くりかえしの面を、短い札の列から順に ためす。prefix から始まる列だけを見る */
  function searchRepeat(stage, prefix, max) {
    let edge = [prefix];
    for (let length = prefix.length; length <= max; length++) {
      const found = edge.find((cards) => cards.length && run(stage, cards).result === 'home');
      if (found) return found;
      edge = edge.flatMap((cards) => stage.cards.map((card) => [...cards, card]));
    }
    return null;
  }

  /** prefix で始まる答え。max まいまでで なければ null */
  function solve(stage, prefix = [], max = MAX_SLOTS) {
    if (stage.times > 1) return searchRepeat(stage, prefix, Math.min(max, MAX_REPEAT_SLOTS));
    const { state, result } = prefix.length ? run(stage, prefix) : { state: stage.start, result: 'short' };
    if (result === 'home') return prefix;
    if (result !== 'short' && result !== 'apple') return null;
    const rest = shortest(stage, state);
    return rest && prefix.length + rest.length <= max ? [...prefix, ...rest] : null;
  }

  /** 遊べる面にする。best は いちばん少ない枚数、slots は ならべられる枚数 */
  function createStage(source) {
    const stage = parse(source);
    const answer = solve(stage);
    stage.best = answer ? answer.length : Infinity;
    stage.slots = stage.times > 1 ? Math.min(MAX_REPEAT_SLOTS, stage.best + 1) : Math.min(MAX_SLOTS, stage.best + 3);
    return stage;
  }

  /**
   * つぎの1まい。いまの札を できるだけ活かし、at まいめの あとに card を入れるとよい。
   * 「みぎ」の代わりに「ひだり」3回のような 遠まわりは すすめず、いちばん短い答えに そわせる。
   * card がなければ できあがり。くりかえしの面では うしろに余った札もじゃまになるので、extra で知らせる
   */
  function hint(stage, cards) {
    if (cards.length && run(stage, cards).result === 'home') return { at: cards.length, card: null, extra: false };
    for (let at = Math.min(cards.length, stage.best); at >= 0; at--) {
      const answer = solve(stage, cards.slice(0, at), stage.best);
      if (answer) return { at, card: answer.at(at) ?? null, extra: answer.length === at };
    }
    return null;
  }

  const RANDOM_LEVELS = [
    { size: 4, trees: 3, water: 0, apples: 0, min: 4, max: 6 },
    { size: 4, trees: 4, water: 0, apples: 1, min: 5, max: 8 },
    { size: 5, trees: 6, water: 2, apples: 1, min: 6, max: 9 },
    { size: 5, trees: 7, water: 3, apples: 2, min: 8, max: 10 },
  ];

  /** まいかい ちがう面。done（いままでに解いた数）が ふえると むずかしくなる */
  function randomStage(done, random = Math.random) {
    const level = RANDOM_LEVELS.at(Math.min(RANDOM_LEVELS.length - 1, Math.floor(done / 3)));
    for (let i = 0; i < 2000; i++) {
      const places = Array.from({ length: level.size ** 2 }, (_, n) => n);
      const take = () => places.splice(Math.floor(random() * places.length), 1)[0];
      const tiles = Array(level.size ** 2).fill('.');
      const put = (tile, count) => { for (let n = 0; n < count; n++) tiles.splice(take(), 1, tile); };
      put(FACES.charAt(Math.floor(random() * 4)), 1);
      put('G', 1);
      put('#', level.trees);
      put('~', level.water);
      put('a', level.apples);
      const map = Array.from({ length: level.size }, (_, y) => tiles.slice(y * level.size, (y + 1) * level.size).join(''));
      const cards = level.water ? ['left', 'go', 'jump', 'right'] : ['left', 'go', 'right'];
      const stage = createStage({ map, cards, say: 'はじめての みちだよ。どう いく？' });
      if (stage.best >= level.min && stage.best <= level.max) return stage;
    }
    return createStage({ map: ['##G', '...', '^##'], cards: ['left', 'go', 'right'] });
  }

  return { MAX_SLOTS, RANDOM_LEVELS, createStage, step, run, solve, hint, randomStage };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = RobotLogic;
else window.RobotLogic = RobotLogic;
