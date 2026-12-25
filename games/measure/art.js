/**
 * はかりやさんの絵（SVG の文字列）。てんびん・ものさし・はかり・ながいもの・はこ。
 * 目もりと はりの 場所は、ここで決まる。tests/unit/measure が 絵のほうを読んで、こたえと合うことを確かめる。
 */
const MeasureArt = (() => {
  const LINE = '#5b4636';
  const stroke = `stroke="${LINE}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
  const emoji = (text, x, y, size) => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" class="emoji">${text}</text>`;

  // 色だけでなく、しるしの形でも 見分けられるように
  const BOX = new Map([
    ['red', ['#ff9c94', '●']], ['blue', ['#8fcaf7', '▲']], ['yellow', ['#ffe07a', '★']], ['green', ['#a5dd97', '■']],
  ]);

  /** ものを、下のまんなかが (x, y) に くるように かく */
  function thing(item, x, y, size) {
    const s = size * item.size;
    if (!item.box) return emoji(item.emoji, x, y - s * 0.1, s);
    const [color, mark] = BOX.get(item.box);
    return `<g transform="translate(${x} ${y}) scale(${s / 60})">
      <rect x="-27" y="-42" width="54" height="41" rx="5" fill="${color}" ${stroke}/><rect x="-31" y="-52" width="62" height="14" rx="5" fill="${color}" ${stroke}/>
      <path d="M0 -52 q-20 -17 -20 -3 q4 7 20 3 q20 -17 20 -3 q-4 7 -20 3" fill="#fff" ${stroke}/>
      <text y="-11" font-size="25" text-anchor="middle" fill="${LINE}">${mark}</text></g>`;
  }
  const icon = (item) => `<svg viewBox="0 0 80 72" aria-hidden="true">${thing({ ...item, size: 1 }, 40, 68, 60)}</svg>`;

  // ---- てんびん ----

  const BEAM = { x: 180, y: 58, arm: 108, rope: 118 };

  /** かたむきに合わせた さらの場所 */
  function panAt(side, angle) {
    const a = (angle * Math.PI) / 180;
    return { x: BEAM.x + side * BEAM.arm * Math.cos(a), y: BEAM.y + side * BEAM.arm * Math.sin(a) + BEAM.rope };
  }

  function pan(name, content) {
    return `<g data-pan="${name}"><path d="M0 ${-BEAM.rope} L-52 0 M0 ${-BEAM.rope} L52 0" fill="none" stroke="${LINE}" stroke-width="2"/>${content}
      <path d="M-60 0 H60 Q52 20 0 20 Q-52 20 -60 0Z" fill="#ffd66b" ${stroke}/></g>`;
  }
  function balance(left, right) {
    return `<svg viewBox="0 0 360 262" role="img" aria-label="てんびん">
      <path d="M172 58 h16 l4 176 h-24Z" fill="#c79a6b" ${stroke}/><rect x="118" y="232" width="124" height="20" rx="9" fill="#a8744a" ${stroke}/>
      ${pan('left', left)}${pan('right', right)}
      <g data-beam><rect x="66" y="51" width="228" height="14" rx="7" fill="#e0b07e" ${stroke}/><path d="M180 51 l-7 -26 h14Z" fill="#ff8f86" ${stroke}/></g>
      <circle cx="180" cy="58" r="9" fill="#fff8df" ${stroke}/></svg>`;
  }
  /** 絵をつくり直さずに、かたむきだけを かえる */
  function setTilt(svg, angle) {
    svg.querySelector('[data-beam]').setAttribute('transform', `rotate(${angle.toFixed(2)} ${BEAM.x} ${BEAM.y})`);
    [['left', -1], ['right', 1]].forEach(([name, side]) => {
      const { x, y } = panAt(side, angle);
      svg.querySelector(`[data-pan="${name}"]`).setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
    });
  }

  const block = (x, y, size, label) => `<g data-block><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${size / 7}" fill="#9ed8f5" ${stroke}/>${label ? `<text x="${x + size / 2}" y="${y + size * 0.74}" font-size="${size * 0.66}" class="number">${label}</text>` : ''}</g>`;
  /** さらに つむ つみき。4つずつ 上へ */
  const blockPile = (count, numbered) => Array.from({ length: count }, (_, i) => block(-50 + (i % 4) * 25, -25 - Math.floor(i / 4) * 25, 25, numbered ? i + 1 : '')).join('');

  const WEIGHT = new Map([[1, [17, '#ffc2d9']], [5, [21, '#b5e59b']], [10, [25, '#ffb876']], [50, [27, '#8fd3f7']], [100, [31, '#c9b0fa']]]);
  function weight(value, x = 0, y = 0) {
    const [w, color] = WEIGHT.get(value);
    const font = String(value).length === 3 ? 16 : 17;
    return `<g transform="translate(${x} ${y})"><rect x="-5" y="${-w - 12}" width="10" height="12" rx="4" fill="${color}" ${stroke}/>
      <rect x="${-w / 2 - 3}" y="${-w - 4}" width="${w + 6}" height="${w + 4}" rx="6" fill="${color}" ${stroke}/><text y="${-w / 2 + 4}" font-size="${font}" class="number">${value}</text></g>`;
  }
  const PAN_ROOM = 116;
  const weightIcon = (value) => `<svg viewBox="-30 -52 60 56" aria-hidden="true">${weight(value)}</svg>`;
  /** さらに ならべる おもり。大きい順に、さらの はばに 入るだけ ならべて、つぎは 上に つむ */
  function weightPile(values) {
    const widthOf = (v) => WEIGHT.get(v)[0] + 7;
    const rows = [];
    for (const item of values.map((v, i) => ({ v, i })).sort((a, b) => b.v - a.v)) {
      const row = rows.at(-1);
      if (row && row.width + widthOf(item.v) <= PAN_ROOM) {
        row.items.push(item);
        row.width += widthOf(item.v);
      } else {
        rows.push({ items: [item], width: widthOf(item.v), y: row ? row.y - WEIGHT.get(row.items[0].v)[0] - 14 : -1 });
      }
    }
    return rows.map(({ items, width, y }) => {
      let x = -width / 2;
      return items.map(({ v, i }) => {
        x += widthOf(v);
        return `<g data-weight="${i}" role="button" aria-label="${v}グラムの おもりを とる">${weight(v, x - widthOf(v) / 2, y)}</g>`;
      }).join('');
    }).join('');
  }

  // ---- ながさ ----

  /** はしから はしまで、ちょうど x から x+w に なる ながいもの。y は 下のはし、高さは 44 */
  function longThing(shape, x, y, w) {
    const top = y - 40;
    const mid = y - 20;
    const right = x + w;
    // ふちの線の太さが はみ出さないように、線は 内がわに かく
    const l = x + 1.5;
    const r = right - 1.5;
    const eye = (cx, cy) => `<circle cx="${cx}" cy="${cy}" r="3" fill="${LINE}"/>`;
    const waves = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('');
    let body;
    if (shape === 'pencil') {
      body = `<rect x="${l}" y="${top + 6}" width="16" height="28" rx="5" fill="#ff9db0" ${stroke}/><path d="M${l + 16} ${top + 6} H${r - 26} L${r} ${mid} L${r - 26} ${y - 6} H${l + 16}Z" fill="#ffd84d" ${stroke}/>
        <path d="M${r - 26} ${top + 6} L${r} ${mid} L${r - 26} ${y - 6}Z" fill="#f5d9b8" ${stroke}/><path d="M${r - 9} ${mid - 5} L${r} ${mid} L${r - 9} ${mid + 5}Z" fill="${LINE}"/>`;
    } else if (shape === 'snake') {
      body = `<path d="M${l} ${mid} Q${l + 14} ${top + 6} ${l + 30} ${top + 6} H${r - 16} a14 14 0 0 1 0 28 H${l + 30} Q${l + 14} ${y - 6} ${l} ${mid}Z" fill="#a5dd97" ${stroke}/>
        ${waves(Math.floor((w - 60) / 20), (i) => `<circle cx="${l + 34 + i * 20}" cy="${mid}" r="5" fill="#5fb36a"/>`)}${eye(r - 13, mid - 5)}<path d="M${r - 18} ${mid + 5} q6 4 11 0" fill="none" ${stroke}/>`;
    } else if (shape === 'train') {
      const windows = Math.max(1, Math.floor((w - 34) / 26));
      const gap = (w - 34) / windows;
      body = `<path d="M${l} ${top + 2} H${r - 22} Q${r} ${top + 4} ${r} ${mid + 4} V${y - 7} H${l}Z" fill="#8fd3f7" ${stroke}/>${waves(windows, (i) => `<rect x="${l + 6 + i * gap}" y="${top + 9}" width="${gap - 7}" height="12" rx="3" fill="#fff8df" ${stroke}/>`)}
        <path d="M${l + 2} ${mid + 6} H${r - 2}" stroke="#ff8f86" stroke-width="4"/><circle cx="${l + 14}" cy="${y - 6}" r="4.5" fill="${LINE}"/><circle cx="${r - 16}" cy="${y - 6}" r="4.5" fill="${LINE}"/>`;
    } else if (shape === 'carrot') {
      body = `<path d="M${l} ${mid} l18 -15 l-5 11 l8 4 l-8 4 l5 11Z" fill="#7cc46f" ${stroke}/><path d="M${l + 18} ${mid} Q${l + 18} ${top + 4} ${l + 34} ${top + 4} Q${r - 20} ${top + 8} ${r} ${mid} Q${r - 20} ${y - 8} ${l + 34} ${y - 4} Q${l + 18} ${y - 4} ${l + 18} ${mid}Z" fill="#ffa552" ${stroke}/>
        <path d="M${l + 36} ${mid - 6} h10 M${l + 44} ${mid + 6} h9" ${stroke}/>`;
    } else if (shape === 'caterpillar') {
      const count = Math.max(2, Math.round(w / 26));
      const step = (w - 31) / (count - 1);
      body = `${waves(count, (i) => `<circle cx="${l + 14 + i * step}" cy="${mid + (i % 2 ? 2 : -2)}" r="14" fill="${i === count - 1 ? '#ffe07a' : '#b9e08a'}" ${stroke}/>`)}${eye(r - 11, mid - 3)}<path d="M${r - 18} ${mid + 5} q5 4 9 0" fill="none" ${stroke}/>`;
    } else {
      body = `<path d="M${l} ${top + 8} H${r} l-10 12 l10 12 H${l} l10 -12Z" fill="#ffb3d1" ${stroke}/><path d="M${l + 16} ${mid} H${r - 16}" stroke="#fff" stroke-width="4" stroke-dasharray="8 7"/>`;
    }
    return `<g data-long data-left="${x}" data-right="${right}">${body}</g>`;
  }

  /** ものの はしから 下へ のびる てんせん */
  const guides = (left, right, from, to) => `<path d="M${left} ${from} V${to} M${right} ${from} V${to}" stroke="#d6453d" stroke-width="1.6" stroke-dasharray="4 3" fill="none"/>`;

  const LINE_UNIT = 32;
  function lineUp(order, count, numbered) {
    const x = 20;
    const right = x + order.target * LINE_UNIT;
    return `<svg viewBox="0 0 360 190" role="img" aria-label="${order.thing.name}と つみき">${longThing(order.thing.shape, x, 78, right - x)}
      <path d="M8 ${100 + LINE_UNIT + 2} H352" stroke="#c79a6b" stroke-width="5" stroke-linecap="round"/>
      ${Array.from({ length: count }, (_, i) => block(x + i * LINE_UNIT, 100, LINE_UNIT, numbered ? i + 1 : '')).join('')}${guides(x, right, 40, 146)}</svg>`;
  }

  const RULER_CM = 12;
  function ruler(order) {
    const { scale, step } = order;
    const px = (mm) => (mm * scale) / 10;
    const ticks = Array.from({ length: RULER_CM * 10 + 1 }, (_, mm) => mm).filter((mm) => mm % (step === 1 ? 1 : Math.min(step, 5)) === 0);
    const mark = (mm) => {
      const height = mm % 10 === 0 ? 24 : mm % 5 === 0 ? 17 : 10;
      return `<path data-tick="${mm}" d="M${px(mm).toFixed(2)} 0 v${height}" stroke="${LINE}" stroke-width="${mm % 10 === 0 ? 2.2 : 1.1}"/>`;
    };
    const numbers = Array.from({ length: RULER_CM + 1 }, (_, cm) => `<text data-cm="${cm}" x="${px(cm * 10)}" y="44" font-size="20" class="number"${cm === 0 ? ' fill="#d6453d"' : ''}>${cm}</text>`).join('');
    const left = px(order.start);
    const right = px(order.start + order.target);
    return `<svg viewBox="0 0 360 190" role="img" aria-label="${order.thing.name}と ものさし">${longThing(order.thing.shape, left, 78, right - left)}
      <g data-ruler><rect x="-12" y="0" width="${px(RULER_CM * 10) + 24}" height="66" rx="6" fill="#ffe9a8" ${stroke}/>${ticks.map(mark).join('')}${numbers}
      <path d="M${px(15)} 56 h${px(15)} m-8 -5 l8 5 l-8 5" fill="none" stroke="#c79a6b" stroke-width="2.5"/><path d="M${px(15)} 56 l8 -5 m-8 5 l8 5" stroke="#c79a6b" stroke-width="2.5"/></g>${guides(left, right, 40, 118)}</svg>`;
  }
  const RULER_TOP = 92;
  const setZero = (svg, order, zero) => svg.querySelector('[data-ruler]').setAttribute('transform', `translate(${((zero * order.scale) / 10).toFixed(2)} ${RULER_TOP})`);

  // ---- はかり ----

  const FACE = { x: 180, y: 206, r: 92 };
  const polar = (angle, r) => {
    const a = (angle * Math.PI) / 180;
    return `${(FACE.x + r * Math.sin(a)).toFixed(2)} ${(FACE.y - r * Math.cos(a)).toFixed(2)}`;
  };

  /** 数字は はりの さきの 内がわに書く。allLabels のときは、まん中の 目もりにも 数字をつける */
  function dialScale(dial, load, angleOf, allLabels = false) {
    const values = Array.from({ length: dial.max / dial.tick }, (_, i) => i * dial.tick);
    const ticks = values.map((v) => {
      const long = v % dial.label === 0 ? 17 : v % dial.middle === 0 ? 13 : 7;
      return `<path data-tick="${v}" d="M${polar(angleOf(dial, v), FACE.r - 3)} L${polar(angleOf(dial, v), FACE.r - 3 - long)}" stroke="${LINE}" stroke-width="${long > 7 ? 2.4 : 1.3}"/>`;
    }).join('');
    const big = dial.max > 1000;
    const labels = values.filter((v) => v % dial.label === 0 || (allLabels && v % dial.middle === 0)).map((v) => {
      const [x, y] = polar(angleOf(dial, v), FACE.r - (big && v % dial.label === 0 && v % (dial.label * 2) !== 0 ? 46 : 34)).split(' ');
      const main = v % dial.label === 0;
      const text = big && main && v > 0 ? `${v / 1000}キロ` : v;
      return `<text data-label="${v}" x="${x}" y="${Number(y) + 6}" font-size="${main ? (dial.max === 1000 ? 17 : 18) : 13}" class="number">${text}</text>`;
    }).join('');
    return `<svg viewBox="0 0 360 312" role="img" aria-label="はかり"><path d="M94 96 H266 L292 304 H68Z" fill="#ff9c94" ${stroke}/>
      <g data-load>${load}</g><path d="M96 78 H264 Q256 97 180 97 Q104 97 96 78Z" fill="#dfe7ee" ${stroke}/>
      <circle cx="${FACE.x}" cy="${FACE.y}" r="${FACE.r}" fill="#fffdf5" ${stroke}/>${ticks}
      <text x="${FACE.x}" y="${FACE.y + 30}" font-size="12" class="number">${dial.unit}</text>
      <g data-needle><path d="M${FACE.x - 4} ${FACE.y + 14} L${FACE.x} ${FACE.y - FACE.r + 10} L${FACE.x + 4} ${FACE.y + 14}Z" fill="#d6453d"/></g><g class="on-dial">${labels}</g><circle cx="${FACE.x}" cy="${FACE.y}" r="7" fill="${LINE}"/></svg>`;
  }
  const setNeedle = (svg, angle) => svg.querySelector('[data-needle]').setAttribute('transform', `rotate(${angle.toFixed(2)} ${FACE.x} ${FACE.y})`);
  const dialThing = (item) => emoji(item.emoji, 180, 68, 62);

  /** いれものと、part（0〜1）だけ たまった こな */
  function bowl(part, color) {
    const h = part * 40;
    return `<path d="M108 26 L120 78 H240 L252 26Z" fill="#d5ebf5"/><path d="M${118 - h * 0.1} ${74 - h} Q180 ${66 - h * 1.5} ${242 + h * 0.1} ${74 - h} L240 78 H120Z" fill="${color}" stroke="#a58a6a" stroke-width="2" visibility="${part > 0 ? 'visible' : 'hidden'}"/><path d="M108 26 L120 78 H240 L252 26" fill="none" ${stroke}/>`;
  }
  const STUFF = new Map([['おこめ', '#fff3d6'], ['すな', '#e3c48c'], ['つち', '#a87b51'], ['さとう', '#ffffff'], ['しお', '#eef4fa'], ['こむぎこ', '#f7ead0']]);
  const stuffColor = (name) => STUFF.get(name);

  return {
    thing, icon, balance, setTilt, blockPile, weightIcon, weightPile, longThing, lineUp, ruler, setZero, dialScale, setNeedle, dialThing, bowl, stuffColor,
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = MeasureArt;
else window.MeasureArt = MeasureArt;
