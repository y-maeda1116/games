#!/usr/bin/env node
'use strict';

/**
 * sw.js の「事前キャッシュ一覧」と「ビルドID」を生成・検証するスクリプト。
 *
 * main への push 時にデプロイ用ワークフロー（.github/workflows/deploy.yml）が
 *   npm run sw:update
 * を実行して sw.js の自動生成ブロックを更新してから公開するため、手で実行してコミットする必要はない。
 * ローカルでオフライン動作を確かめるときだけ手で実行する。`npm run sw:check` で最新かどうかを確認できる。
 *
 * ビルドID は事前キャッシュ対象ファイルと sw.js 本体のロジックから計算したハッシュで、
 * 内容が変わるとキャッシュ名（kids-games-<ビルドID>）が変わり、デプロイ後に古い
 * ファイルが配信され続けることを防ぐ。
 */

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SW_FILENAME = 'sw.js';
const BEGIN = '// BEGIN AUTO-GENERATED (scripts/sw-manifest.js) - do not edit by hand';
const END = '// END AUTO-GENERATED';

const ROOT_FILES = ['index.html', 'manifest.json', 'favicon.svg', 'favicon-simple.svg', 'favicon-16x16.png', 'apple-touch-icon.svg'];
const GAME_FILE_PATTERN = /\.(html|js|css)$/;

const toPosix = (p) => p.split(path.sep).join('/');

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const full = path.join(dir, entry.name);
  return entry.isDirectory() ? walk(full) : [full];
});

/** 事前キャッシュするファイル（リポジトリルートからの相対パス、ソート済み） */
const collectFiles = (root = ROOT) => {
  const files = ROOT_FILES.filter((f) => fs.existsSync(path.join(root, f)));
  const gamesDir = path.join(root, 'games');
  fs.readdirSync(gamesDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .forEach((d) => {
      fs.readdirSync(path.join(gamesDir, d.name))
        .filter((name) => GAME_FILE_PATTERN.test(name))
        .forEach((name) => files.push(`games/${d.name}/${name}`));
    });
  walk(path.join(root, 'parents')).forEach((f) => files.push(toPosix(path.relative(root, f))));
  walk(path.join(root, 'assets')).forEach((f) => files.push(toPosix(path.relative(root, f))));
  return [...new Set(files)].sort();
};

/** 各ゲームと おうちのひとページの フォルダ URL（./games/xxx/ と ./parents/）。ナビゲーションで index.html を省略されても一致させる */
const collectPageDirs = (root = ROOT) => [...fs.readdirSync(path.join(root, 'games'), { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => `./games/${d.name}/`)
  .sort(), './parents/'];

const buildUrls = (root = ROOT) => ['./', ...collectPageDirs(root), ...collectFiles(root).map((f) => `./${f}`)];

const splitSw = (source) => {
  const start = source.indexOf(BEGIN);
  const end = source.indexOf(END);
  if (start === -1 || end === -1 || end < start) {
    throw new Error('sw.js に自動生成ブロック（BEGIN/END コメント）が見つかりません');
  }
  return { head: source.slice(0, start), tail: source.slice(end + END.length) };
};

const computeBuildId = (root = ROOT, swSource = fs.readFileSync(path.join(root, SW_FILENAME), 'utf8')) => {
  const { head, tail } = splitSw(swSource);
  const hash = crypto.createHash('sha256');
  hash.update(head);
  hash.update(tail);
  collectFiles(root).forEach((file) => {
    hash.update(`\0${file}\0`);
    hash.update(fs.readFileSync(path.join(root, file)));
  });
  return hash.digest('hex').slice(0, 12);
};

const renderBlock = (buildId, urls) => [
  BEGIN,
  `const BUILD_ID = '${buildId}';`,
  'const PRECACHE_URLS = [',
  ...urls.map((u) => `  '${u}',`),
  '];',
  END,
].join('\n');

/** 期待される sw.js の全文を返す */
const renderSw = (root = ROOT) => {
  const current = fs.readFileSync(path.join(root, SW_FILENAME), 'utf8');
  const { head, tail } = splitSw(current);
  return `${head}${renderBlock(computeBuildId(root, current), buildUrls(root))}${tail}`;
};

const isUpToDate = (root = ROOT) => fs.readFileSync(path.join(root, SW_FILENAME), 'utf8') === renderSw(root);

const update = (root = ROOT) => {
  fs.writeFileSync(path.join(root, SW_FILENAME), renderSw(root));
};

module.exports = { collectFiles, collectPageDirs, buildUrls, computeBuildId, renderSw, isUpToDate, update, BEGIN, END };

if (require.main === module) {
  if (process.argv.includes('--check')) {
    if (isUpToDate()) {
      console.log('sw.js は最新です');
    } else {
      console.error('sw.js の事前キャッシュ一覧/ビルドID が古くなっています。`npm run sw:update` を実行してください。');
      process.exit(1);
    }
  } else {
    update();
    console.log('sw.js を更新しました');
  }
}
