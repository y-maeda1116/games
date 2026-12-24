/**
 * いきものたんけんの絵（SVG の文字列）。いきもの・あと・かくれ場所・けしき。
 * いきものは 100×100、けしきは 400×440 の中に かく。
 */
const ExplorerArt = (() => {
  const LINE = '#4a3b52';
  const svg = (body, className = '') => `<svg viewBox="0 0 100 100" class="${className}" aria-hidden="true"><g stroke="${LINE}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="none">${body}</g></svg>`;

  const eye = (x, y, r = 3.4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${LINE}" stroke="none"/><circle cx="${x + r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.36}" fill="white" stroke="none"/>`;
  const cheek = (x, y, r = 4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ff9fa8" opacity=".6" stroke="none"/>`;
  const p = (d, fill = 'none', extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
  const oval = (x, y, rx, ry, fill, extra = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
  const plain = 'stroke="none"';
  const thick = (color, width) => `stroke="${color}" stroke-width="${width}"`;
  /** ふちどりのある 細いあし */
  const limb = (d, color, width = 4) => p(d, 'none', thick(LINE, width + 3)) + p(d, 'none', thick(color, width));

  // ---- いきもの ----
  const ANIMALS = new Map(Object.entries({
    usagi: () => oval(50, 73, 25, 21, '#c89a6b') + oval(50, 79, 14, 13, '#fff3e0', plain)
      + p('M40 38 Q28 8 36 5 Q46 6 48 36Z', '#c89a6b') + p('M60 38 Q72 8 64 5 Q54 6 52 36Z', '#c89a6b')
      + p('M35 12 Q34 5 37 5 Q41 6 43 14Z', LINE, plain) + p('M65 12 Q66 5 63 5 Q59 6 57 14Z', LINE, plain)
      + oval(50, 47, 22, 18, '#d8ab7b') + oval(50, 55, 9, 7, '#fff3e0', plain)
      + eye(39, 46, 4) + eye(61, 46, 4) + p('M47 51 L53 51 L50 54Z', '#e8788a', plain) + p('M50 54 V57 M45 58 Q50 61 55 58')
      + cheek(33, 54) + cheek(67, 54) + oval(35, 91, 13, 6, '#d8ab7b') + oval(65, 91, 13, 6, '#d8ab7b'),
    shika: () => p('M38 24 Q24 18 27 4 M31 16 Q22 16 18 9 M62 24 Q76 18 73 4 M69 16 Q78 16 82 9', 'none', thick(LINE, 7))
      + p('M38 24 Q24 18 27 4 M31 16 Q22 16 18 9 M62 24 Q76 18 73 4 M69 16 Q78 16 82 9', 'none', thick('#c9a37a', 3.5))
      + p('M34 58 Q22 74 28 94 H72 Q78 74 66 58Z', '#c07a45') + p('M50 66 Q38 80 44 94 H56 Q62 80 50 66Z', '#fff1dc', plain)
      + [[32, 72], [36, 84], [68, 72], [64, 84]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="white" stroke="none"/>`).join('')
      + p('M33 34 Q14 26 12 36 Q18 46 33 43Z', '#c07a45') + p('M67 34 Q86 26 88 36 Q82 46 67 43Z', '#c07a45')
      + p('M32 34 Q34 21 50 21 Q66 21 68 34 Q68 48 60 58 Q50 70 40 58 Q32 48 32 34Z', '#d08a52')
      + oval(50, 58, 9, 7, '#fff1dc', plain) + oval(50, 54, 5, 3.6, LINE, plain) + p('M50 57 V60 M45 61 Q50 65 55 61')
      + eye(40, 41, 4) + eye(60, 41, 4) + cheek(36, 50, 3.5) + cheek(64, 50, 3.5),
    uguisu: () => p('M64 58 L95 70 L92 78 L58 72Z', '#75724a') + p('M46 78 V92 M56 78 V92 M41 93 H50 M51 93 H61', 'none', thick('#b98a5a', 3))
      + p('M20 40 Q22 20 42 20 Q60 21 66 42 Q76 60 64 74 Q50 86 34 76 Q18 62 20 40Z', '#8d8a5a') + p('M23 48 Q30 58 28 68 Q40 84 54 76 Q46 56 23 48Z', '#eee7cf', plain)
      + p('M46 48 Q70 46 76 66 Q58 74 46 48Z', '#75724a') + p('M20 36 L6 41 L20 46Z', '#a58a63')
      + p('M22 33 Q32 25 44 31', 'none', thick('#eee7cf', 3.4)) + eye(32, 38, 3.8) + cheek(31, 48, 3.6),
    nanafushi: () => limb('M36 40 L20 26 M44 48 L24 62 M58 60 L60 34 M58 62 L38 82 M72 74 L84 54 M72 76 L68 95', '#a87b4c', 1.8)
      + p('M26 30 L88 90', 'none', thick(LINE, 9)) + p('M26 30 L88 90', 'none', thick('#a87b4c', 5.6))
      + p('M43 44 l-3 5 M58 58 l-3 5 M73 72 l-3 5', 'none', thick('#7d5834', 1.8))
      + p('M22 26 L8 6 M25 24 L18 3', 'none', thick('#7d5834', 1.8)) + oval(25, 28, 6.4, 5.4, '#b98a59', 'transform="rotate(44 25 28)"') + eye(23, 26.5, 1.9),
    kamakiri: () => limb('M52 58 L30 72 L26 92 M60 66 L46 82 L46 95 M70 72 L74 84 L72 95', '#7fb84a', 2.4)
      + p('M44 40 Q62 48 92 84 Q84 94 72 86 Q52 70 40 46Z', '#8fca55') + p('M50 50 Q70 60 90 86', 'none', thick('#5f9636', 2))
      + limb('M42 48 L34 28', '#8fca55', 5)
      + limb('M38 42 L20 52 L12 34', '#9ad65f', 4.4) + limb('M42 46 L32 58 L20 42', '#9ad65f', 4.4)
      + p('M16 38 l4 2 M14 43 l4 1 M24 46 l3 -2', 'none', thick('#5f9636', 1.6))
      + p('M18 16 Q34 6 50 16 Q46 28 34 34 Q22 28 18 16Z', '#a5dd6b') + p('M30 10 Q24 2 14 3 M38 10 Q44 2 54 3', 'none', thick('#5f9636', 1.8))
      + eye(23, 17, 4) + eye(45, 17, 4) + p('M31 26 Q34 28 37 26'),
    batta: () => limb('M36 66 L28 84 M46 70 L44 87', '#7fb84a', 2.6) + p('M14 48 Q16 34 32 34 L92 52 Q96 58 88 62 L40 72 Q18 70 14 48Z', '#8fca55')
      + p('M36 40 L94 54 Q90 62 60 60 Q40 56 36 40Z', '#b48b57') + p('M48 47 l5 7 M60 50 l4 6 M72 53 l3 5', 'none', thick('#7d5834', 2))
      + limb('M50 66 L70 32 L84 86', '#9ad65f', 5) + p('M84 87 L92 87', 'none', thick(LINE, 3)) + p('M22 36 Q14 24 6 26 M27 34 Q22 20 14 17', 'none', thick('#5f9636', 2))
      + eye(24, 46, 4) + p('M17 57 Q21 61 26 58') + cheek(29, 55, 3),
    mogura: () => p('M12 90 Q14 28 50 26 Q86 28 88 90Z', '#6f625c') + p('M34 90 Q36 62 50 62 Q64 62 66 90Z', '#8c7c74', plain)
      + p('M40 50 Q50 40 60 50 Q58 62 50 64 Q42 62 40 50Z', '#f3b6a8') + oval(50, 52, 4.4, 3.4, '#e0747a', plain)
      + p('M36 47 q3 -3 6 0 M58 47 q3 -3 6 0') + p('M36 56 L24 54 M37 60 L26 62 M64 56 L76 54 M63 60 L74 62', 'none', 'stroke-width="1.4"')
      + p('M8 66 Q4 80 14 88 Q28 92 32 80 Q32 64 20 62 Q12 60 8 66Z', '#f3b6a8') + p('M92 66 Q96 80 86 88 Q72 92 68 80 Q68 64 80 62 Q88 60 92 66Z', '#f3b6a8')
      + p('M8 86 l-3 7 M14 89 l-1 7 M21 90 l1 7 M27 87 l3 6 M92 86 l3 7 M86 89 l1 7 M79 90 l-1 7 M73 87 l-3 6', 'none', thick('#fff6ea', 3.4)),
    kirigirisu: () => limb('M36 66 L26 86 M46 70 L42 90', '#7fae45', 2.6) + p('M14 46 Q16 32 34 34 L84 46 Q92 56 82 62 L42 72 Q18 70 14 46Z', '#8dbf50')
      + p('M34 36 L86 47 Q84 58 62 58 Q42 56 34 36Z', '#a97e4b') + p('M44 43 Q60 46 76 53 M46 50 Q58 54 70 55', 'none', thick('#7d5834', 1.8))
      + limb('M52 64 L74 24 L90 88', '#9ccd5e', 5) + p('M22 34 Q26 4 70 5 M26 33 Q34 12 84 14', 'none', thick('#7d5834', 1.6))
      + eye(24, 45, 4) + p('M17 56 Q21 60 26 57') + cheek(30, 54, 3),
    karugamo: () => p('M78 58 Q92 46 96 48 Q96 66 84 74Z', '#7a5b40') + p('M22 60 Q22 86 52 88 Q86 88 86 60 Q70 50 50 60 Q36 62 22 60Z', '#a07a56')
      + p('M46 64 Q66 56 82 64 Q74 80 56 78 Q46 74 46 64Z', '#7a5b40') + p('M58 73 Q68 74 76 69', 'none', thick('#4e7fd1', 5))
      + p('M22 66 Q14 50 18 34 Q22 16 38 18 Q54 20 52 38 Q50 50 46 62 Q36 72 22 66Z', '#d9c09a') + p('M18 32 Q24 14 38 16 Q52 18 53 30 Q36 24 18 32Z', '#6a4d37', plain)
      + p('M20 39 L52 37', 'none', thick('#6a4d37', 3)) + p('M19 40 Q4 40 3 47 Q8 52 22 49Z', LINE) + p('M9 41 Q3 43 3 47 Q5 50 9 50Z', '#ffc93c')
      + eye(32, 37, 3.8) + cheek(33, 48, 3.6) + p('M46 88 V93 M62 88 V93 M39 95 L46 91 L52 95Z M55 95 L62 91 L68 95Z', '#f08a3c'),
    kawasemi: () => p('M54 80 L62 96 L72 92 L66 74Z', '#1f8fc4') + p('M30 42 Q30 16 54 17 Q74 20 76 44 Q80 70 62 82 Q46 88 38 74 Q30 58 30 42Z', '#f0924a')
      + p('M32 34 Q34 12 56 13 Q78 16 80 42 Q84 66 66 80 Q58 60 58 46 Q46 30 32 34Z', '#29a7d8') + p('M44 21 h.1 M54 20 h.1 M64 26 h.1 M50 28 h.1 M60 34 h.1 M68 40 h.1 M70 54 h.1', 'none', thick('#c9f1ff', 3.4))
      + p('M32 38 L2 47 L32 48Z', LINE) + p('M32 50 Q40 56 38 62 Q30 58 32 50Z', '#fff', plain) + p('M56 44 Q64 46 62 54 Q56 52 56 44Z', '#fff', plain)
      + eye(42, 38, 4.2) + p('M44 84 V91 M52 85 V92 M39 92 H49 M48 93 H57', 'none', thick('#e5533d', 3)),
    amagaeru: () => p('M18 82 Q4 70 18 54 Q34 50 36 74Z', '#7cc653') + p('M82 82 Q96 70 82 54 Q66 50 64 74Z', '#7cc653')
      + oval(50, 64, 30, 24, '#8fd862') + oval(50, 74, 18, 13, '#f4f8d8', plain)
      + p('M22 40 Q22 24 36 25 Q50 30 64 25 Q78 24 78 40 Q84 62 50 63 Q16 62 22 40Z', '#8fd862')
      + p('M26 42 Q18 52 21 64 M74 42 Q82 52 79 64', 'none', thick('#5a4a3a', 4.6)) + eye(32, 36, 5.4) + eye(68, 36, 5.4)
      + p('M34 52 Q50 62 66 52') + cheek(30, 51) + cheek(70, 51)
      + p('M34 76 L30 90 M66 76 L70 90', 'none', thick('#7cc653', 6)) + [22, 30, 38, 62, 70, 78].map((x) => `<circle cx="${x}" cy="91" r="3.6" fill="#a7e57c"/>`).join(''),
    mizukamakiri: () => p('M66 68 L96 94 M64 70 L92 97', 'none', thick('#6d4f33', 2)) + limb('M42 46 L24 66 L18 84 M50 54 L42 76 L46 93 M54 52 L78 48 L90 34 M48 42 L66 28 L70 12', '#8f6a44', 1.6)
      + p('M30 32 L68 70', 'none', thick(LINE, 13)) + p('M30 32 L68 70', 'none', thick('#a27a50', 9)) + p('M42 42 L66 66', 'none', thick('#6d4f33', 1.8))
      + limb('M30 34 L10 40 L4 22', '#a27a50', 3) + limb('M34 30 L36 10 L20 4', '#a27a50', 3)
      + oval(27, 29, 8, 7, '#b58c60') + eye(22, 30, 2.7) + eye(29, 23, 2.7),
    umigame: () => p('M32 42 Q6 22 4 40 Q12 58 32 56Z', '#c98a5a') + p('M68 42 Q94 22 96 40 Q88 58 68 56Z', '#c98a5a') + p('M34 78 Q20 84 22 94 Q36 94 42 84Z', '#c98a5a') + p('M66 78 Q80 84 78 94 Q64 94 58 84Z', '#c98a5a')
      + p('M50 32 Q80 38 76 66 Q70 88 50 92 Q30 88 24 66 Q20 38 50 32Z', '#a65b3a') + p('M50 42 L63 50 V66 L50 74 L37 66 V50Z', '#c67a4e') + p('M50 42 V33 M63 50 L74 45 M63 66 L74 72 M50 74 V91 M37 66 L26 72 M37 50 L26 45')
      + oval(50, 22, 17, 16, '#d99c69') + eye(43, 21, 3.8) + eye(57, 21, 3.8) + p('M45 29 Q50 33 55 29') + cheek(38, 28, 3.2) + cheek(62, 28, 3.2),
    umineko: () => p('M62 60 L96 74 L92 86 L58 78Z', '#fff') + p('M82 68.5 L91 72 L87 84 L77 82Z', LINE, plain)
      + p('M44 80 V92 M56 80 V92 M38 94 L44 90 L50 94Z M50 94 L56 90 L62 94Z', '#f3c53a', 'stroke-width="2.2"')
      + p('M20 36 Q22 14 42 15 Q58 17 60 36 Q78 48 74 66 Q64 84 44 82 Q22 78 22 56 Q19 46 20 36Z', '#fff')
      + p('M42 50 Q64 44 84 66 Q68 76 54 70 Q42 64 42 50Z', '#6d7584')
      + p('M21 34 L4 38 Q2 43 6 45 L22 44Z', '#ffd447') + p('M4 38 Q2 43 6 45 L8 45 L8 37Z', '#e5383b', plain) + p('M10 36.8 V44.8', 'none', thick(LINE, 3))
      + `<circle cx="34" cy="33" r="5" fill="#ffe27a" stroke="#d8483e" stroke-width="1.8"/>` + eye(34, 33, 2.6) + cheek(34, 44, 3.6),
    hirame: () => p('M8 56 Q22 18 58 26 Q74 32 82 46 L96 36 Q92 56 96 72 L82 60 Q74 78 56 84 Q22 88 8 56Z', '#c9a873')
      + p('M22 34 Q48 14 78 42 M22 72 Q48 96 78 64', 'none', thick('#a88652', 2)) + p('M34 28 l-2 -6 M44 25 l-1 -6 M54 25 l1 -6 M64 29 l3 -5 M36 82 l-2 6 M46 85 l-1 6 M56 84 l1 6 M65 79 l3 5', 'none', thick('#a88652', 2))
      + [[46, 44, 4], [60, 40, 3], [70, 52, 4], [54, 62, 5], [66, 68, 3], [42, 70, 3]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#f0dcae" stroke="#a88652" stroke-width="1.6"/>`).join('')
      + `<circle cx="23" cy="44" r="6.4" fill="#e6cb95"/><circle cx="34" cy="51" r="6.4" fill="#e6cb95"/>` + eye(22, 43, 3.4) + eye(33, 50, 3.4) + p('M9 58 Q16 64 22 62'),
    tako: (skin = '#e8604c', light = '#f59a86') => [
      'M34 60 Q8 60 8 78 Q10 86 17 80', 'M38 66 Q18 74 22 90 Q28 96 32 89', 'M44 70 Q34 82 40 95 Q46 98 47 90', 'M48 70 Q48 84 50 92',
      'M66 60 Q92 60 92 78 Q90 86 83 80', 'M62 66 Q82 74 78 90 Q72 96 68 89', 'M56 70 Q66 82 60 95 Q54 98 53 90', 'M52 70 Q54 82 56 86',
    ].map((d) => limb(d, skin, 7)).join('')
      + p('M22 34 Q24 6 50 6 Q76 6 78 34 Q78 50 68 60 Q62 74 50 74 Q38 74 32 60 Q22 50 22 34Z', skin) + oval(40, 20, 7, 5, light, plain) + oval(56, 15, 4, 3, light, plain)
      + eye(39, 48, 4.6) + eye(61, 48, 4.6) + oval(50, 59, 5, 4, light) + cheek(32, 56, 3.4) + cheek(68, 56, 3.4),
    musasabi: () => p('M50 62 Q42 80 50 97 Q62 98 60 80Z', '#8f6346') + p('M30 34 L4 20 Q6 54 16 82 L38 74 H62 L84 82 Q94 54 96 20 L70 34Z', '#a87a58') + p('M34 42 L12 32 Q14 56 22 74 L38 68 H62 L78 74 Q86 56 88 32 L66 42Z', '#f3dfc6', plain)
      + p('M4 20 l-2 -5 M4 20 l3 -5 M96 20 l2 -5 M96 20 l-3 -5 M16 82 l-4 5 M16 82 l2 6 M84 82 l4 5 M84 82 l-2 6') + oval(50, 56, 15, 20, '#fbeedd')
      + oval(36, 16, 6, 7, '#a87a58') + oval(64, 16, 6, 7, '#a87a58') + oval(50, 28, 20, 17, '#b98a66')
      + p('M31 32 Q34 44 46 42 Q38 36 37 28Z M69 32 Q66 44 54 42 Q62 36 63 28Z', '#fff', plain) + eye(41, 27, 5) + eye(59, 27, 5) + oval(50, 34, 3, 2.2, LINE, plain) + p('M46 38 Q50 41 54 38'),
    fukurou: () => p('M22 40 Q20 8 50 8 Q80 8 78 40 Q86 90 50 92 Q14 90 22 40Z', '#a58b73') + oval(50, 70, 19, 20, '#efe4d3', plain)
      + p('M42 60 v5 M50 58 v5 M58 60 v5 M38 70 v5 M46 72 v5 M54 72 v5 M62 70 v5 M44 82 v4 M56 82 v4', 'none', thick('#8a6e55', 2.6))
      + p('M24 46 Q16 70 30 86 Q38 66 24 46Z', '#866c56') + p('M76 46 Q84 70 70 86 Q62 66 76 46Z', '#866c56')
      + p('M50 24 Q34 12 27 28 Q24 50 42 50 Q50 48 50 40 Q50 48 58 50 Q76 50 73 28 Q66 12 50 24Z', '#f7efe2')
      + eye(38, 34, 7) + eye(62, 34, 7) + p('M46 40 L54 40 L50 49Z', '#e9b949') + p('M38 92 v4 M43 92 v4 M57 92 v4 M62 92 v4', 'none', thick('#e9b949', 3.4)),
    kabutomushi: () => limb('M30 50 L12 40 L8 28 M28 64 L10 66 L4 78 M32 78 L18 86 L16 97 M70 50 L88 40 L92 28 M72 64 L90 66 L96 78 M68 78 L82 86 L84 97', '#5b3420', 2.4)
      + p('M26 56 Q24 92 50 94 Q76 92 74 56Z', '#8a4a28') + p('M50 58 V93') + p('M34 62 Q32 76 38 86', 'none', thick('#c27b4d', 3)) + p('M26 58 Q26 40 50 40 Q74 40 74 58 Q50 64 26 58Z', '#6f3a20') + p('M50 46 V40 M44 38 L50 46 L56 38', 'none', thick(LINE, 3.4))
      + p('M37 40 Q38 28 50 28 Q62 28 63 40 Q50 44 37 40Z', '#5b3420') + p('M46 30 L47 14 L34 4 L40 3 L49 9 L50 5 L51 9 L60 3 L66 4 L53 14 L54 30Z', '#6f3a20') + '<circle cx="39" cy="36" r="4" fill="white"/><circle cx="61" cy="36" r="4" fill="white"/>' + eye(39, 36, 2.6) + eye(61, 36, 2.6),
    // さかさまに ぶらさがる
    koumori: () => p('M42 14 V26 M58 14 V26', 'none', thick('#6b5a50', 4)) + p('M38 26 Q8 26 10 60 Q18 54 24 62 Q30 58 36 68 L42 60Z', '#7a685c') + p('M62 26 Q92 26 90 60 Q82 54 76 62 Q70 58 64 68 L58 60Z', '#7a685c')
      + p('M36 32 Q26 34 24 60 M64 32 Q74 34 76 60', 'none', 'stroke-width="1.6"') + oval(50, 44, 17, 22, '#a58d7c') + p('M34 72 Q24 86 28 96 Q40 94 44 82Z', '#a58d7c') + p('M66 72 Q76 86 72 96 Q60 94 56 82Z', '#a58d7c')
      + oval(50, 70, 18, 16, '#b59c8a') + eye(41, 72, 3.2) + eye(59, 72, 3.2) + p('M43 66 Q43 58 50 57 Q57 58 57 66 Q55 72 50 78 Q45 72 43 66Z', '#eab7a6') + p('M47 65 H53', 'none', 'stroke-width="1.8"') + p('M46 54 Q50 51 54 54'),
  }));
  const animal = (id, className = '') => svg(ANIMALS.get(id)(), `animal ${className}`);

  // ---- あと（うえが すすむ向き） ----
  const INK = '#5d4636';
  const dot = (x, y, rx, ry, turn = 0) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${turn} ${x} ${y})"/>`;
  const PRINTS = new Map(Object.entries({
    // うしろあし2つが まえ（すすむほう）に ならび、まえあしは うしろに たてに つく
    usagi: dot(30, 28, 11, 24) + dot(70, 28, 11, 24) + dot(48, 67, 8, 9) + dot(53, 90, 8, 9),
    shika: '<path d="M46 10 Q20 34 24 82 Q36 92 46 80Z"/><path d="M54 10 Q80 34 76 82 Q64 92 54 80Z"/>',
    tanuki: dot(50, 66, 21, 17) + dot(17, 45, 9, 12, -28) + dot(38, 27, 9, 12, -8) + dot(62, 27, 9, 12, 8) + dot(83, 45, 9, 12, 28)
      + '<path d="M10 24 l5 8 M35 5 v8 M65 5 v8 M90 24 l-5 8" stroke="#5d4636" stroke-width="5" stroke-linecap="round"/>',
    karasu: '<path d="M50 66 V8 M50 62 L18 24 M50 62 L82 24 M50 62 V96" fill="none" stroke="#5d4636" stroke-width="10" stroke-linecap="round"/>',
    karugamo: '<path d="M50 88 L8 24 Q30 32 50 8 Q70 32 92 24Z" opacity=".55"/><path d="M50 88 L9 25 M50 88 V10 M50 88 L91 25" fill="none" stroke="#5d4636" stroke-width="9" stroke-linecap="round"/>',
    // もぐらの つちの やま（あしあとではない）
    mogura: '<path d="M4 82 Q14 28 50 24 Q86 28 96 82 Q50 98 4 82Z" fill="#8a5f3f" stroke="#5d4636" stroke-width="4"/><g fill="#a97b56"><circle cx="38" cy="48" r="8"/><circle cx="62" cy="58" r="9"/><circle cx="34" cy="72" r="7"/></g>',
    // まんなかは おなかの あと、りょうがわは ひれの あと
    umigame: '<path d="M38 0 H62 V100 H38Z" opacity=".3"/><path d="M34 30 Q12 26 2 48 Q20 44 34 52Z M66 30 Q88 26 98 48 Q80 44 66 52Z M36 74 Q24 72 16 84 Q28 82 36 88Z M64 74 Q76 72 84 84 Q72 82 64 88Z"/>',
  }));
  const print = (kind) => `<svg viewBox="0 0 100 100" aria-hidden="true"><g fill="${INK}">${PRINTS.get(kind)}</g></svg>`;

  // ---- かくれ場所と、いきものに にたもの ----
  const blade = (x, lean, height, fill) => p(`M${x - 5} 92 Q${x - 4 + lean / 2} ${92 - height / 2} ${x + lean} ${92 - height} Q${x + 7 + lean / 2} ${92 - height / 2} ${x + 6} 92Z`, fill);
  const PROPS = new Map(Object.entries({
    bush: () => p('M8 84 Q-2 62 18 56 Q14 32 38 34 Q52 14 68 34 Q90 32 86 56 Q104 66 92 84 Q50 96 8 84Z', '#5fae57') + p('M24 62 q7 -8 14 0 M52 50 q7 -8 14 0 M58 72 q7 -8 14 0 M34 78 q6 -7 12 0', 'none', thick('#3f8a45', 2.6)),
    sasa: () => [[30, -26, 56], [70, 26, 56], [42, -12, 74], [58, 14, 74], [50, 0, 60], [22, -8, 40], [78, 8, 40]].map(([x, l, h], i) => blade(x, l, h, i % 2 ? '#7bb661' : '#5c9e52')).join('') + p('M8 90 Q50 78 92 90 Q50 98 8 90Z', '#4c8a48'),
    grass: () => [[18, -10, 48], [32, -8, 68], [46, 2, 78], [60, 8, 66], [74, 8, 74], [86, 10, 46]].map(([x, l, h], i) => blade(x, l, h, i % 2 ? '#8ccf5d' : '#6fb84c')).join('') + p('M6 92 H94'),
    reed: () => limb('M30 92 V30 M52 92 V16 M72 92 V34', '#7bb661', 2) + [[30, 24], [52, 12], [72, 28]].map(([x, y]) => `<rect x="${x - 6}" y="${y - 8}" width="12" height="28" rx="6" fill="#8a5a36"/>`).join('') + [[18, -12, 54], [42, -8, 60], [62, 10, 58], [84, 10, 50]].map(([x, l, h]) => blade(x, l, h, '#78b957')).join(''),
    rock: () => p('M6 84 Q8 48 30 40 Q42 22 62 32 Q92 40 94 84 Q50 94 6 84Z', '#a3a3b3') + p('M30 42 Q24 56 34 62 M62 34 Q56 48 68 56 L80 54', 'none', thick('#7c7c90', 2.6)),
    mound: () => p('M4 86 Q12 34 50 30 Q88 34 96 86 Q50 98 4 86Z', '#9a6b47') + `<g fill="#b98a64" ${plain}><circle cx="36" cy="52" r="7"/><circle cx="60" cy="48" r="6"/><circle cx="70" cy="70" r="8"/><circle cx="26" cy="74" r="6"/><circle cx="48" cy="76" r="6"/></g>`,
    twig: () => p('M22 26 L84 88', 'none', thick(LINE, 8)) + limb('M36 40 L18 44 M48 52 L56 26 M58 62 L38 78 M68 72 L88 62', '#a87b4c', 1.8) + p('M22 26 L84 88', 'none', thick('#a87b4c', 4.8)) + p('M42 44 l-3 5 M62 64 l-3 5', 'none', thick('#7d5834', 1.8)) + p('M56 26 Q48 14 58 8 Q66 16 56 26Z', '#7fae45'),
    blade: () => p('M22 90 Q24 40 8 14 Q42 38 38 90Z', '#8fca55') + p('M44 92 Q40 30 58 6 Q66 48 60 92Z', '#7fb84a') + p('M66 90 Q66 50 92 26 Q92 66 82 90Z', '#a5dd6b') + p('M30 88 Q30 60 22 40 M52 88 Q52 50 57 28 M74 88 Q78 64 86 46', 'none', thick('#5f9636', 1.8)),
    leaf: () => p('M8 66 Q20 22 72 26 L94 18 L88 36 Q82 78 38 78 Q20 78 8 66Z', '#8fca55') + p('M10 66 Q44 58 90 24 M32 62 L30 74 M50 53 L52 74 M66 44 L74 60 M38 59 L30 42 M54 50 L50 32', 'none', thick('#5f9636', 2)) + p('M30 88 Q50 76 80 86 Q56 96 30 88Z', '#b48b57'),
    pad: () => p('M50 60 L92 44 Q98 72 70 84 Q34 94 12 76 Q0 54 26 42 Q56 30 82 38Z', '#7cc653') + p('M50 60 L20 50 M50 60 L18 72 M50 60 L46 86 M50 60 L76 78', 'none', thick('#4f9a3c', 2)),
    stick: () => p('M24 24 L78 80', 'none', thick(LINE, 11)) + limb('M40 40 L24 60 M52 50 L74 40 M60 62 L54 84', '#8f6a44', 1.8) + p('M24 24 L78 80', 'none', thick('#a27a50', 7)) + p('M34 34 L44 46 M56 56 L66 68', 'none', thick('#6d4f33', 1.8)),
    sand: () => p('M8 58 Q18 26 54 26 Q92 32 92 58 Q80 82 48 82 Q14 80 8 58Z', '#cfae79', 'stroke="#a88652"') + [[34, 46, 5], [56, 40, 3.4], [70, 54, 5], [48, 62, 4], [62, 70, 3], [26, 60, 3]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#f0dcae" stroke="#a88652" stroke-width="1.6"/>`).join(''),
    stone: () => p('M10 84 Q4 54 26 44 Q28 14 54 16 Q80 18 78 46 Q98 58 90 84 Q50 94 10 84Z', '#9a8a86') + oval(42, 32, 7, 5, '#b9aaa5', plain) + p('M26 46 Q32 56 44 54 M78 48 Q70 62 58 60 M34 74 q6 -6 12 0', 'none', thick('#75666a', 2.4)),
    cone: () => p('M50 14 Q80 34 76 66 Q66 90 50 90 Q34 90 24 66 Q20 34 50 14Z', '#9a6b47') + p('M30 44 L50 56 L70 44 M26 62 L50 76 L74 62 M38 30 L50 38 L62 30'),
    mushroom: () => p('M38 58 Q42 76 36 90 H64 Q58 76 62 58Z', '#fbeedd') + p('M10 60 Q14 20 50 20 Q86 20 90 60 Q50 72 10 60Z', '#d9694f') + `<g fill="#fff3e0" ${plain}><circle cx="34" cy="44" r="6"/><circle cx="56" cy="34" r="5"/><circle cx="70" cy="52" r="6"/></g>`,
    leaves: () => p('M50 88 Q14 78 18 36 Q50 44 50 88Z', '#d98a3c') + p('M50 88 Q86 78 82 36 Q50 44 50 88Z', '#e8b24a') + p('M50 88 Q32 50 50 16 Q68 50 50 88Z', '#c9653a') + p('M50 88 V34'),
  }));

  /**
   * まわりに とけこんだ いきもの。手前に おなじ ものを かさねて、すこし かくす。
   * level が 上がるほど 大きく かくれる。あたまは いつも 見えるように、右下に かさねる
   */
  const hidden = (id, decoy, level = 0) => {
    const body = id === 'tako' ? ANIMALS.get(id)('#9a8a86', '#b9aaa5') : ANIMALS.get(id)();
    if (decoy === 'pad') {
      const size = [0.52, 0.44, 0.36].at(level);
      return svg(`${PROPS.get('pad')()}<g transform="translate(${50 - size * 50} ${66 - size * 100}) scale(${size})"><g class="hider">${body}</g></g>`, 'camo');
    }
    const cover = [0.5, 0.62, 0.7].at(level);
    return svg(`<g transform="translate(4 4) scale(.92)"><g class="hider">${body}</g></g>
      <g transform="translate(${96 - cover * 96} ${100 - cover * 96}) scale(${cover})">${PROPS.get(decoy)()}</g>`, 'camo');
  };

  /** よるの もりの いきものは、えだや みきに とまっている */
  const perched = (id) => {
    const branch = { fukurou: 'M4 95 H96', koumori: 'M4 13 H96' };
    const wood = Object.hasOwn(branch, id) ? limb(id === 'koumori' ? branch.koumori : branch.fukurou, '#7d5a40', 6) : '';
    return svg(`${wood}${ANIMALS.get(id)()}`, 'camo');
  };
  const prop = (kind) => svg(PROPS.get(kind)(), 'prop');

  // ---- けしき ----
  const scene = (body) => `<svg viewBox="0 0 400 440" preserveAspectRatio="none" aria-hidden="true">${body}</svg>`;
  const fill = (color, y = 0) => `<rect x="0" y="${y}" width="400" height="${440 - y}" fill="${color}"/>`;
  const tufts = (color, points) => points.map(([x, y]) => `<path d="M${x} ${y} q-4 -12 -8 -13 M${x} ${y} v-16 M${x} ${y} q4 -12 8 -13" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round"/>`).join('');
  const SPREAD = [[40, 200], [120, 262], [210, 190], [300, 250], [372, 180], [70, 345], [180, 330], [262, 365], [350, 335], [30, 420], [145, 415], [330, 425]];
  const cloud = (x, y) => `<path d="M${x} ${y} q-2 -16 16 -16 q8 -14 24 -4 q18 -4 18 20Z" fill="white" opacity=".9"/>`;
  const trunk = (x, width, color) => `<path d="M${x - width} 440 Q${x - width * 0.5} 300 ${x - width * 0.6} 0 H${x + width * 0.6} Q${x + width * 0.5} 300 ${x + width} 440Z" fill="${color}"/>`;
  const wave = (y, color) => `<path d="M0 ${y} ${'q25 -12 50 0 t50 0 '.repeat(4)}V0 H0Z" fill="${color}"/>`;
  const SCENES = new Map(Object.entries({
    mori: () => fill('#cdeec2') + '<rect width="400" height="96" fill="#a9dba4"/>' + [20, 84, 150, 226, 290, 360].map((x, i) => `<rect x="${x - 8}" y="40" width="16" height="66" fill="#a97e5b"/><circle cx="${x}" cy="${24 + (i % 2) * 12}" r="42" fill="${i % 2 ? '#7cc07a' : '#68b26c'}"/>`).join('') + tufts('#a3d690', SPREAD),
    nohara: () => fill('#d9f0a6') + '<rect width="400" height="84" fill="#c3e9fb"/><path d="M0 92 Q100 40 210 84 T400 74 V110 H0Z" fill="#b5e08a"/>' + cloud(50, 48) + cloud(270, 40) + tufts('#b2d977', SPREAD)
      + [[88, 215], [250, 300], [335, 205], [110, 380], [375, 390], [215, 420]].map(([x, y], i) => `<g fill="${i % 2 ? '#ffd1e3' : '#fff'}"><circle cx="${x - 5}" cy="${y}" r="4.5"/><circle cx="${x + 5}" cy="${y}" r="4.5"/><circle cx="${x}" cy="${y - 5}" r="4.5"/><circle cx="${x}" cy="${y + 5}" r="4.5"/></g><circle cx="${x}" cy="${y}" r="3.4" fill="#ffc93c"/>`).join(''),
    ike: () => fill('#e3ddb0') + '<rect width="400" height="100" fill="#9ed9ef"/><path d="M0 92 q50 16 100 4 t100 4 t100 -4 t100 6 V60 H0Z" fill="#7cc8e6"/>' + '<path d="M30 50 h50 M180 34 h60 M300 62 h50 M110 72 h40" stroke="white" stroke-width="4" stroke-linecap="round" opacity=".7"/>' + tufts('#c9c088', SPREAD),
    pond: () => fill('#9fdcee') + '<path d="M20 60 h60 M250 40 h70 M130 130 h50 M310 190 h60 M30 240 h50 M200 290 h70 M60 400 h60 M300 380 h60" stroke="white" stroke-width="4" stroke-linecap="round" opacity=".6"/>',
    water: () => fill('#a5d6cf') + '<rect width="400" height="34" fill="#dff3f7"/><path d="M0 34 q25 -9 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0" fill="none" stroke="white" stroke-width="5"/><path d="M0 410 Q100 392 200 410 T400 406 V440 H0Z" fill="#b99f74"/>' + [[52, 420], [208, 424], [352, 418]].map(([x, y]) => `<path d="M${x} ${y} q-14 -40 0 -74 M${x + 12} ${y} q14 -36 2 -60" fill="none" stroke="#7fb98c" stroke-width="7" stroke-linecap="round"/>`).join(''),
    beach: () => fill('#f6e2b3') + wave(92, '#ffffff') + wave(82, '#6fc7e8') + '<rect width="400" height="44" fill="#cdeefb"/>' + cloud(60, 34) + cloud(280, 30) + [[60, 220], [180, 300], [320, 240], [100, 400], [290, 410]].map(([x, y]) => `<path d="M${x} ${y} q8 -10 16 0 M${x + 24} ${y + 8} h6" fill="none" stroke="#dcc48c" stroke-width="3" stroke-linecap="round"/>`).join(''),
    nightBeach: () => fill('#c3b49a') + '<rect width="400" height="70" fill="#41508a"/><circle cx="318" cy="32" r="20" fill="#ffeeb0"/>' + [[40, 20], [100, 44], [170, 18], [240, 40], [376, 58]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="white"/>`).join('') + '<path d="M0 82 Q100 58 200 80 T400 70 V110 H0Z" fill="#a89a80"/>',
    seabed: () => fill('#e3cd9c') + '<rect width="400" height="74" fill="#7fd0e2"/><path d="M0 84 Q60 56 130 78 T270 72 T400 82 V110 H0Z" fill="#e3cd9c"/>' + [[50, 30], [62, 14], [330, 40], [342, 20]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="none" stroke="white" stroke-width="3"/>`).join('') + [[30, 190], [150, 250], [280, 170], [350, 300], [90, 340], [230, 390]].map(([x, y]) => `<path d="M${x} ${y} q14 -9 28 0 t28 0" fill="none" stroke="#cdb27c" stroke-width="3.4" stroke-linecap="round"/>`).join(''),
    yoru: () => fill('#7fa08a') + '<rect width="400" height="330" fill="#8fb3a6"/>' + trunk(67, 34, '#a98563') + trunk(200, 34, '#a07c5c') + trunk(333, 34, '#a98563') + '<path d="M0 60 Q40 6 90 40 Q130 0 190 36 Q240 -4 290 38 Q350 4 400 50 V0 H0Z" fill="#5f9468"/><path d="M0 404 Q100 384 200 404 T400 400 V440 H0Z" fill="#5f8a62"/>',
  }));
  // すてきな小さな絵。場所を えらぶ ボタンに つかう
  const SCENE_OF = new Map([['mori', 'mori'], ['nohara', 'nohara'], ['ike', 'ike'], ['umi', 'beach'], ['yoru', 'yoru']]);
  const background = (id) => scene(SCENES.get(id)());

  /** その いきものを さがす けしき */
  function backgroundFor({ place, bg, decoy }) {
    if (decoy === 'pad') return background('pond');
    return background(bg ?? SCENE_OF.get(place));
  }

  return { ANIMAL_IDS: [...ANIMALS.keys()], PRINT_IDS: [...PRINTS.keys()], PROP_IDS: [...PROPS.keys()], animal, print, prop, hidden, perched, background, backgroundFor, SCENE_OF };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = ExplorerArt;
else window.ExplorerArt = ExplorerArt;
