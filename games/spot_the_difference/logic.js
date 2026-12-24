/**
 * まちがいさがしの絵をつくる（DOM に依存しない）。
 * 1まいの絵は 4×3 のマスで、マスごとに ものが1つある。まちがいは マスに1つまで。
 * 絵は毎回くみあわせがかわる。
 */
const SpotLogic = (() => {
  const COLS = 4;
  const ROWS = 3;
  const LEVELS = new Map([['easy', 3], ['medium', 5], ['hard', 7]]);

  // sky は いちばん上の段、land は 下の2段に置く。[絵, なまえ]
  // むきの わかる絵（むきを かえる まちがいに使える）は、3つめを true にする
  const SCENES = [
    {
      name: 'もりの なか', sky: '#c9ecff', land: '#a9dc8f',
      top: [['☀️', 'おひさま'], ['☁️', 'くも'], ['🐦', 'ことり', true], ['🦋', 'ちょうちょ'], ['🌈', 'にじ'], ['🎈', 'ふうせん']],
      bottom: [['🌳', 'き'], ['🍄', 'きのこ'], ['🐿️', 'りす', true], ['🦊', 'きつね'], ['🐻', 'くま'], ['🌷', 'チューリップ'],
        ['🐰', 'うさぎ'], ['🦔', 'はりねずみ', true], ['🐞', 'てんとうむし'], ['🌻', 'ひまわり'], ['🐌', 'かたつむり', true], ['🍎', 'りんご']],
    },
    {
      name: 'うみの なか', sky: '#a5dcf7', land: '#6fb9e6',
      top: [['🐬', 'いるか', true], ['🐟', 'さかな', true], ['🫧', 'あわ'], ['🐳', 'くじら', true], ['🐠', 'ねったいぎょ', true], ['⛵', 'ヨット']],
      bottom: [['🐙', 'たこ'], ['🦀', 'かに'], ['🐚', 'かいがら'], ['🐢', 'かめ', true], ['🐡', 'ふぐ', true], ['🦑', 'いか'],
        ['🦐', 'えび', true], ['🦈', 'さめ', true], ['⭐', 'ほし'], ['⚓', 'いかり'], ['💎', 'ほうせき'], ['🌿', 'かいそう']],
    },
    {
      name: 'まちの なか', sky: '#ffe3c2', land: '#cfd3de',
      top: [['✈️', 'ひこうき'], ['☁️', 'くも'], ['🚁', 'ヘリコプター', true], ['🎈', 'ふうせん'], ['🐦', 'ことり', true], ['☀️', 'おひさま']],
      bottom: [['🚗', 'くるま', true], ['🚌', 'バス'], ['🏠', 'いえ'], ['🚒', 'しょうぼうしゃ', true], ['🚲', 'じてんしゃ', true], ['🐶', 'いぬ'],
        ['🏥', 'びょういん'], ['🌳', 'き'], ['🚓', 'パトカー', true], ['🐱', 'ねこ'], ['📮', 'ポスト'], ['🚜', 'トラクター', true]],
    },
    {
      name: 'おかしの くに', sky: '#ffdff0', land: '#ffc7a8',
      top: [['🍭', 'ペロペロキャンディー'], ['🌙', 'おつきさま'], ['⭐', 'ほし'], ['🍬', 'あめ'], ['🎀', 'リボン'], ['🌈', 'にじ']],
      bottom: [['🍩', 'ドーナツ'], ['🍰', 'ケーキ', true], ['🍪', 'クッキー'], ['🍦', 'ソフトクリーム'], ['🧁', 'カップケーキ'], ['🍮', 'プリン'],
        ['🍓', 'いちご'], ['🍫', 'チョコレート'], ['🍡', 'だんご'], ['🍒', 'さくらんぼ'], ['🍌', 'バナナ'], ['🥞', 'ホットケーキ']],
    },
    {
      name: 'ほしの せかい', sky: '#3f4384', land: '#6a6cb5',
      top: [['🌙', 'おつきさま'], ['⭐', 'ほし'], ['🪐', 'どせい'], ['☄️', 'ほうきぼし'], ['🌍', 'ちきゅう'], ['✨', 'きらきら']],
      bottom: [['🚀', 'ロケット', true], ['👽', 'うちゅうじん'], ['🛸', 'ユーフォー'], ['🤖', 'ロボット'], ['🐱', 'ねこ'], ['🔭', 'ぼうえんきょう', true],
        ['🐰', 'うさぎ'], ['💎', 'ほうせき'], ['👻', 'おばけ'], ['🎁', 'プレゼント'], ['🍙', 'おにぎり'], ['⏰', 'とけい']],
    },
    {
      name: 'ぼくじょう', sky: '#d3f1ff', land: '#c6e07f',
      top: [['☁️', 'くも'], ['☀️', 'おひさま'], ['🐝', 'はち', true], ['🦋', 'ちょうちょ'], ['🐦', 'ことり', true], ['🌈', 'にじ']],
      bottom: [['🐮', 'うし'], ['🐷', 'ぶた'], ['🐔', 'にわとり'], ['🐑', 'ひつじ', true], ['🐴', 'うま', true], ['🐣', 'ひよこ'],
        ['🌽', 'とうもろこし'], ['🥕', 'にんじん'], ['🎃', 'かぼちゃ'], ['🚜', 'トラクター', true], ['🥚', 'たまご'], ['🍓', 'いちご']],
    },
  ];

  function shuffle(list, rng) {
    const result = [...list];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  const toThing = ([emoji, name, turns = false]) => ({ emoji, name, turns });

  /** まちがいを1つつくる。spare は この絵で まだ使っていないもの */
  function createDifference(thing, spare, rng) {
    const kinds = ['gone', 'small'];
    if (spare.length) kinds.push('swap');
    if (thing.turns) kinds.push('turn');
    const kind = kinds.at(Math.floor(rng() * kinds.length));
    if (kind === 'swap') {
      const other = spare.pop();
      return { kind, right: { emoji: other.emoji, look: '' }, text: `${thing.name}が ${other.name}に なってる！` };
    }
    if (kind === 'gone') return { kind, right: { emoji: '', look: '' }, text: `${thing.name}が なくなってる！` };
    if (kind === 'small') return { kind, right: { emoji: thing.emoji, look: 'small' }, text: `${thing.name}が ちいさく なってる！` };
    return { kind, right: { emoji: thing.emoji, look: 'turn' }, text: `${thing.name}の むきが ちがう！` };
  }

  /** cells[n] = { name, x, y, left, right, difference }。difference は まちがいの説明か null */
  function createPicture(sceneIndex, level, rng = Math.random) {
    const scene = SCENES.at(sceneIndex % SCENES.length);
    const top = shuffle(scene.top.map(toThing), rng);
    const bottom = shuffle(scene.bottom.map(toThing), rng);
    const things = [...top.splice(0, COLS), ...bottom.splice(0, COLS * (ROWS - 1))];
    // 入れかえに使う のこり。なくなったら、入れかえは出ない
    const spare = [...top, ...bottom];
    const count = LEVELS.get(level);
    const wrong = new Set(shuffle(things.map((_, i) => i), rng).slice(0, count));
    const cells = things.map((thing, i) => {
      const left = { emoji: thing.emoji, look: '' };
      const made = wrong.has(i) ? createDifference(thing, spare, rng) : null;
      return {
        name: thing.name,
        x: rng() * 2 - 1,       // マスの中での ずれ（-1〜1）
        y: rng() * 2 - 1,
        left,
        right: made ? made.right : left,
        difference: made ? made.text : null,
      };
    });
    return { name: scene.name, sky: scene.sky, land: scene.land, cells, count };
  }

  return { COLS, ROWS, LEVELS, SCENES, createPicture };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = SpotLogic;
else window.SpotLogic = SpotLogic;
