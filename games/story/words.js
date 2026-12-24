/**
 * おはなしづくりの ことば（DOM に依存しない）。ならび順は、カードが ふえていく順。
 * yomi は 声で読むための 漢字まじりの 書きかた（ひらがなだけだと「は」を「ハ」と 読むことがある）。画面には出さない。
 */
const StoryWords = (() => {
  // size: 絵の大きさ。アリは小さく、ゾウは大きい。top・mouth: 絵の 100 の うち、頭の てっぺんと 口の高さ
  const NOUNS = [
    { id: 'cat', name: 'ねこ', yomi: '猫', emoji: '🐱', size: 0.9, top: 78, mouth: 40 },
    { id: 'fish', name: 'さかな', yomi: '魚', emoji: '🐟', size: 0.8, top: 56, mouth: 23 },
    { id: 'elephant', name: 'ぞう', yomi: '象', emoji: '🐘', size: 1.12, top: 87, mouth: 27 },
    { id: 'apple', name: 'りんご', yomi: 'りんご', emoji: '🍎', size: 0.72, top: 74, mouth: 31 },
    { id: 'ant', name: 'あり', yomi: 'アリ', emoji: '🐜', size: 0.52, top: 88, mouth: 51 },
    { id: 'ghost', name: 'おばけ', yomi: 'おばけ', emoji: '👻', size: 0.9, top: 91, mouth: 43 },
    { id: 'dino', name: 'きょうりゅう', yomi: '恐竜', emoji: '🦖', size: 1.12, top: 89, mouth: 49 },
    { id: 'riceball', name: 'おにぎり', yomi: 'おにぎり', emoji: '🍙', size: 0.72, top: 82, mouth: 35 },
    { id: 'frog', name: 'かえる', yomi: 'カエル', emoji: '🐸', size: 0.75, top: 72, mouth: 38 },
    { id: 'car', name: 'くるま', yomi: '車', emoji: '🚗', size: 1, top: 64, mouth: 24 },
    { id: 'rabbit', name: 'うさぎ', yomi: 'うさぎ', emoji: '🐰', size: 0.88, top: 72, mouth: 35 },
    { id: 'cake', name: 'ケーキ', yomi: 'ケーキ', emoji: '🍰', size: 0.8, top: 74, mouth: 23 },
  ];

  /**
   * marks: する ひと（が・は）のほかに つかう 字と、その やくわり・こどもへの せつめい。
   * わざと「どちらでも 正しい」字（「に」と「へ」など）は 出さない。
   * looks: 絵が にていて まちがえやすい うごき。「おなじ えを つくろう」では いっしょに 出さない。
   */
  const VERBS = [
    {
      id: 'eat', name: 'たべる', yomi: '食べる', emoji: '😋', marks: [['を', 'object', 'たべられる ほう']], looks: [],
      line: (e) => `ぱくっ！ ${e.object}は ${e.agent}の おなかの なか！`,
    },
    {
      id: 'lift', name: 'もちあげる', yomi: '持ち上げる', emoji: '💪', marks: [['を', 'object', 'もちあげられる ほう']], looks: ['ride', 'throw'],
      line: (e) => `よいしょ！ ${e.agent}は ちからもち！`,
    },
    {
      id: 'ride', name: 'のる', yomi: '乗る', emoji: '🏇', marks: [['に', 'goal', 'のられる ほう']], looks: ['lift', 'throw'],
      line: (e) => `ぴょん！ ${e.goal}の うえは いい きもち！`,
    },
    {
      id: 'inflate', name: 'ふくらます', yomi: '膨らます', emoji: '🎈', marks: [['を', 'object', 'ふくらむ ほう']], looks: [],
      line: (e) => `ぷうーっ！ ${e.object}が ふうせんに なった！`,
    },
    {
      id: 'tickle', name: 'くすぐる', yomi: 'くすぐる', emoji: '🤣', marks: [['を', 'object', 'くすぐられる ほう']], looks: [],
      line: (e) => `こちょこちょ！ ${e.object}が わらいだした！`,
    },
    {
      id: 'become', name: 'へんしんする', yomi: '変身する', emoji: '✨', marks: [['に', 'goal', 'なりたい もの']], looks: [],
      line: (e) => `どろん！ ${e.agent}が ${e.goal}に なっちゃった！`,
    },
    {
      id: 'throw', name: 'なげる', yomi: '投げる', emoji: '🤾', marks: [['を', 'object', 'なげられる ほう']], looks: ['lift', 'ride'],
      line: (e) => `ぽーい！ ${e.object}は とおくへ とんでいった！`,
    },
    {
      id: 'give', name: 'あげる', yomi: 'あげる', emoji: '🎁', marks: [['に', 'goal', 'もらう ほう'], ['を', 'object', 'プレゼント']], looks: [],
      line: (e) => `はい、どうぞ！ ${e.goal}は ${e.object}を もらったよ！`,
    },
    {
      id: 'chase', name: 'おいかける', yomi: '追いかける', emoji: '💨', marks: [['を', 'object', 'にげる ほう']], looks: [],
      line: (e) => `まてまてー！ ${e.object}が にげていくよ！`,
    },
  ];

  const PLACES = [
    { id: 'field', name: 'はらっぱ', yomi: '原っぱ', emoji: '🌼' },
    { id: 'sea', name: 'うみ', yomi: '海', emoji: '🌊' },
    { id: 'space', name: 'うちゅう', yomi: '宇宙', emoji: '🚀' },
    { id: 'castle', name: 'おしろ', yomi: 'お城', emoji: '🏰' },
  ];

  const byId = new Map([...NOUNS, ...VERBS, ...PLACES].map((word) => [word.id, word]));
  return { NOUNS, VERBS, PLACES, wordOf: (id) => byId.get(id) };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = StoryWords;
else window.StoryWords = StoryWords;
