/**
 * @jest-environment node
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const { SITE_FILES } = require('../../../scripts/build-site.js');

const ROOT = path.resolve(__dirname, '../../..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const SITE = `https://${read('CNAME').trim()}/`;

describe('公開URL', () => {
  test('sitemap.xml にトップと全ゲームが過不足なく載っている', () => {
    const games = fs.readdirSync(path.join(ROOT, 'games'), { withFileTypes: true })
      .filter((d) => d.isDirectory()).map((d) => `${SITE}games/${d.name}/`);
    const locs = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs.sort()).toEqual([SITE, ...games].sort());
  });

  test('robots.txt と共有用の画像が指すファイルは、実在して公開もされる', () => {
    const urls = [
      read('robots.txt').match(/^Sitemap: (\S+)/m)[1],
      ...[...read('index.html').matchAll(/(?:og|twitter):image" content="([^"]+)"/g)].map((m) => m[1]),
    ];
    expect(urls).toHaveLength(3);
    urls.forEach((url) => {
      expect(url.startsWith(SITE)).toBe(true);
      const file = url.slice(SITE.length);
      expect(fs.existsSync(path.join(ROOT, file))).toBe(true);
      expect(SITE_FILES).toContain(file);
    });
  });
});
