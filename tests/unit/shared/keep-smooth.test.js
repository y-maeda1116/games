'use strict';

require('../../../assets/js/arena.js');

const { keepSmooth } = window.Arena;

/** cost(dpr) 秒ごとに画面がかわる端末で、しばらく動かしたあとの細かさ */
function sharpnessAfter(cost, start = 2, frames = 400) {
  const size = { dpr: start, setSharpness(value) { this.dpr = value; } };
  const watch = keepSmooth(size);
  for (let i = 0; i < frames; i++) watch(cost(size.dpr));
  return size.dpr;
}

test('間に合っている端末では、絵の細かさを変えない', () => {
  expect(sharpnessAfter(() => 1 / 60)).toBe(2);
});

test('間に合わない端末では、なめらかになるまで粗くする。1 より粗くはしない', () => {
  expect(sharpnessAfter((dpr) => (dpr > 1.5 ? 0.05 : 1 / 60))).toBe(1.5);
  expect(sharpnessAfter((dpr) => dpr * dpr * 0.05)).toBe(1);
});

test('粗くしても速くならない端末（1秒30コマの省電力など）では、元の細かさのまま', () => {
  expect(sharpnessAfter(() => 1 / 30)).toBe(2);
});

test('別タブから戻ったときの長い間かくは数えない', () => {
  let frame = 0;
  expect(sharpnessAfter(() => (frame++ % 20 === 0 ? 5 : 1 / 60))).toBe(2);
});
