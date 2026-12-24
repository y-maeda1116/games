/**
 * @jest-environment node
 */
'use strict';

const Logic = require('../../../games/whack_a_mole/logic');
const { seededRng } = require('../helpers/seeded-rng');

const DT = 1 / 30;
const cases = ['moles', 'letters', 'sums'].flatMap((mode) => [...Logic.LEVELS.keys()].map((level) => [mode, level]));

/** もんだいの文だけを読んで、正しい ふだを もとめる（logic.js の answer は見ない） */
function solve(text, level) {
  const letter = text.match(/「(.)」/);
  if (letter) return level === 'hard' ? String.fromCodePoint(letter[1].codePointAt(0) + 0x60) : letter[1];
  const [, a, sign, b] = text.match(/^(\d+) (＋|−) (\d+) は？$/);
  return String(sign === '＋' ? Number(a) + Number(b) : Number(a) - Number(b));
}

describe.each(cases)('%s（%s）', (mode, level) => {
  test('正しい もぐらを たたき続けると 点が入り、45秒で おわる', () => {
    for (let seed = 0; seed < 20; seed++) {
      const game = Logic.createGame(mode, level, seededRng(seed));
      let points = 0;
      let steps = 0;
      let noAnswer = 0;
      let longest = 0;
      let same = false;
      while (!Logic.isOver(game)) {
        Logic.advance(game, DT);
        steps++;
        const up = game.moles.flatMap((m, i) => (m ? [{ ...m, i }] : []));
        if (game.question) {
          // 同じ ふだは いちどに2つ出ない
          same = same || new Set(up.map((m) => m.label)).size < up.length || up.some((m) => !m.label);
        }
        const target = up.find((m) => !game.question || m.label === solve(game.question.text, level));
        noAnswer = target ? 0 : noAnswer + DT;
        // 正解の もぐらが ずっと出ないことはない
        longest = Math.max(longest, noAnswer);
        if (target && steps % 15 === 0 && !Logic.isOver(game)) {
          const result = Logic.whack(game, target.i);
          expect(result.kind).toBe('hit');
          points += result.points;
        }
      }
      expect(Math.abs(steps - 45 * 30)).toBeLessThanOrEqual(1);
      expect(same).toBe(false);
      expect(longest).toBeLessThan(3);
      expect(game.score).toBe(points);
      expect(points).toBeGreaterThan(10);
    }
  });
});

test('ちがう もぐらと 何もない あなは、点を へらさず もんだいも変えない', () => {
  const game = Logic.createGame('letters', 'medium', seededRng(1));
  while (game.moles.filter(Boolean).length < 2) Logic.advance(game, DT);
  const { question } = game;
  const wrong = game.moles.findIndex((m) => m && m.label !== question.answer);
  expect(Logic.whack(game, wrong)).toMatchObject({ kind: 'other', label: game.moles.at(wrong).label });
  expect(Logic.whack(game, game.moles.indexOf(null)).kind).toBe('empty');
  expect(game.score).toBe(0);
  expect(game.question).toBe(question);
});
