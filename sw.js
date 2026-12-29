// Service Worker for Fun Games for Kids
//
// - HTML（ナビゲーション）: network-first。オンラインなら常に最新、オフラインならキャッシュ
//   （ブラウザの HTTP キャッシュも使わず、毎回サーバーに更新の有無を確かめる）。
//   電波が悪くて DOCUMENT_WAIT のうちに返事がなければ、白い画面で待たせずに控えを出す
// - それ以外（JS/CSS/画像/翻訳 JSON）: 同じビルドの控えがあれば、通信せずに すぐ返す。
//   別のビルドのファイル（?v= が ちがう）は、控えより先に取りにいく
// - 控え（キャッシュ）は install のときに全ファイルをそろえ、そのあとは書きかえない。
//   1つの控えの中に、新旧のファイルが混ざることがない
// - キャッシュ名は BUILD_ID を含み、内容が変わると新しいキャッシュに切り替わる
//
// 下の自動生成ブロックは `npm run sw:update` で更新する（scripts/sw-manifest.js）。

// BEGIN AUTO-GENERATED (scripts/sw-manifest.js) - do not edit by hand
const BUILD_ID = 'fe2a18eaf164';
const PRECACHE_URLS = [
  './',
  './games/drawing/',
  './games/dress_up/',
  './games/learning_quiz/',
  './games/matching/',
  './games/othello/',
  './games/puzzle/',
  './games/rhythm/',
  './games/shogi/',
  './games/spot_the_difference/',
  './games/whack_a_mole/',
  './apple-touch-icon.svg',
  './assets/css/common.css',
  './assets/images/dress_up_game/bear_char.svg',
  './assets/images/dress_up_game/char_1.svg',
  './assets/images/dress_up_game/char_10.svg',
  './assets/images/dress_up_game/char_2.svg',
  './assets/images/dress_up_game/char_3.svg',
  './assets/images/dress_up_game/char_4.svg',
  './assets/images/dress_up_game/char_5.svg',
  './assets/images/dress_up_game/char_6.svg',
  './assets/images/dress_up_game/char_7.svg',
  './assets/images/dress_up_game/char_8.svg',
  './assets/images/dress_up_game/char_9.svg',
  './assets/images/dress_up_game/glasses_black.svg',
  './assets/images/dress_up_game/hat_red.svg',
  './assets/images/dress_up_game/pants_green.svg',
  './assets/images/dress_up_game/shirt_blue.svg',
  './assets/images/puzzle_game/puzzle_image_1.svg',
  './assets/images/puzzle_game/puzzle_image_10.svg',
  './assets/images/puzzle_game/puzzle_image_2.svg',
  './assets/images/puzzle_game/puzzle_image_3.svg',
  './assets/images/puzzle_game/puzzle_image_4.svg',
  './assets/images/puzzle_game/puzzle_image_5.svg',
  './assets/images/puzzle_game/puzzle_image_6.svg',
  './assets/images/puzzle_game/puzzle_image_7.svg',
  './assets/images/puzzle_game/puzzle_image_8.svg',
  './assets/images/puzzle_game/puzzle_image_9.svg',
  './assets/images/puzzle_game/smiling_sun.svg',
  './assets/images/spot_the_difference/image_A.svg',
  './assets/images/spot_the_difference/image_B.svg',
  './assets/js/i18n.js',
  './assets/lang/en.json',
  './assets/lang/ja.json',
  './favicon-16x16.png',
  './favicon-simple.svg',
  './favicon.svg',
  './games/drawing/index.html',
  './games/drawing/script.js',
  './games/drawing/style.css',
  './games/dress_up/index.html',
  './games/dress_up/script.js',
  './games/dress_up/style.css',
  './games/learning_quiz/index.html',
  './games/learning_quiz/script.js',
  './games/learning_quiz/style.css',
  './games/matching/index.html',
  './games/matching/script.js',
  './games/matching/style.css',
  './games/othello/index.html',
  './games/othello/logic.js',
  './games/othello/script.js',
  './games/othello/style.css',
  './games/puzzle/index.html',
  './games/puzzle/script.js',
  './games/puzzle/style.css',
  './games/rhythm/index.html',
  './games/rhythm/script.js',
  './games/rhythm/style.css',
  './games/shogi/index.html',
  './games/shogi/logic.js',
  './games/shogi/script.js',
  './games/shogi/style.css',
  './games/spot_the_difference/index.html',
  './games/spot_the_difference/script.js',
  './games/spot_the_difference/style.css',
  './games/whack_a_mole/index.html',
  './games/whack_a_mole/script.js',
  './games/whack_a_mole/style.css',
  './index.html',
  './manifest.json',
];
// END AUTO-GENERATED

const CACHE_PREFIX = 'kids-games-';
const CACHE_NAME = `${CACHE_PREFIX}${BUILD_ID}`;
const FALLBACK_DOCUMENT = './index.html';

// CDN が数時間おぼえている古いファイルを控えないように、ビルドID 付きの URL で取りにいく。
// 控えるときのキーには付けない（取り出すときは ignoreSearch で照合する）
const fetchForInstall = (url) => fetch(new Request(`${url}?v=${BUILD_ID}`, { cache: 'reload' })).then((response) => {
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`);
  return response;
});

// Install: 事前キャッシュ。1件でも失敗したら install 自体を失敗させ、次回アクセスで再試行する
// （古い Service Worker が動き続けるため、中途半端なキャッシュで有効化されない）
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.all(PRECACHE_URLS.map((url) => fetchForInstall(url).then((response) => cache.put(url, response)))))
      .then(() => self.skipWaiting())
  );
});

// Activate: 古いバージョンのキャッシュを削除して、開いているページの制御を引き継ぐ
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(
        names
          .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      ))
      .then(() => self.clients.claim())
  );
});

const offlineResponse = () => new Response('', {
  status: 503,
  statusText: 'Offline',
  headers: { 'Content-Type': 'text/plain; charset=utf-8' },
});

// 公開したサイトでは、ビルドID 付きの URL で登録される。開発中（npm run serve）は、直したファイルがすぐ見えるように、
// 控えより先に取りにいく
const IS_BUILT_SITE = new URL(self.location.href).searchParams.has('v');
const DOCUMENT_WAIT = 3000; // HTML の返事を待つ長さ（ミリ秒）

const findCached = (request) => caches.open(CACHE_NAME).then((cache) => cache.match(request, { ignoreSearch: true }));

// HTTP キャッシュ（GitHub Pages は max-age=600）に残った古い応答を使わないよう、更新の有無を確かめて取得する。
// 変わっていなければ 304 で済むので、転送量はほとんど増えない
const fetchLatest = (request) => fetch(request, { cache: 'no-cache' });

// HTML: network-first（遅すぎるか失敗したら控え、それも無ければトップページ）
const handleDocument = (request) => {
  const latest = fetchLatest(request);
  const cachedIfSlow = new Promise((resolve) => { setTimeout(resolve, DOCUMENT_WAIT); })
    .then(() => findCached(request))
    .then((cached) => cached || latest);
  return Promise.race([latest, cachedIfSlow])
    .catch(() => findCached(request)
      .then((cached) => cached || findCached(FALLBACK_DOCUMENT))
      .then((cached) => cached || offlineResponse()));
};

// JS・CSS・画像・翻訳 JSON。新しい HTML が別のビルドのファイル（?v= が ちがう）を求めたときは、控えより先に取りにいく。
// 新しい HTML に古い .js や .css を組み合わせないため
const handleAsset = (request) => findCached(request).then((cached) => {
  const url = new URL(request.url);
  const version = url.searchParams.get('v');
  const isOtherBuild = version !== null && version !== BUILD_ID;
  if (cached && !isOtherBuild && IS_BUILT_SITE) return cached;
  // ?v= のない参照（JS が読む画像など）は、CDN の古い応答を受け取らないよう ビルドID を付けて取る
  if (version === null) url.searchParams.set('v', BUILD_ID);
  return fetch(version === null ? url.href : request)
    .then((response) => (response.ok ? response : cached || response))
    .catch(() => cached || offlineResponse());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const isDocument = request.mode === 'navigate' || request.destination === 'document';
  event.respondWith(isDocument ? handleDocument(request) : handleAsset(request));
});
