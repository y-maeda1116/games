/**
 * おみせやさんの絵（SVG の文字列）。
 * お金は このゲームだけの かおつきコインで、ほんものの お金の図がらは つかわない。
 */
const ShopArt = (() => {
  const LINE = '#5b4636';
  const stroke = `stroke="${LINE}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;

  // 色だけでなく、大きさと ふちの形（edge は ギザギザの数）でも 見分けられるように
  const COINS = new Map([
    [1, { color: '#ffc2d9', size: 23, edge: 0 }], [5, { color: '#b5e59b', size: 24, edge: 5 }], [10, { color: '#ffb876', size: 26, edge: 0 }],
    [50, { color: '#8fd3f7', size: 26, edge: 8 }], [100, { color: '#c9b0fa', size: 28, edge: 0 }], [500, { color: '#ffd84d', size: 28, edge: 12 }],
  ]);

  function edgePath(size, count) {
    const points = Array.from({ length: 72 }, (_, i) => {
      const angle = (i * Math.PI) / 36;
      const r = size - 1.8 + 1.8 * Math.cos(count * angle);
      return `${(30 + r * Math.sin(angle)).toFixed(1)} ${(30 - r * Math.cos(angle)).toFixed(1)}`;
    });
    return `M${points.join(' L')}Z`;
  }

  const face = (x, y) => `<circle cx="${x - 7}" cy="${y}" r="2" fill="${LINE}"/><circle cx="${x + 7}" cy="${y}" r="2" fill="${LINE}"/><path d="M${x - 3.5} ${y + 2} q3.5 4 7 0" fill="none" stroke="${LINE}" stroke-width="2" stroke-linecap="round"/>`;

  function money(value) {
    if (value === 1000) {
      return `<svg viewBox="0 0 110 60" aria-hidden="true"><rect x="3" y="5" width="104" height="50" rx="9" fill="#a8e6cf" stroke="${LINE}" stroke-width="2.5"/>
        <rect x="9" y="11" width="92" height="38" rx="6" fill="none" stroke="white" stroke-width="2.5" stroke-dasharray="5 4"/>
        <text x="55" y="34" class="money-number" font-size="23">1000</text>${face(55, 40)}</svg>`;
    }
    const { color, size, edge } = COINS.get(value);
    const font = { 1: 27, 2: 25, 3: 20 }[String(value).length];
    return `<svg viewBox="0 0 60 60" aria-hidden="true"><path d="${edgePath(size, edge)}" fill="${color}" stroke="${LINE}" stroke-width="2.5" stroke-linejoin="round"/>
      <circle cx="30" cy="30" r="${size - 5.5}" fill="white" opacity=".5"/><text x="30" y="34" class="money-number" font-size="${font}">${value}</text>${face(30, 40.5)}</svg>`;
  }

  // ---- お店 ----

  /** しましまの 日よけ */
  function awning(x, y, width, color, height = 28) {
    const count = Math.round(width / 20);
    const w = width / count;
    return Array.from({ length: count }, (_, i) => {
      const left = x + i * w;
      return `<path d="M${left} ${y} h${w} v${height} a${w / 2} ${w / 2} 0 0 1 ${-w} 0Z" fill="${i % 2 ? '#ffffff' : color}" ${stroke}/>`;
    }).join('');
  }
  const goods = (x, y, colors) => colors.map((c, i) => `<circle cx="${x + i * 17}" cy="${y}" r="9" fill="${c}" ${stroke}/>`).join('');
  const windowBox = (x, y, w = 34, h = 32) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="#d7f3ff" ${stroke}/><path d="M${x + w / 2} ${y} v${h} M${x} ${y + h / 2} h${w}" ${stroke}/>`;
  const door = (x, y) => `<path d="M${x} ${y} v-46 q0 -8 8 -8 h26 q8 0 8 8 v46Z" fill="#b9845a" ${stroke}/><circle cx="${x + 33}" cy="${y - 24}" r="3" fill="#ffd84d"/>`;
  const sign = (y) => `<rect x="132" y="${y}" width="96" height="27" rx="9" fill="#fff8df" ${stroke}/><text x="180" y="${y + 19}" class="shop-sign">おみせ</text>`;
  const flag = (x, y, color) => `<path d="M${x} ${y} v-28" ${stroke}/><path d="M${x} ${y - 28} l22 8 l-22 8Z" fill="${color}" ${stroke}/>`;
  const wall = (x, y, w, h, color) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${color}" ${stroke}/>`;
  const floorWindows = (y, xs) => xs.map((x) => windowBox(x, y)).join('');
  const tower = (x, top, color) => `${wall(x, top, 44, 272 - top, '#fff3fa')}<path d="M${x - 6} ${top} L${x + 22} ${top - 50} L${x + 50} ${top}Z" fill="${color}" ${stroke}/>${windowBox(x + 11, top + 18, 22, 28)}${flag(x + 22, top - 48, '#ffd84d')}`;
  const groundFloor = (x, width, color) => `${door(159, 272)}${windowBox(x + 14, 228, 40, 30)}${windowBox(x + width - 54, 228, 40, 30)}${awning(x - 4, 184, width + 8, color)}`;

  const SHOPS = [
    () => `<path d="M112 272 V160 M248 272 V160" stroke="${LINE}" stroke-width="7" stroke-linecap="round"/>${goods(130, 214, ['#ff8a80', '#ffd84d', '#ffab5e', '#ff8a80', '#b5e59b', '#ffd84d', '#ffab5e'])}
      <rect x="104" y="222" width="152" height="50" rx="6" fill="#d9a673" ${stroke}/><path d="M104 246 h152" ${stroke}/>${awning(100, 146, 160, '#ff8a80')}${sign(118)}`,
    () => `${wall(110, 172, 140, 100, '#fff0c9')}<path d="M98 176 L180 112 L262 176Z" fill="#ff9d7a" ${stroke}/>${groundFloor(110, 140, '#7ccf8a')}${sign(143)}`,
    () => `${wall(82, 150, 196, 122, '#ffe3ea')}<path d="M70 152 L96 104 H264 L290 152Z" fill="#8f7be0" ${stroke}/>${groundFloor(82, 196, '#ff8fb8')}${sign(134)}`,
    () => `${wall(82, 96, 196, 176, '#dff3ff')}<path d="M70 98 L96 54 H264 L290 98Z" fill="#ff9d3d" ${stroke}/>${floorWindows(112, [98, 136, 190, 228])}${groundFloor(82, 196, '#5fb4ef')}${sign(150)}`,
    () => `${wall(70, 46, 220, 226, '#fff5d6')}${wall(62, 34, 236, 18, '#ff8a80')}${floorWindows(62, [88, 136, 190, 238])}${floorWindows(108, [88, 136, 190, 238])}${groundFloor(70, 220, '#ff8a80')}${sign(148)}${flag(90, 34, '#7ccf8a')}${flag(180, 34, '#ffd84d')}${flag(270, 34, '#5fb4ef')}`,
    () => `${wall(88, 76, 184, 196, '#ffe9f5')}<path d="M88 78 V58 h22 v12 h20 v-12 h22 v12 h20 v-12 h16 v12 h20 v-12 h22 v12 h20 v-12 h22 V78Z" fill="#ffc2dd" ${stroke}/>${floorWindows(94, [110, 163, 216])}${tower(52, 96, '#9d7be8')}${tower(264, 96, '#9d7be8')}${groundFloor(98, 164, '#c79bf2')}${sign(144)}${flag(180, 58, '#ff8fb8')}`,
  ];
  const shop = (stage) => `<svg viewBox="40 0 280 280" role="img" aria-label="おみせ">${SHOPS.at(stage - 1)()}</svg>`;

  // かざりの場所 [左から%, 上から%]。おみせに かさならないように、空と 手前に おく
  const SPOTS = new Map([
    ['🌷', [9, 84]], ['🎈', [10, 26]], ['🌳', [7, 58]], ['🪑', [30, 85]], ['⛲', [50, 88]], ['🌈', [18, 9]], ['🐕', [68, 85]], ['🚲', [88, 74]],
    ['🌻', [20, 94]], ['🎪', [93, 56]], ['⭐', [50, 6]], ['🐈', [40, 95]], ['🎠', [80, 94]], ['🍄', [8, 72]], ['🦋', [90, 40]], ['🚗', [62, 95]],
    ['⛄', [80, 84]], ['🎁', [19, 82]], ['🕊️', [68, 8]], ['🌵', [6, 95]], ['🎡', [7, 43]], ['🦆', [93, 86]], ['🚀', [88, 11]], ['🎵', [33, 13]],
  ]);

  return { money, shop, SPOTS };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = ShopArt;
else window.ShopArt = ShopArt;
