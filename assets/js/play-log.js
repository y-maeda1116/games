/**
 * 「あそんだ」を見つけて、スタンプと きょうの ぼうけんに しるしをつける。players.js と adventure.js を先に読み込むこと。
 *
 * ゲームを さいごまで やったとき（finish）か、さわりながら PLAY_SECONDS 秒あそんだとき、1回だけ しるしがつく。
 * 開いただけでは つかない。
 * 2人以上で使っているときは、だれの記録で遊ぶかを はじめに少しの間だけ見せる。
 */
const PlayLog = (() => {
  const Adventure = window.Adventure;
  const PLAY_SECONDS = 40;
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
    clearInterval(timer);
    const newStamp = Adventure.addStamp(game);
    const state = Adventure.load();
    if (Adventure.play(state, game)) {
      Adventure.save(state);
      toast(Adventure.isComplete(state) ? texts().chest : texts().step(state.done.length, state.games.length));
    } else if (newStamp) {
      toast(texts().stamp);
    }
  }

  const touch = () => { lastTouch = Date.now(); };
  ['pointerdown', 'pointermove', 'keydown'].forEach((type) => window.addEventListener(type, touch, { capture: true, passive: true }));
  const timer = setInterval(() => {
    if (document.hidden || Date.now() - lastTouch > THINK_SECONDS * 1000) return;
    seconds += 1;
    if (seconds >= PLAY_SECONDS) finish();
  }, 1000);

  if (game && window.Players.active().length > 1) toast(texts().who(window.Players.labelOf(window.Players.current())));

  return { finish };
})();

window.PlayLog = PlayLog;
