/**
 * にほんちずパズルのルール。地図の形の計算、はめる所の判定、クイズの問題づくり。
 * DOM には依存しない（ユニットテストから直接読み込める）。
 */
const MapLogic = (() => {
  const isNode = typeof module !== 'undefined' && module.exports;
  const { shuffle } = isNode ? require('../../assets/js/dice') : window.Dice;
  const Shapes = isNode ? require('./shapes') : window.MapShapes;
  const { LIST, REGIONS } = isNode ? require('./prefectures') : window.MapPrefectures;

  const parse = (text) => text.split('|').map((ring) => ring.split(' ').map((point) => point.split(',').map(Number)));

  /** 点のならびを ぜんぶ かこむ四角 */
  function boxOf(points) {
    const xs = points.map(([x]) => x);
    const ys = points.map(([, y]) => y);
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
  }

  const areaOf = (ring) => Math.abs(ring.reduce((sum, [x, y], i) => {
    const [nx, ny] = ring.at(i - 1);
    return sum + nx * y - x * ny;
  }, 0) / 2);

  const pathOf = (rings) => rings.map((ring) => `M${ring.map((point) => point.join(' ')).join('L')}Z`).join('');

  /** shapes.js の形の文字を SVG の path にする */
  const pathFrom = (text) => pathOf(parse(text));

  /** 点が形の中に入っているか */
  const inside = (rings, [px, py]) => rings.some((ring) => ring.reduce((odd, [x, y], i) => {
    const [qx, qy] = ring.at(i - 1);
    const crosses = (y > py) !== (qy > py) && px < ((qx - x) * (py - y)) / (qy - y) + x;
    return crosses ? !odd : odd;
  }, false));

  /** 点から 線分 a-b までの きょり */
  function distance([px, py], [ax, ay], [bx, by]) {
    const [dx, dy] = [bx - ax, by - ay];
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(px - ax - t * dx, py - ay - t * dy);
  }

  /** 形の まん中。曲がった形の県でも 海に出ないように、ふちから じゅうぶん はなれた所の中から えらぶ */
  function middleOf(ring) {
    const { x, y, w, h } = boxOf(ring);
    const steps = Array.from({ length: 19 }, (_, i) => (i + 1) / 20);
    const spots = steps.flatMap((i) => steps.map((j) => [x + w * i, y + h * j]))
      .filter((point) => inside([ring], point))
      .map((point) => ({
        point,
        room: Math.min(...ring.map((corner, i) => distance(point, corner, ring.at(i - 1)))),
        off: Math.hypot(point[0] - x - w / 2, point[1] - y - h / 2),
      }));
    const widest = Math.max(...spots.map((spot) => spot.room));
    return spots.filter((spot) => spot.room >= widest * 0.6).reduce((a, b) => (b.off < a.off ? b : a)).point;
  }

  const prefectures = LIST.map((entry, i) => {
    const rings = parse(Shapes.SHAPES.at(i));
    // 島が多い県でも、いちばん大きな所の まん中に絵が のるようにする
    const largest = rings.reduce((a, b) => (areaOf(b) > areaOf(a) ? b : a));
    const main = boxOf(largest);
    let center = null;
    return {
      ...entry,
      color: Shapes.COLORS.at(i),
      rings,
      path: pathOf(rings),
      box: boxOf(rings.flat()),
      main,
      // 47県ぶんを開くときに計算すると、古いスマホで待たせる。つかう県だけ、はじめて つかうときに計算する
      get center() {
        center ??= middleOf(largest);
        return center;
      },
    };
  });

  const prefecture = (code) => prefectures.at(code - 1);
  const region = (id) => REGIONS.find((r) => r.id === id);

  /** その都道府県が ぜんぶ入る地図の わく [x, y, よこ, たて] */
  function viewBox(codes) {
    const corners = codes.flatMap((code) => {
      const { x, y, w, h } = prefecture(code).box;
      return [[x, y], [x + w, y + h]];
    });
    const [ix, iy, iw, ih] = Shapes.INSET;
    if (codes.includes(47)) corners.push([ix, iy], [ix + iw, iy + ih]);
    const { x, y, w, h } = boxOf(corners);
    const pad = Math.max(w, h) * 0.03;
    return [x - pad, y - pad, w + pad * 2, h + pad * 2];
  }

  /**
   * ピースを point に置いたとき、はまるか。reach は「ゆびの太さ」を地図の長さに直したもの。
   * 小さな県でも指で はめられるように、まん中から reach までは はまることにする。
   */
  function fits(code, point, reach) {
    const { rings, main, center } = prefecture(code);
    const near = Math.max(reach, Math.min(main.w, main.h) * 0.4);
    return inside(rings, point) || Math.hypot(point[0] - center[0], point[1] - center[1]) <= near;
  }

  /** 置いた所から見て、正しい所は どっちか */
  function direction(code, point) {
    const { center } = prefecture(code);
    const dx = center[0] - point[0];
    const dy = center[1] - point[1];
    if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'みぎ' : 'ひだり';
    return dy > 0 ? 'した' : 'うえ';
  }

  /**
   * クイズを count もん つくる。答えは codes から、まちがいの えらぶものも codes から出す（3つ以上いる）。
   * famous は「ゆうめいな ものから 県をあてる」、place は「ひかった所の 県をあてる」。
   */
  function createQuiz(codes, count, rng = Math.random) {
    return shuffle(codes, rng).slice(0, count).map((answer, i) => ({
      type: i % 2 === 0 ? 'famous' : 'place',
      answer,
      choices: shuffle([answer, ...shuffle(codes.filter((c) => c !== answer), rng).slice(0, 2)], rng),
    }));
  }

  return { prefectures, prefecture, region, REGIONS, viewBox, pathFrom, inside, fits, direction, shuffle, createQuiz };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = MapLogic;
if (typeof window !== 'undefined') window.MapLogic = MapLogic;
