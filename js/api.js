/* api.js — جلب البيانات من الخادم (/api/news, /api/trends) + التخزين في localStorage
   عند فشل الشبكة: يعرض آخر نسخة مخزنة، ثم بيانات تجريبية كملاذ أخير */

import { API_BASE, ENDPOINTS, CACHE_KEYS } from './config.js';

/* ---------- بيانات تجريبية احتياطية (تُستخدم فقط عند غياب API والكاش) ---------- */

const MOCK_NEWS = [
    {
        id: 'm1', title: 'اجتماع طارئ في بورتسودان لتنسيق تدفق القوافل الإنسانية عبر معبر أدري الحدودي',
        summary: 'بحثت مفوضية العون الإنساني مع وكالات الأمم المتحدة آليات تسريع وصول الإمدادات الطبية والغذائية إلى ولايات دارفور وكردفان قبل ذروة موسم الأمطار.',
        source: 'سودان تربيون', sourceType: 'verified', category: 'humanitarian',
        channelType: 'news', publishedAt: Date.now() - 12 * 60e3, mergedCount: 3, url: '#',
    },
    {
        id: 'm2', title: 'شهود عيان يبلغون عن تحركات ميدانية متقطعة في المحور الشرقي لولاية الجزيرة',
        summary: 'أفادت مصادر محلية على منصات التواصل بعودة الهدوء الحذر إلى عدة قرى شرق مدني وسط انقطاع متكرر في شبكات الاتصال الأرضية والمحمولة.',
        source: 'قناة أخبار الخرطوم', sourceType: 'telegram', category: 'politics',
        channelType: 'field', publishedAt: Date.now() - 24 * 60e3, mergedCount: 2, url: '#',
    },
    {
        id: 'm3', title: 'وزارة الاتصالات تعلن حزمة إصلاحات طارئة لتقوية البنية التحتية للإنترنت في الولايات',
        summary: 'تشمل الخطة ترقية محطات البث في المدن الكبرى وتوفير باقات بيانات منخفضة التكلفة للأسر ومكاتب الأعمال خلال المرحلة المقبلة.',
        source: 'بوصلة التقنية', sourceType: 'verified', category: 'tech',
        channelType: 'news', publishedAt: Date.now() - 40 * 60e3, mergedCount: 1, url: '#',
    },
    {
        id: 'm4', title: 'المنتخب السوداني يختتم معسكره الإعدادي قبل المواجهة الحاسمة في التصفيات القارية',
        summary: 'أدى صقور الجديان حصتهم التدريبية الأخيرة بصفوف مكتملة وسط تفاؤل الجهاز الفني بتحقيق نتيجة إيجابية تعزز حظوظ التأهل.',
        source: 'الصدى الرياضي', sourceType: 'verified', category: 'sports',
        channelType: 'news', publishedAt: Date.now() - 2 * 3600e3, mergedCount: 3, url: '#',
    },
];

const MOCK_TRENDS = [
    { rank: 1, query: 'الجزيرة', platform: 'Google Trends' },
    { rank: 2, query: 'معبر أدري', platform: 'YouTube' },
    { rank: 3, query: 'الجنيه', platform: 'Telegram' },
    { rank: 4, query: 'القضارف', platform: 'Reddit' },
    { rank: 5, query: 'المنتخب', platform: 'Google Trends' },
];

const MOCK_SOURCES = [
    { id: 'sudan-tribune', name: 'سودان تربيون', type: 'verified' },
    { id: 'telegram-public', name: 'قنوات تيليجرام العامة', type: 'telegram' },
];

/* ---------- أدوات التخزين ---------- */

function readCache(key) {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return parsed && parsed.data ? parsed : null;
    } catch (e) {
        return null;
    }
}

function writeCache(key, payload) {
    try {
        localStorage.setItem(key, JSON.stringify({ data: payload, savedAt: Date.now() }));
    } catch (e) { /* مساحة ممتلئة — تجاهل */ }
}

function markUpdated() {
    try {
        localStorage.setItem(CACHE_KEYS.lastUpdated, String(Date.now()));
    } catch (e) { }
}

/* ---------- الجلب ---------- */

async function fetchJSON(path, cacheKey, mock, dataPath = null) {
    try {
        const res = await fetch(`${API_BASE}${path}`, {
            headers: { 'Accept': 'application/json' },
            signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        writeCache(cacheKey, data);
        markUpdated();
        return { data, source: 'api' };
    } catch (err) {
        // لا يوجد backend؟ جرّب ملف البيانات الثابت الذي يولّده GitHub Actions
        if (dataPath) {
            try {
                const res = await fetch(dataPath, { signal: AbortSignal.timeout(8000) });
                if (res.ok) {
                    const payload = await res.json();
                    const items = Array.isArray(payload) ? payload : payload.items;
                    if (Array.isArray(items) && items.length) {
                        writeCache(cacheKey, items);
                        markUpdated();
                        return { data: items, source: 'data' };
                    }
                }
            } catch (e2) { /* تجاهل — نكمل للتخزين/الـ mock */ }
        }
        const cached = readCache(cacheKey);
        if (cached) return { data: cached.data, source: 'cache' };
        return { data: mock, source: 'mock' };
    }
}

/** آخر وقت تحديث ناجح (من الكاش أو الآن عند استخدام mock) */
export function getLastUpdated() {
    try {
        const t = Number(localStorage.getItem(CACHE_KEYS.lastUpdated));
        return t || Date.now();
    } catch (e) {
        return Date.now();
    }
}

export function fetchNews() {
    return fetchJSON(ENDPOINTS.news, CACHE_KEYS.news, MOCK_NEWS, 'data/news.json');
}

export function fetchTrends() {
    return fetchJSON(ENDPOINTS.trends, CACHE_KEYS.trends, MOCK_TRENDS, 'data/trends.json');
}

export function fetchSources() {
    return fetchJSON(ENDPOINTS.sources, 'slna-sources-cache', MOCK_SOURCES, 'data/sources.json');
}
