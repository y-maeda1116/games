/**
 * もぐらたたきの ルール（DOM に依存しない）。
 * あそびかたは3つ: ただ たたく / よばれた もじを さがす / けいさんの こたえを さがす。
 * ちがう もぐらを たたいても 点は へらない。
 */
const MoleLogic = (() => {
  const { pick } = typeof module !== 'undefined' && module.exports ? require('../../assets/js/dice') : window.Dice;
  const HOLES = 9;
  const SECONDS = 45;
  const HIRAGANA = 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふほまみむめもやゆよらりるれろわをん';
  const toKatakana = (c) => String.fromCharCode(c.charCodeAt(0) + 0x60);

  // up: 出ている秒数 / gap: 出てくる間かく / max: いちどに出る数
  const LEVELS = new Map([
    ['easy', { up: 2.8, gap: 0.9, max: 2 }],
    ['medium', { up: 2, gap: 0.65, max: 3 }],
    ['hard', { up: 1.4, gap: 0.45, max: 4 }],
  ]);
  const READ = 1.7; // 読んで考える あそびでは、出ている時間を のばす

  const int = (rng, min, max) => min + Math.floor(rng() * (max - min + 1));

  /** もんだいを1つ。{ text: 画面に出す もんだい, answer: 正しい ふだ } */
  function createQuestion(mode, level, rng) {
    if (mode === 'letters') {
      const letter = pick([...HIRAGANA], rng);
      // むずかしい では、ひらがなを見て カタカナを さがす
      return { text: `「${letter}」は どれ？`, answer: level === 'hard' ? toKatakana(letter) : letter };
    }
    if (level === 'hard' && rng() < 0.5) {
      const a = int(rng, 5, 15);
      const b = int(rng, 1, Math.min(9, a));
      return { text: `${a} − ${b} は？`, answer: String(a - b) };
    }
    const sum = int(rng, 2, { easy: 6, medium: 10, hard: 18 }[level]);
    const a = int(rng, Math.max(1, sum - 9), Math.min(9, sum - 1));
    return { text: `${a} ＋ ${sum - a} は？`, answer: String(sum) };
  }

  /** ちがう ふだ。いま出ている ふだとも かさならない */
  function createWrong(game, rng) {
    const shown = game.moles.filter(Boolean).map((m) => m.label);
    const { answer } = game.question;
    const near = [-3, -2, -1, 1, 2, 3].map((d) => Number(answer) + d).filter((n) => n >= 0).map(String);
    const all = [...HIRAGANA].map((c) => (game.level === 'hard' ? toKatakana(c) : c));
    return pick((game.mode === 'letters' ? all : near).filter((x) => x !== answer && !shown.includes(x)), rng);
  }

  function createGame(mode, level, rng = Math.random) {
    return {
      mode, level, rng, score: 0, rest: SECONDS, wait: 0.5, lastHole: -1,
      moles: Array(HOLES).fill(null),
      question: mode === 'moles' ? null : createQuestion(mode, level, rng),
    };
  }

  function spawn(game) {
    const { rng } = game;
    const settings = LEVELS.get(game.level);
    const empty = [...game.moles.keys()].filter((i) => !game.moles.at(i) && i !== game.lastHole);
    const hole = pick(empty, rng);
    let label = '';
    let gold = false;
    if (game.question) {
      const answerShown = game.moles.some((m) => m && m.label === game.question.answer);
      label = answerShown ? createWrong(game, rng) : game.question.answer;
      // 正解が いつも あとから出ると分かってしまうので、ときどき ちがう ふだを先に出す
      if (!answerShown && !game.moles.some(Boolean) && rng() < 0.4) label = createWrong(game, rng);
    } else {
      gold = rng() < 0.12;
    }
    const up = settings.up * (game.question ? READ : 1) * (gold ? 0.7 : 1);
    game.moles = game.moles.with(hole, { label, gold, rest: up });
    game.lastHole = hole;
  }

  /** 時間をすすめる */
  function advance(game, dt) {
    if (isOver(game)) return;
    const settings = LEVELS.get(game.level);
    game.rest = Math.max(0, game.rest - dt);
    game.moles = game.moles.map((m) => (m && m.rest > dt ? { ...m, rest: m.rest - dt } : null));
    game.wait -= dt;
    const max = settings.max + Number(Boolean(game.question));
    if (game.wait <= 0 && game.moles.filter(Boolean).length < max) {
      spawn(game);
      game.wait = settings.gap;
    }
  }

  /** あなを たたく。{ kind: 'hit' | 'other' | 'empty', points, label } */
  function whack(game, hole) {
    const mole = game.moles.at(hole);
    if (!mole || isOver(game)) return { kind: 'empty', points: 0, label: '' };
    if (game.question && mole.label !== game.question.answer) return { kind: 'other', points: 0, label: mole.label };
    const points = mole.gold ? 3 : 1;
    game.score += points;
    game.moles = game.moles.with(hole, null);
    if (game.question) {
      const before = game.question.text;
      while (game.question.text === before) game.question = createQuestion(game.mode, game.level, game.rng);
      game.wait = Math.min(game.wait, 0.25); // つぎの もんだいの ふだを すぐ出す
    }
    return { kind: 'hit', points, label: mole.label };
  }

  const isOver = (game) => game.rest <= 0;

  return { HOLES, SECONDS, LEVELS, createGame, advance, whack, isOver };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = MoleLogic;
else window.MoleLogic = MoleLogic;
