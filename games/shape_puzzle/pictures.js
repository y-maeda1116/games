/**
 * かたちパズルの えの データ。
 * はこ（同じ ピースの セット）ごとに、いくつもの えが できる。points は えの かどで、1 = ますの 1ぺん。
 * art は できあがったときに のせる 目や まど。move は できあがったときの うごき。
 */
const ShapePictures = (() => {
  const INK = '#3b3054';
  const dot = (x, y, r = 0.1, color = INK) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
  const eye = (x, y, r = 0.12) => dot(x, y, r) + dot(x + r * 0.35, y - r * 0.35, r * 0.35, 'white');
  const line = (d, color = INK, width = 0.06) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const smile = (x, y, r = 0.13) => line(`M${x - r},${y}q${r},${r * 1.3} ${r * 2},0`);
  const cheeks = (x, y, gap) => dot(x - gap, y, 0.09, '#ff7d9c') + dot(x + gap, y, 0.09, '#ff7d9c');
  const face = (x, y, gap = 0.3) => eye(x - gap, y) + eye(x + gap, y) + smile(x, y + 0.16) + cheeks(x, y + 0.2, gap + 0.14);
  const rect = (x, y, w, h, color = 'white', round = 0.06) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${round}" fill="${color}" stroke="${INK}" stroke-width="0.04"/>`;
  const round = (x, y, r, color = 'white') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="${INK}" stroke-width="0.04"/>`;
  const wheels = (y, ...xs) => xs.map((x) => dot(x, y, 0.24) + dot(x, y, 0.1, 'white')).join('');
  const nose = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="0.11" ry="0.08" fill="${INK}"/>`;
  const whiskers = (x, y, gap) => [-1, 1].map((s) => line(`M${x + s * gap},${y}l${s * 0.4},-0.06M${x + s * gap},${y + 0.14}l${s * 0.4},0.06`, INK, 0.04)).join('');
  const smoke = (x, y) => dot(x, y, 0.13, '#c9c3d8') + dot(x + 0.2, y - 0.25, 0.17, '#dcd7e6');
  const animal = (x, y, gap, mouth = 0.1) => eye(x - gap, y) + eye(x + gap, y) + nose(x, y + 0.26) + line(`M${x - mouth * 2},${y + 0.4}q${mouth},0.12 ${mouth * 2},0q${mouth},0.12 ${mouth * 2},0`);

  const BOXES = [
    {
      id: 'two', kinds: ['small', 'small'], pictures: [
        { id: 'present', name: 'プレゼント', move: 'hop', points: [[[0, 0], [1, 0], [1, 1], [0, 1]]],
          art: line('M0.5,0.02V0.98M0.02,0.5H0.98', '#ff5d8f', 0.1) + line('M0.5,0.02c-0.4,-0.35 -0.4,0.1 0,0c0.4,-0.35 0.4,0.1 0,0', '#ff5d8f', 0.07) },
        { id: 'mountain', name: 'おやま', move: 'hop', points: [[[1, 0], [2, 1], [0, 1]]],
          art: '<path d="M1,0L1.32,0.32L1.16,0.27L1,0.38L0.84,0.27L0.68,0.32Z" fill="white"/>' + eye(0.84, 0.62, 0.07) + eye(1.16, 0.62, 0.07) + smile(1, 0.72, 0.09) },
        { id: 'eraser', name: 'けしゴム', move: 'shake', points: [[[1, 0], [2, 0], [1, 1], [0, 1]]],
          art: eye(0.85, 0.42, 0.07) + eye(1.15, 0.42, 0.07) + smile(1, 0.54, 0.09) + line('M-0.15,1.1h0.7', '#b8aecb', 0.05) },
      ],
    },
    {
      id: 'three', kinds: ['square', 'small', 'small'], pictures: [
        { id: 'boat', name: 'ボート', move: 'swim', points: [[[0, 0], [3, 0], [2, 1], [1, 1]]],
          art: round(1, 0.42, 0.13) + round(1.5, 0.42, 0.13) + round(2, 0.42, 0.13) + line('M0.3,1.08q0.3,-0.16 0.6,0t0.6,0t0.6,0t0.6,0', '#3f9fe0', 0.08) },
        { id: 'bus', name: 'バス', move: 'drive', points: [[[0, 0], [2, 0], [2, 1], [0, 1]]],
          art: rect(0.14, 0.18, 0.4, 0.34) + rect(0.66, 0.18, 0.4, 0.34) + rect(1.5, 0.18, 0.36, 0.5) + wheels(1, 0.45, 1.5) },
        { id: 'pudding', name: 'プリン', move: 'shake', points: [[[1, 0], [2, 0], [3, 1], [0, 1]]],
          art: `<path d="M1,0H2L2.3,0.3q-0.1,0.2 -0.25,0t-0.3,0.02t-0.3,0t-0.3,0t-0.45,-0.02Z" fill="#8a4b20"/>` + face(1.5, 0.52, 0.28) },
      ],
    },
    {
      id: 'triangles', kinds: ['small', 'small', 'middle', 'middle'], pictures: [
        { id: 'fish', name: 'さかな', move: 'swim', points: [[[1, 0], [2, 1], [3, 0], [3, 2], [2, 1], [1, 2], [0, 1]]],
          art: eye(0.62, 0.85, 0.13) + line('M0.2,1.15q0.18,0.1 0.3,-0.02') + line('M1.15,0.75q0.25,0.25 0,0.5') },
        { id: 'cat', name: 'ねこ', move: 'hop', points: [[[0, 0], [1, 1], [2, 0], [2, 2], [0, 2]]],
          art: animal(1, 1.25, 0.42) + whiskers(1, 1.48, 0.5) },
        { id: 'house', name: 'おうち', move: 'hop', points: [[[1, 0], [2, 1], [2, 2], [0, 2], [0, 1]]],
          art: rect(0.75, 1.35, 0.5, 0.63, '#b5713c') + dot(1.15, 1.68, 0.04, '#ffd66b') + rect(0.18, 1.25, 0.38, 0.38, '#d5f0ff') + rect(1.44, 1.25, 0.38, 0.38, '#d5f0ff') + round(1, 0.62, 0.15, '#d5f0ff') },
        { id: 'hat', name: 'ぼうし', move: 'shake', points: [[[1, 0], [3, 0], [4, 1], [0, 1]]],
          art: line('M0.68,0.62H3.32', '#ff5d8f', 0.16) + '<path d="M2.4,0.62l0.28,-0.2v0.4ZM2.4,0.62l-0.28,-0.2v0.4Z" fill="#d92f68"/>' },
      ],
    },
    {
      id: 'four', kinds: ['big', 'big', 'middle', 'middle'], pictures: [
        { id: 'heart', name: 'ハート', move: 'hop', points: [[[1, 0], [2, 1], [3, 0], [4, 1], [2, 3], [0, 1]]], art: face(2, 1.25, 0.42) },
        { id: 'candy', name: 'キャンディ', move: 'shake', points: [[[0, 0], [1, 1], [0, 2]], [[1, 0], [3, 0], [3, 2], [1, 2]], [[3, 1], [4, 0], [4, 2]]],
          art: face(2, 0.85, 0.36) },
        { id: 'yacht', name: 'ヨット', move: 'swim', points: [[[2, 0], [4, 2], [2, 2]], [[1, 1], [2, 2], [0, 2]], [[0, 2], [4, 2], [3, 3], [1, 3]]],
          art: line('M2,-0.15V2', '#8a5a30', 0.08) + round(1.4, 2.45, 0.14) + round(2, 2.45, 0.14) + round(2.6, 2.45, 0.14) + line('M0.6,3.08q0.35,-0.18 0.7,0t0.7,0t0.7,0t0.7,0', '#3f9fe0', 0.09) },
        { id: 'crown', name: 'おうかん', move: 'hop', points: [[[0, 0], [1, 1], [2, 0], [3, 1], [4, 0], [4, 2], [0, 2]]],
          art: round(0, 0, 0.14, '#ffd66b') + round(2, 0, 0.14, '#ffd66b') + round(4, 0, 0.14, '#ffd66b') + round(0.8, 1.6, 0.16, '#ff5d8f') + round(2, 1.6, 0.2, '#5db8f5') + round(3.2, 1.6, 0.16, '#ff5d8f') },
        { id: 'goldfish', name: 'きんぎょ', move: 'swim', points: [[[1, 1], [2, 0], [2, 1], [3, 2], [2, 3], [2, 4], [1, 3], [0, 2]], [[3, 2], [4, 1], [4, 3]]],
          art: eye(0.85, 1.75, 0.16) + line('M0.25,2.18q0.2,0.12 0.35,-0.04') + line('M1.6,1.6q0.35,0.4 0,0.8M2.1,1.7q0.25,0.3 0,0.6') },
      ],
    },
    {
      id: 'squares', kinds: ['square', 'square', 'long', 'small', 'small'], pictures: [
        { id: 'pencil', name: 'えんぴつ', move: 'shake', points: [[[1, 0], [2, 1], [2, 3], [0, 3], [0, 1]]],
          art: `<path d="M1,0L1.3,0.3H0.7Z" fill="${INK}"/>` + face(1, 1.65, 0.36) },
        { id: 'mug', name: 'コップ', move: 'hop', points: [[[0, 0], [2, 0], [2, 2], [0, 2]], [[2, 0], [3, 0], [3, 1], [2, 1]]],
          art: rect(2.18, 0.25, 0.5, 0.5, '#fff8e7', 0.15) + face(1, 0.9, 0.38) + line('M0.6,-0.12q-0.12,-0.14 0,-0.28M1.3,-0.12q-0.12,-0.14 0,-0.28', '#b8aecb', 0.07) },
        { id: 'train', name: 'きかんしゃ', move: 'drive', points: [[[0, 2], [1, 1], [1, 0], [2, 1], [3, 1], [3, 0], [4, 0], [4, 2]]],
          art: rect(3.2, 0.22, 0.6, 0.5, '#d5f0ff') + wheels(2, 1.4, 2.3, 3.4) + smoke(0.8, -0.05) + eye(1.4, 1.4, 0.1) + eye(1.75, 1.4, 0.1) },
        { id: 'saur', name: 'くびなが りゅう', move: 'swim', points: [[[0, 1], [1, 0], [2, 0], [2, 2], [3, 2], [4, 3], [1, 3], [1, 1]]],
          art: eye(1.2, 0.42, 0.13) + line('M0.35,0.88h0.4') + dot(1.6, 1.4, 0.1, 'white') + dot(1.7, 2.3, 0.12, 'white') + dot(2.3, 2.6, 0.12, 'white') },
        { id: 'bighouse', name: 'おおきな おうち', move: 'hop', points: [[[1, 0], [2, 0], [3, 1], [3, 2], [0, 2], [0, 1]]],
          art: rect(1.2, 1.3, 0.6, 0.68, '#b5713c') + dot(1.68, 1.66, 0.05, '#ffd66b') + rect(0.28, 1.25, 0.5, 0.4, '#d5f0ff') + rect(2.22, 1.25, 0.5, 0.4, '#d5f0ff') + round(1.5, 0.5, 0.2, '#d5f0ff') },
      ],
    },
    {
      id: 'longs', kinds: ['long', 'long', 'square', 'small', 'small'], pictures: [
        { id: 'truck', name: 'トラック', move: 'drive', points: [[[0, 0], [2, 0], [4, 2], [0, 2]]],
          art: '<path d="M2.1,0.95V0.4L2.65,0.95Z" fill="#d5f0ff" stroke="#3b3054" stroke-width="0.05"/>' + wheels(2, 0.7, 2.9) + dot(3.6, 1.75, 0.1, '#ffd66b') + face(1, 0.75, 0.36) },
        { id: 'dog', name: 'いぬ', move: 'hop', points: [[[0, 2], [1, 1], [3, 1], [4, 0], [4, 3], [3, 3], [3, 2], [2, 2], [2, 3], [1, 3], [1, 2]]],
          art: eye(1.05, 1.42, 0.13) + dot(0.12, 1.92, 0.12) + line('M0.5,1.85q0.2,0.08 0.35,-0.08') + '<ellipse cx="1.55" cy="1.5" rx="0.17" ry="0.36" fill="#8a4b20"/>' },
        { id: 'castle', name: 'おしろ', move: 'shake', points: [[[0, 1], [1, 0], [1, 2], [2, 2], [2, 0], [3, 1], [3, 3], [0, 3]]],
          art: '<path d="M1.1,3V2.6a0.4,0.4 0 0 1 0.8,0V3Z" fill="#b5713c" stroke="#3b3054" stroke-width="0.04"/>' + rect(0.3, 1.25, 0.4, 0.5, '#d5f0ff', 0.2) + rect(2.3, 1.25, 0.4, 0.5, '#d5f0ff', 0.2) },
        { id: 'chimney', name: 'えんとつの いえ', move: 'hop', points: [[[1, 0], [2, 0], [2, 1], [3, 2], [3, 3], [0, 3], [0, 2], [1, 1]]],
          art: smoke(1.4, -0.2) + rect(1.2, 2.3, 0.6, 0.68, '#b5713c') + dot(1.68, 2.66, 0.05, '#ffd66b') + rect(0.28, 2.25, 0.5, 0.4, '#d5f0ff') + rect(2.22, 2.25, 0.5, 0.4, '#d5f0ff') + round(1.5, 1.5, 0.2, '#d5f0ff') },
      ],
    },
    {
      id: 'seven', kinds: ['big', 'big', 'middle', 'square', 'slant', 'small', 'small'], pictures: [
        { id: 'car', name: 'くるま', move: 'drive', points: [[[1, 0], [3, 0], [4, 1], [5, 1], [5, 2], [0, 2], [0, 1]]],
          art: '<path d="M1.05,0.85L1.75,0.2V0.85ZM2,0.2H2.9L3.55,0.85H2Z" fill="#d5f0ff" stroke="#3b3054" stroke-width="0.05" stroke-linejoin="round"/>' + wheels(2, 1.1, 3.9) + dot(4.75, 1.35, 0.13, '#ffd66b') + smile(4.1, 1.35) },
        { id: 'whale', name: 'くじら', move: 'swim', points: [[[1, 1], [2, 0], [3, 1], [4, 2], [3, 3], [1, 3], [0, 2]], [[4, 2], [5, 1], [5, 3]]],
          art: eye(1.05, 1.85, 0.15) + line('M0.35,2.25q0.35,0.2 0.8,0') + line('M1.6,0.05q-0.05,-0.35 -0.35,-0.3M1.6,0.05q0.05,-0.35 0.35,-0.3', '#3f9fe0', 0.1) },
        { id: 'rocket', name: 'ロケット', move: 'fly', points: [[[2, 0], [3, 1], [3, 3], [4, 4], [0, 4], [1, 3], [1, 1]]],
          art: round(2, 1.55, 0.42, '#d5f0ff') + eye(1.84, 1.5, 0.09) + eye(2.16, 1.5, 0.09) + smile(2, 1.66, 0.1) + '<path d="M1.4,4.02q0.6,1 1.2,0Z" fill="#ff9d3b"/>' },
        { id: 'tiger', name: 'とら', move: 'hop', points: [[[0, 0], [1, 1], [3, 1], [4, 0], [4, 2], [3, 3], [1, 3], [0, 2]]],
          art: animal(2, 1.75, 0.6, 0.14) + whiskers(2, 2.1, 0.85) + line('M2,1.1v0.35M1.7,1.1v0.22M2.3,1.1v0.22', INK, 0.09) },
        { id: 'kite', name: 'たこ', move: 'fly', points: [[[2, 0], [4, 2], [2, 4], [0, 2]]],
          art: face(2, 1.75, 0.5) + line('M2,4q-0.35,0.25 0,0.45', '#ff5d8f', 0.1) },
        { id: 'swan', name: 'はくちょう', move: 'swim', points: [[[0, 1], [1, 0], [2, 1], [2, 2], [4, 2], [5, 1], [5, 2], [4, 3], [3, 4], [2, 4], [1, 3], [1, 1]]],
          art: eye(1.15, 0.6, 0.12) + '<path d="M0,1L0.4,0.6L0.7,1Z" fill="#ff9d3b"/>' + line('M2.3,2.6q0.6,0.6 1.3,0.1') },
      ],
    },
  ];
  return { BOXES, face };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = ShapePictures;
if (typeof window !== 'undefined') window.ShapePictures = ShapePictures;
