/**
 * 問題の答えが正しいことのテスト。
 *
 * questions.js の計算をなぞると、同じ間違いを見のがす。そこで、ここでは「子供が見るもの」
 * （問題の文と、画面に出る HTML）だけを読み、別のやり方で解く。
 *  - 計算: 数字を読んで1つずつ数える / 絵を数える
 *  - とけい: 描かれた針の角度から時刻を読む
 *  - ことば・漢字: このファイルに手で書いた、当てはまる答えの一覧と照らす
 * そのうえで、すべての選択肢を1つずつ調べ、正しいものがちょうど1つで、それが answer であることを確かめる。
 */
const Questions = require('../../../games/learning_quiz/questions');
const { showHtml, optionHtml } = require('../../../games/learning_quiz/friends');

const SEEDS = 1500;
const LEVELS = Array.from({ length: Questions.MAX_LEVEL }, (_, i) => i + 1);

// 絵を見て、子供が言ってもおかしくない名前を ぜんぶ書く（出題する名前だけでなく、別の呼び方も）
const NAMES = {
  '🐶': 'いぬ わんわん わんちゃん こいぬ', '🐱': 'ねこ にゃんこ こねこ', '🐻': 'くま こぐま', '🐄': 'うし', '🦀': 'かに', '🐜': 'あり むし',
  '🐙': 'たこ', '🐷': 'ぶた こぶた', '🐘': 'ぞう', '🐍': 'へび', '🐢': 'かめ', '🐵': 'さる おさる', '🐯': 'とら', '🐊': 'わに',
  '🐝': 'はち みつばち むし', '🍑': 'もも', '🌰': 'くり', '🍆': 'なす なすび', '🪑': 'いす', '🔑': 'かぎ', '☂️': 'かさ あめ',
  '👟': 'くつ', '📖': 'ほん えほん', '🌙': 'つき おつきさま みかづき よる', '⭐': 'ほし おほしさま', '🌈': 'にじ', '🚢': 'ふね',
  '🍎': 'りんご', '🍓': 'いちご', '🍊': 'みかん', '🍇': 'ぶどう', '🍉': 'すいか', '🥚': 'たまご', '🐰': 'うさぎ', '🦊': 'きつね',
  '🐸': 'かえる', '🐑': 'ひつじ', '🐭': 'ねずみ', '🐋': 'くじら さかな', '🚗': 'くるま じどうしゃ', '🎩': 'ぼうし', '👓': 'めがね',
  '✂️': 'はさみ', '🍄': 'きのこ', '🌸': 'さくら はな おはな', '🥕': 'にんじん', '🍙': 'おにぎり おむすび ごはん', '🌻': 'ひまわり はな おはな',
  '✏️': 'えんぴつ', '🧦': 'くつした', '🐔': 'にわとり とり',
  '🍌': 'バナナ', '🍋': 'レモン', '🍅': 'トマト', '🍈': 'メロン', '🍞': 'パン', '🍰': 'ケーキ ショートケーキ', '🧀': 'チーズ', '🍩': 'ドーナツ',
  '🚌': 'バス', '🚕': 'タクシー', '🚀': 'ロケット', '🎹': 'ピアノ キーボード', '🎸': 'ギター', '🤖': 'ロボット', '📷': 'カメラ', '📺': 'テレビ',
  '🐬': 'イルカ', '🦒': 'キリン', '🐼': 'パンダ', '🐨': 'コアラ', '🦍': 'ゴリラ', '🐧': 'ペンギン', '🦁': 'ライオン',
};

// 常用漢字表の音訓（送りがなを除いた形）。questions.js の読みの表とは別に書いたもの
const READINGS = {
  山: 'サン やま', 川: 'セン かわ', 木: 'ボク モク き こ', 火: 'カ ひ ほ', 水: 'スイ みず', 月: 'ゲツ ガツ つき', 日: 'ニチ ジツ ひ か',
  犬: 'ケン いぬ', 花: 'カ はな', 石: 'セキ シャク コク いし', 雨: 'ウ あめ あま', 空: 'クウ そら あ から', 車: 'シャ くるま', 虫: 'チュウ むし',
  貝: 'かい', 竹: 'チク たけ', 森: 'シン もり', 口: 'コウ ク くち', 目: 'モク ボク め ま', 耳: 'ジ みみ', 手: 'シュ て た', 足: 'ソク あし た',
  人: 'ジン ニン ひと', 糸: 'シ いと', 草: 'ソウ くさ', 右: 'ウ ユウ みぎ', 左: 'サ ひだり', 上: 'ジョウ ショウ うえ うわ かみ あ のぼ',
  下: 'カ ゲ した しも もと さ くだ お', 中: 'チュウ ジュウ なか', 音: 'オン イン おと ね', 青: 'セイ ショウ あお', 赤: 'セキ シャク あか',
  白: 'ハク ビャク しろ しら',
};

// そのことばの「はんたい」と言えるものを ぜんぶ
const OPPOSITES = {
  おおきい: 'ちいさい', ちいさい: 'おおきい', ながい: 'みじかい', みじかい: 'ながい', おもい: 'かるい', かるい: 'おもい',
  はやい: 'おそい', おそい: 'はやい', あかるい: 'くらい', くらい: 'あかるい', あたらしい: 'ふるい', ふるい: 'あたらしい',
  つよい: 'よわい', よわい: 'つよい', ひろい: 'せまい', せまい: 'ひろい', おおい: 'すくない', すくない: 'おおい',
  うえ: 'した', した: 'うえ', みぎ: 'ひだり', ひだり: 'みぎ', まえ: 'うしろ あと', うしろ: 'まえ', そと: 'なか うち', なか: 'そと',
  あさ: 'よる ゆうがた ばん', よる: 'あさ ひる',
};

// 五十音の読み（ひらがなとカタカナを、文字コードの計算を使わずに並べたもの）
const HIRA = 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわん';
const KATA = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン';

const lookup = (table, key) => {
  const value = Object.entries(table).find(([k]) => k === key)?.[1];
  if (value === undefined) throw new Error(`テストの表に「${key}」がありません`);
  return value.split(' ');
};
const hiraToKata = (c) => (HIRA.includes(c) ? KATA.charAt(HIRA.indexOf(c)) : c);

/** 画面に出る HTML を読む */
function screen(html) {
  const box = document.createElement('div');
  box.innerHTML = html;
  return box;
}
const text = (box, selector) => box.querySelector(selector)?.textContent;
const visibleItems = (box) => box.querySelectorAll('.item:not(.eaten)').length;

/** 針の角度から時刻を読む（0〜719分）。短い針と長い針が合わない時計なら例外にする */
const readClocks = new Map(); // 同じ時計は1度だけ調べる（絵が同じなら時刻も同じ）
function readClock(html) {
  if (!readClocks.has(html)) readClocks.set(html, measureClock(screen(html)));
  return readClocks.get(html);
}
function measureClock(box) {
  const angle = (selector) => Number(box.querySelector(selector).getAttribute('transform').match(/^rotate\(([\d.]+) 60 60\)$/)[1]);
  const hourHand = angle('.hand-hour');
  const minutes = hourHand * 2; // 短い針は 1分に 0.5度
  expect(Number.isInteger(minutes)).toBe(true);
  expect(minutes).toBeGreaterThanOrEqual(0);
  expect(minutes).toBeLessThan(720);
  expect(angle('.hand-minute')).toBe((minutes * 6) % 360);
  // 数字が正しい向きに並んでいる（12が上、3が右、6が下、9が左）
  const at = (n) => [...box.querySelectorAll('.clock-numbers text')].find((t) => t.textContent === String(n));
  expect([12, 3, 6, 9].map((n) => [Number(at(n).getAttribute('x')), Number(at(n).getAttribute('y'))]))
    .toEqual([[60, 20], [100, 60], [60, 100], [20, 60]]);
  return minutes;
}

/** 「3じ 10ぷん」「3じはん」を分にする。数字や ふん・ぷん の書き方がおかしければ例外にする */
function readLabel(label) {
  const [hour, rest] = label.split(/(?<=じ)/);
  const h = hour.match(/^(1[0-2]|[1-9])じ$/)[1];
  if (rest === undefined) return (Number(h) % 12) * 60;
  if (rest === 'はん') return (Number(h) % 12) * 60 + 30;
  const [, m, unit] = rest.match(/^ (\d\d?)([ふぷ])ん$/);
  expect(unit).toBe(m.endsWith('0') ? 'ぷ' : 'ふ');
  return (Number(h) % 12) * 60 + Number(m);
}

const range = (n) => Array.from({ length: n });
/** 記号どおりに、1つずつ数えて計算する */
function calculate(expression) {
  const [, a, op, b] = expression.match(/^(\d+) ([+−×]) (\d+)$/);
  const pile = [...range(Number(a))];
  if (op === '+') range(Number(b)).forEach(() => pile.push(0));
  if (op === '−') range(Number(b)).forEach(() => { expect(pile.length).toBeGreaterThan(0); pile.pop(); });
  if (op === '×') return range(Number(b)).flatMap(() => pile).length;
  return pile.length;
}

/** 選択肢が当てはまるかを、画面に見えるものだけから決める関数を返す */
function judge(question) {
  const box = question.kind.startsWith('clock') ? null : screen(showHtml(question.show));
  const numbers = (question.text.match(/\d+/g) || []).map(Number);
  const equals = (n) => (option) => /^\d+$/.test(option) && Number(option) === n;
  switch (question.kind) {
    case 'pictureWord': {
      const names = lookup(NAMES, text(box, '.show-emoji'));
      return (option) => names.includes(option);
    }
    case 'blank': {
      const names = lookup(NAMES, text(box, '.show-emoji'));
      const letters = [...box.querySelectorAll('.letter')];
      expect(letters.filter((l) => l.classList.contains('hole'))).toHaveLength(1);
      return (option) => names.includes(letters.map((l) => (l.classList.contains('hole') ? option : l.textContent)).join(''));
    }
    case 'kanaPair': {
      const from = text(box, '.show-text');
      const toKata = question.text.includes('カタカナ');
      expect((toKata ? HIRA : KATA).includes(from)).toBe(true);
      return (option) => (toKata ? hiraToKata(from) === option : hiraToKata(option) === from && HIRA.includes(option));
    }
    case 'kanjiRead': {
      const readings = lookup(READINGS, text(box, '.show-text')).map((r) => [...r].map((c) => kataToHira(c)).join(''));
      return (option) => readings.includes(option);
    }
    case 'kanjiPick': {
      const yomi = question.text.match(/^「(.+)」の かんじは どれ？$/)[1];
      return (option) => lookup(READINGS, option).map((r) => [...r].map((c) => kataToHira(c)).join('')).includes(yomi);
    }
    case 'opposite': {
      const answers = lookup(OPPOSITES, text(box, '.show-text'));
      return (option) => answers.includes(option);
    }
    case 'count': return equals(visibleItems(box));
    case 'addPicture': {
      // 式と絵の両方から数えて、合っていることも見る
      expect(visibleItems(box)).toBe(calculate(question.text.match(/^\d+ \+ \d+/)[0]));
      return equals(visibleItems(box));
    }
    case 'subPicture': {
      expect([box.querySelectorAll('.item').length, box.querySelectorAll('.eaten').length]).toEqual(numbers);
      return equals(visibleItems(box));
    }
    case 'add': case 'sub': case 'times': return equals(calculate(text(box, '.show-text')));
    case 'makeTen': {
      expect(box.querySelectorAll('.cell')).toHaveLength(10);
      expect(box.querySelectorAll('.cell.on')).toHaveLength(numbers[0]);
      return equals(box.querySelectorAll('.cell:not(.on)').length);
    }
    case 'story': {
      const [a, b] = numbers;
      expect(/もらったよ。ぜんぶで|あげたよ。のこりは/.test(question.text)).toBe(true);
      return equals(calculate(`${a} ${question.text.includes('もらった') ? '+' : '−'} ${b}`));
    }
    case 'plates': {
      const groups = [...box.querySelectorAll('.group')].map((g) => g.children.length);
      expect(groups).toEqual(range(numbers[1]).map(() => numbers[0]));
      return equals(visibleItems(box));
    }
    case 'sequence': {
      // どれを入れたら、となりどうしの差が ぜんぶ同じになるか
      const cells = [...box.querySelectorAll('.letter')];
      return (option) => {
        const filled = cells.map((c) => Number(c.classList.contains('hole') ? option : c.textContent));
        return new Set(filled.slice(1).map((n, i) => n - filled.at(i))).size === 1;
      };
    }
    case 'compare': {
      const all = question.options.map(Number);
      const big = question.text.includes('おおきい');
      expect(big).not.toBe(question.text.includes('ちいさい'));
      return (option) => all.every((n) => (big ? n <= Number(option) : n >= Number(option)));
    }
    case 'clockRead': {
      const time = readClock(showHtml(question.show));
      return (option) => readLabel(option) === time;
    }
    case 'clockPick': {
      const time = readLabel(question.text.match(/^「(.+)」の とけいは どれ？$/)[1]);
      return (option) => readClock(optionHtml(option)) === time;
    }
    case 'clockLater': {
      // 針を1分ずつ進める
      const plus = question.text.includes('1じかん') ? 60 : 30;
      expect(question.text).toMatch(plus === 60 ? /1じかん あと/ : /30ぷん あと/);
      const time = range(plus).reduce((t) => (t === 719 ? 0 : t + 1), readClock(showHtml(question.show)));
      return (option) => readLabel(option) === time;
    }
    default: throw new Error(`解き方のない問題: ${question.kind}`);
  }
}
const kataToHira = (c) => {
  const extra = { ガ: 'が', ギ: 'ぎ', グ: 'ぐ', ゲ: 'げ', ジ: 'じ', ビ: 'び', ボ: 'ぼ', ャ: 'ゃ', ュ: 'ゅ', ョ: 'ょ' };
  if (KATA.includes(c)) return HIRA.charAt(KATA.indexOf(c));
  return Object.entries(extra).find(([k]) => k === c)?.[1] ?? c;
};

const samples = Questions.AREAS.flatMap((area) => LEVELS.map((level) => [area, level]));
const questionsOf = (area, level) => range(SEEDS).map((_, seed) => Questions.make(area, level, seed * 7919 + level));

describe.each(samples)('%s レベル%i の問題', (area, level) => {
  const questions = questionsOf(area, level);

  test('別のやり方で解いても、正しい選択肢は ちょうど1つで、それが答えになっている', () => {
    for (const q of questions.filter((x) => x.options)) {
      const isRight = judge(q);
      const right = q.options.map((option, i) => (isRight(option) ? i : -1)).filter((i) => i >= 0);
      expect({ text: q.text, show: q.show, options: q.options, right }).toEqual({ text: q.text, show: q.show, options: q.options, right: [q.answer] });
    }
  });

  test('選択肢は 見た目が全部ちがい、数がそろっている', () => {
    for (const q of questions.filter((x) => x.options)) {
      expect(new Set(q.options.map(optionHtml)).size).toBe(q.options.length);
      expect(q.options).toHaveLength(level === 1 ? 3 : 4);
    }
  });

  test('ならべる問題は、絵の名前になり、タイルに必要な文字がある', () => {
    for (const q of questions.filter((x) => x.tiles)) {
      const names = lookup(NAMES, text(screen(showHtml(q.show)), '.show-emoji'));
      expect(names).toContain(q.word);
      const rest = [...q.tiles];
      for (const letter of q.word) {
        expect(rest).toContain(letter);
        rest.splice(rest.indexOf(letter), 1);
      }
      // 別の呼び方が 同じタイルで作れると、正しいのに 間違いにされてしまう
      const makeable = names.filter((name) => {
        const tiles = [...q.tiles];
        return [...name].every((c) => tiles.includes(c) && tiles.splice(tiles.indexOf(c), 1));
      });
      expect(makeable).toEqual([q.word]);
      // はじめから ならんでいない（「もも」だけは 並べようがない）
      if (q.word !== 'もも') expect(q.tiles.join('').startsWith(q.word)).toBe(false);
    }
  });

  test('正解を見せる文と 途中のヒントの絵も 正しい', () => {
    for (const q of questions) {
      if (q.kind === 'spell') expect(q.done.endsWith(q.word)).toBe(true);
      const sum = q.done.match(/^(.+ [+−×] .+) = (\d+)$/);
      if (sum) expect([calculate(sum[1]), q.options.at(q.answer)]).toEqual([Number(sum[2]), sum[2]]);
      if (q.hintShow) expect(String(visibleItems(screen(showHtml(q.hintShow))))).toBe(q.options.at(q.answer));
    }
  });

  test('ひらがなだけで読める（漢字は、漢字の問題の中だけ）', () => {
    const kanji = /\p{Script=Han}/u;
    for (const q of questions) {
      expect(q.text).not.toMatch(kanji);
      expect(q.hint).not.toMatch(kanji);
      if (!q.kind.startsWith('kanji')) expect(q.done + JSON.stringify(q.options || q.tiles)).not.toMatch(kanji);
    }
  });

  test('問題も選択肢も、答えの場所が かたよらない', () => {
    const answers = questions.filter((q) => q.options).map((q) => q.answer);
    for (const at of range(level === 1 ? 3 : 4).keys()) {
      expect(answers.filter((a) => a === at).length / answers.length).toBeGreaterThan(0.18);
    }
  });
});

test('同じ種からは、いつも同じ問題ができる（まちがえた問題を、もう一度出すため）', () => {
  for (const [area, level] of samples) {
    for (const seed of [0, 1, 2 ** 31 - 1]) expect(Questions.make(area, level, seed)).toEqual(Questions.make(area, level, seed));
  }
});

test('読み上げで 漢字やかずの答えを 言ってしまわない', () => {
  for (const [area, level] of samples) {
    for (const q of questionsOf(area, level).filter((x) => ['kanjiRead', 'pictureWord', 'clockRead'].includes(x.kind))) {
      expect(q.say).not.toContain(q.options.at(q.answer));
    }
  }
});

test('レベルが上がると、新しい形の問題が出る', () => {
  const kinds = (area, level) => new Set(questionsOf(area, level).map((q) => q.kind));
  expect(kinds('kotoba', 1)).toEqual(new Set(['pictureWord', 'blank']));
  expect(kinds('kotoba', 6)).toContain('kanjiPick');
  expect(kinds('kazu', 1)).not.toContain('add');
  expect(kinds('kazu', 6)).toContain('times');
  expect(kinds('tokei', 6)).toContain('clockLater');
});
