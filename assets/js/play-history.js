/**
 * おうちのひとページ（parents/）のための記録: いつ・どのゲームを・どれだけ遊び、問題が1回でできたか。
 * 書くのは play-log.js、読んでまとめるのは parents/logic.js。DOM に依存しない。
 * 保存は players.js を通し、子供ごとに分かれる。端末の外には送らない。
 *
 * 保存の形: { v: 1, since: 記録をはじめた日,
 *   days: { 日: { ゲーム: 秒 } }        … 新しい KEEP_DAYS 日ぶんだけ
 *   games: { ゲーム: [秒の合計, さいごの日] },
 *   skills: { 分野: '1011' } }           … 1回でできたら 1、まちがえてからできたら 0。新しい RECENT 回ぶんだけ
 * 日付は 'YYYY-MM-DD' の文字列で受け取る。
 */
const PlayHistory = (() => {
  const SAVE_KEY = 'playHistory';
  const KEEP_DAYS = 14; // ページで見せるのは7日
  const RECENT = 20;

  const isDay = (d) => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d);
  const isSeconds = (n) => Number.isInteger(n) && n > 0;
  const entries = (value) => (value && typeof value === 'object' && !Array.isArray(value) ? Object.entries(value) : []);

  /** 保存した文字列から戻す。こわれている所だけ捨てる */
  function restore(text) {
    const state = { since: null, days: new Map(), games: new Map(), skills: new Map() };
    let saved;
    try { saved = JSON.parse(text); } catch { return state; }
    if (!saved || typeof saved !== 'object' || saved.v !== 1) return state;
    if (isDay(saved.since)) state.since = saved.since;
    for (const [day, games] of entries(saved.days)) {
      const played = entries(games).filter(([, seconds]) => isSeconds(seconds));
      if (isDay(day) && played.length > 0) state.days.set(day, new Map(played));
    }
    for (const [game, row] of entries(saved.games)) {
      if (Array.isArray(row) && isSeconds(row[0]) && isDay(row[1])) state.games.set(game, { seconds: row[0], last: row[1] });
    }
    for (const [skill, recent] of entries(saved.skills)) {
      if (typeof recent === 'string' && /^[01]+$/.test(recent)) state.skills.set(skill, recent.slice(-RECENT));
    }
    return state;
  }

  const serialize = ({ since, days, games, skills }) => JSON.stringify({
    v: 1,
    since,
    days: Object.fromEntries([...days].map(([day, played]) => [day, Object.fromEntries(played)])),
    games: Object.fromEntries([...games].map(([game, { seconds, last }]) => [game, [seconds, last]])),
    skills: Object.fromEntries(skills),
  });

  function addTime(state, game, seconds, day) {
    state.since ??= day;
    const today = state.days.get(day) ?? new Map();
    today.set(game, (today.get(game) ?? 0) + seconds);
    state.days.set(day, today);
    state.days = new Map([...state.days].sort(([a], [b]) => (a < b ? -1 : 1)).slice(-KEEP_DAYS));
    state.games.set(game, { seconds: (state.games.get(game)?.seconds ?? 0) + seconds, last: day });
  }

  function addAnswer(state, skill, firstTry, day) {
    state.since ??= day;
    state.skills.set(skill, `${state.skills.get(skill) ?? ''}${firstTry ? 1 : 0}`.slice(-RECENT));
  }

  return { SAVE_KEY, KEEP_DAYS, RECENT, restore, serialize, addTime, addAnswer };
})();

// CommonJS export for Jest
if (typeof module !== 'undefined' && module.exports) module.exports = PlayHistory;
else window.PlayHistory = PlayHistory;
