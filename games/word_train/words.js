/**
 * ことばつなぎの ことばと絵（DOM に依存しない）。
 *
 * ことばを足すときの きまり:
 * - 絵を見た子が 別の名前で呼んでも、さいしょの文字が変わらないものだけにする
 *   （なす / なすび は よい。すし / おすし、くるま / じどうしゃ は だめ）
 * - 「ー」や 小さい「ゃゅょっ」で おわる ことば、2文字めが小さい ことばは 入れない
 *   （つぎの文字が、人によって ちがうため）
 * - まえにも あとにも つながらない ことばは 入れない（列車に のれず、ずかんが うまらない）
 */
const TrainWords = (() => {
  // 絵文字に ちょうどよい絵がない ことばは、自分で描く
  const svg = (body) => `<svg viewBox="0 0 64 64" aria-hidden="true">${body}</svg>`;
  const ART = {
    つみき: svg('<path d="M32 4 48 24H16z" fill="#ef5b5b"/><path d="M14 24h36v14H14z" fill="#ffc94d"/><path d="M6 38h20v22H6z" fill="#4fb06d"/><path d="M38 38h20v22H38z" fill="#4a90d9"/><path d="M26 38h12v22H26z" fill="#f3dfbd"/><path d="M26 60V50a6 6 0 0 1 12 0v10z" fill="#b98a55"/>'),
    だるま: svg('<path d="M32 4c16 0 26 13 26 30S48 60 32 60 6 51 6 34 16 4 32 4z" fill="#d93636"/><ellipse cx="32" cy="27" rx="19" ry="15" fill="#ffe9cf"/><path d="M16 20q7-7 13 0M35 20q6-7 13 0" fill="none" stroke="#2f2433" stroke-width="4" stroke-linecap="round"/><circle cx="24" cy="28" r="5" fill="#fff"/><circle cx="40" cy="28" r="5" fill="#fff"/><circle cx="24" cy="28" r="2.6" fill="#2f2433"/><circle cx="40" cy="28" r="2.6" fill="#2f2433"/><path d="M27 37q5 3 10 0" fill="none" stroke="#2f2433" stroke-width="2.5" stroke-linecap="round"/><path d="M32 45v12M22 47q-2 5 0 9M42 47q2 5 0 9" fill="none" stroke="#ffd45c" stroke-width="3.5" stroke-linecap="round"/>'),
    すべりだい: svg('<path d="M10 60V16M22 60V16M10 26h12M10 36h12M10 46h12" fill="none" stroke="#4a90d9" stroke-width="4" stroke-linecap="round"/><path d="M7 18h20c5 0 8 4 11 12l7 17c2 5 5 7 14 7v7c-13 0-18-4-21-11l-7-17c-2-5-3-7-6-7H7z" fill="#ef5b5b"/><path d="M9 18V7h14v11" fill="none" stroke="#ffc94d" stroke-width="4" stroke-linejoin="round"/>'),
    こま: svg('<path d="M29 4h6v16h-6z" fill="#b98a55"/><path d="M26 54h12l-6 8z" fill="#7b5a36"/><path d="M4 27h56L36 56h-8z" fill="#4a90d9"/><path d="M12 36h40l-8 10H20z" fill="#ffc94d"/><ellipse cx="32" cy="27" rx="28" ry="9" fill="#ef5b5b"/><ellipse cx="32" cy="27" rx="18" ry="5.5" fill="#fff"/><ellipse cx="32" cy="27" rx="9" ry="3" fill="#4fb06d"/>'),
    のこぎり: svg('<path d="M24 25 62 12v24l-3-3-2 5-4-3-2 5-4-3-2 5-4-3-2 5-4-3-2 5-4-3-5 3z" fill="#b9c4d0"/><path d="m24 25 38-13v5L24 31z" fill="#dfe6ee"/><path d="M27 22v24l-9 2c-1 6-5 9-10 9-5-1-7-6-5-11l7-17c2-5 5-6 9-6z" fill="#c98544"/><path d="M19 30v11h-8z" fill="#fff8e7"/>'),
    まど: svg('<path d="M8 6h48v50H8z" fill="#a8713c"/><path d="M13 11h38v40H13z" fill="#9fdcff"/><path d="M16 40q6-9 12 0 4-6 9 0z" fill="#fff" opacity=".9"/><circle cx="43" cy="20" r="5" fill="#ffd45c"/><path d="M30 11h4v40h-4zM13 29h38v4H13z" fill="#a8713c"/><path d="M4 55h56v6H4z" fill="#8a5a2d"/><path d="M13 11h12q0 14-12 20zM51 11H39q0 14 12 20z" fill="#ff9db5"/>'),
  };

  const PICTURES = `
    あり🐜 いか🦑 いす🪑 いちご🍓 いぬ🐶 いのしし🐗 いるか🐬 うさぎ🐰 うし🐮 うま🐴 えんぴつ✏️
    おに👹 おにぎり🍙 おばけ👻 かえる🐸 かぎ🔑 かさ☂️ かに🦀 かば🦛 かめ🐢 かめら📷 きつね🦊 きのこ🍄
    くじら🐳 くすり💊 くち👄 くつ👟 くつした🧦 くま🐻 くも☁️ くり🌰 こあら🐨 こうもり🦇 こおり🧊
    ごみばこ🗑️ ごりら🦍 さい🦏 さいころ🎲 さかな🐟 さくら🌸 さそり🦂 さめ🦈 さる🐵 しか🦌 しまうま🦓
    しんごう🚦 じしゃく🧲 すいか🍉 ぞう🐘 たこ🐙 たまご🥚 ちきゅう🌏 ちず🗺️ つぼ🏺 てぶくろ🧤
    てんとうむし🐞 とうもろこし🌽 とかげ🦎 とけい🕒 とまと🍅 とら🐯 なす🍆 にじ🌈 ねこ🐱 ねずみ🐭
    はな👃 ばす🚌 ばなな🍌 ばら🌹 ぱんだ🐼 ひこうき✈️ ひつじ🐑 ひまわり🌻
    ひよこ🐤 ぴあの🎹 ぴえろ🤡 ふくろう🦉 ふね🚢 ぶた🐷 ぶどう🍇 ほうき🧹 ほし⭐ ぼうし👒 ぽすと📮
    まいく🎤 みみ👂 むしめがね🔍 めがね👓 もも🍑 やま⛰️ ゆきだるま⛄ ゆびわ💍
    らくだ🐫 らじお📻 りす🐿️ りんご🍎 ろうそく🕯️ ろけっと🚀 ろぼっと🤖 わに🐊`;

  /** 「ん」で おわる ことば。むずかしいコースで、えらんでは いけない絵として出す */
  const END_PICTURES = 'おうかん👑 きりん🦒 ごはん🍚 しんかんせん🚄 にんじん🥕 めろん🍈 らいおん🦁 りぼん🎀';

  const parse = (text) => text.trim().split(/\s+/).map((entry) => {
    const [name] = entry.match(/^[ぁ-ん]+/);
    return { name, picture: entry.slice(name.length) };
  });

  const WORDS = [
    ...parse(PICTURES),
    ...Object.entries(ART).map(([name, picture]) => ({ name, picture })),
  ].sort((a, b) => a.name.localeCompare(b.name, 'ja'));
  const END_WORDS = parse(END_PICTURES);

  const byName = new Map([...WORDS, ...END_WORDS].map((w) => [w.name, w]));
  return { WORDS, END_WORDS, wordOf: (name) => byName.get(name) };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = TrainWords;
else window.TrainWords = TrainWords;
