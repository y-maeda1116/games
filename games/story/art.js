/**
 * おはなしづくりの絵（SVG の文字列）。
 * どの ことばも 足もとが (0, 0)、高さが だいたい 100。体と顔と手が べつなので、りんごでも くるまでも おなじように 動ける。
 */
const StoryArt = (() => {
  const isNode = typeof module !== 'undefined' && module.exports;
  const { wordOf } = isNode ? require('./words') : window.StoryWords;
  const LINE = '#4a3b52';
  const ink = `stroke="${LINE}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
  const oval = (x, y, rx, ry, fill) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${ink}/>`;
  const shape = (d, fill) => `<path d="${d}" fill="${fill}" ${ink}/>`;
  const line = (d, width = 3, color = LINE) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const feet = (color, gap = 16) => oval(-gap, -4, 11, 6, color) + oval(gap, -4, 11, 6, color);

  // eyes: 目の高さ、gap: 目の間、hand: 手の つけね、front: 顔の 上に かく もの
  const BODIES = new Map([
    ['cat', {
      color: '#ffbd6b', eyes: -54, gap: 14, hand: 33,
      draw: (c) => `${line('M30 -16 Q56 -14 48 -42', 9)}${line('M30 -16 Q56 -14 48 -42', 4, c)}${feet(c)}${shape('M-32 -58 L-32 -92 L-8 -76Z M32 -58 L32 -92 L8 -76Z', c)}${shape('M-35 -10 Q-46 -78 0 -79 Q46 -78 35 -10 Q0 2 -35 -10Z', c)}${line('M-6 -76 v9 M0 -77 v11 M6 -76 v9', 3, '#c9762b')}`,
      front: () => line('M-40 -46 h12 M-39 -36 l11 -3 M40 -46 h-12 M39 -36 l-11 -3', 2),
    }],
    ['fish', {
      color: '#62bdf2', x: 10, eyes: -36, gap: 11, hand: 22, handY: -14,
      draw: (c) => `${shape('M-24 -30 L-50 -52 Q-42 -30 -50 -8Z', c)}${shape('M-10 -50 Q4 -70 20 -52Z', '#ffd45c')}${oval(4, -30, 38, 26, c)}${line('M-16 -38 q6 8 0 16 M-24 -34 q4 5 0 10', 2.5, '#ffffff')}`,
    }],
    ['elephant', {
      color: '#a9b8dc', eyes: -62, gap: 15, hand: 34,
      draw: (c) => `${feet(c, 18)}${oval(-38, -60, 19, 24, c)}${oval(38, -60, 19, 24, c)}${oval(-38, -60, 9, 13, '#ffc9d9')}${oval(38, -60, 9, 13, '#ffc9d9')}${shape('M-34 -8 Q-44 -88 0 -88 Q44 -88 34 -8 Q0 2 -34 -8Z', c)}`,
      front: (c) => `${line('M0 -58 Q-1 -40 13 -40 Q24 -40 24 -50', 15)}${line('M0 -58 Q-1 -40 13 -40 Q24 -40 24 -50', 9.5, c)}`,
    }],
    ['apple', {
      color: '#ff6f68', eyes: -44, gap: 13, hand: 35,
      draw: (c) => `${feet(c, 14)}${line('M0 -72 Q0 -88 8 -92', 5, '#8a5a3a')}${shape('M4 -80 Q18 -98 32 -84 Q20 -70 4 -80Z', '#8edb5a')}${shape('M0 -70 Q-42 -86 -40 -40 Q-36 0 -12 -4 Q0 -7 12 -4 Q36 0 40 -40 Q42 -86 0 -70Z', c)}${line('M-28 -54 q2 -10 10 -11', 4, '#ffffff')}`,
    }],
    ['ant', {
      color: '#85719f', eyes: -64, gap: 13, hand: 13, handY: -26,
      draw: (c) => `${line('M-12 -20 L-30 -4 M12 -20 L30 -4 M-10 -12 L-20 0 M10 -12 L20 0', 4)}${line('M-12 -84 Q-16 -102 -28 -98 M12 -84 Q16 -102 28 -98', 3.5)}${oval(0, -18, 17, 16, c)}${oval(0, -62, 31, 27, c)}`,
    }],
    ['ghost', {
      color: '#ffffff', eyes: -58, gap: 13, hand: 34,
      draw: (c) => shape('M-36 -4 Q-44 -92 0 -92 Q44 -92 36 -4 L24 -13 L12 -3 L0 -13 L-12 -3 L-24 -13Z', c),
    }],
    ['dino', {
      color: '#5fcaa4', eyes: -64, gap: 14, hand: 33, handY: -34,
      draw: (c) => `${shape('M22 -34 Q48 -30 58 -6 Q36 -2 18 -6Z', c)}${shape('M-20 -80 L-24 -100 L-6 -89 L0 -106 L8 -89 L24 -100 L20 -80Z', '#ffd45c')}${feet(c, 18)}${shape('M-32 -10 Q-34 -34 -36 -58 Q-36 -90 0 -90 Q36 -90 36 -58 Q34 -34 32 -10 Q0 2 -32 -10Z', c)}${oval(0, -20, 19, 15, '#e9f9c9')}`,
    }],
    ['riceball', {
      color: '#ffffff', eyes: -48, gap: 12, hand: 35, handY: -26,
      draw: (c) => `${feet(c, 16)}${shape('M-12 -76 Q0 -88 12 -76 L42 -20 Q46 -4 30 -4 H-30 Q-46 -4 -42 -20Z', c)}${shape('M-17 -24 H17 V-4 H-17Z', '#3f4a45')}`,
    }],
    ['frog', {
      color: '#9adf62', eyes: -66, gap: 18, hand: 36, handY: -26,
      draw: (c) => `${oval(-24, -5, 16, 7, c)}${oval(24, -5, 16, 7, c)}${oval(-18, -66, 13, 13, c)}${oval(18, -66, 13, 13, c)}${shape('M-40 -30 Q-40 -62 0 -62 Q40 -62 40 -30 Q38 -4 0 -4 Q-38 -4 -40 -30Z', c)}${oval(0, -18, 20, 11, '#eefbd0')}`,
    }],
    ['car', {
      color: '#6b9bf7', x: 4, eyes: -46, gap: 11, hand: 46, handY: -22,
      draw: (c) => `${shape('M-50 -12 V-28 Q-50 -36 -40 -37 L-30 -37 L-22 -58 Q-20 -64 -12 -64 H18 Q25 -64 28 -58 L37 -37 Q50 -36 50 -26 V-12Z', c)}${shape('M-21 -39 L-14 -57 H20 L29 -39Z', '#e4f6ff')}<circle cx="45" cy="-26" r="4" fill="#ffe27a" ${ink}/>${oval(-27, -10, 11, 10, '#5b5368')}${oval(29, -10, 11, 10, '#5b5368')}<circle cx="-27" cy="-10" r="4" fill="white"/><circle cx="29" cy="-10" r="4" fill="white"/>`,
    }],
    ['rabbit', {
      color: '#ffd3e2', eyes: -48, gap: 13, hand: 31,
      draw: (c) => `${feet(c, 15)}${oval(-13, -84, 9, 22, c)}${oval(13, -84, 9, 22, c)}${oval(-13, -84, 3, 13, '#ff9dbd')}${oval(13, -84, 3, 13, '#ff9dbd')}${shape('M-31 -10 Q-42 -72 0 -72 Q42 -72 31 -10 Q0 2 -31 -10Z', c)}`,
    }],
    ['cake', {
      color: '#ffe9bd', eyes: -36, gap: 13, hand: 39, handY: -22,
      draw: (c) => `${feet(c, 18)}${shape('M-39 -48 H39 V-10 Q39 -4 32 -4 H-32 Q-39 -4 -39 -10Z', c)}${shape('M-41 -52 Q-41 -62 -30 -62 H30 Q41 -62 41 -52 Q41 -42 31 -45 Q22 -36 12 -45 Q0 -38 -11 -45 Q-22 -36 -31 -45 Q-41 -42 -41 -52Z', '#ffa9c6')}${shape('M-11 -66 Q-12 -80 0 -80 Q12 -80 11 -66 Q0 -54 -11 -66Z', '#ff5f6d')}`,
    }],
  ]);

  const eyeDots = (gap, y, r = 3.6) => `<circle cx="${-gap}" cy="${y}" r="${r}" fill="${LINE}"/><circle cx="${gap}" cy="${y}" r="${r}" fill="${LINE}"/><circle cx="${1 - gap}" cy="${y - 1.4}" r="1.2" fill="white"/><circle cx="${gap + 1}" cy="${y - 1.4}" r="1.2" fill="white"/>`;
  const arcEyes = (gap, y) => line(`M${-gap - 5} ${y + 2} q5 -7 10 0 M${gap - 5} ${y + 2} q5 -7 10 0`);
  const openMouth = (y, rx, ry) => `<ellipse cx="0" cy="${y}" rx="${rx}" ry="${ry}" fill="#a4304a" stroke="${LINE}" stroke-width="2.5"/><ellipse cx="0" cy="${y + ry * 0.5}" rx="${rx * 0.6}" ry="${ry * 0.38}" fill="#ff8d9c"/>`;
  const FACES = new Map([
    ['smile', (g, e, m) => eyeDots(g, e) + line(`M-6 ${m - 2} q6 7 12 0`)],
    ['happy', (g, e, m) => arcEyes(g, e) + openMouth(m, 8, 6)],
    ['laugh', (g, e, m) => arcEyes(g, e) + openMouth(m, 12, 9) + `<path d="M${-g - 9} ${e + 5} q-5 8 0 9 q5 -1 0 -9Z M${g + 9} ${e + 5} q-5 8 0 9 q5 -1 0 -9Z" fill="#7fd0ff"/>`],
    ['big', (g, e, m) => eyeDots(g, e - 3) + openMouth(m + 3, 21, 17)],
    ['wow', (g, e, m) => `<circle cx="${-g}" cy="${e}" r="6.5" fill="white" stroke="${LINE}" stroke-width="2"/><circle cx="${g}" cy="${e}" r="6.5" fill="white" stroke="${LINE}" stroke-width="2"/>${eyeDots(g, e, 2.6)}${openMouth(m, 5, 6)}`],
    ['strain', (g, e, m) => line(`M${-g - 5} ${e - 5} l9 5 l-9 5 M${g + 5} ${e - 5} l-9 5 l9 5`) + line(`M-8 ${m} q4 -5 8 0 q4 5 8 0`)],
    ['blow', (g, e, m) => arcEyes(g, e) + `<circle cx="${-g - 3}" cy="${m - 2}" r="7" fill="#ff9dae" opacity=".8"/><circle cx="${g + 3}" cy="${m - 2}" r="7" fill="#ff9dae" opacity=".8"/>` + openMouth(m, 4, 4)],
  ]);
  const ARMS = new Map([
    ['down', [10, 14]], ['front', [15, -4]], ['up', [6, -52]],
  ]);

  function armsOf({ hand, handY = -36 }, pose, color) {
    const [dx, dy] = ARMS.get(pose);
    return [-1, 1].map((side) => {
      const d = `M${side * (hand - 3)} ${handY} Q${side * (hand + dx + 4)} ${handY + dy / 2} ${side * (hand + dx)} ${handY + dy}`;
      return line(d, 10) + line(d, 5, color);
    }).join('');
  }

  const RIBBON = `${shape('M0 -10 L-17 -20 V0Z M0 -10 L17 -20 V0Z', '#ff5f8f')}${oval(0, -10, 5, 5, '#ff5f8f')}`;

  /** 1人ぶんの絵。color をわたすと 色だけ かわる（へんしんした ねこは、ねこの色の さかなに なる） */
  function noun(id, { face = 'smile', arms = 'down', color, ribbon = false } = {}) {
    const body = BODIES.get(id);
    const fill = color ? BODIES.get(color).color : body.color;
    const { x = 0, eyes, gap, front } = body;
    const mouth = -wordOf(id).mouth;
    const cheeks = `<ellipse cx="${-gap - 9}" cy="${mouth - 3}" rx="4.5" ry="3" fill="#ff9dae" opacity=".7"/><ellipse cx="${gap + 9}" cy="${mouth - 3}" rx="4.5" ry="3" fill="#ff9dae" opacity=".7"/>`;
    return `${armsOf(body, arms, fill)}${body.draw(fill)}<g transform="translate(${x} 0)">${cheeks}${FACES.get(face)(gap, eyes, mouth)}</g>${front ? front(fill) : ''}${ribbon ? RIBBON : ''}`;
  }
  const icon = (id) => `<svg viewBox="-56 -108 112 112" aria-hidden="true">${noun(id)}</svg>`;

  const starPath = (r) => `M${Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5;
    const d = i % 2 ? r * 0.48 : r;
    return `${(d * Math.sin(a)).toFixed(1)} ${(-d * Math.cos(a)).toFixed(1)}`;
  }).join(' L')}Z`;
  /** 小道具。まんなかが (0, 0) */
  const PROPS = new Map([
    ['belly', `<circle r="17" fill="#fff6dc" ${ink}/>`],
    ['star', shape(starPath(24), '#ffe066')],
    ['smoke', `<g fill="#f3ecff" ${ink}><circle cx="-28" cy="14" r="24"/><circle cx="28" cy="14" r="24"/><circle cx="-16" cy="-20" r="26"/><circle cx="20" cy="-18" r="26"/><circle r="33" stroke="none"/></g>`],
    ['feather', `${shape('M-22 0 Q-6 -14 24 -6 Q10 12 -22 0Z', '#ffe066')}${line('M-30 3 L12 -3', 2.5)}`],
    ['tube', `${line('M-50 0 H50', 11)}${line('M-50 0 H50', 6, '#ff9cc6')}`],
    ['heart', shape('M0 14 C-28 -6 -14 -24 0 -10 C14 -24 28 -6 0 14Z', '#ff7fa5')],
    ['dream', `<circle r="42" fill="white" ${ink} stroke-dasharray="7 6"/><circle cy="53" r="7" fill="white" ${ink}/><circle cy="68" r="4" fill="white" ${ink}/>`],
    ['sweat', '<path d="M0 -10 Q11 4 0 8 Q-11 4 0 -10Z" fill="#7fd0ff"/>'],
  ]);
  const word = (text) => `<text class="stage-word" text-anchor="middle">${text}</text>`;

  // ---- ばしょ（360 × 240。地面は y = 222 のあたり） ----
  const sky = (color, ground) => `<rect width="360" height="240" fill="${color}"/><path d="M0 196 Q90 186 180 196 T360 194 V240 H0Z" fill="${ground}"/>`;
  const flower = (x, y, color) => `<g transform="translate(${x} ${y})"><circle cx="-4" r="4" fill="${color}"/><circle cx="4" r="4" fill="${color}"/><circle cy="-4" r="4" fill="${color}"/><circle cy="4" r="4" fill="${color}"/><circle r="3" fill="#ffe066"/></g>`;
  const cloud = (x, y) => `<path d="M${x} ${y} q2 -16 18 -13 q10 -14 24 -2 q17 0 15 15Z" fill="white"/>`;
  const dot = (x, y, r, fill, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`;
  const PLACES = new Map([
    ['field', () => `${sky('#c9ecff', '#a9dc8f')}${cloud(30, 48)}${cloud(250, 36)}${dot(180, 34, 17, '#ffe27a')}<path d="M0 197 Q60 130 130 192Z M230 195 Q300 120 360 190Z" fill="#c4e8a8"/>${flower(24, 226, '#ff9cc6')}${flower(142, 216, '#ffffff')}${flower(222, 230, '#ff9cc6')}${flower(338, 214, '#ffffff')}`],
    ['sea', () => `${sky('#8fd8f5', '#ffe6a8')}<path d="M0 0 H360 V14 Q330 24 300 14 T240 14 T180 14 T120 14 T60 14 T0 14Z" fill="#d6f3ff"/>${line('M22 204 q-12 -18 0 -36 t0 -36 M338 204 q12 -20 0 -40 t0 -30', 8, '#5bbf8a')}${[[60, 70, 6], [68, 48, 4], [180, 60, 5], [296, 80, 7], [304, 54, 4]].map(([x, y, r]) => dot(x, y, r, 'none', 'stroke="white" stroke-width="2.5"')).join('')}${shape('M118 234 q9 -18 18 0Z', '#ffb3a7')}`],
    ['space', () => `${sky('#3f4384', '#d9d3e8')}${[[30, 40], [80, 90], [140, 30], [214, 62], [250, 24], [330, 100], [18, 130], [180, 110]].map(([x, y], i) => dot(x, y, i % 2 ? 2 : 3, '#fff3b0')).join('')}${dot(306, 48, 25, '#6cc3f3')}<path d="M288 40 q10 -14 22 -8 q4 12 -8 14 q-10 6 -14 -6Z M306 62 q8 -8 18 -4 q-4 10 -14 11Z" fill="#8edb7a"/>${oval(60, 226, 20, 5, '#c2bad6').replace(/stroke="[^"]*"/, '')}${oval(290, 218, 24, 5, '#c2bad6').replace(/stroke="[^"]*"/, '')}`],
    ['castle', () => `<rect width="360" height="240" fill="#ffe3ef"/><rect y="194" width="360" height="46" fill="#d8a7c7"/><path d="M120 194 H240 L280 240 H80Z" fill="#ff8a9b"/>${[60, 180, 300].map((x) => `<path d="M${x - 24} 130 V74 Q${x} 40 ${x + 24} 74 V130Z" fill="#bfe8ff" stroke="#e7a9c6" stroke-width="5"/><path d="M${x} 56 V130 M${x - 24} 96 H${x + 24}" stroke="#e7a9c6" stroke-width="4"/>`).join('')}${[120, 240].map((x) => `<rect x="${x - 9}" y="0" width="18" height="194" fill="#fff6fa" stroke="#e7a9c6" stroke-width="3"/>`).join('')}<path d="M0 0 H360 V12 Q330 32 300 12 T240 12 T180 12 T120 12 T60 12 T0 12Z" fill="#c9a2ec"/>`],
  ]);

  return { noun, icon, word, prop: (id) => PROPS.get(id), place: (id) => PLACES.get(id)() };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = StoryArt;
else window.StoryArt = StoryArt;
