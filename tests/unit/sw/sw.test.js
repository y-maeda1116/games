/**
 * @jest-environment node
 */
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const manifest = require('../../../scripts/sw-manifest.js');

const ROOT = path.resolve(__dirname, '../../..');
// デプロイ時（npm run sw:update）と同じ sw.js で試す。コミット済みの sw.js は古くてよい（AGENTS.md）ので、
// ゲームのファイルを変えた PR でも、BUILD_ID の食い違いで落ちないようにする
const SW_SOURCE = manifest.renderSw();
const ORIGIN = 'https://example.test';

/* ---------- 最小のフェイク CacheStorage ---------- */
const stripSearch = (url) => url.split('?')[0];

const createCaches = () => {
  const stores = new Map();
  const open = async (name) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name);
    const keyOf = (req) => new URL(typeof req === 'string' ? req : req.url, `${ORIGIN}/`).href;
    return {
      put: async (req, res) => { store.set(keyOf(req), res); },
      match: async (req, opts = {}) => {
        const key = keyOf(req);
        if (store.has(key)) return store.get(key).clone();
        if (opts.ignoreSearch) {
          const hit = [...store.keys()].find((k) => stripSearch(k) === stripSearch(key));
          if (hit) return store.get(hit).clone();
        }
        return undefined;
      },
      keys: async () => [...store.keys()],
    };
  };
  return {
    stores,
    open,
    keys: async () => [...stores.keys()],
    delete: async (name) => stores.delete(name),
    match: async (req, opts) => {
      for (const name of stores.keys()) {
        const hit = await (await open(name)).match(req, opts);
        if (hit) return hit;
      }
      return undefined;
    },
  };
};

/* ---------- sw.js を vm 上で読み込む ---------- */
const loadSw = ({ online = true, responses = {}, statuses = {}, built = true, hang = false } = {}) => {
  const listeners = {};
  const caches = createCaches();
  const state = { online, fetched: [], modes: [] };

  const fetchFn = async (req, init = {}) => {
    const url = typeof req === 'string' ? req : req.url;
    state.fetched.push(url);
    state.modes.push(init.cache);
    if (hang) return new Promise(() => {}); // 返事が来ない
    if (!state.online) throw new TypeError('Failed to fetch');
    const key = new URL(url, `${ORIGIN}/`).pathname;
    if (key in statuses) return new Response('error', { status: statuses[key] });
    if (key in responses) return new Response(responses[key], { status: 200 });
    return new Response('ok:' + key, { status: 200 });
  };

  const sandbox = {
    self: {
      location: { origin: ORIGIN, href: `${ORIGIN}/sw.js${built ? '?v=abc' : ''}` },
      addEventListener: (type, fn) => { listeners[type] = fn; },
      skipWaiting: jest.fn(() => Promise.resolve()),
      clients: { claim: jest.fn(() => Promise.resolve()) },
    },
    caches,
    fetch: fetchFn,
    // 実際の Service Worker と同じく、相対 URL は sw.js の場所を基準に解決する
    Request: class extends Request {
      constructor(input, init) {
        super(typeof input === 'string' ? new URL(input, `${ORIGIN}/sw.js`).href : input, init);
      }
    },
    Response,
    setTimeout: (fn) => setTimeout(fn, hang ? 0 : 3000).unref(), // 「おそすぎる」を待たずに試す
    URL,
    Promise,
    console,
  };
  vm.createContext(sandbox);
  vm.runInContext(SW_SOURCE, sandbox);

  const dispatch = async (type, extra = {}) => {
    const waits = [];
    let responded;
    const event = {
      waitUntil: (p) => { waits.push(Promise.resolve(p)); },
      respondWith: (p) => { responded = Promise.resolve(p); },
      ...extra,
    };
    listeners[type](event);
    return { event, waits, responded: () => responded, settle: () => Promise.all(waits) };
  };

  const fetchEvent = async (url, { mode = 'cors', destination = '', method = 'GET' } = {}) => {
    const request = new Request(url, { method });
    Object.defineProperty(request, 'mode', { value: mode });
    Object.defineProperty(request, 'destination', { value: destination });
    const d = await dispatch('fetch', { request });
    return d;
  };

  return { sandbox, caches, state, dispatch, fetchEvent, listeners };
};

const cacheName = () => `kids-games-${manifest.computeBuildId()}`;

describe('事前キャッシュ一覧', () => {
  const urls = manifest.buildUrls();

  test('各ゲームの index.html / script.js / style.css が含まれる', () => {
    const games = fs.readdirSync(path.join(ROOT, 'games'), { withFileTypes: true }).filter((d) => d.isDirectory());
    expect(games).not.toHaveLength(0);
    games.forEach((g) => {
      expect(urls).toContain(`./games/${g.name}/`);
      expect(urls).toContain(`./games/${g.name}/index.html`);
      expect(urls).toContain(`./games/${g.name}/script.js`);
      expect(urls).toContain(`./games/${g.name}/style.css`);
    });
  });

  test('logic.js・i18n.js・翻訳 JSON・共通 CSS・画像が含まれる', () => {
    expect(urls).toContain('./games/othello/logic.js');
    expect(urls).toContain('./games/shogi/logic.js');
    expect(urls).toContain('./assets/js/i18n.js');
    expect(urls).toContain('./assets/lang/ja.json');
    expect(urls).toContain('./assets/lang/en.json');
    expect(urls).toContain('./assets/css/common.css');
    expect(urls).toContain('./assets/images/puzzle_game/sea.svg');
    expect(urls).toContain('./assets/js/kids.js');
  });

  test('一覧のファイルはすべて実在し、重複しない', () => {
    expect(new Set(urls).size).toBe(urls.length);
    urls.filter((u) => !u.endsWith('/')).forEach((u) => {
      expect(fs.existsSync(path.join(ROOT, u))).toBe(true);
    });
  });

  test('各ゲームと おうちのひとページの HTML が参照する script/link（相対パス）がすべて一覧に含まれる', () => {
    const refPattern = /(?:src|href)="([^"#?]+)"/g;
    [...fs.readdirSync(path.join(ROOT, 'games')).map((game) => `games/${game}`), 'parents'].forEach((page) => {
      const htmlPath = path.join(ROOT, page, 'index.html');
      const html = fs.readFileSync(htmlPath, 'utf8');
      let m;
      while ((m = refPattern.exec(html)) !== null) {
        const ref = m[1];
        if (/^(https?:|data:|mailto:)/.test(ref) || !/\.(js|css)$/.test(ref)) continue;
        const resolved = path.posix.normalize(`${page}/${ref}`);
        expect(urls).toContain(`./${resolved}`);
      }
    });
  });

  // リポジトリ内の sw.js が最新かどうかは検証しない。
  // デプロイ時（.github/workflows/deploy.yml）に npm run sw:update で生成し直すため。
  test('sw:update を実行すると sw.js が最新になる', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sw-update-'));
    fs.cpSync(ROOT, tmp, { recursive: true, filter: (src) => !/node_modules|\.git(\/|$)/.test(src) });
    // ゲームにファイルを足して sw.js を古い状態にする
    fs.writeFileSync(path.join(tmp, 'games', 'matching', 'extra.js'), '// added\n');
    expect(manifest.isUpToDate(tmp)).toBe(false);
    manifest.update(tmp);
    expect(manifest.isUpToDate(tmp)).toBe(true);
    expect(manifest.buildUrls(tmp)).toContain('./games/matching/extra.js');
    fs.rmSync(tmp, { recursive: true, force: true });
  });
});

describe('ビルドID', () => {
  test('配信ファイルの内容が変わるとビルドID が変わる', () => {
    const tmp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'sw-build-'));
    try {
      fs.cpSync(ROOT, tmp, { recursive: true, filter: (src) => !/node_modules|\.git(\/|$)/.test(src) });
      const before = manifest.computeBuildId(tmp);
      expect(manifest.computeBuildId(tmp)).toBe(before);
      fs.appendFileSync(path.join(tmp, 'games/drawing/script.js'), '\n// changed\n');
      expect(manifest.computeBuildId(tmp)).not.toBe(before);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});

describe('install / activate', () => {
  test('install で全 URL をバージョン付きキャッシュに入れ、skipWaiting する', async () => {
    const sw = loadSw();
    const d = await sw.dispatch('install');
    await d.settle();
    const store = sw.caches.stores.get(cacheName());
    expect(store).toBeDefined();
    expect(store.size).toBe(manifest.buildUrls().length);
    expect(sw.sandbox.self.skipWaiting).toHaveBeenCalled();
  });

  test('install は、CDN に残った古いファイルを控えないよう、すべてビルドID 付きの URL で取り、付けない URL で控える', async () => {
    const sw = loadSw();
    await (await sw.dispatch('install')).settle();
    expect(sw.state.fetched).toHaveLength(manifest.buildUrls().length);
    sw.state.fetched.forEach((url) => expect(new URL(url).search).toBe(`?v=${manifest.computeBuildId()}`));
    const cache = await sw.caches.open(cacheName());
    (await cache.keys()).forEach((key) => expect(key).not.toContain('?'));
  });

  test('サーバーエラーのファイルが 1件でもあれば install は失敗する', async () => {
    const sw = loadSw({ statuses: { '/games/shop/script.js': 500 } });
    await expect((await sw.dispatch('install')).settle()).rejects.toThrow('500');
  });

  test('1件でも取得に失敗したら install は失敗する（握りつぶさない）', async () => {
    const sw = loadSw({ online: false });
    const d = await sw.dispatch('install');
    await expect(d.settle()).rejects.toThrow('Failed to fetch');
    expect(sw.sandbox.self.skipWaiting).not.toHaveBeenCalled();
  });

  test('activate で古い kids-games-* キャッシュだけ削除し、clients.claim する', async () => {
    const sw = loadSw();
    await sw.caches.open('kids-games-v1');
    await sw.caches.open('kids-games-oldbuild');
    await sw.caches.open('other-app-cache');
    await sw.caches.open(cacheName());
    const d = await sw.dispatch('activate');
    await d.settle();
    expect([...sw.caches.stores.keys()].sort()).toEqual([cacheName(), 'other-app-cache'].sort());
    expect(sw.sandbox.self.clients.claim).toHaveBeenCalled();
  });
});

describe('fetch', () => {
  test('GET 以外・他オリジンは介入しない', async () => {
    const sw = loadSw();
    const post = await sw.fetchEvent(`${ORIGIN}/games/puzzle/script.js`, { method: 'POST' });
    expect(post.responded()).toBeUndefined();
    const cross = await sw.fetchEvent('https://cdn.example.org/lib.js');
    expect(cross.responded()).toBeUndefined();
  });

  test('HTML は network-first: オンラインなら最新を返す。控えは書きかえず、1つのビルドのままにする', async () => {
    const sw = loadSw({ responses: { '/games/puzzle/': 'NEW HTML' } });
    const cache = await sw.caches.open(cacheName());
    await cache.put(new Request(`${ORIGIN}/games/puzzle/`), new Response('OLD HTML'));

    const d = await sw.fetchEvent(`${ORIGIN}/games/puzzle/`, { mode: 'navigate', destination: 'document' });
    expect(await (await d.responded()).text()).toBe('NEW HTML');
    expect(await (await cache.match(`${ORIGIN}/games/puzzle/`)).text()).toBe('OLD HTML');
  });

  test('HTML は、HTTP キャッシュの古い応答を使わずに取得する', async () => {
    const sw = loadSw();
    await (await sw.fetchEvent(`${ORIGIN}/`, { mode: 'navigate', destination: 'document' })).responded();
    expect(sw.state.modes).toEqual(['no-cache']);
  });

  test('HTML の返事が来ないときは、待ちつづけずに控えを出す', async () => {
    const sw = loadSw({ hang: true });
    const cache = await sw.caches.open(cacheName());
    await cache.put(new Request(`${ORIGIN}/games/shogi/`), new Response('CACHED SHOGI'));
    const d = await sw.fetchEvent(`${ORIGIN}/games/shogi/`, { mode: 'navigate', destination: 'document' });
    expect(await (await d.responded()).text()).toBe('CACHED SHOGI');
  });

  test('HTML はオフラインならキャッシュ、未キャッシュならトップページを返す', async () => {
    const sw = loadSw({ online: false });
    const cache = await sw.caches.open(cacheName());
    await cache.put(new Request(`${ORIGIN}/games/shogi/`), new Response('CACHED SHOGI'));
    await cache.put(new Request(`${ORIGIN}/index.html`), new Response('TOP'));

    const hit = await sw.fetchEvent(`${ORIGIN}/games/shogi/`, { mode: 'navigate', destination: 'document' });
    expect(await (await hit.responded()).text()).toBe('CACHED SHOGI');

    const miss = await sw.fetchEvent(`${ORIGIN}/games/unknown/`, { mode: 'navigate', destination: 'document' });
    expect(await (await miss.responded()).text()).toBe('TOP');
  });

  test.each(['games/drawing/script.js', 'assets/lang/ja.json'])('%s は、同じビルドの控えがあれば通信しない', async (file) => {
    const sw = loadSw();
    const cache = await sw.caches.open(cacheName());
    await cache.put(new Request(`${ORIGIN}/${file}`), new Response('CACHED'));
    for (const search of ['', `?v=${manifest.computeBuildId()}`]) {
      const d = await sw.fetchEvent(`${ORIGIN}/${file}${search}`);
      expect(await (await d.responded()).text()).toBe('CACHED');
    }
    expect(sw.state.fetched).toEqual([]);
  });

  test('開発中（ビルドID なしで登録）は、直したファイルを すぐ返す', async () => {
    const sw = loadSw({ built: false, responses: { '/games/drawing/script.js': 'NEW JS' } });
    const cache = await sw.caches.open(cacheName());
    await cache.put(new Request(`${ORIGIN}/games/drawing/script.js`), new Response('OLD JS'));
    const d = await sw.fetchEvent(`${ORIGIN}/games/drawing/script.js`);
    expect(await (await d.responded()).text()).toBe('NEW JS');
  });

  test('別のビルドの ?v= が付いたファイルは、控えより先に 最新を返す。取れないときは控えを返す', async () => {
    const ask = async (options, version) => {
      const sw = loadSw(options);
      const cache = await sw.caches.open(cacheName());
      await cache.put(new Request(`${ORIGIN}/games/shop/script.js`), new Response('OLD JS'));
      const d = await sw.fetchEvent(`${ORIGIN}/games/shop/script.js?v=${version}`, { destination: 'script' });
      return (await d.responded()).text();
    };
    const fresh = { responses: { '/games/shop/script.js': 'NEW JS' } };
    expect(await ask(fresh, 'another')).toBe('NEW JS');
    expect(await ask(fresh, manifest.computeBuildId())).toBe('OLD JS');
    expect(await ask({ online: false }, 'another')).toBe('OLD JS');
    expect(await ask({ statuses: { '/games/shop/script.js': 500 } }, 'another')).toBe('OLD JS');
  });

  test('控えも ?v= もない画像は、ビルドID 付きの URL で取る', async () => {
    const sw = loadSw();
    const d = await sw.fetchEvent(`${ORIGIN}/assets/images/puzzle_game/sea.svg`, { destination: 'image' });
    await d.responded();
    expect(sw.state.fetched).toEqual([`${ORIGIN}/assets/images/puzzle_game/sea.svg?v=${manifest.computeBuildId()}`]);
  });

  test('クエリ付き（?v=...）の画像もキャッシュにヒットする', async () => {
    const sw = loadSw({ online: false });
    const cache = await sw.caches.open(cacheName());
    await cache.put(new Request(`${ORIGIN}/assets/images/puzzle_game/sea.svg`), new Response('<svg/>'));
    const d = await sw.fetchEvent(`${ORIGIN}/assets/images/puzzle_game/sea.svg?v=20260421`, { destination: 'image' });
    expect(await (await d.responded()).text()).toBe('<svg/>');
  });

  test('別のビルドのファイルを取っても、控えに混ぜない', async () => {
    const sw = loadSw({ responses: { '/games/drawing/script.js': 'NEW JS' } });
    const cache = await sw.caches.open(cacheName());
    await cache.put(new Request(`${ORIGIN}/games/drawing/script.js`), new Response('OLD JS'));
    await (await sw.fetchEvent(`${ORIGIN}/games/drawing/script.js?v=another`)).responded();
    expect(await cache.keys()).toEqual([`${ORIGIN}/games/drawing/script.js`]);
    expect(await (await cache.match(`${ORIGIN}/games/drawing/script.js`)).text()).toBe('OLD JS');
  });

  test('オフラインで未キャッシュのアセットは undefined ではなく 503 を返す', async () => {
    const sw = loadSw({ online: false });
    const d = await sw.fetchEvent(`${ORIGIN}/assets/lang/ja.json`, { destination: '' });
    const res = await d.responded();
    expect(res).toBeInstanceOf(Response);
    expect(res.status).toBe(503);
  });
});
