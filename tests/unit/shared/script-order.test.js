/**
 * どのページも、使う共通ファイルを 先に読み込んでいるか。
 * 足りないと 画面が うごかないが、ゲームごとの単体テストは logic.js だけを読むので 気づけない。
 */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../../..');
const SHARED = [
  // `window.Kids ? …` のように、なくても動く書き方は のぞく
  [/window\.Dice\b/, 'dice.js'],
  [/window\.Kids\b(?!\?\.| \?)/, 'kids.js'],
  [/window\.Arena\b/, 'arena.js'],
  [/window\.Players\b/, 'players.js'],
];
const pages = [...fs.readdirSync(path.join(ROOT, 'games')).map((game) => `games/${game}`), 'parents'];

test.each(pages)('%s は 使う共通ファイルを 先に読み込む', (page) => {
  const html = fs.readFileSync(path.join(ROOT, page, 'index.html'), 'utf8');
  const files = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => path.resolve(ROOT, page, m[1]));
  files.forEach((file, i) => {
    const source = fs.readFileSync(file, 'utf8');
    const loaded = files.slice(0, i + 1).map((f) => path.basename(f));
    for (const [use, shared] of SHARED) {
      if (use.test(source)) expect(loaded).toContain(shared);
    }
  });
});
