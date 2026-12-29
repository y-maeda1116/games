/**
 * きせかえの絵（SVG の文字列）。どの ともだちも 体の形が同じなので、どの服も ぴったり合う。
 * 体の目安（240×340）: 頭は (120,105) 半径62、体は y155〜275、足は y270〜322。
 */
const DressArt = (() => {
  const { pick } = typeof module !== 'undefined' && module.exports ? require('../../assets/js/dice') : window.Dice;
  const FRIENDS = [
    { id: 'kuma', name: 'くま', fur: '#c98d5a', inner: '#f3d3ae' },
    { id: 'usagi', name: 'うさぎ', fur: '#fbf3f0', inner: '#ffb9cc' },
    { id: 'neko', name: 'ねこ', fur: '#f6b86b', inner: '#ffe3c0' },
    { id: 'panda', name: 'パンダ', fur: '#ffffff', inner: '#ffffff', ear: '#3e3a45' },
    { id: 'inu', name: 'いぬ', fur: '#ecd3aa', inner: '#fff6e5', ear: '#9a6a44' },
    { id: 'kaeru', name: 'かえる', fur: '#8fd16f', inner: '#e4f7cf' },
  ];

  const LINE = '#5b4636';
  const stroke = `stroke="${LINE}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;

  const EARS = new Map([
    ['kuma', (f) => `<circle cx="72" cy="56" r="21" fill="${f.fur}" ${stroke}/><circle cx="168" cy="56" r="21" fill="${f.fur}" ${stroke}/>
      <circle cx="72" cy="56" r="10" fill="${f.inner}"/><circle cx="168" cy="56" r="10" fill="${f.inner}"/>`],
    ['usagi', (f) => `<ellipse cx="88" cy="36" rx="16" ry="36" fill="${f.fur}" ${stroke}/><ellipse cx="152" cy="36" rx="16" ry="36" fill="${f.fur}" ${stroke}/>
      <ellipse cx="88" cy="38" rx="7" ry="24" fill="${f.inner}"/><ellipse cx="152" cy="38" rx="7" ry="24" fill="${f.inner}"/>`],
    ['neko', (f) => `<path d="M62 80 L64 28 L106 52 Z M178 80 L176 28 L134 52 Z" fill="${f.fur}" ${stroke}/>
      <path d="M71 64 L72 43 L90 54 Z M169 64 L168 43 L150 54 Z" fill="${f.inner}"/>`],
    ['panda', (f) => `<circle cx="72" cy="56" r="21" fill="${f.ear}" ${stroke}/><circle cx="168" cy="56" r="21" fill="${f.ear}" ${stroke}/>`],
    ['inu', () => ''],
    ['kaeru', (f) => `<circle cx="88" cy="50" r="21" fill="${f.fur}" ${stroke}/><circle cx="152" cy="50" r="21" fill="${f.fur}" ${stroke}/>`],
  ]);

  const eyes = (y) => `<circle cx="96" cy="${y}" r="8" fill="#332b2b"/><circle cx="144" cy="${y}" r="8" fill="#332b2b"/>
    <circle cx="99" cy="${y - 3}" r="3" fill="white"/><circle cx="147" cy="${y - 3}" r="3" fill="white"/>`;
  const muzzle = (f) => `<ellipse cx="120" cy="128" rx="24" ry="17" fill="${f.inner}"/><ellipse cx="120" cy="120" rx="8" ry="6" fill="#5b3b32"/>
    <path d="M108 131 Q114 139 120 131 Q126 139 132 131" fill="none" ${stroke}/>`;
  const FACES = new Map([
    ['kuma', (f) => eyes(104) + muzzle(f)],
    ['usagi', (f) => eyes(104) + muzzle(f)],
    ['neko', (f) => `${eyes(104)}${muzzle(f)}<path d="M50 116 L74 120 M50 132 L74 129 M190 116 L166 120 M190 132 L166 129" ${stroke}/>`],
    ['panda', (f) => `<ellipse cx="94" cy="104" rx="17" ry="20" fill="${f.ear}" transform="rotate(20 94 104)"/><ellipse cx="146" cy="104" rx="17" ry="20" fill="${f.ear}" transform="rotate(-20 146 104)"/>
      <circle cx="96" cy="104" r="7" fill="white"/><circle cx="144" cy="104" r="7" fill="white"/><circle cx="97" cy="105" r="4.5" fill="#222"/><circle cx="143" cy="105" r="4.5" fill="#222"/>${muzzle(f)}`],
    ['inu', (f) => `<path d="M66 62 Q36 74 44 122 Q64 130 76 84 Z M174 62 Q204 74 196 122 Q176 130 164 84 Z" fill="${f.ear}" ${stroke}/>${eyes(104)}${muzzle(f)}`],
    ['kaeru', () => `<circle cx="88" cy="49" r="12" fill="white"/><circle cx="152" cy="49" r="12" fill="white"/><circle cx="89" cy="50" r="7" fill="#332b2b"/><circle cx="151" cy="50" r="7" fill="#332b2b"/>
      <circle cx="113" cy="102" r="2.5" fill="${LINE}"/><circle cx="127" cy="102" r="2.5" fill="${LINE}"/><path d="M84 118 Q120 146 156 118" fill="none" ${stroke}/>`],
  ]);

  const star = (x, y, r) => Array.from({ length: 10 }, (_, i) => {
    const size = i % 2 ? r * 0.45 : r;
    const angle = (Math.PI * i) / 5 - Math.PI / 2;
    return `${(x + size * Math.cos(angle)).toFixed(1)},${(y + size * Math.sin(angle)).toFixed(1)}`;
  }).join(' ');
  const flower = (x, y, r, c) => `${[0, 72, 144, 216, 288].map((a) => `<circle cx="${x}" cy="${y - r}" r="${r * 0.75}" fill="${c}" ${stroke} transform="rotate(${a} ${x} ${y})"/>`).join('')}<circle cx="${x}" cy="${y}" r="${r * 0.65}" fill="#ffd84d"/>`;
  const shirt = (c) => `<path d="M88 160 Q120 176 152 160 L182 178 L192 212 L166 218 L164 204 L166 252 Q120 264 74 252 L76 204 L74 218 L48 212 L58 178 Z" fill="${c}" ${stroke}/>`;

  // 絵は (色) => SVG。重ねる順は LAYERS
  const ITEMS = [
    { id: 'cap', slot: 'hat', name: 'キャップ', draw: (c) => `<path d="M66 72 Q68 22 120 22 Q172 22 174 72 Z" fill="${c}" ${stroke}/><path d="M112 62 Q170 54 204 76 Q170 86 112 74 Z" fill="${c}" ${stroke}/><circle cx="120" cy="22" r="6" fill="${c}" ${stroke}/>` },
    { id: 'ribbon', slot: 'hat', name: 'リボン', draw: (c) => `<path d="M120 46 L78 22 Q68 46 78 70 Z M120 46 L162 22 Q172 46 162 70 Z" fill="${c}" ${stroke}/><circle cx="120" cy="46" r="11" fill="${c}" ${stroke}/>` },
    { id: 'crown', slot: 'hat', name: 'かんむり', draw: (c) => `<path d="M76 66 L70 16 L98 38 L120 6 L142 38 L170 16 L164 66 Z" fill="${c}" ${stroke}/><circle cx="120" cy="50" r="6" fill="white" ${stroke}/><circle cx="94" cy="52" r="4" fill="white"/><circle cx="146" cy="52" r="4" fill="white"/>` },
    { id: 'party', slot: 'hat', name: 'とんがりぼうし', gift: true, draw: (c) => `<path d="M84 62 L120 -14 L156 62 Q120 74 84 62 Z" fill="${c}" ${stroke}/><circle cx="112" cy="42" r="6" fill="white"/><circle cx="130" cy="54" r="5" fill="white"/><circle cx="122" cy="20" r="4" fill="white"/><circle cx="120" cy="-12" r="9" fill="white" ${stroke}/>` },
    { id: 'knit', slot: 'hat', name: 'ニットぼう', gift: true, draw: (c) => `<path d="M66 66 Q66 10 120 10 Q174 10 174 66 Z" fill="${c}" ${stroke}/><rect x="58" y="56" width="124" height="22" rx="11" fill="white" ${stroke}/><circle cx="120" cy="6" r="14" fill="white" ${stroke}/>` },
    { id: 'flower', slot: 'hat', name: 'はなかざり', gift: true, draw: (c) => flower(82, 58, 11, c) + flower(120, 46, 11, c) + flower(158, 58, 11, c) },

    { id: 'glasses', slot: 'face', name: 'めがね', draw: (c) => `<g fill="rgba(255,255,255,.35)" stroke="${LINE}" stroke-width="9"><circle cx="94" cy="104" r="19"/><circle cx="146" cy="104" r="19"/><path d="M113 102 Q120 97 127 102"/></g><g fill="none" stroke="${c}" stroke-width="5"><circle cx="94" cy="104" r="19"/><circle cx="146" cy="104" r="19"/><path d="M113 102 Q120 97 127 102"/></g>` },
    { id: 'starglasses', slot: 'face', name: 'ほしの めがね', gift: true, draw: (c) => `<path d="M108 104 L132 104" ${stroke}/><polygon points="${star(92, 105, 27)}" fill="${c}" ${stroke}/><polygon points="${star(148, 105, 27)}" fill="${c}" ${stroke}/>` },
    { id: 'bowtie', slot: 'face', name: 'ちょうネクタイ', draw: (c) => `<path d="M120 170 L90 156 L90 186 Z M120 170 L150 156 L150 186 Z" fill="${c}" ${stroke}/><circle cx="120" cy="170" r="7" fill="${c}" ${stroke}/>` },

    { id: 'tshirt', slot: 'top', name: 'シャツ', draw: shirt },
    { id: 'stripe', slot: 'top', name: 'しましまシャツ', draw: (c) => `${shirt(c)}<path d="M76 196 Q120 206 164 196 M76 216 Q120 228 164 216 M75 236 Q120 248 165 236" fill="none" stroke="#5b4a8a" stroke-width="7"/>` },
    { id: 'dress', slot: 'top', name: 'ワンピース', draw: (c) => `<path d="M90 162 Q120 178 150 162 L172 178 L166 208 L194 288 Q120 308 46 288 L74 208 L68 178 Z" fill="${c}" ${stroke}/><path d="M74 210 Q120 222 166 210" fill="none" stroke="white" stroke-width="8"/><path d="M58 274 Q120 294 182 274" fill="none" stroke="white" stroke-width="4" stroke-dasharray="2 9" stroke-linecap="round"/>` },
    { id: 'heart', slot: 'top', name: 'ハートの シャツ', gift: true, draw: (c) => `${shirt(c)}<path d="M120 236 Q92 214 102 200 Q112 190 120 204 Q128 190 138 200 Q148 214 120 236 Z" fill="white" ${stroke}/>` },

    { id: 'pants', slot: 'bottom', name: 'ズボン', draw: (c) => `<path d="M74 236 Q120 250 166 236 L166 306 L126 306 L120 274 L114 306 L74 306 Z" fill="${c}" ${stroke}/>` },
    { id: 'skirt', slot: 'bottom', name: 'スカート', draw: (c) => `<path d="M76 236 Q120 250 164 236 L188 288 Q120 306 52 288 Z" fill="${c}" ${stroke}/><path d="M96 246 L84 292 M120 248 L120 298 M144 246 L156 292" ${stroke}/>` },

    { id: 'shoes', slot: 'shoes', name: 'くつ', draw: (c) => `<path d="M76 308 Q78 294 112 296 L112 326 L70 326 Q66 314 76 308 Z M164 308 Q162 294 128 296 L128 326 L170 326 Q174 314 164 308 Z" fill="${c}" ${stroke}/><path d="M70 322 H112 M128 322 H170" stroke="white" stroke-width="4"/>` },
    { id: 'boots', slot: 'shoes', name: 'ながぐつ', draw: (c) => `<path d="M80 280 H114 V326 H68 Q64 310 80 306 Z M160 280 H126 V326 H172 Q176 310 160 306 Z" fill="${c}" ${stroke}/><path d="M80 288 H114 M126 288 H160" stroke="white" stroke-width="4"/>` },

    { id: 'balloon', slot: 'hand', name: 'ふうせん', draw: (c) => `<path d="M196 208 Q206 160 208 118" fill="none" ${stroke}/><ellipse cx="208" cy="84" rx="26" ry="33" fill="${c}" ${stroke}/><path d="M194 72 Q198 60 206 58" fill="none" stroke="white" stroke-width="5" stroke-linecap="round"/>` },
    { id: 'wand', slot: 'hand', name: 'まほうの つえ', draw: (c) => `<path d="M192 222 L212 150" stroke="${LINE}" stroke-width="8" stroke-linecap="round"/><polygon points="${star(214, 136, 24)}" fill="${c}" ${stroke}/>` },
    { id: 'umbrella', slot: 'hand', name: 'かさ', gift: true, draw: (c) => `<path d="M198 78 L198 226 Q198 240 210 238" fill="none" stroke="${LINE}" stroke-width="6" stroke-linecap="round"/><path d="M160 122 Q164 72 198 70 Q232 72 236 122 Q224 112 211 122 Q198 112 185 122 Q172 112 160 122 Z" fill="${c}" ${stroke}/>` },
    { id: 'bouquet', slot: 'hand', name: 'はなたば', gift: true, draw: (c) => `<path d="M178 186 L214 186 L196 232 Z" fill="white" ${stroke}/>${flower(184, 176, 9, c)}${flower(208, 176, 9, c)}${flower(196, 158, 9, c)}` },

    { id: 'cape', slot: 'back', name: 'マント', draw: (c) => `<path d="M92 158 L148 158 L212 306 Q120 326 28 306 Z" fill="${c}" ${stroke}/>` },
    { id: 'wings', slot: 'back', name: 'はね', gift: true, draw: (c) => `<path d="M96 200 Q36 120 10 168 Q2 200 40 212 Q10 232 34 256 Q66 266 96 222 Z M144 200 Q204 120 230 168 Q238 200 200 212 Q230 232 206 256 Q174 266 144 222 Z" fill="${c}" ${stroke}/>` },
  ];

  // 色のことばは、そのまま もの の名前の前につけられる形
  const COLORS = [
    { id: 'red', word: 'あかい', code: '#f0525f' }, { id: 'orange', word: 'オレンジの', code: '#ff9d3d' },
    { id: 'yellow', word: 'きいろい', code: '#ffd93b' }, { id: 'green', word: 'みどりの', code: '#46b96a' },
    { id: 'blue', word: 'あおい', code: '#4a90e8' }, { id: 'purple', word: 'むらさきの', code: '#9d6be0' },
    { id: 'pink', word: 'ピンクの', code: '#ff9ac6' }, { id: 'white', word: 'しろい', code: '#fdfdfd' },
  ];

  // icon は えらぶタブの絵、view は 小さい絵で見せる範囲
  const SLOTS = [
    { id: 'hat', icon: '👒', name: 'あたま', view: '50 -26 160 120' },
    { id: 'face', icon: '👓', name: 'かお', view: '60 60 120 140' },
    { id: 'top', icon: '👕', name: 'ふく', view: '40 148 160 160' },
    { id: 'bottom', icon: '👖', name: 'ズボンと スカート', view: '46 212 148 110' },
    { id: 'shoes', icon: '👟', name: 'くつ', view: '60 264 120 74' },
    { id: 'hand', icon: '🎈', name: 'てに もつもの', view: '144 44 98 202' },
    { id: 'back', icon: '🦋', name: 'せなか', view: '0 130 240 200' },
  ];

  const itemOf = (id) => ITEMS.find((i) => i.id === id);
  const colorOf = (id) => COLORS.find((c) => c.id === id);
  const drawWorn = (worn) => (worn ? itemOf(worn.item).draw(colorOf(worn.color).code) : '');

  /** outfit は Map(slot → { item, color }) */
  function drawFriend(friendId, outfit) {
    const f = FRIENDS.find((x) => x.id === friendId);
    const layer = (slot) => drawWorn(outfit.get(slot));
    const limb = f.ear && f.id === 'panda' ? f.ear : f.fur;
    return `<svg viewBox="0 -30 240 366" role="img" aria-label="${f.name}">${layer('back')}
      <ellipse cx="96" cy="296" rx="19" ry="28" fill="${limb}" ${stroke}/><ellipse cx="144" cy="296" rx="19" ry="28" fill="${limb}" ${stroke}/>
      <path d="M80 176 Q44 190 42 222 Q50 238 64 226 Q72 210 86 206 Z M160 176 Q196 190 198 222 Q190 238 176 226 Q168 210 154 206 Z" fill="${limb}" ${stroke}/>
      <path d="M84 160 Q68 200 72 246 Q82 284 120 284 Q158 284 168 246 Q172 200 156 160 Z" fill="${f.fur}" ${stroke}/>
      <ellipse cx="120" cy="228" rx="28" ry="36" fill="${f.inner}"/>
      ${layer('shoes')}${layer('bottom')}${layer('top')}
      ${EARS.get(f.id)(f)}<ellipse cx="120" cy="105" rx="68" ry="61" fill="${f.fur}" ${stroke}/>
      <circle cx="74" cy="124" r="10" fill="#ff8fa3" opacity=".45"/><circle cx="166" cy="124" r="10" fill="#ff8fa3" opacity=".45"/>
      ${FACES.get(f.id)(f)}${layer('face')}${layer('hat')}${layer('hand')}</svg>`;
  }

  function drawItem(id, colorId) {
    const item = itemOf(id);
    const { view } = SLOTS.find((s) => s.id === item.slot);
    return `<svg viewBox="${view}" aria-hidden="true">${item.draw(colorOf(colorId).code)}</svg>`;
  }

  /** お店に来る おきゃくさんの服。上着は かならず着て、ほかは 着たり着なかったり */
  function randomOutfit() {
    const slots = [['top', 1], ['bottom', 0.5], ['hat', 0.6], ['face', 0.3]];
    return new Map(slots.filter(([, chance]) => Math.random() < chance).map(([slot]) => [slot, {
      item: pick(ITEMS.filter((i) => i.slot === slot)).id, color: pick(COLORS).id,
    }]));
  }

  return { FRIENDS, ITEMS, COLORS, SLOTS, itemOf, colorOf, drawFriend, drawItem, randomOutfit };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = DressArt;
else window.DressArt = DressArt;
