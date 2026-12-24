/**
 * ロボットと 札の絵（SVG の文字列）。ロボットは 上から見た形で、うえ向きが基本。
 * みぎ手は あか、ひだり手は あお。どちらを向いていても「みぎ＝あかい手のほう」で分かる。
 */
const RobotArt = (() => {
  // need: この数だけ おうちに着くと なかまになる
  const LOOKS = [
    { name: 'ロボ', color: '#8fd3f4', hat: '', need: 0 },
    { name: 'はなロボ', color: '#ffb9dc', hat: '🌸', need: 2 },
    { name: 'ほしロボ', color: '#ffe08a', hat: '⭐', need: 4 },
    { name: 'はっぱロボ', color: '#b5e48c', hat: '🍀', need: 7 },
    { name: 'いちごロボ', color: '#ffb3a7', hat: '🍓', need: 10 },
    { name: 'ねこロボ', color: '#ffd0a1', hat: '🐱', need: 14 },
    { name: 'きのこロボ', color: '#e8c99a', hat: '🍄', need: 18 },
    { name: 'おばけロボ', color: '#c9b6ff', hat: '👻', need: 23 },
    { name: 'きょうりゅうロボ', color: '#9be3c0', hat: '🦖', need: 28 },
    { name: 'おうさまロボ', color: '#ffd166', hat: '👑', need: 35 },
  ];

  const robot = ({ color, hat }) => `<svg viewBox="0 0 100 100" aria-hidden="true">
    <rect x="22" y="70" width="18" height="20" rx="7" fill="#6b6485"/><rect x="60" y="70" width="18" height="20" rx="7" fill="#6b6485"/>
    <path d="M22 52 Q6 48 9 32" fill="none" stroke="#6b6485" stroke-width="7" stroke-linecap="round"/>
    <path d="M78 52 Q94 48 91 32" fill="none" stroke="#6b6485" stroke-width="7" stroke-linecap="round"/>
    <circle cx="10" cy="30" r="10" fill="#2f7de1" stroke="white" stroke-width="2"/>
    <circle cx="90" cy="30" r="10" fill="#e5383b" stroke="white" stroke-width="2"/>
    <rect x="19" y="18" width="62" height="64" rx="20" fill="${color}" stroke="#3b3054" stroke-width="4"/>
    <rect x="25" y="23" width="50" height="25" rx="12" fill="#3b3054"/>
    <circle cx="38" cy="33" r="7" fill="white"/><circle cx="62" cy="33" r="7" fill="white"/>
    <circle cx="38" cy="31" r="3.5" fill="#3b3054"/><circle cx="62" cy="31" r="3.5" fill="#3b3054"/>
    <path d="M43 42 Q50 47 57 42" fill="none" stroke="white" stroke-width="3" stroke-linecap="round"/>
    ${hat ? `<text x="50" y="77" font-size="30" text-anchor="middle">${hat}</text>` : '<circle cx="50" cy="65" r="7" fill="#ffd66b" stroke="#3b3054" stroke-width="3"/>'}
  </svg>`;

  // その場で まわることが分かるように、輪になった矢印にする
  const turn = (color, flip) => `<svg viewBox="0 0 40 40" aria-hidden="true"><g${flip ? ' transform="matrix(-1 0 0 1 40 0)"' : ''}>
    <path d="M9 29 A13 13 0 1 1 31 23" fill="none" stroke="${color}" stroke-width="6" stroke-linecap="round"/>
    <path d="M22 21 L39 21 L31 33 Z" fill="${color}"/></g></svg>`;

  const CARDS = new Map([
    ['left', { label: 'ひだり', icon: turn('#2f7de1', true) }],
    ['go', { label: 'まえ', icon: '<span aria-hidden="true">👣</span>' }],
    ['jump', { label: 'とぶ', icon: '<span aria-hidden="true">🐸</span>' }],
    ['right', { label: 'みぎ', icon: turn('#e5383b', false) }],
  ]);

  return { LOOKS, CARDS, robot };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = RobotArt;
else window.RobotArt = RobotArt;
