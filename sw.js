// povoコード管理 Service Worker  v2.0.2
// 画面ファイルをスマホ内に保存し、電波が弱くても起動できるようにする。
// 画面（HTML）は最新版を優先して取りに行き、2.5秒で返ってこなければ保存版を出す。
// GAS（別サイト）への通信には関与しない。
var CACHE = 'povo-v2.0.2';
var ASSETS = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }));
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    // 画面: 最新版優先、遅いときや圏外は保存版
    e.respondWith(caches.open(CACHE).then(function (c) {
      var net = fetch(req, { cache: 'no-store' }).then(function (res) {
        if (res && res.ok) c.put('./index.html', res.clone());
        return res;
      });
      var timeout = new Promise(function (resolve) {
        setTimeout(function () { c.match('./index.html').then(resolve); }, 2500);
      });
      return Promise.race([net.catch(function () { return c.match('./index.html'); }), timeout])
        .then(function (res) { return res || net; });
    }));
    return;
  }

  // アイコンなど: 保存版をすぐ返し、裏で更新
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(req, { ignoreSearch: true }).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && res.ok) c.put(req, res.clone());
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    });
  }));
});
