/**
 * ひらがなの ゲームで共通に使う部品。ホームボタン、メロディー、画面の部品、読み上げ、できたときの お祝い。
 * 音は arena.js の createSound を使うので、arena.js を先に読み込むこと。
 */
const Kids = (() => {
  const CONFETTI = ['🎉', '⭐', '🌸', '🎈', '✨', '💛'];

  /** ホームボタンと音のボタンをつなぎ、音を鳴らす関数を返す */
  function setup() {
    document.getElementById('homeButton').addEventListener('click', () => {
      window.location.href = '../../index.html';
    });
    const sound = window.Arena.createSound(document.getElementById('soundButton'));
    return {
      sound,
      tune: (...notes) => notes.forEach((n, i) => setTimeout(() => sound(n, n, 0.18), i * 120)),
    };
  }

  // ---- 画面の部品 ----

  /** 要素を作る。html には ゲームの中で作った文字だけを渡し、子供が入れた文字は渡さないこと */
  function make(tag, className, html = '') {
    const element = document.createElement(tag);
    element.className = className;
    element.innerHTML = html;
    return element;
  }
  /** 文字だけの要素を作る */
  function makeText(tag, className, text = '') {
    const element = make(tag, className);
    element.textContent = text;
    return element;
  }
  /** ボタンを作る。絵だけのボタンには、読み上げ用の名前（label）を付ける */
  function makeButton(className, html, label, onTap) {
    const element = make('button', className, html);
    element.type = 'button';
    if (label) element.setAttribute('aria-label', label);
    if (onTap) element.addEventListener('click', onTap);
    return element;
  }

  /** 画面を切りかえる。どの画面を見せるかは、style.css が body の data-screen で決める */
  function showScreen(name) {
    window.speechSynthesis?.cancel();
    document.body.dataset.screen = name;
    window.scrollTo(0, 0);
  }

  /** className の アニメーションを はじめから やりなおす */
  function replay(element, className) {
    element.classList.remove(className);
    void element.offsetWidth; // ここで いちど えがかせないと、つづけて動かせない
    element.classList.add(className);
  }

  // ---- 読み上げ（ブラウザについている機能だけを使う） ----

  const japaneseVoice = () => window.speechSynthesis?.getVoices().find((voice) => voice.lang.startsWith('ja'));

  /** 日本語の声がない端末では なにもしない */
  function speak(text) {
    const voice = japaneseVoice();
    if (!voice) return;
    window.speechSynthesis.cancel();
    const words = new SpeechSynthesisUtterance(text);
    words.lang = 'ja-JP';
    words.voice = voice;
    words.rate = 0.85;
    window.speechSynthesis.speak(words);
  }
  /** 自動で読むとき用。音を消しているときは読まない */
  function speakUnlessMuted(text) {
    if (document.getElementById('soundButton').getAttribute('aria-pressed') === 'true') speak(text);
  }
  /** 読み上げボタン。押すと textOf() を読む。日本語の声がない端末ではボタンを出さない */
  function setupSpeakButton(button, textOf) {
    const update = () => { button.hidden = !japaneseVoice(); };
    update();
    window.speechSynthesis?.addEventListener?.('voiceschanged', update);
    button.addEventListener('click', () => speak(textOf()));
  }

  // ---- お祝い ----

  /** できたときの お祝い。ボタンを押すと閉じて onNext を呼ぶ */
  function celebrate({ emoji, title, text, button, onNext }) {
    const dialog = document.createElement('dialog');
    dialog.className = 'celebrate';
    const add = (tag, className, text, parent = dialog) => {
      const element = makeText(tag, className, text);
      parent.append(element);
      return element;
    };
    const confetti = add('div', 'confetti', '');
    confetti.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 18; i++) {
      const piece = add('span', '', CONFETTI.at(i % CONFETTI.length), confetti);
      piece.style.left = `${(i * 37) % 100}%`;
      piece.style.animationDelay = `${(i % 6) * 0.15}s`;
    }
    add('div', 'celebrate-emoji', emoji);
    add('h2', '', title);
    add('p', '', text);
    add('button', 'kids-button', button).addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      dialog.remove();
      onNext();
    });
    document.body.append(dialog);
    dialog.showModal();
    window.PlayLog?.finish(); // さいごまで あそんだ しるし
  }

  return { setup, make, makeText, makeButton, showScreen, replay, speak, speakUnlessMuted, setupSpeakButton, celebrate };
})();

window.Kids = Kids;
