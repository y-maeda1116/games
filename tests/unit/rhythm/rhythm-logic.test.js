/**
 * @jest-environment node
 */
'use strict';

const Logic = require('../../../games/rhythm/logic');

const DT = 1 / 60;
const levels = [...Logic.LEVELS.keys()];
const cases = Logic.SONGS.flatMap((song) => levels.map((level) => [song.name, level, song]));

/** さいごまで すすめる。onStep は1こまごとに呼ぶ */
function run(play, onStep = () => {}) {
  const heard = [];
  while (!Logic.isOver(play)) {
    heard.push(...Logic.advance(play, DT).played);
    onStep(heard);
  }
  return heard;
}

describe('きょくの楽譜', () => {
  test.each(Logic.SONGS.map((s) => [s.name, s]))('%s: どの行も4拍でわりきれ、知っている音だけを使う', (_, song) => {
    song.lines.forEach((line) => {
      const beats = Logic.parse({ lines: [line] }).reduce((sum, n) => sum + n.beats, 0);
      expect([line, beats % 4]).toEqual([line, 0]);
    });
    Logic.parse(song).forEach((n) => expect(Logic.PITCHES.has(n.pitch)).toBe(true));
  });
});

describe('えんそう', () => {
  test.each(cases)('%s（%s）: 時間どおりにタッチすると ぜんぶ鳴って ほし3つ', (_, level, song) => {
    const play = Logic.createPlay(song, level);
    const heard = run(play, (list) => {
      play.notes.filter((n) => n.state === 'wait' && n.time <= play.now).forEach((n) => list.push(Logic.hit(play, n.lane)));
    });
    // じどうの音も あわせて、メロディーが順番どおりに1つも欠けない
    expect(heard.map((n) => n.hz)).toEqual(play.notes.map((n) => n.hz));
    expect(Logic.result(play).stars).toBe(3);
  });

  test.each(cases)('%s（%s）: どのレーンにも音符が出る', (_, level, song) => {
    const play = Logic.createPlay(song, level);
    const lanes = new Set(play.notes.filter((n) => n.state === 'wait').map((n) => n.lane));
    expect([...lanes].sort()).toEqual([...Array(play.level.lanes).keys()]);
  });

  test('1回もタッチしなくても、さいごまで進んで ほしが1つもらえる', () => {
    const play = Logic.createPlay(Logic.SONGS[0], 'easy');
    run(play);
    expect(Logic.result(play)).toMatchObject({ hits: 0, stars: 1 });
  });

  test('早すぎるタッチと ちがうレーンのタッチは、何も変えない', () => {
    const play = Logic.createPlay(Logic.SONGS[0], 'easy');
    const [first] = play.notes;
    expect(Logic.hit(play, first.lane)).toBeNull();
    while (play.now < first.time) Logic.advance(play, DT);
    expect(Logic.hit(play, 1 - first.lane)).toBeNull();
    expect(Logic.hit(play, first.lane)).toBe(first);
    expect(Logic.hit(play, first.lane)).toBeNull(); // 同じ音符は1回だけ
  });
});
