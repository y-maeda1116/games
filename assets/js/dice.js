/**
 * くじ引き: ならびから えらぶ・まぜる。もとの ならびは かえない。DOM に依存しない。
 * rng は 0 以上 1 未満を返す関数。テストでは 種から決まる乱数を渡すと、いつも同じ結果になる。
 *
 * learning_quiz/questions.js は使わない。種から きょうの問題を決めているので、まぜ方が変わると問題も変わるため。
 */
const Dice = (() => {
  const below = (count, rng) => Math.floor(rng() * count);

  /** 1つ えらぶ。からっぽなら undefined */
  const pick = (list, rng = Math.random) => list.at(below(list.length, rng));

  /** かさならないように count こ えらぶ。たりなければ あるだけ */
  function sample(list, count, rng = Math.random) {
    const rest = [...list];
    return Array.from({ length: Math.min(count, rest.length) }, () => rest.splice(below(rest.length, rng), 1)[0]);
  }

  /** まぜた あたらしい ならび（Fisher-Yates） */
  function shuffle(list, rng = Math.random) {
    const result = [...list];
    for (let i = result.length - 1; i > 0; i--) {
      const j = below(i + 1, rng);
      const [taken] = result.splice(i, 1, result.at(j));
      result.splice(j, 1, taken);
    }
    return result;
  }

  return { pick, sample, shuffle };
})();

// CommonJS export for Jest
if (typeof module !== 'undefined' && module.exports) module.exports = Dice;
else window.Dice = Dice;
