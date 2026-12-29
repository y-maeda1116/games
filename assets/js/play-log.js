/**
 * 「あそんだ」を見つけて、スタンプと きょうの ぼうけんに しるしをつける。
 * players.js・adventure.js・play-history.js を先に読み込むこと。
 *
 * ゲームを さいごまで やったとき（finish）か、さわりながら PLAY_SECONDS 秒あそんだとき、1回だけ しるしがつく。
 * 開いただけでは つかない。
 * おうちのひとページのために、さわりながら あそんだ時間と、問題が1回でできたか（answer）も残す。
 * 2人以上で使っているときは、だれの記録で遊ぶかを はじめに少しの間だけ見せる。
 */
const PlayLog = (() => {
  const Adventure = window.Adventure;
  const History = window.PlayHistory;
  const PLAY_SECONDS = 40;
  const SAVE_SECONDS = 10; // あそんだ時間を ほぞんする間かく
  const THINK_SECONDS = 15; // さいごに さわってから これだけの間は、かんがえている時間として数える
  const TEXTS = {
    ja: {
      who: (player) => `${player}\nの ばんだよ！`,
      stamp: '💮 スタンプを おしたよ！',
      step: (done, all) => `💮 きょうの ぼうけん\n${done} / ${all} できたよ！`,
      chest: '🎁 たからばこが あくよ！\n🏠 で もどって タッチしてね',
    },
    en: {
      who: (player) => `${player}\nis playing!`,
      stamp: '💮 You got a stamp!',
      step: (done, all) => `💮 Today's adventure\n${done} / ${all} done!`,
      chest: '🎁 Your treasure chest is ready!\nTap 🏠 to go and open it',
    },
  };
  const game = window.location.pathname.match(/\/games\/([^/]+)\/(?:index\.html)?$/)?.[1];

  let seconds = 0;
  let lastTouch = -Infinity;
  let logged = false;
  let unsaved = 0; // まだ ほぞんしていない秒数

  function toast(text) {
    const box = document.createElement('div');
    box.className = 'play-toast';
    box.setAttribute('role', 'status');
    box.textContent = text;
    document.body.append(box);
    // お祝いの画面が出ていても、その上に見えるようにする
    if (box.showPopover) {
      box.popover = 'manual';
      box.showPopover();
    }
    setTimeout(() => box.remove(), 4000);
  }

  const texts = () => (window.Players.isEnglish() ? TEXTS.en : TEXTS.ja);

  function finish() {
    if (logged || !game) return;
    logged = true;
    const newStamp = Adventure.addStamp(game);
    const state = Adventure.load();
    if (Adventure.play(state, game)) {
      Adventure.save(state);
      toast(Adventure.isComplete(state) ? texts().chest : texts().step(state.done.length, state.games.length));
    } else if (newStamp) {
      toast(texts().stamp);
    }
  }

  /** おうちのひとページの記録を かきかえる。ほかのタブの分を消さないように、毎回よみなおす */
  function record(change) {
    if (!game) return;
    try {
      const history = History.restore(window.Players.getItem(History.SAVE_KEY));
      change(history, Adventure.dayOf(new Date()));
      window.Players.setItem(History.SAVE_KEY, History.serialize(history));
    } catch { /* 保存できなくても遊べる */ }
  }
  function saveTime() {
    if (unsaved === 0) return;
    const played = unsaved;
    unsaved = 0;
    record((history, day) => History.addTime(history, game, played, day));
  }
  /** 問題が1つ できたとき。skill は parents/logic.js の SKILLS の id */
  const answer = (skill, firstTry) => record((history, day) => History.addAnswer(history, skill, firstTry, day));

  const touch = () => { lastTouch = Date.now(); };
  // touchstart は、iPhone の Safari で ボタンの :active（押したときの へこみ）を効かせるためにも いる
  ['pointerdown', 'pointermove', 'keydown', 'touchstart'].forEach((type) => window.addEventListener(type, touch, { capture: true, passive: true }));
  setInterval(() => {
    if (document.hidden || Date.now() - lastTouch > THINK_SECONDS * 1000) return;
    seconds += 1;
    unsaved += 1;
    if (unsaved >= SAVE_SECONDS) saveTime();
    if (seconds >= PLAY_SECONDS) finish();
  }, 1000);
  window.addEventListener('pagehide', saveTime);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveTime(); });

  if (game && window.Players.active().length > 1) toast(texts().who(window.Players.labelOf(window.Players.current())));

  return { finish, answer };
})();

window.PlayLog = PlayLog;
