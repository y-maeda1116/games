/**
 * ひらがなの ゲームで共通に使う部品。ホームボタン、メロディー、できたときの お祝い。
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

  /** できたときの お祝い。ボタンを押すと閉じて onNext を呼ぶ */
  function celebrate({ emoji, title, text, button, onNext }) {
    const dialog = document.createElement('dialog');
    dialog.className = 'celebrate';
    const add = (tag, className, content, parent = dialog) => {
      const element = document.createElement(tag);
      element.className = className;
      element.textContent = content;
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

  return { setup, celebrate };
})();

window.Kids = Kids;
