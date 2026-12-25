/** おてんきしらべの絵（SVG の文字列）: おてんきの しるしと、たびの けしき */
const WeatherArt = (() => {
  const LINE = '#5b4636';
  const stroke = `stroke="${LINE}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"`;
  const cloud = (fill, y = 0) => `<path d="M13 ${33 + y} a8 8 0 0 1 1 -16 a11 11 0 0 1 21 -2 a9 9 0 0 1 1 18 Z" fill="${fill}" ${stroke}/>`;
  const flake = (x, y) => `<path d="M${x - 3.5} ${y} h7 M${x - 2} ${y - 3} l4 6 M${x + 2} ${y - 3} l-4 6" stroke="#3aa5d1" stroke-width="2" stroke-linecap="round"/>`;

  // 色だけでなく 形でも 見分けられるように
  const ICONS = new Map([
    ['sun', `<path d="M24 3 V8 M24 40 V45 M3 24 H8 M40 24 H45 M9 9 L13 13 M35 35 L39 39 M39 9 L35 13 M13 35 L9 39" stroke="#f08a00" stroke-width="4" stroke-linecap="round"/><circle cx="24" cy="24" r="12" fill="#ffc933" ${stroke}/>`],
    ['cloud', cloud('#dfe5ee', 3)],
    ['rain', `${cloud('#b9cdf0', -5)}<path d="M15 34 l-2 6 M24 34 l-2 6 M33 34 l-2 6" stroke="#2f7de0" stroke-width="4" stroke-linecap="round"/>`],
    ['snow', `${cloud('#ffffff', -5)}${flake(14, 37)}${flake(24, 40)}${flake(34, 37)}`],
    ['wind', '<path d="M4 18 H29 a6 6 0 1 0 -6 -7 M4 27 H38 a6 6 0 1 1 -6 7 M8 36 H21 a4 4 0 1 1 -4 5" fill="none" stroke="#219a78" stroke-width="4" stroke-linecap="round"/>'],
  ]);
  const icon = (kind) => `<svg class="weather-icon" viewBox="0 0 48 48" aria-hidden="true">${ICONS.get(kind)}</svg>`;

  // ---- けしき（360×300） ----

  const SKIES = new Map([['sun', '#8fd6ff'], ['cloud', '#cfd9e4'], ['rain', '#9fb2cc'], ['snow', '#c9dcef'], ['wind', '#b3e6dc'], ['night', '#27306b']]);
  const tree = (x, y, size = 1) => `<g transform="translate(${x} ${y}) scale(${size})"><rect x="-6" y="-14" width="12" height="20" fill="#a8713e" ${stroke}/><path d="M0 -92 L26 -48 H14 L34 -10 H-34 L-14 -48 H-26 Z" fill="#4fae6a" ${stroke}/></g>`;
  const flower = (x, y, color) => `<path d="M${x} ${y} v16" stroke="#3f9b4f" stroke-width="3"/><circle cx="${x}" cy="${y}" r="7" fill="${color}" ${stroke}/><circle cx="${x}" cy="${y}" r="2.5" fill="#ffd84d"/>`;
  const house = (x, y, w, h, color) => `<rect x="${x}" y="${y - h}" width="${w}" height="${h}" fill="${color}" ${stroke}/>${Array.from({ length: Math.floor(h / 34) }, (_, i) => `<path d="M${x + 10} ${y - h + 12 + i * 32} h12 v14 h-12 Z M${x + w - 22} ${y - h + 12 + i * 32} h12 v14 h-12 Z" fill="#fff6cc" ${stroke}/>`).join('')}`;
  const GROUNDS = new Map([
    ['field', `<path d="M0 214 Q90 184 190 208 T360 200 V312 H0 Z" fill="#a9dc8f" ${stroke}/>${flower(34, 236, '#ff9ac6')}${flower(322, 232, '#ffffff')}${flower(290, 262, '#ff9ac6')}${flower(60, 272, '#ffffff')}`],
    ['sea', `<path d="M0 176 H360 V240 H0 Z" fill="#55b7e8"/><path d="M0 178 q15 -9 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0" fill="none" stroke="white" stroke-width="5"/><path d="M0 232 Q120 210 230 226 T360 220 V312 H0 Z" fill="#ffe3a3" ${stroke}/>`],
    ['forest', `${tree(40, 214, 1.2)}${tree(108, 206, 0.9)}${tree(262, 206, 0.95)}${tree(326, 216, 1.25)}<path d="M0 212 Q180 194 360 212 V312 H0 Z" fill="#8ccb77" ${stroke}/>`],
    ['mountain', `<path d="M-20 224 L84 78 L170 200 L250 104 L380 224 Z" fill="#9fb0d6" ${stroke}/><path d="M84 78 L56 118 L74 112 L86 126 L98 112 L112 118 Z M250 104 L226 132 L242 128 L254 140 L264 128 L280 132 Z" fill="white" ${stroke}/><path d="M0 218 Q100 194 200 214 T360 208 V312 H0 Z" fill="#f6fbff" ${stroke}/>`],
    ['town', `${house(8, 226, 60, 112, '#ffc2b3')}${house(74, 226, 54, 78, '#ffe08a')}${house(232, 226, 54, 92, '#b9d8ff')}${house(292, 226, 62, 126, '#cdeebd')}<path d="M0 224 H360 V312 H0 Z" fill="#c9c4d6" ${stroke}/><path d="M14 268 H346" stroke="white" stroke-width="6" stroke-dasharray="26 18"/>`],
    ['sky', `<path d="M226 206 V120 h16 v-16 h12 v16 h24 v-34 h14 v-14 h14 v14 h14 v34 h20 V206 Z" fill="#ffe3f3" ${stroke}/><path d="M272 88 L299 48 L326 88 Z" fill="#b28cf0" ${stroke}/><path d="M-10 300 V226 a30 30 0 0 1 52 -14 a38 38 0 0 1 70 0 a34 34 0 0 1 64 2 a38 38 0 0 1 70 -4 a34 34 0 0 1 62 2 a30 30 0 0 1 62 16 V312 Z" fill="white" ${stroke}/>`],
  ]);

  const many = (count, draw) => Array.from({ length: count }, (_, i) => draw((i * 67 + 13) % 360, (i * 41) % 190, i)).join('');
  const bigCloud = (x, y, size, fill) => `<g transform="translate(${x} ${y}) scale(${size})"><g class="drift">${cloud(fill).replace('stroke-width="2.5"', 'stroke-width="1.2"')}</g></g>`;
  const EFFECTS = new Map([
    ['sun', `<g transform="translate(208 10) scale(1.7)">${ICONS.get('sun')}</g>`],
    ['cloud', bigCloud(12, 4, 2.4, '#eef2f7') + bigCloud(132, -14, 2.2, '#dfe5ee') + bigCloud(238, 6, 2.5, '#eef2f7')],
    ['rain', `${bigCloud(12, -22, 2.5, '#8f9fb8')}${bigCloud(132, -30, 2.4, '#a9b7cc')}${bigCloud(236, -22, 2.6, '#8f9fb8')}<g class="fall fast">${many(34, (x, y) => `<path d="M${x} ${y + 40} l-5 16" stroke="#4a90e8" stroke-width="3.5" stroke-linecap="round"/>`)}</g>`],
    ['snow', `<g class="fall">${many(36, (x, y, i) => `<circle cx="${x}" cy="${y + 10}" r="${3 + (i % 3)}" fill="white" stroke="#9cc4dd"/>`)}</g>`],
    ['wind', `<g class="blow" fill="none" stroke="white" stroke-width="6" stroke-linecap="round"><path d="M20 50 H150 a18 18 0 1 0 -18 -20"/><path d="M120 96 H300 a18 18 0 1 1 -18 20"/><path d="M10 140 H110 a14 14 0 1 0 -14 -16"/></g>`],
    ['night', many(26, (x, y, i) => `<circle cx="${x}" cy="${y}" r="${1.5 + (i % 3)}" fill="#fff3b0"/>`)],
  ]);

  /** kind は おてんきの id か、はなびを あげる 'night' */
  const scene = (place, kind) => `<svg viewBox="0 0 360 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><rect x="-400" y="-400" width="1160" height="800" fill="${SKIES.get(kind)}"/>${EFFECTS.get(kind)}<g${kind === 'night' ? ' opacity=".55"' : ''}><rect x="-400" y="222" width="1160" height="200" fill="none"/>${GROUNDS.get(place)}</g></svg>`;

  return { icon, scene };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = WeatherArt;
else window.WeatherArt = WeatherArt;
