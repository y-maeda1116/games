'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../../..');

/**
 * ゲームの index.html の body を jsdom に載せ、script を読み込んで DOMContentLoaded 相当を走らせる。
 * くじ引き（assets/js/dice.js）は どのゲームの script.js も使えるように、先に読み込む。
 * 読み込みのたびに新しい盤から始まる（前の読み込みのイベントは残さない）。
 */
function loadGame(gameDir, scripts) {
  const html = fs.readFileSync(path.join(ROOT, 'games', gameDir, 'index.html'), 'utf8');
  const body = html.match(/<body[^>]*>([\s\S]*)<\/body>/)[1].replace(/<script[\s\S]*?<\/script>/g, '');
  document.body.innerHTML = body;

  const callbacks = [];
  const original = document.addEventListener;
  document.addEventListener = (type, cb, ...rest) => {
    if (type === 'DOMContentLoaded') callbacks.push(cb);
    else original.call(document, type, cb, ...rest);
  };
  try {
    jest.isolateModules(() => {
      window.Dice = require('../../../assets/js/dice');
      // eslint-disable-next-line security/detect-non-literal-require -- テストが渡す固定のゲームスクリプトだけを読み込む（外部入力は使わない）
      for (const s of scripts) require(path.join(ROOT, 'games', gameDir, s));
    });
  } finally {
    document.addEventListener = original;
  }
  callbacks.forEach((cb) => cb());
}

module.exports = { loadGame };
