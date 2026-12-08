/* Service Worker：缓存页面骨架 + 已播放过的歌曲，支持断网重听 */
const CACHE = 'music-v1';
const SHELL = [
  './',
  './index.html',
  './assets/style.css',
  './assets/app.js',
  './assets/config.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // 跨域（GitHub 接口等）一律不拦截，交给网络
  if (url.origin !== self.location.origin) return;

  // 带 Range 的请求（音频拖动进度、iOS 边下边播）直接走网络，避免返回 200 破坏 seek
  if (req.headers.get('range')) return;

  // 歌曲音频 / 图片：缓存优先，命中就直接给，实现离线播放
  if (/\.(mp3|m4a|aac|wav|flac|ogg|opus|aiff|png|jpg|jpeg|webp)$/i.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then((hit) => {
        if (hit) return hit;
        return fetch(req).then((res) => {
          if (res.ok && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        }).catch(() => hit);
      })
    );
    return;
  }

  // 页面骨架：网络优先，断网回落缓存
  e.respondWith(
    fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy));
      return res;
    }).catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')))
  );
});