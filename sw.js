// 서비스 워커 (Workbox) — 빠른 로딩, 약한 인터넷 대비
// · 화면(HTML)과 앱 코드(JS): 인터넷 먼저 → 새로 배포한 버전이 바로 보여요. 3초 안에 안 오면 저장해 둔 것으로.
// · 3D 모델·그림·라이브러리: 저장해 둔 것을 바로 보여 주고, 뒤에서 몰래 새것으로 바꿔 둬요.
// · Supabase(출석·달란트 같은 데이터)는 절대 저장하지 않아요. (다른 주소라 아래 규칙에 안 걸려요)
importScripts('/vendor/workbox/workbox-sw.js');
workbox.setConfig({ modulePathPrefix: '/vendor/workbox/', debug: false });

const V = 'v1';
const { registerRoute, setCatchHandler } = workbox.routing;
const { NetworkFirst, StaleWhileRevalidate, CacheFirst } = workbox.strategies;
const { ExpirationPlugin } = workbox.expiration;
const { CacheableResponsePlugin } = workbox.cacheableResponse;

self.addEventListener('install', () => self.skipWaiting());
workbox.core.clientsClaim();

// 예전 버전 저장소 지우기
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('yang-') && !k.endsWith('-' + V)).map((k) => caches.delete(k)))));
});

const ok = new CacheableResponsePlugin({ statuses: [0, 200] });
const ok200 = new CacheableResponsePlugin({ statuses: [200] });
const same = (url) => url.origin === self.location.origin;
const isSupabase = (url) => /supabase\.(co|in|net)$/.test(url.hostname) || url.pathname.startsWith('/rest/') || url.pathname.startsWith('/auth/') || url.pathname.startsWith('/realtime/');

// 1) 화면(HTML)
registerRoute(
  ({ request, url }) => same(url) && request.mode === 'navigate',
  new NetworkFirst({ cacheName: 'yang-pages-' + V, networkTimeoutSeconds: 3, plugins: [ok200, new ExpirationPlugin({ maxEntries: 10 })] }),
);

// 2) 앱 코드 (자주 바뀌어요)
registerRoute(
  ({ request, url }) => same(url) && !isSupabase(url) && !url.pathname.startsWith('/vendor/') && (request.destination === 'script' || request.destination === 'style' || /\.(m?js|css|json|webmanifest)$/.test(url.pathname)),
  new NetworkFirst({ cacheName: 'yang-code-' + V, networkTimeoutSeconds: 3, plugins: [ok200, new ExpirationPlugin({ maxEntries: 80 })] }),
);

// 3) 3D 모델·그림·소리·라이브러리 (크고 잘 안 바뀌어요)
registerRoute(
  ({ url }) => same(url) && (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/vendor/') || /\.(glb|gltf|bin|png|jpe?g|webp|svg|gif|mp3|ogg|wav)$/.test(url.pathname)),
  new StaleWhileRevalidate({ cacheName: 'yang-assets-' + V, plugins: [ok, new ExpirationPlugin({ maxEntries: 800, maxAgeSeconds: 60 * 60 * 24 * 60 })] }),
);

// 4) 글꼴 (구글 글꼴)
registerRoute(
  ({ url }) => url.origin === 'https://fonts.googleapis.com',
  new StaleWhileRevalidate({ cacheName: 'yang-fontcss-' + V }),
);
registerRoute(
  ({ url }) => url.origin === 'https://fonts.gstatic.com',
  new CacheFirst({ cacheName: 'yang-fonts-' + V, plugins: [ok, new ExpirationPlugin({ maxEntries: 40, maxAgeSeconds: 60 * 60 * 24 * 365 })] }),
);

// 인터넷이 아예 없고 저장된 화면도 없을 때
setCatchHandler(async ({ request }) => {
  if (request.mode === 'navigate') {
    return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font-family:sans-serif;text-align:center;padding:60px 20px;background:#eaf6fc;color:#234"><div style="font-size:64px">🐑📶</div><h2>인터넷이 연결되지 않았어요</h2><p>와이파이나 데이터를 켜고 다시 눌러 주세요.</p><button onclick="location.reload()" style="font-size:18px;padding:12px 24px;border-radius:14px;border:0;background:#2f6fe0;color:#fff">다시 시도</button></body>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
  return Response.error();
});
