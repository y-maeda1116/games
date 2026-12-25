/**
 * @jest-environment node
 */
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { buildSite, stampHtml } = require('../../../scripts/build-site.js');

const ROOT = path.resolve(__dirname, '../../..');
const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'site-')), '_site');
let buildId;

beforeAll(() => { buildId = buildSite(out); });
afterAll(() => fs.rmSync(path.dirname(out), { recursive: true, force: true }));

const ASSETS = ['.js', '.css', '.svg', '.png', '.webp', '.jpg', '.gif'];
const pages = () => ['index.html', 'parents/index.html', ...fs.readdirSync(path.join(out, 'games')).map((game) => `games/${game}/index.html`)];
const read = (dir, file) => fs.readFileSync(path.join(dir, file), 'utf8');

test('公開する どのページでも、自分のサイトの .js・.css・画像に いまのビルドID が付き、ファイルが実在する', () => {
  expect(buildId).toMatch(/^[0-9a-f]{12}$/);
  pages().forEach((page) => {
    // 書き方の ちがい（引用符や空白）で付け忘れても気づけるよう、付ける側とは別の、ゆるい形でさがす
    const refs = [...read(out, page).matchAll(/(?:src|href)\s*=\s*["']?([^"'\s>]+)/gi)]
      .map((m) => m[1]).filter((ref) => ASSETS.includes(path.extname(ref.split('?')[0]).toLowerCase()) && !ref.includes('//'));
    expect(refs.length).toBeGreaterThan(0);
    refs.forEach((ref) => {
      const [file, query] = ref.split('?');
      expect(`${page}: ${file}?${query}`).toBe(`${page}: ${file}?v=${buildId}`);
      expect(fs.existsSync(path.join(out, path.dirname(page), file))).toBe(true);
    });
  });
});

test('Service Worker も ビルドID 付きで登録し、その中のビルドID と 同じ', () => {
  expect(read(out, 'index.html')).toContain(`serviceWorker.register('./sw.js?v=${buildId}')`);
  expect(read(out, 'sw.js')).toContain(`const BUILD_ID = '${buildId}';`);
});

test('もとの HTML には ?v= を書かない（自動で付ける）', () => {
  pages().forEach((page) => expect(read(ROOT, page)).not.toMatch(/\?v=/));
});

test('よそのサイトや ページへのリンクは かえない', () => {
  const html = '<script src="https://example.com/a.js"></script><link href="//example.com/b.css"><a href="games/shop/">x</a><a href="#top">y</a>';
  expect(stampHtml(html, 'abc')).toBe(html);
});
