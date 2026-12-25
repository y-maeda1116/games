/**
 * おうちのひとページのまとめ方（DOM に依存しない）。記録は読むだけで、書きかえない。
 *
 * 得意・苦戦は、play-history.js に残った「1回でできたか」だけから出す。MIN 回に足りない分野は決めつけず、
 * 「まだ分からない」に入れる。ゲームに前からある記録（集めた数など）は、進みぐあいとしてだけ見せる。
 * 新しいゲームを足したら GAMES に、問題の分野を足したら SKILLS に入れる（入れ忘れると parents.test.js が落ちる）。
 */
const ParentReport = (() => {
  const isNode = typeof module !== 'undefined' && module.exports;
  const Questions = isNode ? require('../games/learning_quiz/questions.js') : window.QuizQuestions;
  const Quiz = isNode ? require('../games/learning_quiz/logic.js') : window.QuizLogic;
  const Measure = isNode ? require('../games/measure/logic.js') : window.MeasureLogic;
  const Shop = isNode ? require('../games/shop/logic.js') : window.ShopLogic;
  const Weather = isNode ? require('../games/weather/logic.js') : window.WeatherLogic;

  const MIN = 10; // これより少ない回数では決めつけない
  const GOOD = 0.8;
  const HARD = 0.5;
  const PLANS = 3; // 「次に一緒に遊ぶなら」に出す数

  const parse = (text) => { try { return JSON.parse(text); } catch { return null; } };
  const listOf = (value) => (Array.isArray(value) ? value : []);
  const countOf = (value) => (Number.isInteger(Number(value)) && Number(value) > 0 ? Number(value) : 0);
  const line = (count, text) => (count > 0 ? [text] : []);

  function quizProgress(read) {
    const { start, skills, played } = Quiz.restore(read('eggQuizSave'));
    if (!start) return [];
    const levels = [['ことば', skills.kotoba], ['かず', skills.kazu], ['とけい', skills.tokei]]
      .map(([name, { level }]) => `${name} ${level}`).join('・');
    return [`いまの難しさ（${Questions.MAX_LEVEL}段階）: ${levels}`, ...line(played.total, `たんけんした日 ${played.total}日`)];
  }
  function shopProgress(read) {
    const { level, sales } = Shop.restore(read('shopSave'));
    if (!level) return [];
    return [`いまの難しさ: ${level} / ${Shop.LEVELS.length}（${Shop.LEVELS.at(level - 1).note}）`, ...line(sales, `お客さん ${sales}人`)];
  }
  function weatherProgress(read) {
    const { level, trips, finds, diary } = Weather.restore(read('weatherSave'));
    const { name, note } = Weather.levelOf(level);
    const days = Object.keys(diary).length;
    return [
      ...(trips > 0 ? [`いまの難しさ: ${name}（${note}）`, `旅 ${trips}回、見つけたもの ${finds.length} / ${Weather.FINDS.length}`] : []),
      ...line(days, `外の天気を記録した日 ${days}日`),
    ];
  }
  function trainProgress(read) {
    const saved = parse(read('wordTrainSave'));
    const best = countOf(saved?.best);
    return line(best, `いちばん長い列車 ${best}両、出会ったことば ${listOf(saved?.found).length}`);
  }
  function mapProgress(read) {
    const found = new Set(listOf(parse(read('japanMapFound')))).size;
    return line(found, `はめた都道府県 ${found} / 47`);
  }
  function storyProgress(read) {
    const stories = listOf(parse(read('storySave'))?.stories).length;
    return line(stories, `作ったおはなし ${stories}`);
  }
  function animalProgress(read) {
    const saved = parse(read('animalExplorer'));
    const finds = listOf(saved?.finds).length;
    const known = listOf(saved?.known).flatMap((row) => listOf(listOf(row).at(1))).length;
    return line(finds, `見つけた生き物 ${finds}種類、わかったこと ${known}`);
  }
  function shapeProgress(read) {
    const done = new Set(listOf(parse(read('shapePuzzleCleared'))).map((id) => String(id).split(':').at(0))).size;
    return line(done, `できた絵 ${done}`);
  }
  function robotProgress(read) {
    const saved = parse(read('robotGame'));
    const done = Object.keys(saved?.cleared ?? {}).length + countOf(saved?.random);
    return line(done, `解いた面 ${done}`);
  }
  function measureProgress(read) {
    const { level, served, cards } = Measure.restore(read('measureSave'));
    if (!level) return [];
    return [`いまの難しさ: ${level} / ${Measure.LEVELS.length}（${Measure.LEVELS.at(level - 1).note}）`, ...line(served, `はかった回数 ${served}回、カード ${cards}枚`)];
  }
  const counter = (key, text) => (read) => line(countOf(read(key)), text(countOf(read(key))));

  // name は assets/lang/ja.json の題と同じ。learn は、そのゲームで触れられること
  const GAMES = [
    { id: 'learning_quiz', icon: '🥚', name: 'まいにち たまごクイズ', learn: 'ひらがな・漢字・計算・時計', progress: quizProgress },
    { id: 'shop', icon: '🏪', name: 'おみせやさん', learn: 'お金の数え方・おつり', progress: shopProgress },
    { id: 'weather', icon: '🌦️', name: 'おてんきしらべ', learn: '表やグラフの作り方と読み方', progress: weatherProgress },
    { id: 'word_train', icon: '🚂', name: 'ことばつなぎ', learn: 'しりとり・ことばの数', progress: trainProgress },
    { id: 'story', icon: '🎬', name: 'おはなしづくり', learn: '「が・を・に」の使い方', progress: storyProgress },
    { id: 'japan_map', icon: '🗾', name: 'にほんちずパズル', learn: '都道府県の形と場所', progress: mapProgress },
    { id: 'animal_explorer', icon: '🐾', name: 'いきもの たんけん', learn: '生き物のくらしや足あと', progress: animalProgress },
    { id: 'shape_puzzle', icon: '🔺', name: 'かたちパズル', learn: '形の組み合わせ', progress: shapeProgress },
    { id: 'measure', icon: '⚖️', name: 'はかりやさん', learn: '重さ・長さのくらべ方と目盛りの読み方', progress: measureProgress },
    { id: 'robot', icon: '🤖', name: 'めいれい ロボット', learn: '順番に考える力', progress: robotProgress },
    { id: 'puzzle', icon: '🧩', name: 'ジグソーパズル', learn: '形と絵を見くらべる力', progress: counter('puzzleCount', (n) => `完成 ${n}回`) },
    { id: 'spot_the_difference', icon: '🔍', name: 'まちがいさがし', learn: 'よく見る力', progress: counter('spotPictures', (n) => `できた絵 ${n}枚`) },
    { id: 'matching', icon: '🃏', name: 'えあわせ', learn: '覚える力', progress: () => [] },
    { id: 'othello', icon: '⚫', name: 'オセロ', learn: '先を考える力', progress: () => [] },
    { id: 'shogi', icon: '♟️', name: 'しょうぎ', learn: '先を考える力', progress: () => [] },
    { id: 'drawing', icon: '🎨', name: 'おえかき', learn: '自由に表す力', progress: () => [] },
    { id: 'dress_up', icon: '👗', name: 'きせかえ', learn: '文を読んで選ぶ力', progress: (read) => {
      const stars = countOf(parse(read('dressUpSave'))?.stars);
      return line(stars, `かなえたおねがい ${stars}`);
    } },
    { id: 'rhythm', icon: '🎵', name: 'リズムで えんそう', learn: 'リズムに合わせる力', progress: () => [] },
    { id: 'whack_a_mole', icon: '🔨', name: 'もぐらたたき', learn: 'すばやく反応する力', progress: () => [] },
    { id: 'hole', icon: '🕳️', name: 'もぐもぐホール', learn: 'ねらって動かす力', progress: counter('holeBest', (n) => `最高記録 ${n}`) },
    { id: 'snake', icon: '🐍', name: 'もぐもぐスネーク', learn: 'ねらって動かす力', progress: counter('snakeBest', (n) => `最高記録 ${n}`) },
  ];
  const gameOf = (id) => GAMES.find((game) => game.id === id);

  // ids は play-log.js の answer に渡す名前。にた問題は1つの分野にまとめる
  const SKILLS = [
    { name: 'ひらがな・カタカナ', game: 'learning_quiz', ids: ['quiz.pictureWord', 'quiz.blank', 'quiz.spell', 'quiz.kanaPair'], tip: '看板やお菓子の袋の文字を、一緒に声に出して読んでみてください。' },
    { name: '反対のことば', game: 'learning_quiz', ids: ['quiz.opposite'], tip: '「大きいの反対は？」と、移動中のクイズにするのもおすすめです。' },
    { name: '漢字', game: 'learning_quiz', ids: ['quiz.kanjiRead', 'quiz.kanjiPick'], tip: '「山」「川」など、外で見つけた漢字を読みあうと覚えやすくなります。' },
    { name: '数える・くらべる', game: 'learning_quiz', ids: ['quiz.count', 'quiz.compare', 'quiz.sequence', 'quiz.makeTen'], tip: 'おやつや階段を、一緒に声に出して数えてみてください。' },
    { name: 'たし算', game: 'learning_quiz', ids: ['quiz.addPicture', 'quiz.add'], tip: '指やおはじきを使って大丈夫です。絵のヒントも一緒に見てください。' },
    { name: 'ひき算', game: 'learning_quiz', ids: ['quiz.subPicture', 'quiz.sub'], tip: '「3個食べたら残りは？」と、おやつの時間にためせます。' },
    { name: '文章題', game: 'learning_quiz', ids: ['quiz.story'], tip: '問題を声に出して読み、「ふえる？ へる？」と聞いてあげてください。' },
    { name: 'かけ算のもと', game: 'learning_quiz', ids: ['quiz.plates', 'quiz.times'], tip: 'お皿に同じ数ずつ分けて、まとめて数えてみてください。' },
    { name: '時計', game: 'learning_quiz', ids: ['quiz.clockRead', 'quiz.clockPick', 'quiz.clockLater'], tip: '「長い針が6になったら出かけよう」と、毎日の中で針を見るのが近道です。' },
    { name: 'お金をちょうど払う', game: 'shop', ids: ['shop.exact'], tip: '買い物のとき、小銭を選ぶのを任せてみてください。' },
    { name: 'おつり', game: 'shop', ids: ['shop.change'], tip: '値段から出したお金まで、数を足していく考え方を一緒にためしてください。' },
    { name: 'グラフを作る', game: 'weather', ids: ['weather.record'], tip: 'おやつや車の色を数えて、数えたものに印をつけながら紙に○を並べてみてください。' },
    { name: 'グラフや表を読む', game: 'weather', ids: ['weather.pack', 'weather.most', 'weather.least'], tip: '「いちばん高いのはどれ？」「それはいくつ？」と、順番に聞いてあげてください。' },
    { name: 'グラフや表で、違いや合計を求める', game: 'weather', ids: ['weather.diff', 'weather.less', 'weather.sum'], tip: '2つを横に並べ、はみ出した所だけを指で数えると、違いが分かりやすくなります。' },
    { name: 'しりとり', game: 'word_train', ids: ['train.link'], tip: 'ことばの最後の文字を、ゆっくり言ってあげると見つけやすくなります。' },
    { name: '文づくり（が・を・に）', game: 'story', ids: ['story.match'], tip: '絵を見ながら「だれが、なにをしている？」と聞いてあげてください。' },
    { name: '都道府県', game: 'japan_map', ids: ['map.famous', 'map.place'], tip: '天気予報の地図で、住んでいる所や行った所を探してみてください。' },
    { name: '重さをくらべる', game: 'measure', ids: ['measure.compare'], tip: '2つの物を両手に持って「どっちが重い？」と聞いてみてください。大きくても軽い物があると盛り上がります。' },
    { name: 'いくつ分で考える', game: 'measure', ids: ['measure.count', 'measure.weights'], tip: '「この机は鉛筆何本分？」のように、身近な物を並べて数えてみてください。' },
    { name: 'ものさし（長さ）', game: 'measure', ids: ['measure.ruler'], tip: '定規の0を物の端に合わせるところから、一緒にやってみてください。' },
    { name: 'はかりの目盛り（重さ）', game: 'measure', ids: ['measure.dial', 'measure.pour'], tip: '料理のとき、はかりの目盛りを読む係を任せてみてください。1目盛りがいくつかを先に確かめるのがこつです。' },
  ];

  /** 分野ごとの、できぐあい。いくつかの問題をまとめた分野では、それぞれの最近の分を合わせる */
  function skillsOf(history) {
    const rows = SKILLS.map((skill) => {
      const answers = skill.ids.map((id) => history.skills.get(id) ?? '').join('');
      const right = answers.replaceAll('0', '').length;
      return { ...skill, total: answers.length, right, rate: answers.length ? right / answers.length : 0 };
    });
    const enough = rows.filter((row) => row.total >= MIN);
    return {
      good: enough.filter((row) => row.rate >= GOOD).sort((a, b) => b.rate - a.rate),
      steady: enough.filter((row) => row.rate < GOOD && row.rate > HARD).sort((a, b) => b.rate - a.rate),
      hard: enough.filter((row) => row.rate <= HARD).sort((a, b) => a.rate - b.rate),
      few: rows.filter((row) => row.total > 0 && row.total < MIN),
    };
  }

  /** きょうまでの7日。since より前の日は、遊ばなかったのではなく記録がないので null */
  function weekOf(history, today) {
    return Array.from({ length: 7 }, (_, i) => {
      const date = new Date(Date.parse(`${today}T00:00:00Z`) - (6 - i) * 86400000);
      const day = date.toISOString().slice(0, 10);
      const known = history.since !== null && day >= history.since;
      const seconds = [...(history.days.get(day)?.values() ?? [])].reduce((a, b) => a + b, 0);
      return { day, label: '日月火水木金土'.charAt(date.getUTCDay()), seconds: known ? seconds : null };
    });
  }

  /** 遊んだゲームを、長く遊んだ順に。時間の記録がなくても、スタンプや進みぐあいがあれば出す */
  function gamesOf(history, read) {
    const stamps = listOf(parse(read('playedGames')));
    const rows = GAMES.map((game) => {
      const time = history.games.get(game.id);
      const progress = game.progress(read);
      return {
        ...game, progress, seconds: time?.seconds ?? 0, last: time?.last ?? null,
        played: Boolean(time) || progress.length > 0 || stamps.includes(`games/${game.id}/`),
      };
    });
    return {
      played: rows.filter((row) => row.played).sort((a, b) => b.seconds - a.seconds),
      unplayed: rows.filter((row) => !row.played),
    };
  }

  /** たまごクイズで まちがえて、まだ できなおしていない問題。新しい順 */
  function reviewsOf(read) {
    const rows = Quiz.restore(read('eggQuizSave')).review.map(({ area, level, seed }) => Questions.make(area, level, seed));
    return [...new Map(rows.reverse().map(({ key, text, done }) => [key, { text, done }])).values()];
  }

  /** 次に一緒に遊ぶなら: 苦戦している分野、なければ まだ記録のないゲーム */
  function plansOf(skills, unplayed) {
    const hard = skills.hard.map((row) => ({ game: gameOf(row.game), title: row.name, text: row.tip }));
    const fresh = unplayed.map((game) => ({ game, title: 'まだ記録のないゲーム', text: `${game.learn}に触れられます。` }));
    return [...hard, ...fresh].slice(0, PLANS);
  }

  function minutes(seconds) {
    if (seconds > 0 && seconds < 60) return '1分未満';
    const total = Math.round(seconds / 60);
    return total < 60 ? `${total}分` : `${Math.floor(total / 60)}時間${total % 60 ? `${total % 60}分` : ''}`;
  }
  const dateText = (day) => day.split('-').slice(1).map(Number).join('/');

  return { GAMES, SKILLS, MIN, skillsOf, weekOf, gamesOf, reviewsOf, plansOf, minutes, dateText };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = ParentReport;
else window.ParentReport = ParentReport;
