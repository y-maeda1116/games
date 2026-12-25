#!/usr/bin/env node
'use strict';

/**
 * 公開するファイルを _site/ に そろえるスクリプト（npm run site:build）。
 * main への push 時に .github/workflows/deploy.yml が実行する。リポジトリのファイルは書きかえない。
 *
 * 公開サイトの前にある CDN は、.js・.css・画像を同じ URL のあいだ数時間おぼえている。そのままだと、
 * 更新した HTML に古い .js や .css が組み合わさって届く。そこで HTML の中の参照に ?v=<ビルドID> を付け、
 * 中身が変わるたびに URL も変わるようにする。ビルドID は sw-manifest.js がファイルの中身から計算するので、
 * 手で書きかえる番号はない。
 */

const fs = require('node:fs');
const path = require('node:path');
const { computeBuildId, collectPageDirs, renderSw } = require('./sw-manifest.js');

const ROOT = path.resolve(__dirname, '..');
const SITE_FILES = [
  'index.html', 'manifest.json', 'robots.txt', 'sitemap.xml', 'og-image.png', 'CNAME',
  'favicon.svg', 'favicon-simple.svg', 'favicon-16x16.png', 'apple-touch-icon.svg', 'assets', 'games', 'parents',
];

/** 自分のサイトの .js・.css・画像への参照（src・href と、Service Worker の登録）に ?v= を付ける */
const stampHtml = (html, buildId) => html
  .replace(/\b(src|href)="(?![a-z]+:|\/\/)([^"?#]+\.(?:js|css|svg|png))"/g, `$1="$2?v=${buildId}"`)
  .replace(/(serviceWorker\.register\(')([^'?]+)'/g, `$1$2?v=${buildId}'`);

const buildSite = (out = path.join(ROOT, '_site'), root = ROOT) => {
  const buildId = computeBuildId(root);
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  SITE_FILES.forEach((f) => fs.cpSync(path.join(root, f), path.join(out, f), { recursive: true }));
  fs.writeFileSync(path.join(out, 'sw.js'), renderSw(root));
  ['./', ...collectPageDirs(root)].forEach((dir) => {
    const file = path.join(out, dir, 'index.html');
    fs.writeFileSync(file, stampHtml(fs.readFileSync(file, 'utf8'), buildId));
  });
  return buildId;
};

module.exports = { SITE_FILES, stampHtml, buildSite };

if (require.main === module) console.log(`_site/ を作りました（ビルドID: ${buildSite()}）`);
