/* sw.js — Service Worker
   استراتيجية:
   - الصفحات والتنقل: الشبكة أولاً، عند الفشل → الكاش، ثم offline.html
   - /api/*: الشبكة أولاً + تحديث الكاش، عند الفشل → آخر نسخة مخزنة
   - الأصول الثابتة (css/js/svg): الكاش أولاً ثم الشبكة */

const CACHE_VERSION = 'slna-v3';
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const API_CACHE = `${CACHE_VERSION}-api`;

const CORE_ASSETS = [
    './',
    'index.html',
    'source.html',
    'about.html',
    'offline.html',
    'manifest.json',
    'assets/css/01-tokens.css',
    'assets/icons/logo.svg',
    'assets/icons/favicon.svg',
    'assets/icons/sprite.svg',
    'assets/img/logo.png',
    'assets/img/logo1.png',
    'assets/img/placeholder.svg',
    'assets/img/category-politics.svg',
    'assets/img/category-humanitarian.svg',
    'assets/img/category-economy.svg',
    'assets/img/category-sports.svg',
    'assets/img/category-tech.svg',
    'js/theme.js',
    'js/config.js',
    'js/api.js',
    'js/store.js',
    'js/utils/time.util.js',
    'js/utils/sanitize.util.js',
    'js/utils/debounce.util.js',
    'js/components/header.comp.js',
    'js/components/filters.comp.js',
    'js/components/trends.comp.js',
    'js/components/news-card.comp.js',
    'js/components/banners.comp.js',
    'js/pages/home.page.js',
    'js/pages/source.page.js',
    'js/pages/about.page.js',
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(STATIC_CACHE)
            .then((cache) => cache.addAll(CORE_ASSETS))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(
                keys.filter((k) => !k.startsWith(CACHE_VERSION))
                    .map((k) => caches.delete(k))
            ))
            .then(() => self.clients.claim())
    );
});

function isAPI(url) {
    return url.pathname.startsWith('/api/');
}

self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return; // لا نعترض CDN الخارجي

    // طلبات التنقل (فتح صفحة)
    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request)
                .then((res) => {
                    const copy = res.clone();
                    caches.open(STATIC_CACHE).then((c) => c.put(request, copy));
                    return res;
                })
                .catch(async () => {
                    const cached = await caches.match(request);
                    return cached || caches.match('offline.html');
                })
        );
        return;
    }

    // استجابات API
    if (isAPI(url)) {
        event.respondWith(
            fetch(request)
                .then((res) => {
                    const copy = res.clone();
                    caches.open(API_CACHE).then((c) => c.put(request, copy));
                    return res;
                })
                .catch(() => caches.match(request).then((r) => r || Response.error()))
        );
        return;
    }

    // الأصول الثابتة: كاش أولاً
    event.respondWith(
        caches.match(request).then((cached) => {
            if (cached) return cached;
            return fetch(request).then((res) => {
                if (res.ok) {
                    const copy = res.clone();
                    caches.open(STATIC_CACHE).then((c) => c.put(request, copy));
                }
                return res;
            }).catch(() => caches.match('offline.html'));
        })
    );
});
