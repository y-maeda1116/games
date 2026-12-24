/**
 * まいにち たまごクイズの問題づくり（DOM に依存しない）。
 * make(area, level, seed) は、同じ引数なら必ず同じ問題を返す（まちがえた問題を、あとでもう一度出すため）。
 *
 * 問題の形:
 *   { area, kind, key, text, say, show, options, answer, hint, hintShow, done }  … えらぶ問題
 *   { area, kind, key, text, say, show, tiles, word, hint, done }                … もじを ならべる問題
 * key は問題の中身を表す名前で、1回のたんけんで同じ問題が出ないようにするために使う。
 */
const QuizQuestions = (() => {
  const AREAS = ['kotoba', 'kazu', 'tokei'];
  const MAX_LEVEL = 6;

  // 絵を見て、だれでも同じ名前を思いつくものだけを選ぶ（「とり」と「ひよこ」のように両方当てはまる組は入れない）
  const HIRAGANA_WORDS = [
    ['🐶', 'いぬ'], ['🐱', 'ねこ'], ['🐻', 'くま'], ['🐄', 'うし'], ['🦀', 'かに'], ['🐜', 'あり'],
    ['🐙', 'たこ'], ['🐷', 'ぶた'], ['🐘', 'ぞう'], ['🐍', 'へび'], ['🐢', 'かめ'], ['🐵', 'さる'],
    ['🐯', 'とら'], ['🐊', 'わに'], ['🐝', 'はち'], ['🍑', 'もも'], ['🌰', 'くり'], ['🍆', 'なす'],
    ['🪑', 'いす'], ['🔑', 'かぎ'], ['☂️', 'かさ'], ['👟', 'くつ'], ['📖', 'ほん'], ['🌙', 'つき'],
    ['⭐', 'ほし'], ['🌈', 'にじ'], ['🚢', 'ふね'],
    ['🍎', 'りんご'], ['🍓', 'いちご'], ['🍊', 'みかん'], ['🍇', 'ぶどう'], ['🍉', 'すいか'], ['🥚', 'たまご'],
    ['🐰', 'うさぎ'], ['🦊', 'きつね'], ['🐸', 'かえる'], ['🐑', 'ひつじ'], ['🐭', 'ねずみ'], ['🐋', 'くじら'],
    ['🚗', 'くるま'], ['🎩', 'ぼうし'], ['👓', 'めがね'], ['✂️', 'はさみ'], ['🍄', 'きのこ'], ['🌸', 'さくら'],
    ['🥕', 'にんじん'], ['🍙', 'おにぎり'], ['🌻', 'ひまわり'], ['✏️', 'えんぴつ'], ['🧦', 'くつした'], ['🐔', 'にわとり'],
  ];
  const KATAKANA_WORDS = [
    ['🍌', 'バナナ'], ['🍋', 'レモン'], ['🍅', 'トマト'], ['🍈', 'メロン'], ['🍞', 'パン'], ['🍰', 'ケーキ'],
    ['🧀', 'チーズ'], ['🍩', 'ドーナツ'], ['🚌', 'バス'], ['🚕', 'タクシー'], ['🚀', 'ロケット'], ['🎹', 'ピアノ'],
    ['🎸', 'ギター'], ['🤖', 'ロボット'], ['📷', 'カメラ'], ['📺', 'テレビ'], ['🐬', 'イルカ'], ['🦒', 'キリン'],
    ['🐼', 'パンダ'], ['🐨', 'コアラ'], ['🦍', 'ゴリラ'], ['🐧', 'ペンギン'], ['🦁', 'ライオン'],
  ];

  // 「ぢ・づ・を」は「じ・ず・お」と同じ音なので、まよわせる文字には使わない
  const HIRAGANA = [...'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわん'];
  const DAKUTEN = [...'がぎぐげござじずぜぞだでどばびぶべぼぱぴぷぺぽ'];
  // 形がにている文字（まちがえやすいので、上のレベルで選択肢にまぜる）
  const LOOKALIKES = ['さきち', 'ぬめあ', 'ねれわ', 'るろ', 'はほま', 'いり', 'こに', 'くへ', 'たに', 'シツ', 'ソンリ', 'クワタケ', 'ウワフ', 'コユヨロ', 'スヌ', 'チテ', 'アマ', 'ナメ', 'ルレ'];

  const toKatakana = (text) => [...text].map((c) => {
    const code = c.codePointAt(0);
    return code >= 0x3041 && code <= 0x3096 ? String.fromCodePoint(code + 0x60) : c;
  }).join('');
  const isKatakana = (c) => c >= 'ァ' && c <= 'ヶ';

  // [漢字, 出題する読み, ヒント, ほかの読み]。ほかの読みは、選択肢に入れてはいけない（それも正解になる）
  const KANJI = [
    ['山', 'やま', 'たかくて のぼる ところ ⛰️', ['さん']],
    ['川', 'かわ', 'みずが ながれて いる ところ 🏞️', ['せん']],
    ['木', 'き', 'はっぱが たくさん ついて いるよ 🌳', ['こ', 'もく', 'ぼく']],
    ['火', 'ひ', 'あつくて もえて いるよ 🔥', ['ほ', 'か']],
    ['水', 'みず', 'ごくごく のむよ 💧', ['すい']],
    ['月', 'つき', 'よる そらに ひかって いるよ 🌙', ['げつ', 'がつ']],
    ['日', 'ひ', 'おひさまの ことだよ ☀️', ['か', 'にち', 'じつ']],
    ['犬', 'いぬ', 'わんわん なくよ 🐶', ['けん']],
    ['花', 'はな', 'きれいに さくよ 🌷', ['か']],
    ['石', 'いし', 'かたくて ころころ して いるよ 🪨', ['せき', 'しゃく', 'こく']],
    ['雨', 'あめ', 'かさを さすよ ☔', ['あま', 'う']],
    ['空', 'そら', 'うえを みると あおいよ ☁️', ['くう', 'から', 'あ']],
    ['車', 'くるま', 'ぶーぶー はしるよ 🚗', ['しゃ']],
    ['虫', 'むし', 'ありや ちょうちょの なかまだよ 🐜', ['ちゅう']],
    ['貝', 'かい', 'すなはまで ひろうよ 🐚', []],
    ['竹', 'たけ', 'ぱんだが たべるよ 🎋', ['ちく']],
    ['森', 'もり', 'きが たくさん！ 🌲🌲🌲', ['しん']],
    ['口', 'くち', 'ごはんを たべる ところ 👄', ['こう', 'く']],
    ['目', 'め', 'ものを みる ところ 👀', ['ま', 'もく', 'ぼく']],
    ['耳', 'みみ', 'おとを きく ところ 👂', ['じ']],
    ['手', 'て', 'ぱちぱち たたくよ ✋', ['た', 'しゅ']],
    ['足', 'あし', 'あるく ときに つかうよ 🦶', ['た', 'そく']],
    ['人', 'ひと', 'わたしや あなたの ことだよ 🧒', ['じん', 'にん']],
    ['糸', 'いと', 'ぬいものに つかうよ 🧵', ['し']],
    ['草', 'くさ', 'のはらに はえて いるよ 🌿', ['そう']],
    ['右', 'みぎ', 'ひだりの はんたい ➡️', ['う', 'ゆう']],
    ['左', 'ひだり', 'みぎの はんたい ⬅️', ['さ']],
    ['上', 'うえ', 'したの はんたい ⬆️', ['うわ', 'かみ', 'あ', 'のぼ', 'じょう', 'しょう']],
    ['下', 'した', 'うえの はんたい ⬇️', ['しも', 'もと', 'さ', 'くだ', 'お', 'か', 'げ']],
    ['中', 'なか', 'そとの はんたい 📦', ['ちゅう', 'じゅう']],
    ['音', 'おと', 'みみで きくよ 🎵', ['ね', 'おん', 'いん']],
    ['青', 'あお', 'うみや そらの いろ 🟦', ['せい', 'しょう']],
    ['赤', 'あか', 'いちごの いろ 🟥', ['せき', 'しゃく']],
    ['白', 'しろ', 'ゆきの いろ ⬜', ['しら', 'はく', 'びゃく']],
  ];

  // はんたいのことば。「たかい」（ひくい・やすい）のように、はんたいが2つあるものは入れない
  const OPPOSITES = [
    [['おおきい', 'ちいさい'], ['ながい', 'みじかい'], ['おもい', 'かるい'], ['はやい', 'おそい'], ['あかるい', 'くらい'],
      ['あたらしい', 'ふるい'], ['つよい', 'よわい'], ['ひろい', 'せまい'], ['おおい', 'すくない']],
    [['うえ', 'した'], ['みぎ', 'ひだり'], ['まえ', 'うしろ'], ['そと', 'なか'], ['あさ', 'よる']],
  ];

  const FOODS = ['🍎', '🍓', '🍊', '🍙', '🍩', '🌰', '🍑', '🥚'];

  /** 種から決まる乱数（mulberry32） */
  function createRng(seed) {
    let s = seed | 0;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const int = (rng, min, max) => min + Math.floor(rng() * (max - min + 1));
  const pick = (rng, list) => list.at(Math.floor(rng() * list.length));
  function shuffle(rng, list) {
    const rest = [...list];
    const out = [];
    while (rest.length > 0) out.push(...rest.splice(Math.floor(rng() * rest.length), 1));
    return out;
  }

  /** 正解1つと、まちがいの候補から選択肢を作る。候補は前にあるものから使う */
  function choices(rng, correct, wrongs, count) {
    const others = [...new Set(wrongs)].filter((w) => w !== correct).slice(0, count - 1);
    const options = shuffle(rng, [correct, ...others]);
    return { options, answer: options.indexOf(correct) };
  }

  // ---- ことば ----

  const wordsFor = (level) => (level <= 1 ? HIRAGANA_WORDS.filter(([, w]) => w.length <= 3) : HIRAGANA_WORDS);

  function pictureWord(rng, level) {
    const pool = level >= 4 ? KATAKANA_WORDS : wordsFor(level);
    const [emoji, word] = pick(rng, pool);
    // 同じ長さの ことばを先に使う（長さだけで分からないように）
    const others = shuffle(rng, pool.filter(([, w]) => w !== word).map(([, w]) => w))
      .sort((a, b) => Math.abs(a.length - word.length) - Math.abs(b.length - word.length));
    return {
      kind: 'pictureWord', key: `word:${word}`, text: 'この えは なにかな？', say: 'この えは なにかな？',
      show: { type: 'emoji', emoji }, ...choices(rng, word, others, level <= 1 ? 3 : 4),
      hint: `「${word[0]}」から はじまるよ`, done: `${emoji} ${word}`,
    };
  }

  function wrongKana(rng, kana, similar) {
    const kata = isKatakana(kana);
    const base = DAKUTEN.map((c) => (kata ? toKatakana(c) : c)).includes(kana) ? DAKUTEN : HIRAGANA;
    const pool = shuffle(rng, base).map((c) => (kata ? toKatakana(c) : c));
    const alike = LOOKALIKES.filter((g) => g.includes(kana)).flatMap((g) => [...g]);
    return similar ? [...shuffle(rng, alike), ...pool] : pool;
  }

  function blank(rng, level) {
    const pool = level >= 4 ? KATAKANA_WORDS : wordsFor(level);
    const [emoji, word] = pick(rng, pool);
    const letters = [...word];
    // のばす音・小さい文字は、穴にしない
    const places = letters.map((_, i) => i).filter((i) => !'ーッャュョァィゥェォ'.includes(letters.at(i)));
    const at = level <= 1 ? 0 : pick(rng, places);
    const kana = letters.at(at);
    return {
      kind: 'blank', key: `word:${word}`, text: '□に はいる もじは どれ？',
      say: `${word}。 どの もじが はいるかな？`,
      show: { type: 'blank', emoji, letters: letters.map((c, i) => (i === at ? null : c)) },
      ...choices(rng, kana, wrongKana(rng, kana, level >= 3), level <= 1 ? 3 : 4),
      hint: 'こえに だして いって みよう', done: `${emoji} ${word}`,
    };
  }

  function spell(rng, level) {
    const pool = (level >= 5 ? KATAKANA_WORDS : HIRAGANA_WORDS)
      // 「にわとり」は「とり」とも ならべられるので出さない
      .filter(([, w]) => w.length <= (level <= 3 ? 3 : 5) && w !== 'にわとり');
    const [emoji, word] = pick(rng, pool);
    const letters = [...word];
    const extra = level <= 3 ? [] : wrongKana(rng, letters[0], true).filter((c) => !letters.includes(c)).slice(0, 2);
    let tiles = shuffle(rng, [...letters, ...extra]);
    // さいしょから ならんでいたら、うしろ向きにする
    if (tiles.join('').startsWith(word)) tiles = [...tiles].reverse();
    return {
      kind: 'spell', key: `word:${word}`, text: 'もじを じゅんばんに タッチ！', say: `${word}。 もじを じゅんばんに タッチしてね`,
      show: { type: 'emoji', emoji }, tiles, word,
      hint: 'こえに だして いって みよう', done: `${emoji} ${word}`,
    };
  }

  // 「へ・り」などは、ひらがなとカタカナの形がほとんど同じなので出さない
  const KANA_PAIRS = HIRAGANA.filter((c) => !'へり'.includes(c));

  function kanaPair(rng, level) {
    const hira = pick(rng, KANA_PAIRS);
    const kata = toKatakana(hira);
    const toKata = level <= 3 || rng() < 0.5;
    const from = toKata ? hira : kata;
    const to = toKata ? kata : hira;
    return {
      kind: 'kanaPair', key: `kana:${hira}`,
      text: toKata ? 'おなじ よみの カタカナは どれ？' : 'おなじ よみの ひらがなは どれ？',
      say: `${hira}。 おなじ よみの ${toKata ? 'カタカナ' : 'ひらがな'}は どれかな？`,
      show: { type: 'text', text: from }, ...choices(rng, to, wrongKana(rng, to, true), 4),
      hint: `「${hira}」と よむよ。かたちを よく みてね`, done: `${from} と ${to}`,
    };
  }

  function kanjiRead(rng, level) {
    const pool = level <= 5 ? KANJI.slice(0, 16) : KANJI;
    const [kanji, yomi, hint, more] = pick(rng, pool);
    const others = shuffle(rng, KANJI.map(([, y]) => y)).filter((y) => y !== yomi && !more.includes(y));
    return {
      kind: 'kanjiRead', key: `kanji:${kanji}`, text: 'この かんじは なんと よむ？', say: 'この かんじは なんと よむかな？',
      show: { type: 'text', text: kanji }, ...choices(rng, yomi, others, 4),
      hint, done: `${kanji} は「${yomi}」`,
    };
  }

  function kanjiPick(rng) {
    const [kanji, yomi, hint] = pick(rng, KANJI);
    const others = shuffle(rng, KANJI).filter(([, y, , more]) => y !== yomi && !more.includes(yomi)).map(([k]) => k);
    return {
      kind: 'kanjiPick', key: `kanji:${kanji}`, text: `「${yomi}」の かんじは どれ？`, say: `${yomi}。 かんじは どれかな？`,
      show: { type: 'text', text: yomi }, ...choices(rng, kanji, others, 4),
      hint, done: `${kanji} は「${yomi}」`,
    };
  }

  function opposite(rng) {
    const group = pick(rng, OPPOSITES);
    const pair = pick(rng, group);
    const [from, to] = shuffle(rng, pair);
    const others = shuffle(rng, group.filter((p) => p !== pair).flat());
    return {
      kind: 'opposite', key: `opposite:${pair[0]}`, text: 'はんたいの ことばは どれ？', say: `${from}。 はんたいの ことばは どれかな？`,
      show: { type: 'text', text: from }, ...choices(rng, to, others, 4),
      hint: `「${from}」じゃ ない ときは…？`, done: `${from} と ${to}`,
    };
  }

  // ---- かず ----

  /** 近い数を先に、まちがいの候補にする */
  function numberChoices(rng, correct, count, extra = []) {
    const near = shuffle(rng, [correct - 1, correct + 1, correct - 2, correct + 2]);
    const far = [correct + 3, correct + 4, correct + 5];
    const wrongs = [...extra, ...near, ...far].filter((n) => n >= 0);
    const { options, answer } = choices(rng, String(correct), wrongs.map(String), count);
    return { options, answer };
  }

  function count(rng, level) {
    const n = level <= 1 ? int(rng, 2, 6) : int(rng, 6, 12);
    const emoji = pick(rng, FOODS);
    return {
      kind: 'count', key: `count:${n}`, text: 'ぜんぶで いくつ？', say: 'ぜんぶで いくつかな？',
      show: { type: 'groups', op: '', groups: [{ emoji, n }] }, ...numberChoices(rng, n, level <= 1 ? 3 : 4),
      hint: 'ゆびで さわりながら かぞえよう', done: `ぜんぶで ${n}こ`,
    };
  }

  function compare(rng, level) {
    const max = level <= 2 ? 10 : 99;
    const big = rng() < 0.7 || level <= 1;
    const set = new Set();
    // 十のくらいと 一のくらいを入れかえた数（27と72）をまぜて、くらいを見る力をつける
    if (max === 99) {
      const a = int(rng, 1, 9);
      const b = int(rng, 1, 9);
      set.add(a * 10 + b).add(b * 10 + a);
    }
    while (set.size < (level <= 1 ? 3 : 4)) set.add(int(rng, 1, max));
    const numbers = [...set];
    const correct = big ? Math.max(...numbers) : Math.min(...numbers);
    const word = big ? 'おおきい' : 'ちいさい';
    return {
      kind: 'compare', key: `compare:${[...numbers].sort((a, b) => a - b).join(',')}`,
      text: `いちばん ${word} かずは どれ？`, say: `いちばん ${word} かずは どれかな？`,
      show: null, ...choices(rng, String(correct), numbers.map(String), numbers.length),
      hint: max === 10 ? '1から じゅんばんに かぞえて みよう' : 'ひだりの すうじから くらべて みよう',
      done: `いちばん ${word}のは ${correct}`,
    };
  }

  function addPicture(rng, level) {
    const max = level <= 1 ? 5 : 10;
    const a = int(rng, 1, max - 1);
    const b = int(rng, 1, max - a);
    const emoji = pick(rng, FOODS);
    return {
      kind: 'addPicture', key: `add:${a}+${b}`, text: `${a} + ${b} は いくつ？`, say: `${a} たす ${b} は いくつかな？`,
      show: { type: 'groups', op: '+', groups: [{ emoji, n: a }, { emoji, n: b }] },
      ...numberChoices(rng, a + b, level <= 1 ? 3 : 4),
      hint: 'ぜんぶ いっしょに かぞえよう', done: `${a} + ${b} = ${a + b}`,
    };
  }

  function subPicture(rng, level) {
    const a = int(rng, 2, level <= 1 ? 5 : 10);
    const b = int(rng, 1, a - 1);
    const emoji = pick(rng, FOODS);
    return {
      kind: 'subPicture', key: `sub:${a}-${b}`, text: `${a}こ から ${b}こ たべたよ。のこりは？`,
      say: `${a}こ から ${b}こ たべたよ。 のこりは いくつかな？`,
      show: { type: 'groups', op: '', groups: [{ emoji, n: a, eaten: b }] },
      ...numberChoices(rng, a - b, level <= 1 ? 3 : 4),
      hint: 'うすく なって いない ものを かぞえよう', done: `${a} − ${b} = ${a - b}`,
    };
  }

  function addPair(rng, level) {
    if (level <= 3) {
      const a = int(rng, 1, 9);
      return [a, int(rng, 1, 10 - a)];
    }
    if (level === 4) { // くり上がり
      const a = int(rng, 2, 9);
      return [a, int(rng, 11 - a, 9)];
    }
    if (level === 5) {
      const a = int(rng, 11, 49);
      return rng() < 0.5 ? [a, int(rng, 1, 9)] : [a, int(rng, 1, 4) * 10];
    }
    return [int(rng, 11, 49), int(rng, 11, 49)];
  }

  function add(rng, level) {
    const [a, b] = addPair(rng, level);
    const total = a + b;
    return {
      kind: 'add', key: `add:${a}+${b}`, text: 'こたえは いくつ？', say: `${a} たす ${b} は いくつかな？`,
      show: { type: 'text', text: `${a} + ${b}` },
      ...numberChoices(rng, total, 4, level >= 5 ? shuffle(rng, [total - 10, total + 10]) : []),
      hint: total <= 18 ? 'まるを かぞえて みよう' : '10の まとまりと ばらばらに わけて みよう',
      hintShow: total <= 18 ? { type: 'groups', op: '+', groups: [{ emoji: '🔴', n: a }, { emoji: '🔵', n: b }] } : null,
      done: `${a} + ${b} = ${total}`,
    };
  }

  function sub(rng, level) {
    // たし算の組から作るので、答えが 0 より小さくなることはない
    const [x, y] = addPair(rng, level);
    const a = x + y;
    const b = level === 5 ? y : pick(rng, [x, y]);
    const left = a - b;
    return {
      kind: 'sub', key: `sub:${a}-${b}`, text: 'こたえは いくつ？', say: `${a} ひく ${b} は いくつかな？`,
      show: { type: 'text', text: `${a} − ${b}` },
      ...numberChoices(rng, left, 4, level >= 5 ? shuffle(rng, [left - 10, left + 10]) : []),
      hint: a <= 18 ? 'うすく なって いない まるを かぞえよう' : '10の まとまりと ばらばらに わけて みよう',
      hintShow: a <= 18 ? { type: 'groups', op: '', groups: [{ emoji: '🔴', n: a, eaten: b }] } : null,
      done: `${a} − ${b} = ${left}`,
    };
  }

  function makeTen(rng) {
    const n = int(rng, 1, 9);
    return {
      kind: 'makeTen', key: `ten:${n}`, text: `${n}に あと いくつで 10に なる？`, say: `${n}に あと いくつで 10に なるかな？`,
      show: { type: 'ten', n }, ...numberChoices(rng, 10 - n, 4),
      hint: 'あいて いる ばしょを かぞえよう', done: `${n} と ${10 - n} で 10`,
    };
  }

  function story(rng, level) {
    const [a, b] = addPair(rng, Math.min(level, 4));
    const emoji = pick(rng, FOODS);
    if (rng() < 0.5) {
      return {
        kind: 'story', key: `add:${a}+${b}`, text: `${emoji}が ${a}こ。${b}こ もらったよ。ぜんぶで いくつ？`,
        say: `${a}こ もって いるよ。 ${b}こ もらったよ。 ぜんぶで いくつかな？`,
        show: { type: 'emoji', emoji }, ...numberChoices(rng, a + b, 4),
        hint: 'ふえるから たしざんだよ', hintShow: { type: 'groups', op: '+', groups: [{ emoji, n: a }, { emoji, n: b }] },
        done: `${a} + ${b} = ${a + b}`,
      };
    }
    const all = a + b;
    return {
      kind: 'story', key: `sub:${all}-${b}`, text: `${emoji}が ${all}こ。${b}こ あげたよ。のこりは いくつ？`,
      say: `${all}こ もって いるよ。 ${b}こ あげたよ。 のこりは いくつかな？`,
      show: { type: 'emoji', emoji }, ...numberChoices(rng, a, 4),
      hint: 'へるから ひきざんだよ', hintShow: { type: 'groups', op: '', groups: [{ emoji, n: all, eaten: b }] },
      done: `${all} − ${b} = ${a}`,
    };
  }

  function sequence(rng, level) {
    const step = level <= 3 ? 1 : pick(rng, [2, 5, 10]);
    const start = step === 1 ? int(rng, 1, 15) : step * int(rng, 1, 5);
    const numbers = [0, 1, 2, 3].map((i) => start + step * i);
    const at = int(rng, 2, 3);
    const correct = numbers.at(at);
    return {
      kind: 'sequence', key: `seq:${start}:${step}`, text: '□に はいる かずは どれ？', say: '□に はいる かずは どれかな？'.replace('□', 'しかく'),
      show: { type: 'sequence', numbers: numbers.map((n, i) => (i === at ? null : n)) },
      ...numberChoices(rng, correct, 4),
      hint: step === 1 ? '1つずつ ふえて いるよ' : `${step}ずつ ふえて いるよ`, done: numbers.join('、'),
    };
  }

  function plates(rng, level) {
    const n = int(rng, 2, 5);
    const times = int(rng, 2, level <= 5 ? 4 : 9);
    const emoji = pick(rng, FOODS);
    const groups = Array.from({ length: times }, () => ({ emoji, n }));
    const total = n * times;
    const extra = shuffle(rng, [total - n, total + n]);
    if (level <= 5) {
      return {
        kind: 'plates', key: `times:${n}x${times}`, text: `${n}こずつ ${times}さら。ぜんぶで いくつ？`,
        say: `${n}こずつ ${times}さら あるよ。 ぜんぶで いくつかな？`,
        show: { type: 'groups', op: '', groups }, ...numberChoices(rng, total, 4, extra),
        hint: `${n}、${n * 2}… と ${n}ずつ かぞえよう`, done: `${n} × ${times} = ${total}`,
      };
    }
    return {
      kind: 'times', key: `times:${n}x${times}`, text: 'こたえは いくつ？', say: `${n} かける ${times} は いくつかな？`,
      show: { type: 'text', text: `${n} × ${times}` }, ...numberChoices(rng, total, 4, extra),
      hint: `${n}こずつ ${times}さら あるよ`, hintShow: { type: 'groups', op: '', groups }, done: `${n} × ${times} = ${total}`,
    };
  }

  // ---- とけい ----

  /** 時刻は 0〜719 分で表す（0 は 12じ） */
  const wrap = (minutes) => ((minutes % 720) + 720) % 720;
  const clockOf = (minutes) => ({ h: Math.floor(wrap(minutes) / 60) || 12, m: wrap(minutes) % 60 });
  function timeLabel(minutes) {
    const { h, m } = clockOf(minutes);
    if (m === 0) return `${h}じ`;
    if (m === 30) return `${h}じはん`;
    return `${h}じ ${m}${m % 10 === 0 ? 'ぷん' : 'ふん'}`;
  }

  function randomTime(rng, level) {
    const hour = int(rng, 0, 11) * 60;
    if (level <= 2) return hour;
    if (level === 3) return hour + (rng() < 0.75 ? 30 : 0);
    if (level === 4) return hour + pick(rng, [10, 15, 20, 30, 40, 45, 50]);
    return hour + int(rng, 1, 11) * 5;
  }

  function wrongTimes(rng, time, level) {
    const { h, m } = clockOf(time);
    if (level <= 2) return shuffle(rng, [1, 2, 3, 5, 6, 9, 10, 11]).map((d) => wrap(time + d * 60));
    // 長いはりと 短いはりを 読みちがえた時刻
    const swapped = wrap((Math.floor(m / 5) % 12) * 60 + (h % 12) * 5);
    const near = level === 3 ? [60, -60, 30, -30] : [60, -60, 5, -5, 10, -10];
    return [...shuffle(rng, [swapped, wrap(time + 60), wrap(time - 60)]), ...shuffle(rng, near).map((d) => wrap(time + d))];
  }

  const readHint = (m) => (m === 0 ? 'みじかい はりが さす かずを みてね'
    : 'みじかい はりは「なんじ」、ながい はりは「なんぷん」だよ');

  function clockRead(rng, level) {
    const time = randomTime(rng, level);
    const wrongs = wrongTimes(rng, time, level).filter((t) => t !== time);
    return {
      kind: 'clockRead', key: `clock:${time}`, text: 'なんじかな？', say: 'とけいを みてね。 なんじかな？',
      show: { type: 'clock', ...clockOf(time) },
      ...choices(rng, timeLabel(time), wrongs.map(timeLabel), level <= 1 ? 3 : 4),
      hint: readHint(time % 60), done: timeLabel(time),
    };
  }

  function clockPick(rng, level) {
    const time = randomTime(rng, level);
    const { options, answer } = choices(rng, time, wrongTimes(rng, time, level), level <= 1 ? 3 : 4);
    return {
      kind: 'clockPick', key: `clock:${time}`, text: `「${timeLabel(time)}」の とけいは どれ？`, say: `${timeLabel(time)} の とけいは どれかな？`,
      show: null, options: options.map(clockOf), answer, hint: readHint(time % 60), done: timeLabel(time),
    };
  }

  function clockLater(rng, level) {
    const time = randomTime(rng, level <= 5 ? 3 : 4);
    const plus = level <= 5 || rng() < 0.5 ? 60 : 30;
    const label = plus === 60 ? '1じかん' : '30ぷん';
    const target = wrap(time + plus);
    const wrongs = shuffle(rng, [time, wrap(time - plus), wrap(target + 60), wrap(target + 30)]);
    return {
      kind: 'clockLater', key: `later:${time}:${plus}`, text: `いまから ${label} あとは なんじ？`, say: `いまから ${label} あとは なんじかな？`,
      show: { type: 'clock', ...clockOf(time) }, ...choices(rng, timeLabel(target), wrongs.map(timeLabel), 4),
      hint: plus === 60 ? `いまは ${timeLabel(time)}。みじかい はりが 1つ すすむよ` : `いまは ${timeLabel(time)}。ながい はりが はんぶん まわるよ`,
      done: `${label} あとは ${timeLabel(target)}`,
    };
  }

  const MAKERS = new Map([
    ['kotoba', [
      [pictureWord, pictureWord, blank],
      [pictureWord, blank, blank, spell],
      [blank, spell, spell, kanaPair],
      [pictureWord, blank, spell, kanaPair, kanaPair],
      [spell, kanaPair, opposite, kanjiRead, kanjiRead],
      [spell, opposite, kanjiRead, kanjiPick, kanjiPick],
    ]],
    ['kazu', [
      [count, count, compare, addPicture, subPicture],
      [count, compare, addPicture, addPicture, subPicture],
      [add, sub, makeTen, story, sequence],
      [add, sub, story, sequence, compare],
      [add, sub, plates, plates, sequence],
      [add, sub, plates, plates, story],
    ]],
    ['tokei', [
      [clockRead],
      [clockRead, clockPick],
      [clockRead, clockPick],
      [clockRead, clockPick],
      [clockRead, clockPick, clockLater],
      [clockRead, clockPick, clockLater],
    ]],
  ]);

  function make(area, level, seed) {
    const rng = createRng(seed);
    return { area, ...pick(rng, MAKERS.get(area).at(level - 1))(rng, level) };
  }

  return { AREAS, MAX_LEVEL, make, createRng, shuffle, timeLabel };
})();

// CommonJS export for Jest
if (typeof module !== 'undefined' && module.exports) {
  module.exports = QuizQuestions;
}

// Browser global
if (typeof window !== 'undefined') {
  window.QuizQuestions = QuizQuestions;
}
