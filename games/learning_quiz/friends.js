/**
 * たまごから うまれる ともだち（すべてこのゲームのためのオリジナル）と、問題の絵。
 * どれも文字列（SVG・HTML）を返すだけで、DOM には依存しない。
 */
const QuizFriends = (() => {
  // [なまえ, 体の色, おなかの色, 体の形, 頭のかざり, もよう, しゃべること]
  const KINDS = [
    ['もこぽん', '#f9a8d4', '#fdf2f8', 'round', 'round', 'none', 'ぎゅって して！'],
    ['みみなが', '#c4b5fd', '#f5f3ff', 'tall', 'long', 'none', 'とおくの おとが きこえるよ'],
    ['つのころ', '#fdba74', '#fff7ed', 'wide', 'horn', 'spots', 'ころころ するの だいすき'],
    ['はっぱな', '#86efac', '#f0fdf4', 'round', 'leaf', 'none', 'おひさま きもちいいね'],
    ['ほしてん', '#93c5fd', '#eff6ff', 'round', 'star', 'star', 'ながれぼし みた こと ある？'],
    ['とげまろ', '#a3a3f5', '#eef2ff', 'wide', 'spike', 'none', 'とげは やわらかいよ'],
    ['しまぷく', '#fcd34d', '#fffbeb', 'wide', 'round', 'stripes', 'おなか いっぱい！'],
    ['みずぽよ', '#67e8f9', '#ecfeff', 'drop', 'none', 'spots', 'ぽよん ぽよん'],
    ['はねふわ', '#e9d5ff', '#ffffff', 'round', 'wing', 'heart', 'ちょっとだけ とべるよ'],
    ['まめちび', '#bef264', '#f7fee7', 'drop', 'leaf', 'spots', 'ちいさいけど つよいよ'],
    ['ゆきころ', '#dbeafe', '#ffffff', 'round', 'antenna', 'none', 'ゆきだるま つくろう'],
    ['ひだまる', '#fca5a5', '#fff1f2', 'round', 'flame', 'none', 'ぽかぽか あったかいよ'],
    ['つちぼこ', '#d6a77a', '#faf0e6', 'wide', 'spike', 'spots', 'つちを ほるのが とくい'],
    ['あめぽつ', '#7dd3fc', '#f0f9ff', 'drop', 'leaf', 'stripes', 'みずたまり だいすき！'],
    ['くもむく', '#e2e8f0', '#ffffff', 'wide', 'cloud', 'none', 'ふわふわ おひるね しよう'],
    ['きのぽこ', '#fecaca', '#fffaf5', 'tall', 'cap', 'none', 'もりで かくれんぼ しよう'],
    ['いわごろ', '#a8a29e', '#f5f5f4', 'wide', 'horn', 'stripes', 'どっしり！'],
    ['かぜぴゅ', '#99f6e4', '#f0fdfa', 'tall', 'wing', 'stripes', 'かけっこ しようよ！'],
    ['よるねむ', '#818cf8', '#e0e7ff', 'round', 'long', 'star', 'よるは ちゃんと ねようね'],
    ['にじころ', '#f0abfc', '#fdf4ff', 'round', 'antenna', 'stripes', 'きょうは なにいろの きぶん？'],
    ['なみざぶ', '#38bdf8', '#e0f2fe', 'wide', 'fin', 'none', 'ざぶーん！'],
    ['はなぷに', '#fbcfe8', '#fff1f2', 'round', 'flower', 'spots', 'おはなの においが するよ'],
    ['みつとろ', '#fbbf24', '#fef3c7', 'drop', 'antenna', 'stripes', 'あまい もの すき？'],
    ['ごろぴか', '#a78bfa', '#ede9fe', 'tall', 'bolt', 'none', 'へそを かくせー！'],
    ['つららん', '#a5f3fc', '#ffffff', 'tall', 'spike', 'star', 'ひんやり するよ'],
    ['おちばる', '#fb923c', '#ffedd5', 'round', 'leaf', 'stripes', 'かさかさ いい おと'],
    ['ぽかさん', '#fde047', '#fefce8', 'round', 'flame', 'heart', 'きみの えがおが すき！'],
    ['つきしろ', '#f1f5f9', '#ffffff', 'round', 'long', 'heart', 'おつきさまに いって みたいな'],
    ['ほらがい', '#fda4af', '#fff1f2', 'drop', 'fin', 'spots', 'うみの おと きいて みる？'],
    ['もりのぬ', '#4ade80', '#dcfce7', 'wide', 'flower', 'heart', 'もりを まもって いるよ'],
  ].map(([name, color, belly, shape, top, mark, talk]) => ({ name, color, belly, shape, top, mark, talk }));

  const LINE = '#4a3f55';
  const SHAPES = new Map([
    ['round', { rx: 37, ry: 35 }], ['tall', { rx: 31, ry: 41 }], ['wide', { rx: 45, ry: 31 }], ['drop', { rx: 36, ry: 34 }],
  ]);

  /** 同じ絵を左右にかく */
  const both = (svg) => `<g>${svg}</g><g transform="translate(120 0) scale(-1 1)">${svg}</g>`;

  function topSvg(kind, y) {
    const fill = `fill="${kind.color}" stroke="${LINE}" stroke-width="3" stroke-linejoin="round"`;
    const accent = (color) => `fill="${color}" stroke="${LINE}" stroke-width="3" stroke-linejoin="round"`;
    switch (kind.top) {
      case 'round': return both(`<circle cx="35" cy="${y + 8}" r="13" ${fill}/><circle cx="35" cy="${y + 8}" r="6" fill="${kind.belly}"/>`);
      case 'long': return both(`<ellipse cx="44" cy="${y - 8}" rx="9" ry="24" transform="rotate(-12 44 ${y})" ${fill}/><ellipse cx="44" cy="${y - 8}" rx="4" ry="15" transform="rotate(-12 44 ${y})" fill="${kind.belly}"/>`);
      case 'horn': return both(`<path d="M34 ${y + 14} Q22 ${y - 4} 32 ${y - 12} Q36 ${y + 2} 48 ${y + 6}Z" ${accent('#fff7d6')}/>`);
      case 'leaf': return `<path d="M60 ${y + 4} V${y - 10}" stroke="${LINE}" stroke-width="3"/><path d="M60 ${y - 9} Q42 ${y - 30} 34 ${y - 12} Q44 ${y - 2} 60 ${y - 9}Z" ${accent('#22c55e')}/><path d="M60 ${y - 9} Q78 ${y - 30} 86 ${y - 12} Q76 ${y - 2} 60 ${y - 9}Z" ${accent('#4ade80')}/>`;
      case 'star': return `<path d="M60 ${y - 24} l5 11 12 1 -9 8 3 12 -11 -6 -11 6 3 -12 -9 -8 12 -1Z" ${accent('#fde047')}/>`;
      case 'spike': return `<path d="M30 ${y + 16} L34 ${y - 4} L46 ${y + 4} L52 ${y - 14} L60 ${y} L68 ${y - 14} L74 ${y + 4} L86 ${y - 4} L90 ${y + 16}Z" ${accent('#e0e7ff')}/>`;
      case 'wing': return both(`<path d="M26 66 Q-2 46 6 66 Q0 74 10 78 Q12 88 28 82Z" ${accent('#ffffff')}/>`);
      case 'antenna': return both(`<path d="M50 ${y + 4} Q44 ${y - 10} 38 ${y - 14}" fill="none" stroke="${LINE}" stroke-width="3" stroke-linecap="round"/><circle cx="37" cy="${y - 16}" r="6" ${accent('#fda4af')}/>`);
      case 'flame': return `<path d="M42 ${y + 8} Q38 ${y - 12} 50 ${y - 8} Q56 ${y - 28} 64 ${y - 12} Q80 ${y - 16} 78 ${y + 8}Z" ${accent('#f97316')}/><path d="M52 ${y + 6} Q54 ${y - 8} 60 ${y - 8} Q68 ${y - 4} 68 ${y + 6}Z" fill="#fde047"/>`;
      case 'cloud': return `<g ${accent('#ffffff')}><circle cx="42" cy="${y + 2}" r="13"/><circle cx="78" cy="${y + 2}" r="13"/><circle cx="60" cy="${y - 5}" r="16"/></g>`;
      case 'cap': return `<path d="M20 ${y + 20} Q24 ${y - 20} 60 ${y - 20} Q96 ${y - 20} 100 ${y + 20} Q60 ${y + 8} 20 ${y + 20}Z" ${accent('#f472b6')}/><circle cx="46" cy="${y}" r="5" fill="#fff"/><circle cx="66" cy="${y - 9}" r="4" fill="#fff"/><circle cx="80" cy="${y + 4}" r="5" fill="#fff"/>`;
      case 'fin': return `<path d="M42 ${y + 8} Q52 ${y - 24} 82 ${y - 16} Q70 ${y - 6} 76 ${y + 8}Z" ${accent('#2563eb')}/>`;
      case 'flower': return `<g ${accent('#f9a8d4')}>${[0, 72, 144, 216, 288].map((a) => `<circle cx="60" cy="${y - 17}" r="7" transform="rotate(${a} 60 ${y - 8})"/>`).join('')}</g><circle cx="60" cy="${y - 8}" r="6" fill="#fde047"/>`;
      case 'bolt': return `<path d="M64 ${y - 26} L46 ${y - 6} L58 ${y - 6} L52 ${y + 12} L76 ${y - 12} L63 ${y - 12} L72 ${y - 26}Z" ${accent('#fde047')}/>`;
      default: return '';
    }
  }

  function markSvg(mark, cy) {
    const soft = 'fill="rgba(74, 63, 85, 0.18)"';
    switch (mark) {
      case 'spots': return `<g ${soft}><circle cx="36" cy="${cy + 14}" r="5"/><circle cx="85" cy="${cy + 12}" r="6"/><circle cx="80" cy="${cy - 18}" r="4"/></g>`;
      case 'stripes': return both(`<path d="M${24} ${cy - 2} l12 3 M${25} ${cy + 9} l12 1" stroke="rgba(74, 63, 85, 0.3)" stroke-width="5" stroke-linecap="round" fill="none"/>`);
      case 'star': return `<path d="M60 ${cy + 10} l3 6 7 1 -5 5 1 7 -6 -3 -6 3 1 -7 -5 -5 7 -1Z" fill="#fbbf24"/>`;
      case 'heart': return `<path d="M60 ${cy + 27} q-13 -9 -8 -15 q5 -4 8 2 q3 -6 8 -2 q5 6 -8 15Z" fill="#fb7185"/>`;
      default: return '';
    }
  }

  const SPARKLE = '<g fill="#facc15" stroke="#fff" stroke-width="1"><path d="M14 30 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3Z"/><path d="M104 22 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2Z"/><path d="M106 88 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2Z"/></g>';

  const kindOf = (id) => KINDS.at(id % KINDS.length);
  const isShiny = (id) => id >= KINDS.length;
  const nameOf = (id) => (isShiny(id) ? `きらきら ${kindOf(id).name}` : kindOf(id).name);

  /** stage は 1（あかちゃん）〜3（おとな）。大きくなると手が生え、おとなはスカーフをまく */
  function friendSvg(id, stage = 1) {
    const kind = kindOf(id);
    const { rx, ry } = SHAPES.get(kind.shape);
    const cy = 106 - ry;
    const top = cy - ry;
    const paint = `fill="${kind.color}" stroke="${LINE}" stroke-width="3"`;
    const body = kind.shape === 'drop'
      ? `<path d="M60 ${top - 10} Q${60 + rx * 1.35} ${cy - 2} ${60 + rx * 0.8} ${cy + ry * 0.7} Q60 ${cy + ry * 1.35} ${60 - rx * 0.8} ${cy + ry * 0.7} Q${60 - rx * 1.35} ${cy - 2} 60 ${top - 10}Z" ${paint} stroke-linejoin="round"/>`
      : `<ellipse cx="60" cy="${cy}" rx="${rx}" ry="${ry}" ${paint}/>`;
    const eye = stage === 1 ? 6.5 : 5.5;
    const face = both(`<circle cx="46" cy="${cy - 5}" r="${eye}" fill="${LINE}"/><circle cx="44" cy="${cy - 7.5}" r="2.2" fill="#fff"/><ellipse cx="36" cy="${cy + 5}" rx="5" ry="3.2" fill="#fb7185" opacity="0.55"/>`)
      + `<path d="M55 ${cy + 1} q5 6 10 0" fill="none" stroke="${LINE}" stroke-width="2.6" stroke-linecap="round"/>`;
    const arms = stage >= 2 ? both(`<ellipse cx="${62 - rx}" cy="${cy + 9}" rx="6" ry="10" transform="rotate(35 ${62 - rx} ${cy + 9})" ${paint}/>`) : '';
    const scarf = stage >= 3
      ? `<path d="M${60 - rx * 0.8} ${cy + 11} Q60 ${cy + 24} ${60 + rx * 0.8} ${cy + 11} l1 8 Q60 ${cy + 33} ${59 - rx * 0.8} ${cy + 19}Z M70 ${cy + 22} l10 12 -11 3 -5 -13Z" fill="#ef4444" stroke="${LINE}" stroke-width="2.5" stroke-linejoin="round"/>`
      : '';
    return `<svg viewBox="0 0 120 120" class="friend-svg" aria-hidden="true">`
      + both(`<ellipse cx="45" cy="107" rx="11" ry="7" ${paint}/>`)
      + (kind.top === 'long' || kind.top === 'round' || kind.top === 'wing' ? topSvg(kind, top) : '')
      + body + `<ellipse cx="60" cy="${cy + ry * 0.48}" rx="${rx * 0.58}" ry="${ry * 0.45}" fill="${kind.belly}"/>`
      + markSvg(kind.mark, cy) + face + arms + scarf
      + (kind.top === 'long' || kind.top === 'round' || kind.top === 'wing' ? '' : topSvg(kind, top + (kind.shape === 'drop' ? 0 : 2)))
      + (isShiny(id) ? SPARKLE : '') + '</svg>';
  }

  /** からの色が中の子のヒントになる。crack は 0〜2（ひびの大きさ） */
  function eggSvg(id, crack = 0) {
    const kind = kindOf(id);
    const cracks = ['', 'M42 56 l8 8 7 -9 8 9', 'M28 60 l12 -8 9 12 9 -12 9 12 10 -12 14 10 M58 52 l-4 -14 9 -8'];
    return `<svg viewBox="0 0 120 120" class="egg-svg" aria-hidden="true">`
      + `<path d="M60 12 C86 12 100 50 100 74 A40 36 0 0 1 20 74 C20 50 34 12 60 12Z" fill="${kind.belly}" stroke="${LINE}" stroke-width="3"/>`
      + `<g fill="${kind.color}"><circle cx="44" cy="42" r="9"/><circle cx="76" cy="50" r="7"/><circle cx="38" cy="78" r="8"/><circle cx="66" cy="84" r="11"/><circle cx="88" cy="78" r="6"/><circle cx="62" cy="26" r="5"/></g>`
      + `<path d="${cracks.at(crack)}" fill="none" stroke="${LINE}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>`
      + (isShiny(id) ? SPARKLE : '') + '</svg>';
  }

  // ---- 問題の絵 ----

  function clockSvg({ h, m }) {
    const numbers = Array.from({ length: 12 }, (_, i) => i + 1).map((n) => {
      const a = (n * Math.PI) / 6;
      return `<text x="${(60 + 40 * Math.sin(a)).toFixed(1)}" y="${(60 - 40 * Math.cos(a)).toFixed(1)}">${n}</text>`;
    }).join('');
    const ticks = Array.from({ length: 60 }, (_, i) => `<path d="M60 5 v${i % 5 === 0 ? 5 : 2.5}" transform="rotate(${i * 6} 60 60)"/>`).join('');
    return `<svg viewBox="0 0 120 120" class="clock-svg" role="img" aria-label="とけい">`
      + `<circle cx="60" cy="60" r="56" fill="#fff" stroke="#6b5b95" stroke-width="4"/><g stroke="#8b7fa8" stroke-width="1.4">${ticks}</g>`
      + `<g class="clock-numbers">${numbers}</g>`
      + `<path class="hand-minute" d="M60 60 V28" transform="rotate(${m * 6} 60 60)" stroke="#2563eb" stroke-width="3.6" stroke-linecap="round"/>`
      + `<path class="hand-hour" d="M60 60 V40" transform="rotate(${(h % 12) * 30 + m / 2} 60 60)" stroke="#dc2626" stroke-width="6" stroke-linecap="round"/>`
      + '<circle cx="60" cy="60" r="4" fill="#4a3f55"/></svg>';
  }

  function groupHtml({ emoji, n, eaten = 0 }) {
    const items = Array.from({ length: n }, (_, i) => `<span class="item${i >= n - eaten ? ' eaten' : ''}">${emoji}</span>`).join('');
    return `<span class="group">${items}</span>`;
  }

  /** 問題の show を HTML にする */
  function showHtml(show) {
    if (!show) return '';
    switch (show.type) {
      case 'emoji': return `<span class="show-emoji">${show.emoji}</span>`;
      case 'text': return `<span class="show-text">${show.text}</span>`;
      case 'blank': return `<span class="show-emoji small">${show.emoji}</span><span class="letters">${show.letters.map((c) => (c === null ? '<span class="letter hole" id="hole"></span>' : `<span class="letter">${c}</span>`)).join('')}</span>`;
      case 'sequence': return `<span class="letters">${show.numbers.map((n) => (n === null ? '<span class="letter hole" id="hole"></span>' : `<span class="letter">${n}</span>`)).join('')}</span>`;
      case 'groups': return `<span class="groups${show.groups.length > 2 ? ' many' : ''}">${show.groups.map(groupHtml).join(show.op ? `<span class="op">${show.op}</span>` : '')}</span>`;
      case 'ten': return `<span class="ten">${Array.from({ length: 10 }, (_, i) => `<span class="cell${i < show.n ? ' on' : ''}"></span>`).join('')}</span>`;
      case 'clock': return clockSvg(show);
      default: throw new Error(`unknown show: ${show.type}`);
    }
  }

  const optionHtml = (option) => (typeof option === 'string' ? option : clockSvg(option));

  return { KINDS, kindOf, isShiny, nameOf, friendSvg, eggSvg, clockSvg, showHtml, optionHtml };
})();

// CommonJS export for Jest
if (typeof module !== 'undefined' && module.exports) {
  module.exports = QuizFriends;
}

// Browser global
if (typeof window !== 'undefined') {
  window.QuizFriends = QuizFriends;
}
